import { DatePipe } from '@angular/common';
import { Component, computed, effect, inject, linkedSignal, signal } from '@angular/core';
import { rxResource, toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSelectModule } from '@angular/material/select';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatSortModule, Sort } from '@angular/material/sort';
import { MatTableModule } from '@angular/material/table';
import { debounceTime, map, tap } from 'rxjs';
import {
  PagedResult,
  RESERVATION_STATUSES,
  RESERVATION_STATUS_LABELS,
  ReservationQuery,
  ReservationStatus,
  SlotReservation,
  isPast,
  timeOf,
} from './models';
import { SlotsService } from './service';
import {TypedCellDef} from '../inventory/directives/TypedCellDef';

@Component({
  selector: 'app-reservations-list',
  imports: [
    DatePipe,
    ReactiveFormsModule,
    MatTableModule,
    MatPaginatorModule,
    MatSortModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatButtonModule,
    MatProgressBarModule,
    TypedCellDef
  ],
  template: `
    <form [formGroup]="filters" class="filters">
      <mat-form-field appearance="outline">
        <mat-label>Status</mat-label>
        <mat-select formControlName="status">
          <mat-option [value]="null">All</mat-option>
          @for (s of statuses; track s) {
            <mat-option [value]="s">{{ statusLabels[s] }}</mat-option>
          }
        </mat-select>
      </mat-form-field>

      <mat-form-field appearance="outline" floatLabel="always">
        <mat-label>Reserved from</mat-label>
        <input matInput type="date" formControlName="from" />
      </mat-form-field>

      <mat-form-field appearance="outline" floatLabel="always">
        <mat-label>Reserved to</mat-label>
        <input matInput type="date" formControlName="to" />
      </mat-form-field>

      <button mat-button type="button" (click)="clearFilters()">Clear</button>
    </form>

    @if (loading()) {
      <mat-progress-bar mode="indeterminate" />
    }

    <div class="table-wrap">
      <table
        mat-table
        [dataSource]="rows()"
        matSort
        matSortActive="reservedAt"
        matSortDirection="desc"
        matSortDisableClear
        (matSortChange)="onSort($event)"
      >
        <ng-container matColumnDef="reservedAt">
          <th mat-header-cell *matHeaderCellDef mat-sort-header>Reserved at</th>
          <td mat-cell *matCellDef="let r">{{ r.reservedAt | date: 'medium' }}</td>
        </ng-container>

        <ng-container matColumnDef="slot">
          <th mat-header-cell *matHeaderCellDef>Slot</th>
          <td mat-cell *matCellDef="let r">
            @if (r.slotStart && r.slotEnd) {
              {{ r.slotStart | date: 'EEE, d MMM' }} · {{ timeOf(r.slotStart) }}–{{ timeOf(r.slotEnd) }}
            } @else {
              —
            }
          </td>
        </ng-container>

        <ng-container matColumnDef="status">
          <th mat-header-cell *matHeaderCellDef mat-sort-header>Status</th>
          <td mat-cell *matCellDef="let r; dataSource: rows()">
            <span class="chip chip-{{ r.status }}">{{ statusLabels[r.status] }}</span>
          </td>
        </ng-container>

        <ng-container matColumnDef="expiresAt">
          <th mat-header-cell *matHeaderCellDef mat-sort-header>Hold expires</th>
          <td mat-cell *matCellDef="let r">
            {{ r.expiresAt | date: 'medium' }}
            @if (isOverdue(r)) {
              <span class="chip chip-overdue" title="The hold expired but is still marked Reserved">
                Overdue
              </span>
            }
          </td>
        </ng-container>

        <ng-container matColumnDef="order">
          <th mat-header-cell *matHeaderCellDef>Order</th>
          <td mat-cell *matCellDef="let r" [title]="r.orderId ?? ''">
            {{ r.orderId ? r.orderId.slice(0, 8) : '—' }}
          </td>
        </ng-container>

        <tr mat-header-row *matHeaderRowDef="columns"></tr>
        <tr mat-row *matRowDef="let row; columns: columns"></tr>

        <tr *matNoDataRow>
          <td class="empty" [attr.colspan]="columns.length">
            @if (!loading()) {
              No reservations found
            }
          </td>
        </tr>
      </table>
    </div>

    <mat-paginator
      [length]="total()"
      [pageIndex]="pageIndex()"
      [pageSize]="pageSize()"
      [pageSizeOptions]="[10, 25, 50]"
      showFirstLastButtons
      (page)="onPage($event)"
    />
  `,
  styles: `
    :host {
      display: block;
      padding-top: 16px;
    }
    .filters {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 12px;
    }
    .filters mat-form-field {
      width: 180px;
    }
    .table-wrap {
      overflow-x: auto;
    }
    table {
      width: 100%;
    }
    .empty {
      padding: 24px;
      text-align: center;
    }
    .chip {
      padding: 2px 10px;
      border-radius: 12px;
      font-size: 12px;
      background: color-mix(in srgb, currentColor 12%, transparent);
    }
    .chip-overdue {
      margin-left: 6px;
      color: #ed6c02;
    }
    .chip-RESERVED {
      color: #1976d2;
    }
    .chip-CONFIRMED {
      color: #2e7d32;
    }
    .chip-RELEASED {
      color: #757575;
    }
    .chip-EXPIRED {
      color: #ed6c02;
    }
  `,
})
export class ReservationsList {
  private readonly slots = inject(SlotsService);
  private readonly snackBar = inject(MatSnackBar);

  readonly columns = ['reservedAt', 'slot', 'status', 'expiresAt', 'order'];
  readonly statuses = RESERVATION_STATUSES;
  readonly statusLabels = RESERVATION_STATUS_LABELS;
  readonly timeOf = timeOf;

  readonly filters = new FormGroup({
    status: new FormControl<ReservationStatus | null>(null),
    from: new FormControl('', { nonNullable: true }),
    to: new FormControl('', { nonNullable: true }),
  });

  readonly pageIndex = signal(0);
  readonly pageSize = signal(10);
  private readonly sortBy = signal('reservedAt');
  private readonly sortDir = signal<'asc' | 'desc'>('desc');

  private readonly filterValues = toSignal(
    this.filters.valueChanges.pipe(
      debounceTime(300),
      tap(() => this.pageIndex.set(0)),
      map(() => this.filters.getRawValue()),
    ),
    { initialValue: this.filters.getRawValue() },
  );

  private readonly query = computed<ReservationQuery>(() => {
    const f = this.filterValues();
    return {
      page: this.pageIndex(),
      size: this.pageSize(),
      sortBy: this.sortBy(),
      sortDir: this.sortDir(),
      status: f.status ?? undefined,
      from: f.from || undefined,
      to: f.to || undefined,
    };
  });

  private readonly res = rxResource({
    params: () => this.query(),
    stream: ({ params }) => this.slots.listReservations(params),
  });

  // Keep showing the last loaded page while the next one loads
  private readonly page = linkedSignal<
    PagedResult<SlotReservation> | undefined,
    PagedResult<SlotReservation> | undefined
  >({
    source: () => (this.res.hasValue() ? this.res.value() : undefined),
    computation: (value, previous) => value ?? previous?.value,
  });

  readonly rows = computed(() => this.page()?.content ?? []);
  readonly total = computed(() => this.page()?.totalElements ?? 0);
  readonly loading = this.res.isLoading;

  constructor() {
    effect(() => {
      if (this.res.error()) {
        this.snackBar.open('Could not load reservations', 'OK', { duration: 4000 });
      }
    });
  }

  isOverdue(r: SlotReservation): boolean {
    return r.status === 'RESERVED' && isPast(r.expiresAt);
  }

  onPage(e: PageEvent) {
    this.pageIndex.set(e.pageIndex);
    this.pageSize.set(e.pageSize);
  }

  onSort(s: Sort) {
    this.sortBy.set(s.active);
    this.sortDir.set(s.direction || 'desc');
    this.pageIndex.set(0);
  }

  clearFilters() {
    this.filters.reset({ status: null, from: '', to: '' });
  }
}
