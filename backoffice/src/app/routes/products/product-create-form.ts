import {Component, inject, OnInit} from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import {CategoryResponse, ProductsService} from './products.service';
import {MatIcon} from '@angular/material/icon';
import {MatSlideToggle} from '@angular/material/slide-toggle';

@Component({
  selector: 'app-product-form',
  imports: [
    ReactiveFormsModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatButtonModule,
    MatIcon,
    MatSlideToggle,
  ],
  template: `
    <h2 mat-dialog-title>{{  'New product' }}</h2>

    <form [formGroup]="form" (ngSubmit)="submit()">
      <mat-dialog-content>
        <mat-form-field appearance="outline">
          <mat-label>Name</mat-label>
          <input matInput formControlName="name" />
          <mat-error>Name is required</mat-error>
        </mat-form-field>


        <mat-form-field appearance="outline">
          <mat-label>Category</mat-label>
          <mat-select formControlName="subCategoryId">
            @for (c of categories; track c) {
              <mat-option [value]="c.id">{{ c.name }}</mat-option>
            }
          </mat-select>
          <mat-error>Category is required</mat-error>
        </mat-form-field>

        <mat-form-field appearance="outline">
          <mat-label>Unit Price</mat-label>
          <input matInput type="number" formControlName="unitPrice" />
          <mat-error>Price must be 0 or more</mat-error>
        </mat-form-field>

        <mat-form-field appearance="outline">
          <mat-label>Initial Quantity</mat-label>
          <input matInput type="number" formControlName="initialQty" />
          <mat-error>Stock must be 0 or more</mat-error>
        </mat-form-field>

        <mat-form-field appearance="outline">
          <mat-label>Description</mat-label>
          <input matInput type="text" formControlName="description" />
        </mat-form-field>

        <input #fileInput type="file" accept="image/*" hidden (change)="onFileSelected($event)" />
        <button mat-stroked-button type="button" (click)="fileInput.click()">
          <mat-icon>upload</mat-icon> Choose image
        </button>
        @if (preview) {
          <img [src]="preview" alt="Preview" style="max-height:120px; object-fit:contain" />
        }

        <mat-slide-toggle formControlName="isBestSeller">
          Best Seller?
        </mat-slide-toggle>

      </mat-dialog-content>

      <mat-dialog-actions align="end">
        <button mat-button type="button" mat-dialog-close>Cancel</button>
        <button mat-flat-button type="submit" [disabled]="form.invalid">Save</button>
      </mat-dialog-actions>
    </form>
  `,
  styles: `
    mat-dialog-content {
      display: grid;
      gap: 4px;
      padding-top: 8px !important;
    }
    mat-form-field {
      width: 100%;
    }
  `,
})
export class ProductCreateForm implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly dialogRef = inject<MatDialogRef<ProductCreateForm>>(MatDialogRef);
  private service = inject(ProductsService);

  categories : CategoryResponse[] = [];

  ngOnInit() {
    this.service.getSubCategories().subscribe(
      data => this.categories = data
    );
  }

  image?: File;
  preview?: string | null = null;

  onFileSelected(e: Event) {
    const file = (e.target as HTMLInputElement).files?.[0];
    if (!file) return;
    this.image = file;
    const reader = new FileReader();
    reader.onload = () => (this.preview = reader.result as string);
    reader.readAsDataURL(file);
  }

  readonly form = this.fb.nonNullable.group({
    name: [ '', Validators.required],
    subCategoryId: [ '', Validators.required],
    unitPrice: [0, [Validators.required, Validators.min(0)]],
    initialQty: [ 0, [Validators.required, Validators.min(0)]],
    description: [ ''],
    isBestSeller: [ false],
  });

  submit() {
    if (this.form.valid) {
      this.dialogRef.close({data: this.form.getRawValue(),image: this.image});
    }
  }
}
