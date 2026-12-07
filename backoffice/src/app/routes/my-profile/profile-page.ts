import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, effect, inject, linkedSignal, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import {
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  ValidatorFn,
  Validators,
} from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSnackBar } from '@angular/material/snack-bar';
import { DomSanitizer } from '@angular/platform-browser';
import { map } from 'rxjs';
import { localDate } from '../slots/models';
import { AVATAR_SIZE, MAX_SOURCE_BYTES, UpdateProfile, UserProfile } from './models';
import { ProfileService } from './service';

const notFuture: ValidatorFn = (control) =>
  control.value && control.value > localDate() ? { future: true } : null;

@Component({
  selector: 'app-profile-page',
  imports: [
    ReactiveFormsModule,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatIconModule,
    MatProgressBarModule,
  ],
  template: `
    <h1>My profile</h1>

    @if (profileRes.isLoading()) {
      <mat-progress-bar mode="indeterminate" />
    }
    @if (profileRes.error()) {
      <p class="error">
        Could not load your profile.
        <button mat-button (click)="profileRes.reload()">Retry</button>
      </p>
    }

    @if (profile(); as p) {
      <div class="layout">
        <section class="photo">
          @if (safeUrl(); as url) {
            <img class="avatar" [src]="url" alt="Your profile photo" />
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
          <div class="photo-actions">
            <button mat-stroked-button [disabled]="uploading()" (click)="file.click()">
              <mat-icon>photo_camera</mat-icon>
              {{ p.avatarUpdatedAt ? 'Change photo' : 'Add photo' }}
            </button>
            @if (p.avatarUpdatedAt) {
              <button mat-button [disabled]="uploading()" (click)="removePhoto()">Remove</button>
            }
          </div>
          @if (uploading()) {
            <mat-progress-bar mode="indeterminate" />
          }
          <p class="hint">JPEG, PNG or WebP. Your photo is cropped to a square.</p>
        </section>

        <form [formGroup]="form" (ngSubmit)="save()">
          <div class="grid">
            <mat-form-field appearance="outline">
              <mat-label>First name</mat-label>
              <input matInput maxlength="100" formControlName="firstName" />
              <mat-error>First name is required</mat-error>
            </mat-form-field>

            <mat-form-field appearance="outline">
              <mat-label>Last name</mat-label>
              <input matInput maxlength="100" formControlName="lastName" />
              <mat-error>Last name is required</mat-error>
            </mat-form-field>

            <mat-form-field appearance="outline" class="full">
              <mat-label>Email</mat-label>
              <input matInput formControlName="email" />
              <mat-hint>Your email is your login and cannot be changed here</mat-hint>
            </mat-form-field>

            <mat-form-field appearance="outline">
              <mat-label>Phone number</mat-label>
              <input matInput type="tel" formControlName="phoneNumber" />
              <mat-error>Use digits, spaces, + ( ) or -, between 6 and 20 characters</mat-error>
            </mat-form-field>

            <mat-form-field appearance="outline" floatLabel="always">
              <mat-label>Date of birth</mat-label>
              <input matInput type="date" [max]="today" formControlName="dateOfBirth" />
              <mat-error>The date must be in the past</mat-error>
            </mat-form-field>

            <mat-form-field appearance="outline" class="full">
              <mat-label>Address</mat-label>
              <input matInput maxlength="255" formControlName="address" />
            </mat-form-field>

            <mat-form-field appearance="outline">
              <mat-label>City</mat-label>
              <input matInput maxlength="100" formControlName="city" />
            </mat-form-field>

            <mat-form-field appearance="outline">
              <mat-label>Postal code</mat-label>
              <input matInput maxlength="20" formControlName="postalCode" />
            </mat-form-field>

            <mat-form-field appearance="outline">
              <mat-label>Country</mat-label>
              <input matInput maxlength="100" formControlName="country" />
            </mat-form-field>
          </div>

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
    h1 {
      margin: 0 0 16px;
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
    .photo {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 12px;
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
    .photo-actions {
      display: flex;
      flex-wrap: wrap;
      justify-content: center;
      gap: 8px;
    }
    .photo mat-progress-bar {
      width: 160px;
    }
    .hint {
      margin: 0;
      font-size: 13px;
      text-align: center;
      opacity: 0.7;
    }
    .grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      column-gap: 16px;
      row-gap: 8px;
    }
    @media (max-width: 720px) {
      .grid {
        grid-template-columns: 1fr;
      }
    }
    .full {
      grid-column: 1 / -1;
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
export class ProfilePage {
  private readonly service = inject(ProfileService);
  private readonly snackBar = inject(MatSnackBar);
  private readonly sanitizer = inject(DomSanitizer);

  readonly today = localDate();
  readonly saving = signal(false);
  readonly uploading = signal(false);

  readonly profileRes = rxResource({ stream: () => this.service.get() });

  // Writable copy: saves and photo changes update it directly, with no refetch
  readonly profile = linkedSignal<UserProfile | undefined>(() =>
    this.profileRes.hasValue() ? this.profileRes.value() : undefined,
  );

  readonly form = new FormGroup({
    firstName: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(100)],
    }),
    lastName: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(100)],
    }),
    email: new FormControl({ value: '', disabled: true }, { nonNullable: true }),
    phoneNumber: new FormControl('', {
      nonNullable: true,
    }),
    address: new FormControl('', { nonNullable: true, validators: [Validators.maxLength(255)] }),
    city: new FormControl('', { nonNullable: true, validators: [Validators.maxLength(100)] }),
    postalCode: new FormControl('', { nonNullable: true, validators: [Validators.maxLength(20)] }),
    country: new FormControl('', { nonNullable: true, validators: [Validators.maxLength(100)] }),
    dateOfBirth: new FormControl('', { nonNullable: true, validators: [notFuture] }),
  });

  // The photo is fetched with the authenticated HTTP client, then shown through a blob URL
  private readonly avatarRes = rxResource({
    params: () => this.profile()?.avatarUpdatedAt ?? undefined, // idle when there is no photo
    stream: () => this.service.getAvatar().pipe(map((blob) => URL.createObjectURL(blob))),
  });
  private readonly avatarUrl = computed(() =>
    this.avatarRes.hasValue() ? this.avatarRes.value() : null,
  );
  // The URL is created here from our own response, so it is safe to trust
  readonly safeUrl = computed(() => {
    const url = this.avatarUrl();
    return url ? this.sanitizer.bypassSecurityTrustUrl(url) : null;
  });

  readonly initials = computed(() => {
    const p = this.profile();
    const letters = `${p?.firstName?.[0] ?? ''}${p?.lastName?.[0] ?? ''}`.trim();
    return (letters || p?.email?.[0] || '?').toUpperCase();
  });

  constructor() {
    // Fill the form from the server's version, on load only (not after a photo change)
    effect(() => {
      if (this.profileRes.hasValue()) this.fillForm(this.profileRes.value());
    });

    effect((onCleanup) => {
      const url = this.avatarUrl();
      if (url) onCleanup(() => URL.revokeObjectURL(url));
    });
  }

  discard() {
    const p = this.profile();
    if (p) this.fillForm(p);
  }

  save() {
    if (this.form.invalid || this.saving()) return;
    const v = this.form.getRawValue();
    const body: UpdateProfile = {
      firstName: v.firstName.trim(),
      lastName: v.lastName.trim(),
      phoneNumber: v.phoneNumber.trim() || null,
      address: v.address.trim() || null,
      city: v.city.trim() || null,
      postalCode: v.postalCode.trim() || null,
      country: v.country.trim() || null,
      dateOfBirth: v.dateOfBirth || null,
    };

    this.saving.set(true);
    this.service.update(body).subscribe({
      next: (user) => {
        this.saving.set(false);
        this.profile.set(user);
        this.fillForm(user);
        this.snackBar.open('Profile saved', 'OK', { duration: 3000 });
      },
      error: (err: HttpErrorResponse) => {
        this.saving.set(false);
        this.snackBar.open(err.error?.message ?? 'Could not save your profile', 'OK', {
          duration: 4000,
        });
      },
    });
  }

  async onFile(event: Event) {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      this.snackBar.open('Choose an image file', 'OK', { duration: 3000 });
      return;
    }
    if (file.size > MAX_SOURCE_BYTES) {
      this.snackBar.open('That image is too large (max 10 MB)', 'OK', { duration: 3000 });
      return;
    }

    let jpeg: Blob;
    try {
      jpeg = await this.toSquareJpeg(file);
    } catch {
      this.snackBar.open('Could not read that image', 'OK', { duration: 3000 });
      return;
    }

    this.uploading.set(true);
    this.service.uploadAvatar(jpeg).subscribe({
      next: (user) => {
        this.uploading.set(false);
        this.profile.set(user);
        this.snackBar.open('Photo updated', 'OK', { duration: 3000 });
      },
      error: (err: HttpErrorResponse) => {
        this.uploading.set(false);
        this.snackBar.open(err.error?.message ?? 'Could not upload the photo', 'OK', {
          duration: 4000,
        });
      },
    });
  }

  removePhoto() {
    if (!confirm('Remove your profile photo?')) return;
    this.uploading.set(true);
    this.service.removeAvatar().subscribe({
      next: (user) => {
        this.uploading.set(false);
        this.profile.set(user);
        this.snackBar.open('Photo removed', 'OK', { duration: 3000 });
      },
      error: (err: HttpErrorResponse) => {
        this.uploading.set(false);
        this.snackBar.open(err.error?.message ?? 'Could not remove the photo', 'OK', {
          duration: 4000,
        });
      },
    });
  }

  private fillForm(p: UserProfile) {
    this.form.reset({
      firstName: p.firstName ?? '',
      lastName: p.lastName ?? '',
      email: p.email,
      phoneNumber: p.phoneNumber ?? '',
      address: p.address ?? '',
      city: p.city ?? '',
      postalCode: p.postalCode ?? '',
      country: p.country ?? '',
      dateOfBirth: p.dateOfBirth ?? '',
    });
  }

  // Center-crop to a square, shrink to AVATAR_SIZE, encode as JPEG (a few tens of KB)
  private async toSquareJpeg(file: File): Promise<Blob> {
    const bitmap = await createImageBitmap(file);
    const side = Math.min(bitmap.width, bitmap.height);
    const sx = (bitmap.width - side) / 2;
    const sy = (bitmap.height - side) / 2;

    const canvas = document.createElement('canvas');
    canvas.width = AVATAR_SIZE;
    canvas.height = AVATAR_SIZE;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas is not available');
    ctx.fillStyle = '#ffffff'; // transparent PNGs would otherwise turn black in a JPEG
    ctx.fillRect(0, 0, AVATAR_SIZE, AVATAR_SIZE);
    ctx.drawImage(bitmap, sx, sy, side, side, 0, 0, AVATAR_SIZE, AVATAR_SIZE);
    bitmap.close();

    return new Promise((resolve, reject) =>
      canvas.toBlob(
        (blob) => (blob ? resolve(blob) : reject(new Error('Could not encode the image'))),
        'image/jpeg',
        0.85,
      ),
    );
  }
}
