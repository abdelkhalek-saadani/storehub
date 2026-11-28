import {AfterViewInit, Component, inject, OnInit, signal, viewChild} from '@angular/core';
import { PageHeader } from '@shared';
import {CurrencyPipe} from '@angular/common';
import {MatTableDataSource, MatTableModule} from '@angular/material/table';
import {MatPaginator, MatPaginatorModule} from '@angular/material/paginator';
import {MatSort, MatSortModule} from '@angular/material/sort';
import {MatFormFieldModule} from '@angular/material/form-field';
import {MatInputModule} from '@angular/material/input';
import {MatButtonModule} from '@angular/material/button';
import {MatIconModule} from '@angular/material/icon';
import {MatDialog, MatDialogModule} from '@angular/material/dialog';
import {MatProgressBarModule} from '@angular/material/progress-bar';
import {ProductsService} from '../products.service';
import {MatSnackBar} from '@angular/material/snack-bar';
import {CreateProduct, Product, UpdateProduct} from '../models/product.model';
import {ProductForm} from '../product-form';
import {ProductEditForm} from '../product-edit-form';
import {ProductCreateForm} from '../product-create-form';


@Component({
  selector: 'app-products-list',
  imports: [
    CurrencyPipe,
    MatTableModule,
    MatPaginatorModule,
    MatSortModule,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatIconModule,
    MatDialogModule,
    MatProgressBarModule,
  ],
  template: `
    <div class="header">
      <h1>Products</h1>
      <button mat-flat-button (click)="openCreateForm()">
        <mat-icon>add</mat-icon>
        Add product
      </button>
    </div>

    <mat-form-field appearance="outline" class="search">
      <mat-label>Search</mat-label>
      <input matInput (input)="applyFilter($event)" placeholder="Name, SKU, category..." />
      <mat-icon matSuffix>search</mat-icon>
    </mat-form-field>

    @if (loading()) {
      <mat-progress-bar mode="indeterminate" />
    }

    <div class="table-wrap">
      <table mat-table [dataSource]="dataSource" matSort>
        <ng-container matColumnDef="name">
          <th mat-header-cell *matHeaderCellDef mat-sort-header>Name</th>
          <td mat-cell *matCellDef="let p">{{ p.name }}</td>
        </ng-container>

        <ng-container matColumnDef="sku">
          <th mat-header-cell *matHeaderCellDef mat-sort-header>SKU</th>
          <td mat-cell *matCellDef="let p">{{ p.sku }}</td>
        </ng-container>

        <ng-container matColumnDef="category">
          <th mat-header-cell *matHeaderCellDef mat-sort-header>Category</th>
          <td mat-cell *matCellDef="let p">{{ p.subCategoryName }}</td>
        </ng-container>

        <ng-container matColumnDef="price">
          <th mat-header-cell *matHeaderCellDef mat-sort-header >Price</th>
          <td mat-cell *matCellDef="let p">{{ p.unitPrice | currency }}</td>
        </ng-container>

        <ng-container matColumnDef="stock">
          <th mat-header-cell *matHeaderCellDef mat-sort-header>Stock</th>
          <td mat-cell *matCellDef="let p">{{ p.quantity }}</td>
        </ng-container>


        <ng-container matColumnDef="actions">
          <th mat-header-cell *matHeaderCellDef></th>
          <td mat-cell *matCellDef="let p" class="actions">
            <div>
            <button mat-icon-button aria-label="Edit product" (click)="openEditForm(p)">
              <mat-icon>edit</mat-icon>
            </button>
            <button matIconButton aria-label="Delete product" (click)="remove(p)">
              <mat-icon>delete</mat-icon>
            </button>
            </div>
          </td>
        </ng-container>

        <tr mat-header-row *matHeaderRowDef="columns; sticky: true" ></tr>
        <tr mat-row *matRowDef="let row; columns: columns"></tr>

        <tr *matNoDataRow>
          @if (!loading()) {
          <td class="empty" [attr.colspan]="columns.length">No products found</td>
          }
            </tr>
      </table>
    </div>

    <mat-paginator [pageSizeOptions]="[5, 10, 25]" showFirstLastButtons />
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
    .search {
      width: 320px;
      max-width: 100%;
    }
    .table-wrap {
      height: 60vh;
      overflow: auto;
    }
    table {
      width: 100%;
    }
    .actions {
      text-align: right;
      white-space: nowrap;
    }
    .empty {
      padding: 24px;
      text-align: center;
    }
    .status {
      padding: 2px 10px;
      border-radius: 12px;
      font-size: 12px;
      text-transform: capitalize;
      background: color-mix(in srgb, currentColor 12%, transparent);
    }
    .status-active {
      color: #2e7d32;
    }
    .status-draft {
      color: #ed6c02;
    }
    .status-archived {
      color: #757575;
    }
  `,
})
export class ProductsList implements OnInit, AfterViewInit {
  private readonly service = inject(ProductsService);
  private readonly dialog = inject(MatDialog);
  private readonly snackBar = inject(MatSnackBar);

  readonly columns = ['name', 'sku', 'category', 'price', 'stock', 'actions'];
  readonly dataSource = new MatTableDataSource<Product>([]);
  readonly loading = signal(false);

  private readonly paginator = viewChild.required(MatPaginator);
  private readonly sort = viewChild.required(MatSort);

  ngOnInit() {
    this.load();
  }

  ngAfterViewInit() {
    this.dataSource.paginator = this.paginator();
    this.dataSource.paginator.pageSize= 10;
    this.dataSource.sortingDataAccessor = (item, property) => {
      if (property === 'price') {
        return item.unitPrice;
      }
      return item[property as keyof Product] as number | string ;
    };
    this.dataSource.sort = this.sort();
  }

  load() {
    this.loading.set(true);
    this.service.list().subscribe(products => {
      this.dataSource.data = products;
      this.loading.set(false);
    });
  }

  applyFilter(event: Event) {
    const value = (event.target as HTMLInputElement).value;
    this.dataSource.filter = value.trim().toLowerCase();
  }

  openCreateForm() {
    this.dialog
      .open(ProductCreateForm, { width: '480px' })
      .afterClosed()
      .subscribe((result?: { data: CreateProduct; image?: File }) => {
        if (!result) return;
        this.service.create(result.data, result.image).subscribe(() => {
          this.snackBar.open('Product created' , 'OK', { duration: 3000 });
          this.load();
        });
      });
  }


  openEditForm(product: Product) {
    this.dialog
      .open(ProductEditForm, { data: product ?? null, width: '480px' })
      .afterClosed()
      .subscribe((result?: { data: UpdateProduct; image?: File }) => {
        if (!result) return;
        this.service.update(product.id, result.data, result.image).subscribe(() => {
          this.snackBar.open('Product updated' , 'OK', { duration: 3000 });
          this.load();
        });
      });
  }

  remove(product: Product) {
    if (!confirm(`Delete "${product.name}"?`)) return;
    this.service.delete(product.id).subscribe(() => {
      this.snackBar.open('Product deleted', 'OK', { duration: 3000 });
      this.load();
    });
  }
}
