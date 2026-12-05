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
import { ActivatedRoute } from '@angular/router';
import { debounceTime, map, tap } from 'rxjs';
import { PagedResult } from '../inventory/inventory.model';
import { PaymentDetails } from './payment-details';
import {
  ACTION_ICONS,
  ACTION_LABELS,
  AdminPaymentSummary,
  PAYMENT_STATUSES,
  PaymentAction,
  PaymentQuery,
  PaymentStatus,
  STATUS_GROUPS,
  STATUS_LABELS,
  confirmText,
} from './models';
import { PaymentsService } from './service';
import { TypedCellDef } from '../inventory/directives/TypedCellDef';

const REFRESH_MS = 30_000;

@Component({
  selector: 'app-payments-list',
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
  ],
  template: `
    <div class="header">
      <h1>Payments</h1>
      <button mat-stroked-button (click)="res.reload()">
        <mat-icon>refresh</mat-icon>
        Refresh
      </button>
    </div>
    <p class="intro">
      Refreshes automatically every 30 seconds. Capture and refund are confirmed by PayPal a few
      seconds after you request them.
    </p>

    <form [formGroup]="filters" class="filters">
      <mat-form-field appearance="outline">
        <mat-label>Search payment, order or PayPal ID</mat-label>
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
          <th mat-header-cell *matHeaderCellDef mat-sort-header>Created</th>
          <td mat-cell *matCellDef="let p">{{ p.createdAt | date: 'medium' }}</td>
        </ng-container>

        <ng-container matColumnDef="payment">
          <th mat-header-cell *matHeaderCellDef>Payment</th>
          <td mat-cell *matCellDef="let p" [title]="p.id">#{{ p.id.slice(0, 8) }}</td>
        </ng-container>

        <ng-container matColumnDef="order">
          <th mat-header-cell *matHeaderCellDef>Order</th>
          <td mat-cell *matCellDef="let p" [title]="p.orderId">#{{ p.orderId.slice(0, 8) }}</td>
        </ng-container>

        <ng-container matColumnDef="amount">
          <th mat-header-cell *matHeaderCellDef mat-sort-header>Amount</th>
          <td mat-cell *matCellDef="let p" class="strong">{{ p.amount | number: '1.2-2' }}</td>
        </ng-container>

        <ng-container matColumnDef="status">
          <th mat-header-cell *matHeaderCellDef>Status</th>
          <td mat-cell *matCellDef="let p; dataSource: rows()">
            <span class="chip chip-{{ statusGroups[p.status] }}">{{ statusLabels[p.status] }}</span>
          </td>
        </ng-container>

        <ng-container matColumnDef="actions">
          <th mat-header-cell *matHeaderCellDef></th>
          <td mat-cell *matCellDef="let p; dataSource: rows()" class="actions">
            <div class="flex items-center">
              <button
                mat-icon-button
                aria-label="View details"
                title="View details"
                (click)="openDetails(p)"
              >
                <mat-icon>visibility</mat-icon>
              </button>
              @for (a of p.actions; track a) {
                <button
                  mat-icon-button
                  [attr.aria-label]="actionLabels[a]"
                  [title]="actionLabels[a]"
                  [disabled]="activeId() === p.id"
                  (click)="perform(p, a)"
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
              No payments found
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
      width: 230px;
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
    .chip-waiting {
      color: #1976d2;
    }
    .chip-progress {
      color: #ed6c02;
    }
    .chip-good {
      color: #2e7d32;
    }
    .chip-closed {
      color: #757575;
    }
  `,
})
export class PaymentsList {
  private readonly service = inject(PaymentsService);
  private readonly dialog = inject(MatDialog);
  private readonly snackBar = inject(MatSnackBar);
  private readonly destroyRef = inject(DestroyRef);
  private readonly route = inject(ActivatedRoute);

  readonly columns = ['createdAt', 'payment', 'order', 'amount', 'status', 'actions'];
  readonly statuses = PAYMENT_STATUSES;
  readonly statusLabels = STATUS_LABELS;
  readonly statusGroups = STATUS_GROUPS;
  readonly actionLabels = ACTION_LABELS;
  readonly actionIcons = ACTION_ICONS;

  readonly filters = new FormGroup({
    q: new FormControl(this.route.snapshot.queryParamMap.get('q') ?? '', { nonNullable: true }),
    status: new FormControl<PaymentStatus | null>(null),
    from: new FormControl('', { nonNullable: true }),
    to: new FormControl('', { nonNullable: true }),
  });

  readonly pageIndex = signal(0);
  readonly pageSize = signal(10);
  private readonly sortBy = signal('createdAt');
  private readonly sortDir = signal<'asc' | 'desc'>('desc');
  readonly activeId = signal<string | null>(null);

  private readonly filterValues = toSignal(
    this.filters.valueChanges.pipe(
      debounceTime(300),
      tap(() => this.pageIndex.set(0)),
      map(() => this.filters.getRawValue()),
    ),
    { initialValue: this.filters.getRawValue() },
  );

  private readonly query = computed<PaymentQuery>(() => {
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
    stream: ({ params }) => this.service.list(params),
  });

  // Keep showing the last loaded page while the next one (or a refresh) loads
  private readonly page = linkedSignal<
    PagedResult<AdminPaymentSummary> | undefined,
    PagedResult<AdminPaymentSummary> | undefined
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
        this.snackBar.open('Could not load payments', 'OK', { duration: 4000 });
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
    this.filters.reset({ q: '', status: null, from: '', to: '' });
  }

  openDetails(payment: AdminPaymentSummary) {
    this.dialog
      .open(PaymentDetails, { width: '680px', data: { id: payment.id } })
      .afterClosed()
      .subscribe((action?: PaymentAction) => {
        if (action) this.perform(payment, action);
      });
  }

  perform(payment: AdminPaymentSummary, action: PaymentAction) {
    if (!confirm(confirmText(action, payment.amount))) return;

    this.activeId.set(payment.id);
    this.service.act(payment.id, action).subscribe({
      next: () => {
        this.activeId.set(null);
        this.snackBar.open('Request sent. PayPal will confirm shortly.', 'OK', { duration: 4000 });
        this.res.reload();
      },
      error: (err: HttpErrorResponse) => {
        this.activeId.set(null);
        this.snackBar.open(err.error?.message ?? 'Could not complete the action', 'OK', {
          duration: 4000,
        });
        this.res.reload(); // the status may have changed in the meantime
      },
    });
  }
}
