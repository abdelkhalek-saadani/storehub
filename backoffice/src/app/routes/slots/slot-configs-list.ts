import { HttpErrorResponse } from '@angular/common/http';
import { DecimalPipe } from '@angular/common';
import { Component, computed, effect, inject } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatTableModule } from '@angular/material/table';
import { SlotConfigForm } from './slot-config-form';
import { DAY_NAMES, SlotConfig, SlotConfigRequest, dayOrder, hhmm } from './models';
import { SlotsService } from './service';

@Component({
  selector: 'app-slot-configs-list',
  imports: [
    DecimalPipe,
    MatTableModule,
    MatButtonModule,
    MatIconModule,
    MatDialogModule,
    MatProgressBarModule,
  ],
  template: `
    <div class="header">
      <p class="intro">Weekly rules that generate your bookable slots for the coming days.</p>
      <button mat-flat-button (click)="openForm()">
        <mat-icon>add</mat-icon>
        New schedule
      </button>
    </div>

    @if (loading()) {
      <mat-progress-bar mode="indeterminate" />
    }

    <div class="table-wrap">
      <table mat-table [dataSource]="rows()">
        <ng-container matColumnDef="day">
          <th mat-header-cell *matHeaderCellDef>Day</th>
          <td mat-cell *matCellDef="let c" class="strong">{{ dayNames[c.dayOfWeek] }}</td>
        </ng-container>

        <ng-container matColumnDef="window">
          <th mat-header-cell *matHeaderCellDef>Hours</th>
          <td mat-cell *matCellDef="let c">{{ hhmm(c.startTime) }} – {{ hhmm(c.endTime) }}</td>
        </ng-container>

        <ng-container matColumnDef="duration">
          <th mat-header-cell *matHeaderCellDef>Slot length</th>
          <td mat-cell *matCellDef="let c">{{ c.slotDurationMin }} min</td>
        </ng-container>

        <ng-container matColumnDef="capacity">
          <th mat-header-cell *matHeaderCellDef>Capacity</th>
          <td mat-cell *matCellDef="let c">{{ c.maxCapacity }}</td>
        </ng-container>

        <ng-container matColumnDef="cutoff">
          <th mat-header-cell *matHeaderCellDef>Cutoff</th>
          <td mat-cell *matCellDef="let c">{{ c.cutoffMinutes }} min</td>
        </ng-container>

        <ng-container matColumnDef="fee">
          <th mat-header-cell *matHeaderCellDef>Extra fee</th>
          <td mat-cell *matCellDef="let c">
            @if (c.extraFee) {
              {{ c.extraFee | number: '1.2-2' }}
            } @else {
              —
            }
          </td>
        </ng-container>

        <ng-container matColumnDef="status">
          <th mat-header-cell *matHeaderCellDef>Status</th>
          <td mat-cell *matCellDef="let c">
            <span class="chip" [class.chip-active]="c.active" [class.chip-off]="!c.active">
              {{ c.active ? 'Active' : 'Inactive' }}
            </span>
          </td>
        </ng-container>

        <ng-container matColumnDef="actions">
          <th mat-header-cell *matHeaderCellDef></th>
          <td mat-cell *matCellDef="let c" class="actions">
            <div class="flex items-center">
              <button mat-icon-button aria-label="Edit schedule" (click)="openForm(c)">
                <mat-icon>edit</mat-icon>
              </button>
              <button
                mat-icon-button
                [attr.aria-label]="c.active ? 'Deactivate schedule' : 'Activate schedule'"
                [title]="c.active ? 'Deactivate' : 'Activate'"
                (click)="toggleActive(c)"
              >
                <mat-icon>{{ c.active ? 'pause_circle' : 'play_circle' }}</mat-icon>
              </button>
            </div>
          </td>
        </ng-container>

        <tr mat-header-row *matHeaderRowDef="columns"></tr>
        <tr mat-row *matRowDef="let row; columns: columns"></tr>

        <tr *matNoDataRow>
          <td class="empty" [attr.colspan]="columns.length">
            @if (!loading()) {
              No schedules yet. Create one to start generating slots.
            }
          </td>
        </tr>
      </table>
    </div>
  `,
  styles: `
    :host {
      display: block;
      padding-top: 16px;
    }

    .header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      margin-bottom: 16px;
    }

    .intro {
      margin: 0;
      opacity: 0.7;
    }

    .table-wrap {
      overflow-x: auto;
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
      padding: 2px 10px;
      border-radius: 12px;
      font-size: 12px;
      background: color-mix(in srgb, currentColor 12%, transparent);
    }

    .chip-active {
      color: #2e7d32;
    }

    .chip-off {
      color: #757575;
    }
  `,
})
export class SlotConfigsList {
  private readonly slots = inject(SlotsService);
  private readonly dialog = inject(MatDialog);
  private readonly snackBar = inject(MatSnackBar);

  readonly columns = [
    'day',
    'window',
    'duration',
    'capacity',
    'cutoff',
    'fee',
    'status',
    'actions',
  ];
  readonly dayNames = DAY_NAMES;
  readonly hhmm = hhmm;

  private readonly res = rxResource({ stream: () => this.slots.listConfigs() });
  readonly loading = this.res.isLoading;

  readonly rows = computed(() =>
    [...(this.res.hasValue() ? this.res.value() : [])].sort(
      (a, b) =>
        dayOrder(a.dayOfWeek) - dayOrder(b.dayOfWeek) || a.startTime.localeCompare(b.startTime),
    ),
  );

  constructor() {
    effect(() => {
      if (this.res.error()) {
        this.snackBar.open('Could not load schedules', 'OK', { duration: 4000 });
      }
    });
  }

  openForm(config?: SlotConfig) {
    this.dialog
      .open(SlotConfigForm, { width: '480px', disableClose: true, data: config ?? null })
      .afterClosed()
      .subscribe((saved) => {
        if (!saved) return;
        this.snackBar.open(config ? 'Schedule updated' : 'Schedule created', 'OK', {
          duration: 3000,
        });
        this.res.reload();
      });
  }

  toggleActive(c: SlotConfig) {
    const message = c.active
      ? 'Deactivate this schedule? Its future slots with no bookings will be removed.'
      : 'Activate this schedule? Slots for the coming days will be generated.';
    if (!confirm(message)) return;

    const request: SlotConfigRequest = {
      dayOfWeek: c.dayOfWeek,
      startTime: hhmm(c.startTime),
      endTime: hhmm(c.endTime),
      slotDurationMin: c.slotDurationMin,
      maxCapacity: c.maxCapacity,
      cutoffMinutes: c.cutoffMinutes,
      extraFee: c.extraFee,
      active: !c.active,
    };
    this.slots.updateConfig(c.id, request).subscribe({
      next: () => {
        this.snackBar.open(c.active ? 'Schedule deactivated' : 'Schedule activated', 'OK', {
          duration: 3000,
        });
        this.res.reload();
      },
      error: (err: HttpErrorResponse) =>
        this.snackBar.open(err.error?.message ?? 'Could not update the schedule', 'OK', {
          duration: 4000,
        }),
    });
  }
}
