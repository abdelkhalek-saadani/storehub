import { DatePipe, DecimalPipe } from '@angular/common';
import { Component, computed, inject } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule } from '@angular/material/dialog';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { ACTION_LABELS, STATUS_GROUPS, STATUS_LABELS, isPending } from './models';
import { PaymentsService } from './service';

export interface PaymentDetailsData {
  id: string;
}

@Component({
  selector: 'app-payment-details',
  imports: [DatePipe, DecimalPipe, MatDialogModule, MatButtonModule, MatProgressBarModule],
  template: `
    <h2 mat-dialog-title>
      Payment #{{ data.id.slice(0, 8) }}
      @if (detail(); as p) {
        <span class="chip chip-{{ groups[p.status] }}">{{ labels[p.status] }}</span>
      }
    </h2>

    <mat-dialog-content>
      @if (res.isLoading()) {
        <mat-progress-bar mode="indeterminate" />
      }
      @if (res.error()) {
        <p class="error">Could not load this payment.</p>
      }

      @if (detail(); as p) {
        @if (isPending(p.status)) {
          <p class="notice">
            Waiting for PayPal to confirm. This usually takes a few seconds. Close this window and
            refresh the list.
          </p>
        }

        <dl>
          <dt>Amount</dt>
          <dd class="strong">{{ p.amount | number: '1.2-2' }}</dd>
          <dt>Order</dt>
          <dd class="mono">{{ p.orderId }}</dd>
          <dt>Created</dt>
          <dd>{{ p.createdAt | date: 'medium' }}</dd>
          @if (p.updatedAt) {
            <dt>Updated</dt>
            <dd>{{ p.updatedAt | date: 'medium' }}</dd>
          }
          @if (p.paymentOrderId) {
            <dt>PayPal order</dt>
            <dd class="mono">{{ p.paymentOrderId }}</dd>
          }
          @if (p.authorizationId) {
            <dt>Authorization</dt>
            <dd class="mono">{{ p.authorizationId }}</dd>
          }
          @if (p.captureId) {
            <dt>Capture</dt>
            <dd class="mono">{{ p.captureId }}</dd>
          }
          @if (p.refundId) {
            <dt>Refund</dt>
            <dd class="mono">{{ p.refundId }}</dd>
          }
        </dl>

        <h3>History</h3>
        <table class="audit">
          <thead>
            <tr>
              <th>When</th>
              <th>Change</th>
              <th>Reason</th>
              <th>By</th>
            </tr>
          </thead>
          <tbody>
            @for (a of p.audit; track $index) {
              <tr>
                <td class="nowrap">{{ a.timestamp | date: 'medium' }}</td>
                <td class="nowrap">
                  {{ a.oldStatus ? labels[a.oldStatus] : 'New' }} →
                  <strong>{{ labels[a.newStatus] }}</strong>
                </td>
                <td>{{ a.reason || '—' }}</td>
                <td>{{ a.createdBy || '—' }}</td>
              </tr>
            }
          </tbody>
        </table>
      }
    </mat-dialog-content>

    <mat-dialog-actions align="end">
      <button mat-button mat-dialog-close>Close</button>
      @if (detail(); as p) {
        @for (a of p.actions; track a) {
          <button mat-flat-button [mat-dialog-close]="a">{{ actionLabels[a] }}</button>
        }
      }
    </mat-dialog-actions>
  `,
  styles: `
    h3 {
      margin: 20px 0 6px;
      font-size: 14px;
    }
    dl {
      display: grid;
      grid-template-columns: 120px 1fr;
      gap: 6px 16px;
      margin: 8px 0 0;
    }
    dd {
      margin: 0;
    }
    dt {
      opacity: 0.7;
    }
    .strong {
      font-weight: 600;
    }
    .mono {
      font-family: monospace;
      font-size: 12px;
      word-break: break-all;
    }
    .nowrap {
      white-space: nowrap;
    }
    .audit {
      width: 100%;
      border-collapse: collapse;
    }
    .audit th,
    .audit td {
      padding: 6px 8px;
      text-align: left;
      border-bottom: 1px solid color-mix(in srgb, currentColor 15%, transparent);
    }
    .notice {
      padding: 10px 12px;
      border-radius: 8px;
      background: color-mix(in srgb, #ed6c02 14%, transparent);
    }
    .error {
      color: #d32f2f;
    }
    .chip {
      margin-left: 8px;
      padding: 2px 10px;
      border-radius: 12px;
      font-size: 12px;
      font-weight: 400;
      vertical-align: middle;
      background: color-mix(in srgb, currentColor 12%, transparent);
    }
    .chip-waiting {
      color: #1976d2;
    }
    .chip-progress {
      color: #ed6c02;
    }
    .chip-good {
      color: #2e7d32;
    }
    .chip-closed {
      color: #757575;
    }
  `,
})
export class PaymentDetails {
  private readonly payments = inject(PaymentsService);
  readonly data = inject<PaymentDetailsData>(MAT_DIALOG_DATA);

  readonly labels = STATUS_LABELS;
  readonly groups = STATUS_GROUPS;
  readonly actionLabels = ACTION_LABELS;
  readonly isPending = isPending;

  readonly res = rxResource({
    params: () => this.data.id,
    stream: ({ params }) => this.payments.get(params),
  });
  readonly detail = computed(() => (this.res.hasValue() ? this.res.value() : undefined));
}
