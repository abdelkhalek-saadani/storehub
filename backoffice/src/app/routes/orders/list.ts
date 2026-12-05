import { HttpErrorResponse } from '@angular/common/http';
import { DatePipe, DecimalPipe } from '@angular/common';
import {
  Component,
  DestroyRef,
  computed,
  effect,
  inject,
  linkedSignal,
  signal,
} from '@angular/core';
import { rxResource, toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSelectModule } from '@angular/material/select';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatSortModule, Sort } from '@angular/material/sort';
import { MatTableModule } from '@angular/material/table';
import { debounceTime, map, tap } from 'rxjs';
import { PagedResult } from '../inventory/inventory.model';
import { OrderDetails } from './order-details';
import {
  ACTION_CONFIRM,
  ACTION_ICONS,
  ACTION_LABELS,
  AdminOrderSummary,
  ORDER_STATUSES,
  OrderAction,
  OrderQuery,
  OrderStatus,
  STATUS_GROUPS,
  STATUS_LABELS,
} from './models';
import { OrdersService } from './service';
import { TypedCellDef } from '../inventory/directives/TypedCellDef';
import { CopyText } from './copy-text/copy-text';

const REFRESH_MS = 30_000;

@Component({
  selector: 'app-orders-list',
  imports: [
    DatePipe,
    DecimalPipe,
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
    TypedCellDef,
    CopyText,
  ],
  template: `
    <div class="header">
      <h1>Orders</h1>
      <button mat-stroked-button (click)="res.reload()">
        <mat-icon>refresh</mat-icon>
        Refresh
      </button>
    </div>
    <p class="intro">Refreshes automatically every 30 seconds.</p>

    <form [formGroup]="filters" class="filters">
      <mat-form-field appearance="outline">
        <mat-label>Search order ID or email</mat-label>
        <input matInput formControlName="q" />
        <mat-icon matSuffix>search</mat-icon>
      </mat-form-field>

      <mat-form-field appearance="outline">
        <mat-label>Status</mat-label>
        <mat-select formControlName="status">
          <mat-option [value]="null">All statuses</mat-option>
          @for (s of statuses; track s) {
            <mat-option [value]="s">{{ statusLabels[s] }}</mat-option>
          }
        </mat-select>
      </mat-form-field>

      <mat-form-field appearance="outline" floatLabel="always">
        <mat-label>From</mat-label>
        <input matInput type="date" formControlName="from" />
      </mat-form-field>

      <mat-form-field appearance="outline" floatLabel="always">
        <mat-label>To</mat-label>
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
          <th mat-header-cell *matHeaderCellDef mat-sort-header>Placed</th>
          <td mat-cell *matCellDef="let o">{{ o.createdAt | date: 'medium' }}</td>
        </ng-container>

        <ng-container matColumnDef="order">
          <th mat-header-cell *matHeaderCellDef>Order</th>
          <td mat-cell *matCellDef="let o" [title]="o.id">
            <app-copy-text [text]="o.id" />
          </td>
        </ng-container>

        <ng-container matColumnDef="customer">
          <th mat-header-cell *matHeaderCellDef>Customer</th>
          <td mat-cell *matCellDef="let o">
            {{ o.email || '—' }}
            @if (o.guest) {
              <span class="chip chip-guest">Guest</span>
            }
          </td>
        </ng-container>

        <ng-container matColumnDef="finalTotal">
          <th mat-header-cell *matHeaderCellDef mat-sort-header>Total</th>
          <td mat-cell *matCellDef="let o" class="strong">{{ o.finalTotal | number: '1.2-2' }}</td>
        </ng-container>

        <ng-container matColumnDef="status">
          <th mat-header-cell *matHeaderCellDef>Status</th>
          <td mat-cell *matCellDef="let o; dataSource: rows()">
            <span class="chip chip-{{ statusGroups[o.status] }}">{{ statusLabels[o.status] }}</span>
          </td>
        </ng-container>

        <ng-container matColumnDef="actions">
          <th mat-header-cell *matHeaderCellDef></th>
          <td mat-cell *matCellDef="let o; dataSource: rows()" class="actions">
            <div class="flex items-center">
              <button
                mat-icon-button
                aria-label="View details"
                title="View details"
                (click)="openDetails(o)"
              >
                <mat-icon>visibility</mat-icon>
              </button>
              @for (a of o.actions; track a) {
                <button
                  mat-icon-button
                  [attr.aria-label]="actionLabels[a]"
                  [title]="actionLabels[a]"
                  [disabled]="busyId() === o.id"
                  (click)="perform(o.id, a)"
                >
                  <mat-icon>{{ actionIcons[a] }}</mat-icon>
                </button>
              }
            </div>
          </td>
        </ng-container>

        <tr mat-header-row *matHeaderRowDef="columns"></tr>
        <tr mat-row *matRowDef="let row; columns: columns"></tr>

        <tr *matNoDataRow>
          <td class="empty" [attr.colspan]="columns.length">
            @if (!loading()) {
              No orders found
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
      width: 210px;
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
    .chip-guest {
      margin-left: 6px;
      color: #757575;
    }
    .chip-pending {
      color: #1976d2;
    }
    .chip-paid {
      color: #2e7d32;
    }
    .chip-shipped {
      color: #ed6c02;
    }
    .chip-done {
      color: #2e7d32;
    }
    .chip-issue {
      color: #757575;
    }
  `,
})
export class OrdersList {
  private readonly service = inject(OrdersService);
  private readonly dialog = inject(MatDialog);
  private readonly snackBar = inject(MatSnackBar);
  private readonly destroyRef = inject(DestroyRef);

  readonly columns = ['createdAt', 'order', 'customer', 'finalTotal', 'status', 'actions'];
  readonly statuses = ORDER_STATUSES;
  readonly statusLabels = STATUS_LABELS;
  readonly statusGroups = STATUS_GROUPS;
  readonly actionLabels = ACTION_LABELS;
  readonly actionIcons = ACTION_ICONS;

  readonly filters = new FormGroup({
    status: new FormControl<OrderStatus | null>(null),
    from: new FormControl('', { nonNullable: true }),
    to: new FormControl('', { nonNullable: true }),
    q: new FormControl('', { nonNullable: true }),
  });

  readonly pageIndex = signal(0);
  readonly pageSize = signal(10);
  private readonly sortBy = signal('createdAt');
  private readonly sortDir = signal<'asc' | 'desc'>('desc');
  readonly busyId = signal<string | null>(null);

  private readonly filterValues = toSignal(
    this.filters.valueChanges.pipe(
      debounceTime(300),
      tap(() => this.pageIndex.set(0)),
      map(() => this.filters.getRawValue()),
    ),
    { initialValue: this.filters.getRawValue() },
  );

  private readonly query = computed<OrderQuery>(() => {
    const f = this.filterValues();
    return {
      page: this.pageIndex(),
      size: this.pageSize(),
      sortBy: this.sortBy(),
      sortDir: this.sortDir(),
      status: f.status ?? undefined,
      from: f.from || undefined,
      to: f.to || undefined,
      q: f.q.trim() || undefined,
    };
  });

  readonly res = rxResource({
    params: () => this.query(),
    stream: ({ params }) => this.service.list(params).pipe(tap((list) => console.log(list))),
  });

  // Keep showing the last loaded page while the next one (or a refresh) loads
  private readonly page = linkedSignal<
    PagedResult<AdminOrderSummary> | undefined,
    PagedResult<AdminOrderSummary> | undefined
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
        this.snackBar.open('Could not load orders', 'OK', { duration: 4000 });
      }
    });

    // Auto-refresh, skipped while the tab is hidden or a request is already running
    const timer = setInterval(() => {
      if (!document.hidden && !this.res.isLoading()) this.res.reload();
    }, REFRESH_MS);
    this.destroyRef.onDestroy(() => clearInterval(timer));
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
    this.filters.reset({ status: null, from: '', to: '', q: '' });
  }

  openDetails(order: AdminOrderSummary) {
    this.dialog
      .open(OrderDetails, { width: '680px', data: { id: order.id } })
      .afterClosed()
      .subscribe((action?: OrderAction) => {
        if (action) this.perform(order.id, action);
      });
  }

  perform(id: string, action: OrderAction) {
    if (!confirm(ACTION_CONFIRM[action])) return;

    this.busyId.set(id);
    this.service.act(id, action).subscribe({
      next: () => {
        this.busyId.set(null);
        this.snackBar.open('Order updated', 'OK', { duration: 3000 });
        this.res.reload();
      },
      error: (err: HttpErrorResponse) => {
        this.busyId.set(null);
        this.snackBar.open(err.error?.message ?? 'Could not update the order', 'OK', {
          duration: 4000,
        });
        this.res.reload(); // the status may have changed in the meantime
      },
    });
  }
}
