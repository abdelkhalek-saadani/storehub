import { DatePipe } from '@angular/common';
import {
  AfterViewInit,
  Component,
  computed,
  effect,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { rxResource, toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatPaginator, MatPaginatorModule } from '@angular/material/paginator';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSelectModule } from '@angular/material/select';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatSort, MatSortModule } from '@angular/material/sort';
import { MatTableDataSource, MatTableModule } from '@angular/material/table';
import { RouterLink } from '@angular/router';
import { debounceTime, map } from 'rxjs';
import { ProductsService } from '../products/products.service';
import {
  EXPIRY_SOON_DAYS,
  ExpiryFilter,
  StockLevel,
  STOCK_LEVEL_LABELS,
  StockRow,
  StockStatusFilter,
  expiryOf,
  levelOf,
} from './stock.model';
import { StockService } from './stock.service';
import { HttpErrorResponse } from '@angular/common/http';
import { MatRippleModule } from '@angular/material/core';

@Component({
  selector: 'app-stock-list',
  imports: [
    DatePipe,
    RouterLink,
    ReactiveFormsModule,
    MatTableModule,
    MatPaginatorModule,
    MatSortModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatButtonModule,
    MatIconModule,
    MatProgressBarModule,
    MatRippleModule,
  ],
  template: ` <div class="header">
      <h1>Stock</h1>
      <button mat-stroked-button (click)="reload()">
        <mat-icon>refresh</mat-icon>
        Refresh
      </button>
    </div>

    <div class="stats">
      <div class="stat">
        <span>Products</span>
        <strong>{{ stats().products }}</strong>
      </div>
      <div class="stat">
        <span>Units on hand</span>
        <strong>{{ stats().onHand }}</strong>
      </div>
      <div
        tabindex="0"
        matRipple
        class="stat cursor-pointer"
        (click)="filters.controls.status.setValue('reserved')"
        (keydown.enter)="filters.controls.status.setValue('reserved')"
      >
        <span>Reserved</span>
        <strong>{{ stats().reserved }}</strong>
      </div>
      <div
        matRipple
        class="stat stat-low cursor-pointer"
        (click)="filters.controls.status.setValue('low')"
        (keydown.enter)="filters.controls.status.setValue('low')"
        tabindex="0"
      >
        <span>Low stock</span>
        <strong>{{ stats().low }}</strong>
      </div>
      <div
        matRipple
        class="stat stat-out cursor-pointer"
        (click)="filters.controls.status.setValue('out')"
        (keydown.enter)="filters.controls.status.setValue('out')"
        tabindex="0"
      >
        <span>Out of stock</span>
        <strong>{{ stats().out }}</strong>
      </div>
    </div>

    <form [formGroup]="filters" class="filters mb-2">
      <mat-form-field class="flex flex-row items-center" appearance="outline">
        <mat-label>Search name or SKU</mat-label>
        <input matInput formControlName="q" />
        <mat-icon matSuffix>search</mat-icon>
      </mat-form-field>

      <mat-form-field class="flex flex-row items-center" appearance="outline">
        <mat-label>Level</mat-label>
        <mat-select formControlName="status">
          <mat-option value="all">All</mat-option>
          <mat-option value="in">In stock</mat-option>
          <mat-option value="low">Low stock</mat-option>
          <mat-option value="out">Out of stock</mat-option>
          <mat-option value="reserved">Has reservations</mat-option>
        </mat-select>
      </mat-form-field>

      <mat-form-field class="flex flex-row items-center" appearance="outline">
        <mat-label>Expiry</mat-label>
        <mat-select formControlName="expiry">
          <mat-option value="all">All</mat-option>
          <mat-option value="expired">Expired</mat-option>
          <mat-option value="soon">Expiring within {{ EXPIRY_SOON_DAYS }} days</mat-option>
          <mat-option value="none">No expiry date</mat-option>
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
        matSortActive="name"
        matSortDirection="asc"
        matSortDisableClear
      >
        <ng-container matColumnDef="name">
          <th mat-header-cell *matHeaderCellDef mat-sort-header>Product</th>
          <td mat-cell *matCellDef="let s">{{ s.name }}</td>
        </ng-container>

        <ng-container matColumnDef="sku">
          <th mat-header-cell *matHeaderCellDef mat-sort-header>SKU</th>
          <td mat-cell *matCellDef="let s">{{ s.sku || '—' }}</td>
        </ng-container>

        <ng-container matColumnDef="quantityOnHand">
          <th mat-header-cell *matHeaderCellDef mat-sort-header>On hand</th>
          <td mat-cell *matCellDef="let s">{{ s.quantityOnHand }}</td>
        </ng-container>

        <ng-container matColumnDef="quantityReserved">
          <th mat-header-cell *matHeaderCellDef mat-sort-header>Reserved</th>
          <td mat-cell *matCellDef="let s">{{ s.quantityReserved }}</td>
        </ng-container>

        <ng-container matColumnDef="quantityAvailable">
          <th mat-header-cell *matHeaderCellDef mat-sort-header>Available</th>
          <td mat-cell *matCellDef="let s" class="strong">{{ s.quantityAvailable }}</td>
        </ng-container>

        <ng-container matColumnDef="reorderLevel">
          <th mat-header-cell *matHeaderCellDef mat-sort-header>Reorder level</th>
          <td mat-cell *matCellDef="let s">
            @if (editingId() === s.productId) {
              <div class="edit">
                <input
                  class="reorder-input"
                  type="number"
                  min="0"
                  [formControl]="draft"
                  (keydown.enter)="saveReorder(s)"
                  (keydown.escape)="cancelEdit()"
                />
                <button
                  mat-icon-button
                  aria-label="Save"
                  [disabled]="saving() || draft.invalid"
                  (click)="saveReorder(s)"
                >
                  <mat-icon>check</mat-icon>
                </button>
                <button
                  mat-icon-button
                  aria-label="Cancel"
                  [disabled]="saving()"
                  (click)="cancelEdit()"
                >
                  <mat-icon>close</mat-icon>
                </button>
              </div>
            } @else {
              <div class="flex items-center  gap-1 ">
                <span>{{ s.reorderLevel }}</span>
                <button mat-icon-button aria-label="Edit reorder level" (click)="startEdit(s)">
                  <mat-icon>edit</mat-icon>
                </button>
              </div>
            }
          </td>
        </ng-container>

        <ng-container matColumnDef="status">
          <th mat-header-cell *matHeaderCellDef>Status</th>
          <td mat-cell *matCellDef="let s">
            <span class="chip chip-{{ level(s) }}">{{ levelLabels[level(s)] }}</span>
          </td>
        </ng-container>

        <ng-container matColumnDef="expiryDate">
          <th mat-header-cell *matHeaderCellDef mat-sort-header>Expiry</th>
          <td mat-cell *matCellDef="let s">
            @if (s.expiryDate) {
              {{ s.expiryDate | date: 'mediumDate' }}
              @if (expiry(s); as e) {
                @if (e.state === 'expired') {
                  <span class="chip chip-out">Expired</span>
                } @else if (e.state === 'soon') {
                  <span class="chip chip-low">{{
                    e.days === 0 ? 'Today' : 'in ' + e.days + ' d'
                  }}</span>
                }
              }
            } @else {
              —
            }
          </td>
        </ng-container>

        <ng-container matColumnDef="actions">
          <th mat-header-cell *matHeaderCellDef></th>
          <td mat-cell *matCellDef="let s" class="actions">
            <a
              mat-icon-button
              aria-label="View movements"
              [routerLink]="['/inventory']"
              [queryParams]="{ productId: s.productId }"
            >
              <mat-icon>history</mat-icon>
            </a>

            <a
              mat-icon-button
              aria-label="View reservations"
              [routerLink]="['/stock-reservations']"
              [queryParams]="{ productId: s.productId }"
            >
              <mat-icon>bookmark</mat-icon>
            </a>
          </td>
        </ng-container>

        <tr mat-header-row *matHeaderRowDef="columns; sticky: true"></tr>
        <tr mat-row *matRowDef="let row; columns: columns"></tr>

        <tr *matNoDataRow>
          <td class="empty" [attr.colspan]="columns.length">
            @if (!loading()) {
              No stock found
            }
          </td>
        </tr>
      </table>
    </div>

    <mat-paginator [pageSize]="10" [pageSizeOptions]="[10, 25, 50]" showFirstLastButtons />`,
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

    .edit {
      display: flex;
      align-items: center;
      gap: 4px;
    }

    .reorder-input {
      width: 80px;
      padding: 4px 8px;
      border: 1px solid currentColor;
      border-radius: 4px;
      background: transparent;
      color: inherit;
    }

    .stats {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
      gap: 12px;
      margin-bottom: 16px;
    }

    .stat {
      display: flex;
      flex-direction: column;
      gap: 4px;
      padding: 12px 16px;
      border-radius: 8px;
      background: color-mix(in srgb, currentColor 6%, transparent);
    }

    .stat span {
      font-size: 12px;
      opacity: 0.7;
    }

    .stat strong {
      font-size: 22px;
    }

    .stat-low strong {
      color: #ed6c02;
    }

    .stat-out strong {
      color: #d32f2f;
    }

    .filters {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 12px;
    }

    .table-wrap {
      height: 60vh;
      overflow: auto;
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
      margin-left: 6px;
      padding: 2px 10px;
      border-radius: 12px;
      font-size: 12px;
      white-space: nowrap;
      background: color-mix(in srgb, currentColor 12%, transparent);
    }

    td > .chip:first-child {
      margin-left: 0;
    }

    .chip-in {
      color: #2e7d32;
    }

    .chip-low {
      color: #ed6c02;
    }

    .chip-out {
      color: #d32f2f;
    }
  `,
})
export class StockList implements AfterViewInit {
  private readonly stockService = inject(StockService);
  private readonly productsService = inject(ProductsService);
  private readonly snackBar = inject(MatSnackBar);

  readonly columns = [
    'name',
    'sku',
    'quantityOnHand',
    'quantityReserved',
    'quantityAvailable',
    'reorderLevel',
    'status',
    'expiryDate',
    'actions',
  ];
  readonly levelLabels = STOCK_LEVEL_LABELS;
  readonly dataSource = new MatTableDataSource<StockRow>([]);

  private readonly paginator = viewChild.required(MatPaginator);
  private readonly sort = viewChild.required(MatSort);

  readonly filters = new FormGroup({
    q: new FormControl('', { nonNullable: true }),
    status: new FormControl<StockStatusFilter>('all', { nonNullable: true }),
    expiry: new FormControl<ExpiryFilter>('all', { nonNullable: true }),
  });

  private readonly criteria = toSignal(
    this.filters.valueChanges.pipe(
      debounceTime(250),
      map(() => this.filters.getRawValue()),
    ),
    { initialValue: this.filters.getRawValue() },
  );

  private readonly stockRes = rxResource({ stream: () => this.stockService.list() });
  private readonly productsRes = rxResource({ stream: () => this.productsService.list() });

  readonly loading = computed(() => this.stockRes.isLoading() || this.productsRes.isLoading());

  // Stock rows joined with product name and SKU
  private readonly rows = computed<StockRow[]>(() => {
    const stock = this.stockRes.hasValue() ? this.stockRes.value() : [];
    const products = this.productsRes.hasValue() ? this.productsRes.value() : [];
    const byId = new Map(products.map((p) => [p.id, p]));
    return stock.map((s) => ({
      ...s,
      name: byId.get(s.productId)?.name ?? s.productId,
      sku: byId.get(s.productId)?.sku ?? '',
    }));
  });

  readonly stats = computed(() => {
    const rows = this.rows();

    return {
      products: rows.length,
      onHand: rows.reduce((sum, r) => sum + r.quantityOnHand, 0),
      reserved: rows.reduce((sum, r) => sum + r.quantityReserved, 0),
      low: rows.filter((r) => levelOf(r.quantityAvailable, r.reorderLevel) === 'low').length,
      out: rows.filter((r) => levelOf(r.quantityAvailable, r.reorderLevel) === 'out').length,
    };
  });

  constructor() {
    this.dataSource.filterPredicate = (row, filter) => matches(row, JSON.parse(filter) as Criteria);
    this.dataSource.sortingDataAccessor = (row, column) => {
      switch (column) {
        case 'name':
          return row.name.toLowerCase();
        case 'sku':
          return row.sku.toLowerCase();
        case 'expiryDate':
          return row.expiryDate ?? '9999-12-31'; // rows without a date sort last (ascending)
        default:
          return row[column as keyof StockRow] as number | string;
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
      if (this.stockRes.error() || this.productsRes.error()) {
        this.snackBar.open('Could not load stock', 'OK', { duration: 4000 });
      }
    });
  }

  ngAfterViewInit() {
    this.dataSource.paginator = this.paginator();
    this.dataSource.sort = this.sort();
  }

  level(row: StockRow): StockLevel {
    return levelOf(row.quantityAvailable, row.reorderLevel);
  }

  clearFilters() {
    this.filters.reset({ q: '', status: 'all', expiry: 'all' });
  }

  expiry(row: StockRow) {
    return expiryOf(row.expiryDate);
  }

  reload() {
    this.stockRes.reload();
    this.productsRes.reload();
  }

  readonly editingId = signal<string | null>(null);
  readonly saving = signal(false);
  readonly draft = new FormControl<number | null>(null, [
    Validators.required,
    Validators.min(0),
    Validators.max(1_000_000),
    Validators.pattern(/^\d+$/),
  ]);

  startEdit(row: StockRow) {
    this.draft.setValue(row.reorderLevel);
    this.editingId.set(row.productId);
  }

  cancelEdit() {
    this.editingId.set(null);
  }

  saveReorder(row: StockRow) {
    if (this.draft.invalid || this.saving()) return;
    const value = this.draft.value!;
    if (value === row.reorderLevel) {
      this.cancelEdit();
      return;
    }
    this.saving.set(true);
    this.stockService.updateReorderLevel(row.productId, value).subscribe({
      next: () => {
        this.saving.set(false);
        this.editingId.set(null);
        this.snackBar.open('Reorder level updated', 'OK', { duration: 3000 });
        this.stockRes.reload();
      },
      error: (err: HttpErrorResponse) => {
        this.saving.set(false);
        this.snackBar.open(err.error?.message ?? 'Could not update reorder level', 'OK', {
          duration: 4000,
        });
      },
    });
  }

  protected readonly EXPIRY_SOON_DAYS = EXPIRY_SOON_DAYS;
}

interface Criteria {
  q: string;
  status: StockStatusFilter;
  expiry: ExpiryFilter;
}

function matches(row: StockRow, c: Criteria): boolean {
  const q = c.q.trim().toLowerCase();
  if (q && !row.name.toLowerCase().includes(q) && !row.sku.toLowerCase().includes(q)) {
    return false;
  }
  if (c.status === 'reserved') {
    if (row.quantityReserved <= 0) return false;
  } else if (c.status !== 'all' && levelOf(row.quantityAvailable, row.reorderLevel) !== c.status) {
    return false;
  }
  if (c.expiry !== 'all' && expiryOf(row.expiryDate).state !== c.expiry) return false;
  return true;
}
