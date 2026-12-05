import { DatePipe, DecimalPipe, TitleCasePipe } from '@angular/common';
import { Component, computed, inject } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule } from '@angular/material/dialog';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { ACTION_LABELS, STATUS_GROUPS, STATUS_LABELS } from './models';
import { OrdersService } from './service';
import { SlotsService } from '../slots/service';
import { timeOf } from '../slots/models';
import { RouterLink } from '@angular/router';

export interface OrderDetailsData {
  id: string;
}

// Closes with the chosen OrderAction (or nothing); the list page runs it
@Component({
  selector: 'app-order-details',
  imports: [
    DatePipe,
    DecimalPipe,
    TitleCasePipe,
    MatDialogModule,
    MatButtonModule,
    MatProgressBarModule,
    RouterLink,
  ],
  template: `
    <h2 mat-dialog-title>
      Order #{{ data.id.slice(0, 8) }}
      @if (detail(); as o) {
        <span class="chip chip-{{ groups[o.status] }}">{{ labels[o.status] }}</span>
      }
    </h2>

    <mat-dialog-content>
      @if (res.isLoading()) {
        <mat-progress-bar mode="indeterminate" />
      }
      @if (res.error()) {
        <p class="error">Could not load this order.</p>
      }

      @if (detail(); as o) {
        <dl>
          <dt>Placed</dt>
          <dd>{{ o.createdAt | date: 'medium' }}</dd>
          <dt>Customer</dt>
          <dd>
            {{ o.email || '—' }}
            @if (o.guest) {
              <span class="muted">(guest)</span>
            }
          </dd>

          <dt>Delivery slot</dt>
          <dd>
            @if (!o.slotId) {
              —
            } @else if (slot()) {
              @if (slot(); as s) {
                {{ s.startTime | date: 'EEE, d MMM y' }} · {{ timeOf(s.startTime) }}–{{
                  timeOf(s.endTime)
                }}
              }
            } @else if (slotRes.error()) {
              <span class="muted">Not available</span>
            } @else {
              <span class="muted">Loading…</span>
            }
          </dd>

          @if (o.paymentOrderId) {
            <dt>Payment ref.</dt>
            <dd class="mono">{{ o.paymentOrderId }}</dd>
          }
        </dl>

        @if (o.deliveryAddress; as a) {
          <h3>Delivery address</h3>
          <p class="address">
            {{ a.type | titlecase }}<br />
            {{ a.street }}
            @if (a.apartmentNumber) {
              , apt. {{ a.apartmentNumber }}
            }
            <br />
            {{ a.zipCode }} {{ a.city }}
            @if (a.deliveryInstructions) {
              <br /><span class="muted">{{ a.deliveryInstructions }}</span>
            }
          </p>
        }
        @if (o.billingAddress) {
          <h3>Billing address</h3>
          <p class="address">{{ o.billingAddress }}</p>
        }

        <h3>Items</h3>
        <table class="items">
          <thead>
            <tr>
              <th>Product</th>
              <th class="num">Qty</th>
              <th class="num">Unit price</th>
              <th class="num">Discount</th>
              <th class="num">Label</th>
              <th class="num">Total</th>
            </tr>
          </thead>
          <tbody>
            @for (i of o.items; track i.productId) {
              <tr>
                <td>{{ i.productName }}</td>
                <td class="num">{{ i.quantity }}</td>
                <td class="num">{{ i.unitPrice | number: '1.2-2' }}</td>
                <td class="num">
                  {{
                    i.discountAmount != 0
                      ? '−' + (Math.abs(i.discountAmount) | number: '1.2-2')
                      : '—'
                  }}
                </td>
                <td>
                  {{ i.appliedOfferLabel ?? '—' }}
                </td>
                <td class="num">{{ i.finalLineTotal | number: '1.2-2' }}</td>
              </tr>
            }
          </tbody>
        </table>

        <dl class="totals">
          <dt>Items</dt>
          <dd>{{ o.originalTotal | number: '1.2-2' }}</dd>
          @if (o.totalDiscount > 0) {
            <dt>Discounts</dt>
            <dd>−{{ o.totalDiscount | number: '1.2-2' }}</dd>
          }
          <dt>Delivery fee</dt>
          <dd>{{ o.deliveryFee | number: '1.2-2' }}</dd>
          <dt class="strong">Total</dt>
          <dd class="strong">{{ o.finalTotal | number: '1.2-2' }}</dd>
        </dl>
      }
    </mat-dialog-content>

    <mat-dialog-actions align="end">
      <button mat-button mat-dialog-close>Close</button>
      @if (detail(); as o) {
        @if (o.paymentId) {
          <a
            mat-button
            mat-dialog-close
            [routerLink]="['/payments']"
            [queryParams]="{ q: o.paymentId }"
          >
            View payment
          </a>
        }
        @for (a of o.actions; track a) {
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
      grid-template-columns: 110px 1fr;
      gap: 6px 16px;
      margin: 8px 0 0;
    }
    dd {
      margin: 0;
    }
    dt {
      opacity: 0.7;
    }
    .address {
      margin: 0;
    }
    .muted {
      opacity: 0.7;
    }
    .mono {
      font-family: monospace;
      font-size: 12px;
      word-break: break-all;
    }
    .items {
      width: 100%;
      border-collapse: collapse;
    }
    .items th,
    .items td {
      padding: 6px 8px;
      text-align: left;
      border-bottom: 1px solid color-mix(in srgb, currentColor 15%, transparent);
    }
    .num {
      text-align: right !important;
      white-space: nowrap;
    }
    .totals {
      grid-template-columns: 1fr auto;
      margin-top: 12px;
      text-align: right;
    }
    .totals dt {
      opacity: 1;
    }
    .strong {
      font-weight: 600;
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
    .chip-pending {
      color: #1976d2;
    }
    .chip-paid {
      color: #2e7d32;
    }
    .chip-shipped {
      color: #ed6c02;
    }
    .chip-done {
      color: #2e7d32;
    }
    .chip-issue {
      color: #757575;
    }
  `,
})
export class OrderDetails {
  private readonly orders = inject(OrdersService);
  readonly data = inject<OrderDetailsData>(MAT_DIALOG_DATA);

  readonly labels = STATUS_LABELS;
  readonly groups = STATUS_GROUPS;
  readonly actionLabels = ACTION_LABELS;

  readonly res = rxResource({
    params: () => this.data.id,
    stream: ({ params }) => this.orders.get(params),
  });
  readonly detail = computed(() => (this.res.hasValue() ? this.res.value() : undefined));

  private readonly slots = inject(SlotsService);
  readonly timeOf = timeOf;

  // Loads once the order has arrived. Stays idle if the order has no slot.
  readonly slotRes = rxResource({
    params: () => this.detail()?.slotId ?? undefined,
    stream: ({ params }) => this.slots.getSlot(params),
  });
  readonly slot = computed(() => (this.slotRes.hasValue() ? this.slotRes.value() : undefined));
  protected readonly Math = Math;
}
