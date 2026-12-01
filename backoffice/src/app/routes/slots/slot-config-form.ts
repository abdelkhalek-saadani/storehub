import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, ValidationErrors, ValidatorFn, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { DAY_NAMES, SlotConfig, SlotConfigRequest, dayOrder, hhmm } from './models';
import { SlotsService } from './service';



@Component({
  selector: 'app-slot-config-form',
  imports: [
    ReactiveFormsModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatSlideToggleModule,
    MatButtonModule,
  ],
  template: `
    <h2 mat-dialog-title>{{ config ? 'Edit schedule' : 'New schedule' }}</h2>

    <form [formGroup]="form" (ngSubmit)="save()">
      <mat-dialog-content>
        <mat-form-field appearance="outline">
          <mat-label>Day of the week</mat-label>
          <mat-select formControlName="dayOfWeek">
            @for (d of days; track d.value) {
              <mat-option [value]="d.value">{{ d.label }}</mat-option>
            }
          </mat-select>
          @if (config) {
            <mat-hint>The day cannot be changed. Create a new schedule instead.</mat-hint>
          }
        </mat-form-field>

        <div class="row">
          <mat-form-field appearance="outline" floatLabel="always">
            <mat-label>From</mat-label>
            <input matInput type="time" formControlName="startTime" />
            <mat-error>Required</mat-error>
          </mat-form-field>
          <mat-form-field appearance="outline" floatLabel="always">
            <mat-label>To</mat-label>
            <input matInput type="time" formControlName="endTime" />
            <mat-error>Required</mat-error>
          </mat-form-field>
        </div>
        @if (form.hasError('window')) {
          <p class="error">The end time must be after the start time</p>
        }
        @if (form.hasError('tooShort')) {
          <p class="error">The slot duration is longer than the time window</p>
        }

        <mat-form-field appearance="outline">
          <mat-label>Slot duration (minutes)</mat-label>
          <input matInput type="number" formControlName="slotDurationMin" />
          <mat-error>Whole number between 5 and 1440</mat-error>
        </mat-form-field>

        @if (slotsPerDay() > 0) {
          <p class="hint">Creates {{ slotsPerDay() }} slot(s) on each matching day.</p>
        }

        <mat-form-field appearance="outline">
          <mat-label>Capacity per slot (orders)</mat-label>
          <input matInput type="number" formControlName="maxCapacity" />
          <mat-error>Whole number between 1 and 10,000</mat-error>
        </mat-form-field>

        <mat-form-field appearance="outline">
          <mat-label>Booking cutoff (minutes before the slot)</mat-label>
          <input matInput type="number" formControlName="cutoffMinutes" />
          <mat-error>Whole number between 0 and 1440</mat-error>
        </mat-form-field>

        <mat-form-field appearance="outline">
          <mat-label>Extra fee (optional)</mat-label>
          <input matInput type="number" formControlName="extraFee" />
          <mat-error>Enter 0 or more</mat-error>
        </mat-form-field>

        <mat-slide-toggle formControlName="active">Active</mat-slide-toggle>

        @if (config) {
          <p class="hint">
            Changes apply to future slots that have no bookings and were not edited manually.
            Other slots stay as they are.
          </p>
        }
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
    .row {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 12px;
    }
    .hint {
      margin: 4px 0 8px;
      font-size: 13px;
      opacity: 0.7;
    }
    .error {
      color: #d32f2f;
      margin: 0 0 8px;
    }
  `,
})
export class SlotConfigForm {
  private readonly fb = inject(FormBuilder);
  private readonly dialogRef = inject<MatDialogRef<SlotConfigForm, boolean>>(MatDialogRef);
  private readonly slots = inject(SlotsService);

  readonly config = inject<SlotConfig | null>(MAT_DIALOG_DATA);

  readonly days = DAY_NAMES.map((label, value) => ({ value, label })).sort(
    (a, b) => dayOrder(a.value) - dayOrder(b.value),
  );
  readonly saving = signal(false);
  readonly error = signal<string | null>(null);

  readonly form = this.fb.group(
    {
      dayOfWeek: this.fb.nonNullable.control(
        { value: this.config?.dayOfWeek ?? 1, disabled: !!this.config },
        Validators.required,
      ),
      startTime: this.fb.nonNullable.control(
        this.config ? hhmm(this.config.startTime) : '08:00',
        Validators.required,
      ),
      endTime: this.fb.nonNullable.control(
        this.config ? hhmm(this.config.endTime) : '18:00',
        Validators.required,
      ),
      slotDurationMin: this.fb.control<number | null>(this.config?.slotDurationMin ?? 60, [
        Validators.required,
        Validators.min(5),
        Validators.max(1440),
        Validators.pattern(/^\d+$/),
      ]),
      maxCapacity: this.fb.control<number | null>(this.config?.maxCapacity ?? 5, [
        Validators.required,
        Validators.min(1),
        Validators.max(10_000),
        Validators.pattern(/^\d+$/),
      ]),
      cutoffMinutes: this.fb.control<number | null>(this.config?.cutoffMinutes ?? 60, [
        Validators.required,
        Validators.min(0),
        Validators.max(1440),
        Validators.pattern(/^\d+$/),
      ]),
      extraFee: this.fb.control<number | null>(this.config?.extraFee ?? null, Validators.min(0)),
      active: this.fb.nonNullable.control(this.config?.active ?? true),
    },
    { validators: windowValidator },
  );

  private readonly values = toSignal(this.form.valueChanges, {
    initialValue: this.form.getRawValue(),
  });

  readonly slotsPerDay = computed(() => {
    const v = this.values();
    if (!v.startTime || !v.endTime || !v.slotDurationMin || v.slotDurationMin < 5) return 0;
    const span = minutes(v.endTime) - minutes(v.startTime);
    return span > 0 ? Math.floor(span / v.slotDurationMin) : 0;
  });

  save() {
    if (this.form.invalid || this.saving()) return;
    const v = this.form.getRawValue();
    const request: SlotConfigRequest = {
      dayOfWeek: v.dayOfWeek,
      startTime: v.startTime,
      endTime: v.endTime,
      slotDurationMin: v.slotDurationMin!,
      maxCapacity: v.maxCapacity!,
      cutoffMinutes: v.cutoffMinutes!,
      extraFee: v.extraFee,
      active: v.active,
    };

    const call = this.config
      ? this.slots.updateConfig(this.config.id, request)
      : this.slots.createConfig(request);

    this.saving.set(true);
    this.error.set(null);
    call.subscribe({
      next: () => this.dialogRef.close(true),
      error: (err: HttpErrorResponse) => {
        this.saving.set(false);
        this.error.set(err.error?.message ?? 'Could not save the schedule. Please try again.');
      },
    });
  }
}

const minutes = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));

const windowValidator: ValidatorFn = (group): ValidationErrors | null => {
  const start = group.get('startTime')?.value as string;
  const end = group.get('endTime')?.value as string;
  const duration = group.get('slotDurationMin')?.value as number | null;
  if (!start || !end) return null;
  if (end <= start) return { window: true };
  if (duration && minutes(end) - minutes(start) < duration) return { tooShort: true };
  return null;
};
