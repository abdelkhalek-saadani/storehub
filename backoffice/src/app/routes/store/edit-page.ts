import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, effect, inject, linkedSignal, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Observable } from 'rxjs';
import { AVATAR_SIZE, MAX_SOURCE_BYTES, Store, storeAvatarUrl } from './models';
import { StoreService } from './service';
import { toSquareJpeg } from '../my-profile/profile-page';
import { ConfigService } from '@core/ConfigService';

@Component({
  selector: 'app-store-edit-page',
  imports: [
    ReactiveFormsModule,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatIconModule,
    MatProgressBarModule,
  ],
  template: `
    <h1>My store</h1>

    @if (storeRes.isLoading()) {
      <mat-progress-bar mode="indeterminate" />
    }
    @if (storeRes.error()) {
      <p class="error">
        Could not load your store.
        <button mat-button (click)="storeRes.reload()">Retry</button>
      </p>
    }

    @if (store(); as s) {
      <div class="layout">
        <section class="photo">
          @if (avatarUrl(); as url) {
            <img class="avatar" [src]="orderApiUrl + url" alt="Store photo" />
          } @else {
            <div class="avatar initials">{{ initials() }}</div>
          }
          <input
            #file
            type="file"
            hidden
            accept="image/jpeg,image/png,image/webp"
            (change)="onFile($event)"
          />
          <button mat-stroked-button [disabled]="uploading()" (click)="file.click()">
            {{ s.avatarUpdatedAt ? 'Change photo' : 'Add photo' }}
          </button>
          @if (s.avatarUpdatedAt) {
            <button mat-button [disabled]="uploading()" (click)="removePhoto()">Remove</button>
          }
          @if (uploading()) {
            <mat-progress-bar mode="indeterminate" />
          }
        </section>

        <form [formGroup]="form" (ngSubmit)="save()">
          <mat-form-field appearance="outline">
            <mat-label>Store name</mat-label>
            <input matInput maxlength="100" formControlName="name" />
            <mat-hint>Your store link stays /{{ s.slug }} if you rename it</mat-hint>
            <mat-error>Store name is required</mat-error>
          </mat-form-field>

          <mat-form-field appearance="outline">
            <mat-label>Description</mat-label>
            <textarea matInput rows="4" maxlength="1000" formControlName="description"></textarea>
          </mat-form-field>

          <mat-form-field appearance="outline">
            <mat-label>Address</mat-label>
            <input matInput maxlength="255" formControlName="address" />
          </mat-form-field>

          <div class="actions">
            <button mat-button type="button" [disabled]="saving()" (click)="discard()">
              Discard changes
            </button>
            <button mat-flat-button type="submit" [disabled]="form.invalid || saving()">
              {{ saving() ? 'Saving…' : 'Save changes' }}
            </button>
          </div>
        </form>
      </div>
    }
  `,
  styles: `
    :host {
      display: block;
    }
    .layout {
      display: grid;
      grid-template-columns: 240px 1fr;
      gap: 32px;
      align-items: start;
    }
    @media (max-width: 720px) {
      .layout {
        grid-template-columns: 1fr;
      }
    }

    .avatar {
      width: 160px;
      height: 160px;
      border-radius: 50%;
      object-fit: cover;
    }

    .initials {
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 56px;
      font-weight: 600;
      background: color-mix(in srgb, currentColor 12%, transparent);
    }

    .photo,
    form {
      display: flex;
      flex-direction: column;
      gap: 12px;
    }
    .photo {
      align-items: center;
    }
    .avatar {
      width: 160px;
      height: 160px;
      border-radius: 16px;
      object-fit: cover;
    }
    .placeholder {
      display: grid;
      place-items: center;
      background: color-mix(in srgb, currentColor 12%, transparent);
    }
    .actions {
      display: flex;
      justify-content: flex-end;
      gap: 8px;
    }
    .error {
      color: #d32f2f;
    }
  `,
})
export class StoreEditPage {
  private readonly service = inject(StoreService);
  private readonly snackBar = inject(MatSnackBar);
  private readonly config = inject(ConfigService);
  readonly orderApiUrl = this.config.get().orderApiUrl;

  readonly saving = signal(false);
  readonly uploading = signal(false);
  readonly storeRes = rxResource({ stream: () => this.service.get() });
  readonly store = linkedSignal<Store | undefined>(() =>
    this.storeRes.hasValue() ? this.storeRes.value() : undefined,
  );
  readonly avatarUrl = computed(() => {
    const s = this.store();
    return s ? storeAvatarUrl(s) : null;
  });

  readonly form = new FormGroup({
    name: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(100)],
    }),
    description: new FormControl('', { nonNullable: true, validators: Validators.maxLength(1000) }),
    address: new FormControl('', { nonNullable: true, validators: Validators.maxLength(255) }),
  });

  constructor() {
    effect(() => {
      if (this.storeRes.hasValue()) this.fillForm(this.storeRes.value());
    });
  }

  discard() {
    const s = this.store();
    if (s) this.fillForm(s);
  }

  save() {
    if (this.form.invalid || this.saving()) return;
    const v = this.form.getRawValue();
    this.saving.set(true);
    this.service
      .update({
        name: v.name.trim(),
        description: v.description.trim() || null,
        address: v.address.trim() || null,
      })
      .subscribe({
        next: (s) => {
          this.saving.set(false);
          this.store.set(s);
          this.fillForm(s);
          this.notify('Store saved');
        },
        error: (err: HttpErrorResponse) => {
          this.saving.set(false);
          this.notify(err.error?.message ?? 'Could not save your store');
        },
      });
  }

  readonly initials = computed(() => {
    const p = this.store();
    const letters = `${p?.name?.[0] ?? ''}${p?.name?.[1] ?? ''}`.trim();
    return (letters || p?.description?.[0] || '?').toUpperCase();
  });

  async onFile(event: Event) {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    if (file.size > MAX_SOURCE_BYTES) return this.notify('That image is too large (max 10 MB)');

    try {
      const jpeg = await toSquareJpeg(file, AVATAR_SIZE);
      this.changePhoto(this.service.uploadAvatar(jpeg), 'Photo updated');
    } catch {
      this.notify('Could not read that image');
    }
  }

  removePhoto() {
    if (confirm('Remove the store photo?')) {
      this.changePhoto(this.service.removeAvatar(), 'Photo removed');
    }
  }

  // Updates the store without refilling the form, so unsaved edits survive
  private changePhoto(request: Observable<Store>, message: string) {
    this.uploading.set(true);
    request.subscribe({
      next: (s) => {
        this.uploading.set(false);
        this.store.set(s);
        this.notify(message);
      },
      error: (err: HttpErrorResponse) => {
        this.uploading.set(false);
        this.notify(err.error?.message ?? 'Could not change the photo');
      },
    });
  }

  private notify(message: string) {
    this.snackBar.open(message, 'OK', { duration: 3000 });
  }

  private fillForm(s: Store) {
    this.form.reset({
      name: s.name,
      description: s.description ?? '',
      address: s.address ?? '',
    });
  }
}
