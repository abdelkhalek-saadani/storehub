import { DatePipe } from '@angular/common';
import { AfterViewInit, Component, computed, effect, inject, viewChild } from '@angular/core';
import { rxResource, toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatPaginator, MatPaginatorModule } from '@angular/material/paginator';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSelectModule } from '@angular/material/select';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatSort, MatSortModule } from '@angular/material/sort';
import { MatTableDataSource, MatTableModule } from '@angular/material/table';
import { debounceTime, map } from 'rxjs';
import { SlotOverrideForm } from './slot-override-form';
import {
  DeliverySlot,
  SLOT_STATUSES,
  SLOT_STATUS_LABELS,
  SlotStatus,
  addDays,
  daysBetween,
  isPast,
  localDate,
  timeOf,
} from './models';
import { SlotsService } from './service';
import {TypedCellDef} from '../inventory/directives/TypedCellDef';

@Component({
  selector: 'app-slots-list',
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
    MatIconModule,
    MatDialogModule,
    MatProgressBarModule,
    TypedCellDef
  ],
  template: `
    <form [formGroup]="filters" class="filters">
      <mat-form-field appearance="outline" floatLabel="always">
        <mat-label>From</mat-label>
        <input matInput type="date" formControlName="from" />
      </mat-form-field>

      <mat-form-field appearance="outline" floatLabel="always">
        <mat-label>To</mat-label>
        <input matInput type="date" formControlName="to" />
      </mat-form-field>

      <mat-form-field appearance="outline">
        <mat-label>Status</mat-label>
        <mat-select formControlName="status">
          <mat-option value="all">All</mat-option>
          @for (s of statuses; track s) {
            <mat-option [value]="s">{{ statusLabels[s] }}</mat-option>
          }
        </mat-select>
      </mat-form-field>

      <button mat-button type="button" (click)="resetFilters()">Reset</button>
    </form>

    @if (rangeError()) {
      <p class="error">{{ rangeError() }}</p>
    }

    @if (loading()) {
      <mat-progress-bar mode="indeterminate" />
    }

    <div class="table-wrap">
      <table
        mat-table
        [dataSource]="dataSource"
        matSort
        matSortActive="slotDate"
        matSortDirection="asc"
        matSortDisableClear
      >
        <ng-container matColumnDef="slotDate">
          <th mat-header-cell *matHeaderCellDef mat-sort-header>Date</th>
          <td mat-cell *matCellDef="let s">{{ s.slotDate | date: 'EEE, d MMM y' }}</td>
        </ng-container>

        <ng-container matColumnDef="time">
          <th mat-header-cell *matHeaderCellDef>Time</th>
          <td mat-cell *matCellDef="let s">{{ timeOf(s.startTime) }} – {{ timeOf(s.endTime) }}</td>
        </ng-container>

        <ng-container matColumnDef="capacity">
          <th mat-header-cell *matHeaderCellDef mat-sort-header>Booked</th>
          <td mat-cell *matCellDef="let s" class="strong">{{ s.bookedCount }} / {{ s.maxCapacity }}</td>
        </ng-container>

        <ng-container matColumnDef="status">
          <th mat-header-cell *matHeaderCellDef mat-sort-header>Status</th>
          <td mat-cell *matCellDef="let s; dataSource: dataSource">
            <span class="chip chip-{{ s.status }}">{{ statusLabels[s.status] }}</span>
          </td>
        </ng-container>

        <ng-container matColumnDef="edited">
          <th mat-header-cell *matHeaderCellDef></th>
          <td mat-cell *matCellDef="let s">
            @if (s.manualOverride) {
              <mat-icon title="Edited manually: schedule changes won't touch this slot">edit_note</mat-icon>
            }
          </td>
        </ng-container>

        <ng-container matColumnDef="actions">
          <th mat-header-cell *matHeaderCellDef></th>
          <td mat-cell *matCellDef="let s" class="actions">
            @if (canEdit(s)) {
              <button mat-icon-button aria-label="Edit slot" (click)="openOverride(s)">
                <mat-icon>edit</mat-icon>
              </button>
            }
          </td>
        </ng-container>

        <tr mat-header-row *matHeaderRowDef="columns"></tr>
        <tr mat-row *matRowDef="let row; columns: columns"></tr>

        <tr *matNoDataRow>
          <td class="empty" [attr.colspan]="columns.length">
            @if (!loading()) {
              No slots found in this period
            }
          </td>
        </tr>
      </table>
    </div>

    <mat-paginator [pageSize]="25" [pageSizeOptions]="[10, 25, 50]" showFirstLastButtons />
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
    .error {
      color: #d32f2f;
      margin: 0 0 8px;
    }
    .table-wrap {
      overflow-x: auto;
    }
    table {
      width: 100%;
    }
    .strong {
      font-weight: 600;
    }
    .actions {
      text-align: right;
      white-space: nowrap;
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
    .chip-OPEN {
      color: #2e7d32;
    }
    .chip-FULL {
      color: #ed6c02;
    }
    .chip-CLOSED {
      color: #757575;
    }
    .chip-CANCELLED {
      color: #d32f2f;
    }
  `,
})
export class SlotsList implements AfterViewInit {
  private readonly slots = inject(SlotsService);
  private readonly dialog = inject(MatDialog);
  private readonly snackBar = inject(MatSnackBar);

  readonly columns = ['slotDate', 'time', 'capacity', 'status', 'edited', 'actions'];
  readonly statuses = SLOT_STATUSES;
  readonly statusLabels = SLOT_STATUS_LABELS;
  readonly timeOf = timeOf;
  readonly dataSource = new MatTableDataSource<DeliverySlot>([]);

  private readonly paginator = viewChild.required(MatPaginator);
  private readonly sort = viewChild.required(MatSort);

  readonly filters = new FormGroup({
    from: new FormControl(localDate(), { nonNullable: true }),
    to: new FormControl(addDays(localDate(), 7), { nonNullable: true }),
    status: new FormControl<SlotStatus | 'all'>('all', { nonNullable: true }),
  });

  private readonly values = toSignal(
    this.filters.valueChanges.pipe(
      debounceTime(300),
      map(() => this.filters.getRawValue()),
    ),
    { initialValue: this.filters.getRawValue() },
  );

  readonly rangeError = computed(() => {
    const { from, to } = this.values();
    if (!from || !to) return 'Choose both dates';
    if (from > to) return 'The start date must not be after the end date';
    if (daysBetween(from, to) > 62) return 'Choose a range of up to 62 days';
    return null;
  });

  // Only the date range goes to the server. When it is invalid the resource stays idle.
  private readonly res = rxResource({
    params: () => {
      if (this.rangeError()) return undefined;
      const { from, to } = this.values();
      return { from, to };
    },
    stream: ({ params }) => this.slots.listSlots(params.from, params.to),
  });

  readonly loading = this.res.isLoading;

  constructor() {
    this.dataSource.filterPredicate = (row, status) => status === 'all' || row.status === status;
    this.dataSource.sortingDataAccessor = (row, column) => {
      switch (column) {
        case 'slotDate':
          return row.startTime;
        case 'capacity':
          return row.bookedCount;
        case 'status':
          return row.status;
        default:
          return '';
      }
    };

    effect(() => {
      this.dataSource.data = this.res.hasValue() ? this.res.value() : [];
    });
    effect(() => {
      this.dataSource.filter = this.values().status;
    });
    effect(() => {
      if (this.res.error()) {
        this.snackBar.open('Could not load slots', 'OK', { duration: 4000 });
      }
    });
  }

  ngAfterViewInit() {
    this.dataSource.paginator = this.paginator();
    this.dataSource.sort = this.sort();
  }

  canEdit(slot: DeliverySlot): boolean {
    return !isPast(slot.endTime);
  }

  resetFilters() {
    this.filters.reset({ from: localDate(), to: addDays(localDate(), 7), status: 'all' });
  }

  openOverride(slot: DeliverySlot) {
    this.dialog
      .open(SlotOverrideForm, { width: '440px', disableClose: true, data: slot })
      .afterClosed()
      .subscribe(saved => {
        if (!saved) return;
        this.snackBar.open('Slot updated', 'OK', { duration: 3000 });
        this.res.reload();
      });
  }
}
