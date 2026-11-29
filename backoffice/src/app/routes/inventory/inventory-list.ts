import { DatePipe } from '@angular/common';
import {Component, DestroyRef, OnInit, computed, inject, signal, effect, linkedSignal} from '@angular/core';
import {rxResource, takeUntilDestroyed, toSignal} from '@angular/core/rxjs-interop';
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
import {catchError, debounceTime, map, of, Subject, switchMap, tap} from 'rxjs';
import { Product} from '../products/models/product.model';
import { ProductsService } from '../products/products.service';
import {
  MOVEMENT_TYPE_LABELS,
  MovementQuery,
  MovementType, PagedResult,
  StockMovement,
} from './inventory.model';
import { InventoryService } from './inventory.service';
import { MovementDetails } from './movement-details';
import { MovementForm } from './movement-form';
import {TypedCellDef} from './directives/TypedCellDef';
import {ActivatedRoute} from '@angular/router';

@Component({
  selector: 'app-inventory-list',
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
    <div class="header">
      <h1>Stock movements</h1>
      <button mat-flat-button (click)="openCreate()">
        <mat-icon>add</mat-icon>
        New movement
      </button>
    </div>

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
        <mat-label>Type</mat-label>
        <mat-select formControlName="type">
          <mat-option [value]="null">All types</mat-option>
          @for (t of typeOptions; track t) {
            <mat-option [value]="t">{{ typeLabels[t] }}</mat-option>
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

      <mat-form-field appearance="outline">
        <mat-label>Search notes</mat-label>
        <input matInput formControlName="q" />
        <mat-icon matSuffix>search</mat-icon>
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
          <th mat-header-cell *matHeaderCellDef mat-sort-header>Date</th>
          <td mat-cell *matCellDef="let m">{{ m.createdAt | date: 'medium' }}</td>
        </ng-container>

        <ng-container matColumnDef="product">
          <th mat-header-cell *matHeaderCellDef>Product</th>
          <td mat-cell *matCellDef="let m">{{ productName(m.productId) }}</td>
        </ng-container>

        <ng-container matColumnDef="type">
          <th mat-header-cell *matHeaderCellDef mat-sort-header>Type</th>
          <td mat-cell *matCellDef="let m; dataSource: rows()">
            <span class="type type-{{ m.type }}">{{ typeLabels[m.type] }}</span>
          </td>
        </ng-container>

        <ng-container matColumnDef="quantityDelta">
          <th mat-header-cell *matHeaderCellDef mat-sort-header>Change</th>
          <td
            mat-cell
            *matCellDef="let m"
            class="delta"
            [class.pos]="m.quantityDelta > 0"
            [class.neg]="m.quantityDelta < 0"
          >
            {{ m.quantityDelta > 0 ? '+' : '' }}{{ m.quantityDelta }}
          </td>
        </ng-container>

        <ng-container matColumnDef="note">
          <th mat-header-cell *matHeaderCellDef>Note</th>
          <td mat-cell *matCellDef="let m" class="note">{{ m.note || '—' }}</td>
        </ng-container>

        <ng-container matColumnDef="actions">
          <th mat-header-cell *matHeaderCellDef></th>
          <td mat-cell *matCellDef="let m" class="actions">
            <button mat-icon-button aria-label="View details" (click)="openDetails(m)">
              <mat-icon>visibility</mat-icon>
            </button>
          </td>
        </ng-container>

        <tr mat-header-row *matHeaderRowDef="columns"></tr>
        <tr mat-row *matRowDef="let row; columns: columns"></tr>

        <tr *matNoDataRow>
          <td class="empty" [attr.colspan]="columns.length">
            @if (!loading()) {
              No movements found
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
    .filters mat-form-field {
      width: 200px;
    }
    .table-wrap {
      overflow-x: auto;
    }
    table {
      width: 100%;
    }
    .note {
      max-width: 280px;
      overflow: hidden;
      text-overflow: ellipsis;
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
    .delta {
      font-weight: 600;
    }
    .pos {
      color: #2e7d32;
    }
    .neg {
      color: #d32f2f;
    }
    .type {
      padding: 2px 10px;
      border-radius: 12px;
      font-size: 12px;
      background: color-mix(in srgb, currentColor 12%, transparent);
    }
    .type-NEW_BATCH {
      color: #2e7d32;
    }
    .type-ADJUSTMENT {
      color: #ed6c02;
    }
    .type-DEDUCT {
      color: #1976d2;
    }
  `,
})
export class InventoryList {
  private readonly inventory = inject(InventoryService);
  private readonly productsService = inject(ProductsService);
  private readonly dialog = inject(MatDialog);
  private readonly snackBar = inject(MatSnackBar);
  private readonly route = inject(ActivatedRoute);

  readonly columns = ['createdAt', 'product', 'type', 'quantityDelta', 'note', 'actions'];
  readonly typeLabels = MOVEMENT_TYPE_LABELS;
  readonly typeOptions: MovementType[] = ['NEW_BATCH', 'ADJUSTMENT', 'DEDUCT'];

  readonly filters = new FormGroup({
    productId: new FormControl<string | null>(this.route.snapshot.queryParamMap.get('productId')),
    type: new FormControl<MovementType | null>(null),
    from: new FormControl<string>('', { nonNullable: true }), // yyyy-MM-dd
    to: new FormControl<string>('', { nonNullable: true }),
    q: new FormControl<string>('', { nonNullable: true }),
  });

  // Paging and sorting state
  readonly pageIndex = signal(0);
  readonly pageSize = signal(10);
  private readonly sortBy = signal('createdAt');
  private readonly sortDir = signal<'asc' | 'desc'>('desc');

  // Filter values as a signal. Debounced, and any filter change goes back to page 0.
  private readonly filterValues = toSignal(
    this.filters.valueChanges.pipe(
      debounceTime(300),
      tap(() => this.pageIndex.set(0)),
      map(() => this.filters.getRawValue()),
    ),
    { initialValue: this.filters.getRawValue() },
  );

  // Everything the API call depends on. When any of it changes, rxResource refetches
  // and cancels the request still in flight.
  private readonly query = computed<MovementQuery>(() => {
    const f = this.filterValues();
    return {
      page: this.pageIndex(),
      size: this.pageSize(),
      sortBy: this.sortBy(),
      sortDir: this.sortDir(),
      productId: f.productId ?? undefined,
      type: f.type ?? undefined,
      from: f.from ? new Date(`${f.from}T00:00:00`).toISOString() : undefined,
      to: f.to ? this.startOfNextDay(f.to) : undefined,
      q: f.q.trim() || undefined,
    };
  });

  private readonly movements = rxResource({
    params: () => this.query(),
    stream: ({ params }) => this.inventory.list(params),
  });

  // The resource's value is empty while a new page loads, which would flash an empty table.
  // This keeps showing the last loaded page until the next one arrives.
  private readonly page = linkedSignal<
    PagedResult<StockMovement> | undefined,
    PagedResult<StockMovement> | undefined
  >({
    source: () => (this.movements.hasValue() ? this.movements.value() : undefined),
    computation: (value, previous) => value ?? previous?.value,
  });

  readonly rows = computed<StockMovement[]>(() => this.page()?.content ?? []);
  readonly total = computed(() => this.page()?.totalElements ?? 0);
  readonly loading = this.movements.isLoading;

  private readonly productsRes = rxResource({
    stream: () => this.productsService.list(),
  });
  readonly products = computed(() =>
    this.productsRes.hasValue() ? this.productsRes.value() : [],
  );
  private readonly productsById = computed(() => new Map(this.products().map(p => [p.id, p])));

  constructor() {
    effect(() => {
      if (this.movements.error()) {
        this.snackBar.open('Could not load movements', 'OK', { duration: 4000 });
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
    this.filters.reset({ productId: null, type: null, from: '', to: '', q: '' });
  }

  openCreate() {
    this.dialog
      .open(MovementForm, {
        width: '520px',
        disableClose: true,
        data: { products: this.products() },
      })
      .afterClosed()
      .subscribe(created => {
        if (!created) return;
        this.snackBar.open('Movement recorded', 'OK', { duration: 3000 });
        // New entries appear on page 0. If we're already there the params don't change,
        // so refetch explicitly; otherwise changing the page index triggers the fetch.
        if (this.pageIndex() !== 0) this.pageIndex.set(0);
        else this.movements.reload();
      });
  }

  openDetails(movement: StockMovement) {
    this.dialog.open(MovementDetails, {
      width: '520px',
      data: { movement, productName: this.productName(movement.productId) },
    });
  }

  // "To" is inclusive in the UI, so send the start of the following day (exclusive on the API)
  private startOfNextDay(date: string): string {
    const d = new Date(`${date}T00:00:00`);
    d.setDate(d.getDate() + 1);
    return d.toISOString();
  }
}
