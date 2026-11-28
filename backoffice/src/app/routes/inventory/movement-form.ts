import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, effect, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { InventoryService } from './inventory.service';
import { Product} from '../products/models/product.model';

type Operation = 'NEW_BATCH' | 'ADJUST_UP' | 'ADJUST_DOWN';

const OPERATIONS: { value: Operation; label: string }[] = [
  { value: 'NEW_BATCH', label: 'Receive new batch' },
  { value: 'ADJUST_UP', label: 'Adjustment: add stock' },
  { value: 'ADJUST_DOWN', label: 'Adjustment: remove stock' },
];

export interface MovementFormData {
  products: Product[];
}

@Component({
  selector: 'app-movement-form',
  imports: [
    ReactiveFormsModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatButtonModule,
  ],
  template: `
    @if (!reviewing()) {
      <h2 mat-dialog-title>New stock movement</h2>
      <form [formGroup]="form" (ngSubmit)="review()">
        <mat-dialog-content>
          <mat-form-field appearance="outline">
            <mat-label>Product</mat-label>
            <mat-select formControlName="productId">
              @for (p of data.products; track p.id) {
                <mat-option [value]="p.id">{{ p.name }} ({{ p.sku }})</mat-option>
              }
            </mat-select>
            <mat-error>Product is required</mat-error>
          </mat-form-field>

          <mat-form-field appearance="outline">
            <mat-label>Operation</mat-label>
            <mat-select formControlName="operation">
              @for (o of operations; track o.value) {
                <mat-option [value]="o.value">{{ o.label }}</mat-option>
              }
            </mat-select>
          </mat-form-field>

          <mat-form-field appearance="outline">
            <mat-label>Quantity</mat-label>
            <input matInput type="number" min="1" formControlName="quantity" />
            <mat-error>Enter a whole number between 1 and 1,000,000</mat-error>
          </mat-form-field>

          @if (isBatch()) {
            <mat-form-field appearance="outline" floatLabel="always">
              <mat-label>Expiry date (optional)</mat-label>
              <input matInput type="date" formControlName="expiryDate" />
            </mat-form-field>
          }

          <mat-form-field appearance="outline">
            <mat-label>{{ isBatch() ? 'Note (optional)' : 'Reason (required)' }}</mat-label>
            <textarea matInput rows="3" maxlength="255" formControlName="note"></textarea>
            <mat-error>A reason is required for adjustments</mat-error>
          </mat-form-field>
        </mat-dialog-content>

        <mat-dialog-actions align="end">
          <button mat-button type="button" mat-dialog-close>Cancel</button>
          <button mat-flat-button type="submit" [disabled]="form.invalid">Review</button>
        </mat-dialog-actions>
      </form>
    } @else {
      <h2 mat-dialog-title>Confirm movement</h2>
      <mat-dialog-content>
        <dl>
          <dt>Product</dt>
          <dd>{{ productName }}</dd>
          <dt>Operation</dt>
          <dd>{{ operationLabel }}</dd>
          <dt>Quantity change</dt>
          <dd class="delta">{{ delta > 0 ? '+' : '' }}{{ delta }}</dd>
          @if (isBatch() && form.controls.expiryDate.value) {
            <dt>Expiry date</dt>
            <dd>{{ form.controls.expiryDate.value }}</dd>
          }
          @if (form.controls.note.value) {
            <dt>Note</dt>
            <dd>{{ form.controls.note.value }}</dd>
          }
        </dl>

        <p class="warning">
          This entry is permanent. It cannot be edited or deleted. To fix a mistake, add a
          correcting adjustment.
        </p>

        @if (error()) {
          <p class="error">{{ error() }}</p>
        }
      </mat-dialog-content>

      <mat-dialog-actions align="end">
        <button mat-button type="button" [disabled]="saving()" (click)="back()">Back</button>
        <button mat-flat-button type="button" [disabled]="saving()" (click)="confirm()">
          {{ saving() ? 'Saving…' : 'Confirm and add' }}
        </button>
      </mat-dialog-actions>
    }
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
    dl {
      display: grid;
      grid-template-columns: 130px 1fr;
      gap: 8px 16px;
      margin: 0 0 16px;
    }
    dt {
      opacity: 0.7;
    }
    dd {
      margin: 0;
    }
    .delta {
      font-weight: 600;
    }
    .warning {
      padding: 12px;
      border-radius: 8px;
      background: color-mix(in srgb, #ed6c02 14%, transparent);
      margin: 0;
    }
    .error {
      color: #d32f2f;
      margin: 12px 0 0;
    }
  `,
})
export class MovementForm {
  private readonly fb = inject(FormBuilder);
  private readonly dialogRef = inject<MatDialogRef<MovementForm, boolean>>(MatDialogRef);
  private readonly inventory = inject(InventoryService);
  readonly data = inject<MovementFormData>(MAT_DIALOG_DATA);

  readonly operations = OPERATIONS;
  readonly reviewing = signal(false);
  readonly saving = signal(false);
  readonly error = signal<string | null>(null);

  readonly form = this.fb.group({
    productId: this.fb.control<string | null>(null, Validators.required),
    operation: this.fb.nonNullable.control<Operation>('NEW_BATCH'),
    quantity: this.fb.control<number | null>(null, [
      Validators.required,
      Validators.min(1),
      Validators.max(1_000_000),
      Validators.pattern(/^\d+$/),
    ]),
    expiryDate: this.fb.nonNullable.control(''),
    note: this.fb.nonNullable.control('', Validators.maxLength(255)),
  });

  private readonly operation = toSignal(this.form.controls.operation.valueChanges, {
    initialValue: this.form.controls.operation.value,
  });
  readonly isBatch = computed(() => this.operation() === 'NEW_BATCH');

  constructor() {
    // Adjustments must carry a reason (audit trail); a new batch note is optional.
    effect(() => {
      const note = this.form.controls.note;
      note.setValidators(
        this.isBatch()
          ? [Validators.maxLength(255)]
          : [Validators.required, Validators.maxLength(255)],
      );
      note.updateValueAndValidity();
    });
  }

  get productName(): string {
    const id = this.form.controls.productId.value;
    return this.data.products.find(p => p.id === id)?.name ?? '';
  }

  get operationLabel(): string {
    const op = this.form.controls.operation.value;
    return OPERATIONS.find(o => o.value === op)?.label ?? op;
  }

  // Signed value that will be written to the ledger
  get delta(): number {
    const qty = this.form.controls.quantity.value ?? 0;
    return this.form.controls.operation.value === 'ADJUST_DOWN' ? -qty : qty;
  }

  review() {
    if (this.form.invalid) return;
    this.error.set(null);
    this.reviewing.set(true);
  }

  back() {
    this.error.set(null);
    this.reviewing.set(false);
  }

  confirm() {
    if (this.saving()) return;
    const v = this.form.getRawValue();
    const batch = v.operation === 'NEW_BATCH';

    this.saving.set(true);
    this.error.set(null);
    this.inventory
      .create({
        productId: v.productId!,
        type: batch ? 'NEW_BATCH' : 'ADJUSTMENT',
        quantityDelta: this.delta,
        expiryDate: batch && v.expiryDate ? v.expiryDate : null,
        note: v.note.trim() || null,
      })
      .subscribe({
        next: () => this.dialogRef.close(true),
        error: (err: HttpErrorResponse) => {
          this.saving.set(false);
          this.error.set(err.error?.message ?? 'Could not record the movement. Please try again.');
        },
      });
  }
}
