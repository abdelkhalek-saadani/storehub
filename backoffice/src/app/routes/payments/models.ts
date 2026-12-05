export type PaymentStatus =
  | 'CREATED'
  | 'APPROVED'
  | 'AUTHORIZE_PENDING'
  | 'AUTHORIZED'
  | 'CAPTURE_PENDING'
  | 'CAPTURED'
  | 'CANCEL_PENDING'
  | 'CANCELLED'
  | 'REFUND_PENDING'
  | 'REFUNDED';

export type PaymentAction = 'CAPTURE' | 'REFUND' | 'VOID';

export interface AdminPaymentSummary {
  id: string;
  orderId: string;
  amount: number;
  status: PaymentStatus;
  createdAt: string; // server local time, no zone
  updatedAt: string | null;
  actions: PaymentAction[];
}

export interface AuditEntry {
  oldStatus: PaymentStatus | null;
  newStatus: PaymentStatus;
  reason: string | null;
  createdBy: string | null;
  timestamp: string;
}

export interface AdminPaymentDetail extends AdminPaymentSummary {
  paymentOrderId: string | null;
  authorizationId: string | null;
  captureId: string | null;
  refundId: string | null;
  audit: AuditEntry[];
}

export interface PaymentQuery {
  page: number;
  size: number;
  sortBy: string;
  sortDir: 'asc' | 'desc';
  status?: PaymentStatus;
  from?: string; // yyyy-MM-dd
  to?: string; // yyyy-MM-dd, inclusive
  q?: string; // payment id, order id or exact PayPal reference
}

export const PAYMENT_STATUSES: PaymentStatus[] = [
  'CREATED',
  'APPROVED',
  'AUTHORIZE_PENDING',
  'AUTHORIZED',
  'CAPTURE_PENDING',
  'CAPTURED',
  'CANCEL_PENDING',
  'CANCELLED',
  'REFUND_PENDING',
  'REFUNDED',
];

export const STATUS_LABELS: Record<PaymentStatus, string> = {
  CREATED: 'Created',
  APPROVED: 'Approved by customer',
  AUTHORIZE_PENDING: 'Authorizing',
  AUTHORIZED: 'Authorized',
  CAPTURE_PENDING: 'Capturing',
  CAPTURED: 'Captured',
  CANCEL_PENDING: 'Cancelling',
  CANCELLED: 'Cancelled',
  REFUND_PENDING: 'Refunding',
  REFUNDED: 'Refunded',
};

export type StatusGroup = 'waiting' | 'progress' | 'good' | 'closed';

export const STATUS_GROUPS: Record<PaymentStatus, StatusGroup> = {
  CREATED: 'waiting',
  APPROVED: 'waiting',
  AUTHORIZE_PENDING: 'progress',
  CAPTURE_PENDING: 'progress',
  CANCEL_PENDING: 'progress',
  REFUND_PENDING: 'progress',
  AUTHORIZED: 'good',
  CAPTURED: 'good',
  CANCELLED: 'closed',
  REFUNDED: 'closed',
};

export const ACTION_LABELS: Record<PaymentAction, string> = {
  CAPTURE: 'Capture payment',
  REFUND: 'Refund payment',
  VOID: 'Cancel payment',
};

export const ACTION_ICONS: Record<PaymentAction, string> = {
  CAPTURE: 'price_check',
  REFUND: 'undo',
  VOID: 'cancel',
};

export const isPending = (status: PaymentStatus) => status.endsWith('_PENDING');

export function confirmText(action: PaymentAction, amount: number): string {
  const amt = amount.toFixed(2);
  switch (action) {
    case 'CAPTURE':
      return `Capture ${amt}? The customer will be charged now.`;
    case 'REFUND':
      return `Refund ${amt}? The full amount goes back to the customer. This cannot be undone.`;
    case 'VOID':
      return `Cancel payment, this will refund ${amt}? This cannot be undone.`;
  }
}
