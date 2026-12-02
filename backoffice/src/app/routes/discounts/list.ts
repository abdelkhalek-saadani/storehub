import { HttpErrorResponse } from '@angular/common/http';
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
import { ProductsService } from '../products/products.service';
import { DiscountForm } from './form';
import {
  DISCOUNT_STATUS_LABELS,
  DISCOUNT_TYPES,
  DISCOUNT_TYPE_LABELS,
  Discount,
  DiscountStatus,
  DiscountType,
  describeRule,
  statusOf,
} from './models';
import { DiscountsService } from './services';
import { TypedCellDef } from '../inventory/directives/TypedCellDef';

interface DiscountRow extends Discount {
  status: DiscountStatus;
  offer: string;
  productNames: string[];
  searchText: string;
}

const STATUS_ORDER: Record<DiscountStatus, number> = { active: 0, scheduled: 1, expired: 2 };

interface Criteria {
  q: string;
  type: DiscountType | 'all';
  status: DiscountStatus | 'all';
}

function matches(row: DiscountRow, c: Criteria): boolean {
  const q = c.q.trim().toLowerCase();
  if (q && !row.searchText.includes(q)) return false;
  if (c.type !== 'all' && row.type !== c.type) return false;
  if (c.status !== 'all' && row.status !== c.status) return false;
  return true;
}

@Component({
  selector: 'app-discounts-list',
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
    TypedCellDef,
  ],
  template: `
    <div class="header">
      <h1>Discounts</h1>
      <button mat-flat-button [disabled]="productsLoading()" (click)="openForm()">
        <mat-icon>add</mat-icon>
        New discount
      </button>
    </div>

    <form [formGroup]="filters" class="filters mb-4">
      <mat-form-field appearance="outline" class="flex flex-row items-center">
        <mat-label>Search product or offer</mat-label>
        <input matInput formControlName="q" />
        <mat-icon matSuffix>search</mat-icon>
      </mat-form-field>

      <mat-form-field appearance="outline" class="flex flex-row items-center">
        <mat-label>Type</mat-label>
        <mat-select formControlName="type">
          <mat-option value="all">All types</mat-option>
          @for (t of types; track t) {
            <mat-option [value]="t">{{ typeLabels[t] }}</mat-option>
          }
        </mat-select>
      </mat-form-field>

      <mat-form-field appearance="outline" class="flex flex-row items-center">
        <mat-label>Status</mat-label>
        <mat-select formControlName="status">
          <mat-option value="all">All</mat-option>
          <mat-option value="active">Active</mat-option>
          <mat-option value="scheduled">Scheduled</mat-option>
          <mat-option value="expired">Expired</mat-option>
        </mat-select>
      </mat-form-field>

      <button mat-button type="button" (click)="clearFilters()">Clear</button>
    </form>

    @if (loading()) {
      <mat-progress-bar mode="indeterminate" />
    }

    <div class="table-wrap">
      <table
        mat-table
        [dataSource]="dataSource"
        matSort
        matSortActive="startsAt"
        matSortDirection="desc"
        matSortDisableClear
      >
        <ng-container matColumnDef="name">
          <th mat-header-cell *matHeaderCellDef mat-sort-header>Name</th>
          <td mat-cell *matCellDef="let d" class="strong">{{ d.name }}</td>
        </ng-container>

        <ng-container matColumnDef="products">
          <th mat-header-cell *matHeaderCellDef>Products</th>
          <td mat-cell *matCellDef="let d" [title]="d.productNames.join(', ')">
            {{ productsLabel(d) }}
          </td>
        </ng-container>

        <ng-container matColumnDef="type">
          <th mat-header-cell *matHeaderCellDef mat-sort-header>Type</th>
          <td mat-cell *matCellDef="let d; dataSource: dataSource">{{ typeLabels[d.type] }}</td>
        </ng-container>

        <ng-container matColumnDef="offer">
          <th mat-header-cell *matHeaderCellDef>Offer</th>
          <td mat-cell *matCellDef="let d" class="strong">{{ d.offer }}</td>
        </ng-container>

        <ng-container matColumnDef="startsAt">
          <th mat-header-cell *matHeaderCellDef mat-sort-header>Starts</th>
          <td mat-cell *matCellDef="let d">{{ d.startsAt | date: 'medium' }}</td>
        </ng-container>

        <ng-container matColumnDef="endsAt">
          <th mat-header-cell *matHeaderCellDef mat-sort-header>Ends</th>
          <td mat-cell *matCellDef="let d">{{ d.endsAt | date: 'medium' }}</td>
        </ng-container>

        <ng-container matColumnDef="status">
          <th mat-header-cell *matHeaderCellDef mat-sort-header>Status</th>
          <td mat-cell *matCellDef="let d; dataSource: dataSource">
            <span class="chip chip-{{ d.status }}">{{ statusLabels[d.status] }}</span>
          </td>
        </ng-container>

        <ng-container matColumnDef="actions">
          <th mat-header-cell *matHeaderCellDef></th>
          <td mat-cell *matCellDef="let d" class="actions">
            @if (d.status !== 'expired') {
              <button mat-icon-button aria-label="Edit discount" (click)="openForm(d)">
                <mat-icon>edit</mat-icon>
              </button>
              <button mat-icon-button aria-label="Delete discount" (click)="remove(d)">
                <mat-icon>delete</mat-icon>
              </button>
            }
          </td>
        </ng-container>

        <tr mat-header-row *matHeaderRowDef="columns"></tr>
        <tr mat-row *matRowDef="let row; columns: columns"></tr>

        <tr *matNoDataRow>
          <td class="empty" [attr.colspan]="columns.length">
            @if (!loading()) {
              No discounts found
            }
          </td>
        </tr>
      </table>
    </div>

    <mat-paginator [pageSize]="10" [pageSizeOptions]="[10, 25, 50]" showFirstLastButtons />
  `,
  styles: `
    :host {
      display: block;
    }

    .header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-bottom: 16px;
    }

    h1 {
      margin: 0;
    }

    .filters {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 12px;
    }

    .table-wrap {
      overflow-x: auto;
    }

    table {
      width: 100%;
    }

    .strong {
      font-weight: 600;
      white-space: nowrap;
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

    .chip-active {
      color: #2e7d32;
    }

    .chip-scheduled {
      color: #1976d2;
    }

    .chip-expired {
      color: #757575;
    }
  `,
})
export class DiscountsList implements AfterViewInit {
  private readonly discountsService = inject(DiscountsService);
  private readonly productsService = inject(ProductsService);
  private readonly dialog = inject(MatDialog);
  private readonly snackBar = inject(MatSnackBar);

  readonly columns = [
    'name',
    'products',
    'type',
    'offer',
    'startsAt',
    'endsAt',
    'status',
    'actions',
  ];
  readonly types = DISCOUNT_TYPES;
  readonly typeLabels = DISCOUNT_TYPE_LABELS;
  readonly statusLabels = DISCOUNT_STATUS_LABELS;
  readonly dataSource = new MatTableDataSource<DiscountRow>([]);

  private readonly paginator = viewChild.required(MatPaginator);
  private readonly sort = viewChild.required(MatSort);

  readonly filters = new FormGroup({
    q: new FormControl('', { nonNullable: true }),
    type: new FormControl<DiscountType | 'all'>('all', { nonNullable: true }),
    status: new FormControl<DiscountStatus | 'all'>('all', { nonNullable: true }),
  });

  private readonly criteria = toSignal(
    this.filters.valueChanges.pipe(
      debounceTime(250),
      map(() => this.filters.getRawValue()),
    ),
    { initialValue: this.filters.getRawValue() },
  );

  private readonly discountsRes = rxResource<Discount[], unknown>({
    stream: () => this.discountsService.list(),
  });
  private readonly productsRes = rxResource({ stream: () => this.productsService.list() });

  readonly productsLoading = this.productsRes.isLoading;
  readonly loading = computed(() => this.discountsRes.isLoading() || this.productsRes.isLoading());

  readonly products = computed(() => (this.productsRes.hasValue() ? this.productsRes.value() : []));

  private readonly rows = computed<DiscountRow[]>(() => {
    const discounts = this.discountsRes.hasValue() ? this.discountsRes.value() : [];
    const byId = new Map(this.products().map((p) => [p.id, p]));
    const now = Date.now();
    return discounts.map((d) => {
      const productNames = d.productIds.map((id) => byId.get(id)?.name ?? id);
      const skus = d.productIds.map((id) => byId.get(id)?.sku ?? '');
      const offer = describeRule(d.rule);
      return {
        ...d,
        status: statusOf(d, now),
        offer,
        productNames,
        searchText: [d.name, ...productNames, ...skus, offer].join(' ').toLowerCase(),
      };
    });
  });

  constructor() {
    this.dataSource.filterPredicate = (row, filter) => matches(row, JSON.parse(filter) as Criteria);
    this.dataSource.sortingDataAccessor = (row, column) => {
      switch (column) {
        case 'name':
          return row.name.toLowerCase();
        case 'status':
          return STATUS_ORDER[row.status];
        case 'startsAt':
          return Date.parse(row.startsAt);
        case 'endsAt':
          return Date.parse(row.endsAt);
        case 'type':
          return row.type;
        default:
          return '';
      }
    };

    effect(() => {
      this.dataSource.data = this.rows();
    });
    // Setting .filter also sends the paginator back to the first page
    effect(() => {
      this.dataSource.filter = JSON.stringify(this.criteria());
    });
    effect(() => {
      if (this.discountsRes.error() || this.productsRes.error()) {
        this.snackBar.open('Could not load discounts', 'OK', { duration: 4000 });
      }
    });
  }

  ngAfterViewInit() {
    this.dataSource.paginator = this.paginator();
    this.dataSource.sort = this.sort();
  }

  productsLabel(row: DiscountRow): string {
    const names = row.productNames;
    return names.length <= 2
      ? names.join(', ')
      : `${names.slice(0, 2).join(', ')} +${names.length - 2} more`;
  }

  clearFilters() {
    this.filters.reset({ q: '', type: 'all', status: 'all' });
  }

  openForm(discount?: DiscountRow) {
    this.dialog
      .open(DiscountForm, {
        width: '560px',
        disableClose: true,
        data: { discount: discount ?? null, products: this.products() },
      })
      .afterClosed()
      .subscribe((saved) => {
        if (!saved) return;
        this.snackBar.open(discount ? 'Discount updated' : 'Discount created', 'OK', {
          duration: 3000,
        });
        this.discountsRes.reload();
      });
  }

  remove(discount: DiscountRow) {
    if (!confirm(`Delete "${discount.name}"?`)) return;
    this.discountsService.delete(discount.id).subscribe({
      next: () => {
        this.snackBar.open('Discount deleted', 'OK', { duration: 3000 });
        this.discountsRes.reload();
      },
      error: (err: HttpErrorResponse) =>
        this.snackBar.open(err.error?.message ?? 'Could not delete the discount', 'OK', {
          duration: 4000,
        }),
    });
  }
}
