import { HttpErrorResponse } from '@angular/common/http';
import { DatePipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { DeliverySlot, OverrideStatus, SlotOverrideRequest, timeOf } from './models';
import { SlotsService } from './service';

@Component({
  selector: 'app-slot-override-form',
  imports: [
    DatePipe,
    ReactiveFormsModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatButtonModule,
  ],
  template: `
    <h2 mat-dialog-title>Edit slot</h2>

    <form [formGroup]="form" (ngSubmit)="save()">
      <mat-dialog-content>
        <p class="summary">
          {{ slot.startTime | date: 'EEEE, d MMMM' }} · {{ timeOf(slot.startTime) }}–{{ timeOf(slot.endTime) }}
          <br />
          {{ slot.bookedCount }} booked
        </p>

        <mat-form-field appearance="outline">
          <mat-label>Capacity</mat-label>
          <input matInput type="number" formControlName="maxCapacity" />
          <mat-error>Between {{ minCapacity }} (current bookings) and 10,000</mat-error>
        </mat-form-field>

        <mat-form-field appearance="outline">
          <mat-label>Status</mat-label>
          <mat-select formControlName="status">
            <mat-option value="OPEN">Open</mat-option>
            <mat-option value="CLOSED">Closed (no new bookings)</mat-option>
            <mat-option value="CANCELLED" [disabled]="slot.bookedCount > 0">Cancelled</mat-option>
          </mat-select>
          @if (slot.bookedCount > 0) {
            <mat-hint>Slots with bookings can be closed but not cancelled</mat-hint>
          }
        </mat-form-field>

        <p class="hint">
          This slot will be marked as manually edited, and schedule changes will no longer touch it.
          A slot at full capacity is shown as Full automatically.
        </p>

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
    .summary {
      margin: 0 0 12px;
      font-weight: 600;
    }
    .hint {
      margin: 8px 0 0;
      font-size: 13px;
      opacity: 0.7;
    }
    .error {
      color: #d32f2f;
      margin: 8px 0 0;
    }
  `,
})
export class SlotOverrideForm {
  private readonly fb = inject(FormBuilder);
  private readonly dialogRef = inject<MatDialogRef<SlotOverrideForm, boolean>>(MatDialogRef);
  private readonly slots = inject(SlotsService);

  readonly slot = inject<DeliverySlot>(MAT_DIALOG_DATA);
  readonly timeOf = timeOf;
  readonly minCapacity = Math.max(1, this.slot.bookedCount);
  readonly saving = signal(false);
  readonly error = signal<string | null>(null);

  // FULL is derived from capacity, so it shows as "Open" here
  private readonly currentStatus: OverrideStatus =
    this.slot.status === 'FULL' ? 'OPEN' : this.slot.status;

  readonly form = this.fb.group({
    maxCapacity: this.fb.control<number | null>(this.slot.maxCapacity, [
      Validators.required,
      Validators.min(this.minCapacity),
      Validators.max(10_000),
      Validators.pattern(/^\d+$/),
    ]),
    status: this.fb.nonNullable.control<OverrideStatus>(this.currentStatus),
  });

  save() {
    if (this.form.invalid || this.saving()) return;
    const v = this.form.getRawValue();

    // Send only what changed
    const body: SlotOverrideRequest = {};
    if (v.maxCapacity !== this.slot.maxCapacity) body.maxCapacity = v.maxCapacity!;
    if (v.status !== this.currentStatus) body.status = v.status;
    if (Object.keys(body).length === 0) {
      this.dialogRef.close(false);
      return;
    }

    this.saving.set(true);
    this.error.set(null);
    this.slots.overrideSlot(this.slot.id, body).subscribe({
      next: () => this.dialogRef.close(true),
      error: (err: HttpErrorResponse) => {
        this.saving.set(false);
        this.error.set(err.error?.message ?? 'Could not update the slot. Please try again.');
      },
    });
  }
}
