import { HttpErrorResponse } from '@angular/common/http';
import { Component, effect, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import {
  AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  ValidatorFn,
  Validators,
} from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import {
  DISCOUNT_TYPES,
  DISCOUNT_TYPE_HINTS,
  DISCOUNT_TYPE_LABELS,
  Discount,
  DiscountRequest,
  DiscountRule,
  DiscountType,
  fromLocalInput,
  toLocalInput,
} from './models';
import { DiscountsService } from './services';
import { Product } from '../products/models/product.model';

export interface DiscountFormData {
  discount: Discount | null; // null when creating
  products: Product[];
}

type RuleField =
  'percent' | 'amount' | 'requiredQty' | 'freeQty' | 'minimumQuantity' | 'percentage';

const INTEGER = Validators.pattern(/^\d+$/);

const FIELD_VALIDATORS: Record<RuleField, ValidatorFn[]> = {
  percent: [Validators.required, Validators.min(0.01), Validators.max(100)],
  amount: [Validators.required, Validators.min(0.01)],
  requiredQty: [Validators.required, Validators.min(1), INTEGER],
  freeQty: [Validators.required, Validators.min(1), INTEGER],
  minimumQuantity: [Validators.required, Validators.min(2), INTEGER],
  percentage: [Validators.required, Validators.min(0.01), Validators.max(100)],
};

// Which rule fields are shown (and validated) for each discount type
const TYPE_FIELDS: Record<DiscountType, RuleField[]> = {
  PERCENTAGE_OFF: ['percent'],
  FIXED_AMOUNT_OFF: ['amount'],
  BUY_X_GET_Y: ['requiredQty', 'freeQty'],
  QUANTITY: ['minimumQuantity', 'percentage'],
};

@Component({
  selector: 'app-discount-form',
  imports: [
    ReactiveFormsModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatButtonModule,
  ],
  template: `
    <h2 mat-dialog-title>{{ data.discount ? 'Edit discount' : 'New discount' }}</h2>

    <form [formGroup]="form" (ngSubmit)="save()">
      <mat-dialog-content>
        <mat-form-field appearance="outline">
          <mat-label>Discount type</mat-label>
          <mat-select formControlName="type">
            @for (t of types; track t) {
              <mat-option [value]="t">{{ typeLabels[t] }}</mat-option>
            }
          </mat-select>
          <mat-hint>{{ typeHints[type()] }}</mat-hint>
        </mat-form-field>

        @switch (type()) {
          @case ('PERCENTAGE_OFF') {
            <mat-form-field appearance="outline">
              <mat-label>Percentage off</mat-label>
              <input matInput type="number" formControlName="percent" />
              <span matTextSuffix>%</span>
              <mat-error>Enter a value above 0 and up to 100</mat-error>
            </mat-form-field>
          }
          @case ('FIXED_AMOUNT_OFF') {
            <mat-form-field appearance="outline">
              <mat-label>Amount off</mat-label>
              <input matInput type="number" formControlName="amount" />
              <mat-error>Enter an amount above 0</mat-error>
            </mat-form-field>
          }
          @case ('BUY_X_GET_Y') {
            <mat-form-field appearance="outline">
              <mat-label>Buy (X units)</mat-label>
              <input matInput type="number" formControlName="requiredQty" />
              <mat-error>Enter a whole number, 1 or more</mat-error>
            </mat-form-field>
            <mat-form-field appearance="outline">
              <mat-label>Get free (Y units)</mat-label>
              <input matInput type="number" formControlName="freeQty" />
              <mat-error>Enter a whole number, 1 or more</mat-error>
            </mat-form-field>
          }
          @case ('QUANTITY') {
            <mat-form-field appearance="outline">
              <mat-label>Minimum quantity</mat-label>
              <input matInput type="number" formControlName="minimumQuantity" />
              <mat-error>Enter a whole number, 2 or more</mat-error>
            </mat-form-field>
            <mat-form-field appearance="outline">
              <mat-label>Percentage off</mat-label>
              <input matInput type="number" formControlName="percentage" />
              <span matTextSuffix>%</span>
              <mat-error>Enter a value above 0 and up to 100</mat-error>
            </mat-form-field>
          }
        }

        <mat-form-field appearance="outline">
          <mat-label>Name</mat-label>
          <input matInput maxlength="100" formControlName="name" placeholder="e.g. White Friday" />
          <mat-error>Name is required</mat-error>
        </mat-form-field>

        <mat-form-field appearance="outline" floatLabel="always">
          <mat-label>Starts</mat-label>
          <input matInput type="datetime-local" formControlName="startsAt" />
          <mat-error>Start is required</mat-error>
        </mat-form-field>

        <mat-form-field appearance="outline" floatLabel="always">
          <mat-label>Ends</mat-label>
          <input matInput type="datetime-local" formControlName="endsAt" />
          <mat-error>End is required</mat-error>
        </mat-form-field>

        @if (form.hasError('range')) {
          <p class="error">The end must be after the start</p>
        }
        @if (form.hasError('past')) {
          <p class="error">The end must be in the future</p>
        }

        <mat-form-field appearance="outline">
          <mat-label>Products</mat-label>
          <mat-select formControlName="productIds" multiple>
            @for (p of data.products; track p.id) {
              <mat-option [value]="p.id">{{ p.name }} ({{ p.sku }})</mat-option>
            }
          </mat-select>
          <mat-hint>A product can only have one discount in a given period</mat-hint>
          <mat-error>Select at least one product</mat-error>
        </mat-form-field>

        @if (error()) {
          <p class="error">{{ error() }}</p>
        }
      </mat-dialog-content>

      <mat-dialog-actions align="end">
        <button mat-button type="button" [disabled]="saving()" mat-dialog-close>Cancel</button>
        <button mat-flat-button type="submit" [disabled]="form.invalid || saving()">
          {{ saving() ? 'Saving…' : 'Save' }}
        </button>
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

    .error {
      color: #d32f2f;
      margin: 0 0 8px;
    }
  `,
})
export class DiscountForm {
  private readonly fb = inject(FormBuilder);
  private readonly dialogRef = inject<MatDialogRef<DiscountForm, boolean>>(MatDialogRef);
  private readonly discounts = inject(DiscountsService);
  readonly data = inject<DiscountFormData>(MAT_DIALOG_DATA);

  readonly types = DISCOUNT_TYPES;
  readonly typeLabels = DISCOUNT_TYPE_LABELS;
  readonly typeHints = DISCOUNT_TYPE_HINTS;
  readonly saving = signal(false);
  readonly error = signal<string | null>(null);

  private readonly rule = this.data.discount?.rule;

  readonly form = this.fb.group(
    {
      name: this.fb.nonNullable.control(this.data.discount?.name ?? '', [
        Validators.required,
        Validators.maxLength(100),
      ]),
      type: this.fb.nonNullable.control<DiscountType>(this.data.discount?.type ?? 'PERCENTAGE_OFF'),
      percent: this.fb.control<number | null>(
        this.rule?.ruleType === 'PERCENTAGE_OFF' ? this.rule.percent : null,
      ),
      amount: this.fb.control<number | null>(
        this.rule?.ruleType === 'FIXED_AMOUNT_OFF' ? this.rule.amount : null,
      ),
      requiredQty: this.fb.control<number | null>(
        this.rule?.ruleType === 'BUY_X_GET_Y' ? this.rule.requiredQty : null,
      ),
      freeQty: this.fb.control<number | null>(
        this.rule?.ruleType === 'BUY_X_GET_Y' ? this.rule.freeQty : null,
      ),
      minimumQuantity: this.fb.control<number | null>(
        this.rule?.ruleType === 'QUANTITY' ? this.rule.minimumQuantity : null,
      ),
      percentage: this.fb.control<number | null>(
        this.rule?.ruleType === 'QUANTITY' ? this.rule.percentage : null,
      ),
      startsAt: this.fb.nonNullable.control(
        toLocalInput(this.data.discount?.startsAt ?? new Date().toISOString()),
        Validators.required,
      ),
      endsAt: this.fb.nonNullable.control(
        toLocalInput(
          this.data.discount?.endsAt ?? new Date(Date.now() + 7 * 86_400_000).toISOString(),
        ),
        Validators.required,
      ),
      productIds: this.fb.nonNullable.control<string[]>(
        this.data.discount?.productIds ?? [],
        Validators.required,
      ),
    },
    { validators: rangeValidator },
  );

  readonly type = toSignal(this.form.controls.type.valueChanges, {
    initialValue: this.form.controls.type.value,
  });

  constructor() {
    // Only the fields of the selected type are validated; the others are cleared
    effect(() => {
      const active = TYPE_FIELDS[this.type()];
      for (const field of Object.keys(FIELD_VALIDATORS) as RuleField[]) {
        const control = this.form.controls[field];
        control.setValidators(active.includes(field) ? FIELD_VALIDATORS[field] : null);
        control.updateValueAndValidity({ emitEvent: false });
      }
    });
  }

  save() {
    if (this.form.invalid || this.saving()) return;
    const v = this.form.getRawValue();
    const request: DiscountRequest = {
      name: v.name.trim(),
      rule: this.buildRule(),
      startsAt: fromLocalInput(v.startsAt),
      endsAt: fromLocalInput(v.endsAt),
      productIds: v.productIds,
    };

    const call = this.data.discount
      ? this.discounts.update(this.data.discount.id, request)
      : this.discounts.create(request);

    this.saving.set(true);
    this.error.set(null);
    call.subscribe({
      next: () => this.dialogRef.close(true),
      error: (err: HttpErrorResponse) => {
        this.saving.set(false);
        this.error.set(err.error?.message ?? 'Could not save the discount. Please try again.');
      },
    });
  }

  private buildRule(): DiscountRule {
    const v = this.form.getRawValue();
    switch (v.type) {
      case 'PERCENTAGE_OFF':
        return { ruleType: 'PERCENTAGE_OFF', percent: v.percent! };
      case 'FIXED_AMOUNT_OFF':
        return { ruleType: 'FIXED_AMOUNT_OFF', amount: v.amount! };
      case 'BUY_X_GET_Y':
        return { ruleType: 'BUY_X_GET_Y', requiredQty: v.requiredQty!, freeQty: v.freeQty! };
      case 'QUANTITY':
        return {
          ruleType: 'QUANTITY',
          minimumQuantity: v.minimumQuantity!,
          percentage: v.percentage!,
        };
    }
  }
}

const rangeValidator: ValidatorFn = (group: AbstractControl): ValidationErrors | null => {
  const start = group.get('startsAt')?.value as string;
  const end = group.get('endsAt')?.value as string;
  if (!start || !end) return null;
  if (new Date(end) <= new Date(start)) return { range: true };
  if (new Date(end) <= new Date()) return { past: true };
  return null;
};
