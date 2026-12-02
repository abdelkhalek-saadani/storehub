import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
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
import { ActivatedRoute } from '@angular/router';
import { debounceTime, map, tap } from 'rxjs';
import { PagedResult } from '../inventory/inventory.model';
import { ProductsService } from '../products/products.service';
import {
  ReservationQuery,
  STATUS_LABELS,
  STATUS_OPTIONS,
  StatusFilter,
  StockReservation,
  UUID_PATTERN,
  isOverdue,
} from './models';
import { StockReservationsService } from './service';
import { TypedCellDef } from '../inventory/directives/TypedCellDef';

@Component({
  selector: 'app-stock-reservations-list',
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
    TypedCellDef,
  ],
  template: `
    <div class="header">
      <h1>Stock reservations</h1>
    </div>
    <p class="intro">
      Units held for customers during checkout. A hold is resolved automatically when the payment
      succeeds, fails or times out. A hold past its expiry that is still active can be released.
    </p>

    <form [formGroup]="filters" class="filters">
      <mat-form-field appearance="outline">
        <mat-label>Product</mat-label>
        <mat-select formControlName="productId">
          <mat-option [value]="null">All products</mat-option>
          @for (p of products(); track p.id) {
            <mat-option [value]="p.id">{{ p.name }}</mat-option>
          }
        </mat-select>
      </mat-form-field>

      <mat-form-field appearance="outline">
        <mat-label>Status</mat-label>
        <mat-select formControlName="status">
          <mat-option [value]="null">All</mat-option>
          @for (o of statusOptions; track o.value) {
            <mat-option [value]="o.value">{{ o.label }}</mat-option>
          }
        </mat-select>
      </mat-form-field>

      <mat-form-field appearance="outline">
        <mat-label>Order ID</mat-label>
        <input matInput formControlName="orderId" placeholder="Full order ID" />
        @if (orderIdInvalid()) {
          <mat-hint>Enter the full order ID</mat-hint>
        }
      </mat-form-field>

      <mat-form-field appearance="outline" floatLabel="always">
        <mat-label>Created from</mat-label>
        <input matInput type="date" formControlName="from" />
      </mat-form-field>

      <mat-form-field appearance="outline" floatLabel="always">
        <mat-label>Created to</mat-label>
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
        matSortActive="createdAt"
        matSortDirection="desc"
        matSortDisableClear
        (matSortChange)="onSort($event)"
      >
        <ng-container matColumnDef="createdAt">
          <th mat-header-cell *matHeaderCellDef mat-sort-header>Created</th>
          <td mat-cell *matCellDef="let r">{{ r.createdAt | date: 'medium' }}</td>
        </ng-container>

        <ng-container matColumnDef="product">
          <th mat-header-cell *matHeaderCellDef>Product</th>
          <td mat-cell *matCellDef="let r">{{ productName(r.productId) }}</td>
        </ng-container>

        <ng-container matColumnDef="quantity">
          <th mat-header-cell *matHeaderCellDef mat-sort-header>Units</th>
          <td mat-cell *matCellDef="let r" class="strong">{{ r.quantity }}</td>
        </ng-container>

        <ng-container matColumnDef="status">
          <th mat-header-cell *matHeaderCellDef mat-sort-header>Status</th>
          <td mat-cell *matCellDef="let r; dataSource: rows()">
            <span class="chip chip-{{ r.status }}">{{ statusLabels[r.status] }}</span>
            @if (isOverdue(r)) {
              <span class="chip chip-OVERDUE" title="The hold expired but was never resolved">
                Hold expired
              </span>
            }
          </td>
        </ng-container>

        <ng-container matColumnDef="expiresAt">
          <th mat-header-cell *matHeaderCellDef mat-sort-header>Hold expires</th>
          <td mat-cell *matCellDef="let r">{{ r.expiresAt | date: 'medium' }}</td>
        </ng-container>

        <ng-container matColumnDef="resolvedAt">
          <th mat-header-cell *matHeaderCellDef>Resolved</th>
          <td mat-cell *matCellDef="let r">
            @if (r.resolvedAt) {
              {{ r.resolvedAt | date: 'medium' }}
            } @else {
              —
            }
          </td>
        </ng-container>

        <ng-container matColumnDef="order">
          <th mat-header-cell *matHeaderCellDef>Order</th>
          <td mat-cell *matCellDef="let r" [title]="r.orderId ?? ''">
            {{ r.orderId ? r.orderId.slice(0, 8) : '—' }}
          </td>
        </ng-container>

        <ng-container matColumnDef="actions">
          <th mat-header-cell *matHeaderCellDef></th>
          <td mat-cell *matCellDef="let r" class="actions">
            @if (isOverdue(r)) {
              <button mat-stroked-button [disabled]="releasingId() === r.id" (click)="release(r)">
                {{ releasingId() === r.id ? 'Releasing…' : 'Release' }}
              </button>
            }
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
    }
    .header {
      display: flex;
      align-items: center;
      justify-content: space-between;
    }
    h1 {
      margin: 0;
    }
    .intro {
      margin: 4px 0 16px;
      opacity: 0.7;
    }
    .filters {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 12px;
    }
    .filters mat-form-field {
      width: 200px;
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
      white-space: nowrap;
      background: color-mix(in srgb, currentColor 12%, transparent);
    }
    .chip + .chip {
      margin-left: 6px;
    }
    .chip-ACTIVE {
      color: #1976d2;
    }
    .chip-CONFIRMED {
      color: #2e7d32;
    }
    .chip-RELEASED {
      color: #757575;
    }
    .chip-EXPIRED {
      color: #757575;
    }
    .chip-OVERDUE {
      color: #ed6c02;
    }
  `,
})
export class StockReservationsList {
  private readonly service = inject(StockReservationsService);
  private readonly productsService = inject(ProductsService);
  private readonly snackBar = inject(MatSnackBar);
  private readonly route = inject(ActivatedRoute);

  readonly columns = [
    'createdAt',
    'product',
    'quantity',
    'status',
    'expiresAt',
    'resolvedAt',
    'order',
    'actions',
  ];
  readonly statusOptions = STATUS_OPTIONS;
  readonly statusLabels = STATUS_LABELS;
  readonly isOverdue = isOverdue;

  readonly filters = new FormGroup({
    productId: new FormControl<string | null>(this.route.snapshot.queryParamMap.get('productId')),
    status: new FormControl<StatusFilter | null>(null),
    orderId: new FormControl('', { nonNullable: true }),
    from: new FormControl('', { nonNullable: true }), // yyyy-MM-dd
    to: new FormControl('', { nonNullable: true }),
  });

  readonly pageIndex = signal(0);
  readonly pageSize = signal(10);
  private readonly sortBy = signal('createdAt');
  private readonly sortDir = signal<'asc' | 'desc'>('desc');
  readonly releasingId = signal<string | null>(null);

  private readonly filterValues = toSignal(
    this.filters.valueChanges.pipe(
      debounceTime(300),
      tap(() => this.pageIndex.set(0)),
      map(() => this.filters.getRawValue()),
    ),
    { initialValue: this.filters.getRawValue() },
  );

  readonly orderIdInvalid = computed(() => {
    const value = this.filterValues().orderId.trim();
    return value !== '' && !UUID_PATTERN.test(value);
  });

  // undefined while the order ID text is not a valid ID, which keeps the resource idle
  private readonly query = computed<ReservationQuery | undefined>(() => {
    if (this.orderIdInvalid()) return undefined;
    const f = this.filterValues();
    const s = f.status;
    const orderId = f.orderId.trim();
    return {
      page: this.pageIndex(),
      size: this.pageSize(),
      sortBy: this.sortBy(),
      sortDir: this.sortDir(),
      productId: f.productId ?? undefined,
      status: s === 'OVERDUE' ? 'ACTIVE' : (s ?? undefined),
      overdue: s === 'OVERDUE' ? true : undefined,
      orderId: orderId || undefined,
      from: f.from ? new Date(`${f.from}T00:00:00`).toISOString() : undefined,
      to: f.to ? this.startOfNextDay(f.to) : undefined,
    };
  });

  private readonly res = rxResource({
    params: () => this.query(),
    stream: ({ params }) => this.service.list(params),
  });

  // Keep showing the last loaded page while the next one loads
  private readonly page = linkedSignal<
    PagedResult<StockReservation> | undefined,
    PagedResult<StockReservation> | undefined
  >({
    source: () => (this.res.hasValue() ? this.res.value() : undefined),
    computation: (value, previous) => value ?? previous?.value,
  });

  readonly rows = computed(() => this.page()?.content ?? []);
  readonly total = computed(() => this.page()?.totalElements ?? 0);
  readonly loading = this.res.isLoading;

  private readonly productsRes = rxResource({ stream: () => this.productsService.list() });
  readonly products = computed(() => (this.productsRes.hasValue() ? this.productsRes.value() : []));
  private readonly productsById = computed(() => new Map(this.products().map((p) => [p.id, p])));

  constructor() {
    effect(() => {
      if (this.res.error()) {
        this.snackBar.open('Could not load reservations', 'OK', { duration: 4000 });
      }
    });
  }

  productName(id: string): string {
    return this.productsById().get(id)?.name ?? id;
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
    this.filters.reset({ productId: null, status: null, orderId: '', from: '', to: '' });
  }

  release(r: StockReservation) {
    const message =
      `Release this hold? ${r.quantity} unit(s) of "${this.productName(r.productId)}" go back to ` +
      `available stock. Only do this if the customer's checkout was abandoned.`;
    if (!confirm(message)) return;

    this.releasingId.set(r.id);
    this.service.release(r.id).subscribe({
      next: () => {
        this.releasingId.set(null);
        this.snackBar.open('Hold released', 'OK', { duration: 3000 });
        this.res.reload();
      },
      error: (err: HttpErrorResponse) => {
        this.releasingId.set(null);
        this.snackBar.open(err.error?.message ?? 'Could not release the reservation', 'OK', {
          duration: 4000,
        });
        this.res.reload(); // because reservation may have been resolved in the meantime
      },
    });
  }

  // "To" is inclusive in the UI, so send the start of the following day (exclusive on the API)
  private startOfNextDay(date: string): string {
    const d = new Date(`${date}T00:00:00`);
    d.setDate(d.getDate() + 1);
    return d.toISOString();
  }
}
