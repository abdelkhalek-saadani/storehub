import { DatePipe } from '@angular/common';
import { Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule } from '@angular/material/dialog';
import { MOVEMENT_TYPE_LABELS, StockMovement } from './inventory.model';

export interface MovementDetailsData {
  movement: StockMovement;
  productName: string;
}

@Component({
  selector: 'app-movement-details',
  imports: [DatePipe, MatDialogModule, MatButtonModule],
  template: `
    <h2 mat-dialog-title>Movement details</h2>
    <mat-dialog-content>
      <dl>
        <dt>Date</dt>
        <dd>{{ data.movement.createdAt | date: 'medium' }}</dd>

        <dt>Product</dt>
        <dd>{{ data.productName }}</dd>

        <dt>Type</dt>
        <dd>{{ labels[data.movement.type] }}</dd>

        <dt>Quantity change</dt>
        <dd>{{ data.movement.quantityDelta > 0 ? '+' : '' }}{{ data.movement.quantityDelta }}</dd>

        @if (data.movement.referenceId) {
          <dt>Order reference</dt>
          <dd class="mono">{{ data.movement.referenceId }}</dd>
        }

        <dt>Note</dt>
        <dd class="note">{{ data.movement.note || '—' }}</dd>

        <dt>Movement ID</dt>
        <dd class="mono">{{ data.movement.id }}</dd>
      </dl>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button mat-dialog-close>Close</button>
    </mat-dialog-actions>
  `,
  styles: `
    dl {
      display: grid;
      grid-template-columns: 140px 1fr;
      gap: 8px 16px;
      margin: 0;
    }
    dt {
      opacity: 0.7;
    }
    dd {
      margin: 0;
    }
    .mono {
      font-family: monospace;
      font-size: 12px;
      word-break: break-all;
    }
    .note {
      white-space: pre-wrap;
    }
  `,
})
export class MovementDetails {
  readonly data = inject<MovementDetailsData>(MAT_DIALOG_DATA);
  readonly labels = MOVEMENT_TYPE_LABELS;
}
