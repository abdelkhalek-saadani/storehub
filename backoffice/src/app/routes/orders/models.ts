export type OrderStatus =
  | 'CREATED'
  | 'AWAITING_PAYMENT'
  | 'PROCESSING_PAYMENT'
  | 'PAYMENT_AUTHORIZED'
  | 'PAYMENT_CAPTURED'
  | 'PAYMENT_FAILED'
  | 'VOID_REQUESTED'
  | 'PAYMENT_VOIDED'
  | 'PAYMENT_REFUNDED'
  | 'SHIPPED'
  | 'DELIVERED';

export type OrderAction = 'SHIP' | 'DELIVER' | 'CANCEL';

export interface Address {
  type: 'HOME' | 'OFFICE' | 'APARTMENT';
  street: string;
  city: string;
  apartmentNumber: string | null;
  zipCode: string;
  deliveryInstructions: string | null;
}

export interface AdminOrderSummary {
  id: string;
  createdAt: string; // server local time, no zone
  email: string | null;
  guest: boolean;
  status: OrderStatus;
  finalTotal: number;
  actions: OrderAction[];
}

export interface AdminOrderItem {
  productId: string;
  productName: string;
  quantity: number;
  unitPrice: number;
  originalLineTotal: number;
  discountAmount: number;
  appliedOfferLabel: string | null;
  finalLineTotal: number;
}

export interface AdminOrderDetail {
  id: string;
  createdAt: string;
  updatedAt: string | null;
  email: string | null;
  guest: boolean;
  status: OrderStatus;
  originalTotal: number;
  totalDiscount: number;
  deliveryFee: number;
  finalTotal: number;
  deliveryAddress: Address | null;
  billingAddress: string | null;
  slotId: string | null;
  paymentOrderId: string | null;
  paymentId: string | null;
  items: AdminOrderItem[];
  actions: OrderAction[];
}

export interface OrderQuery {
  page: number;
  size: number;
  sortBy: string;
  sortDir: 'asc' | 'desc';
  status?: OrderStatus;
  from?: string; // yyyy-MM-dd
  to?: string; // yyyy-MM-dd, inclusive
  q?: string; // order id or part of the email
}

export const ORDER_STATUSES: OrderStatus[] = [
  'CREATED',
  'AWAITING_PAYMENT',
  'PROCESSING_PAYMENT',
  'PAYMENT_AUTHORIZED',
  'PAYMENT_CAPTURED',
  'SHIPPED',
  'DELIVERED',
  'PAYMENT_FAILED',
  'VOID_REQUESTED',
  'PAYMENT_VOIDED',
  'PAYMENT_REFUNDED',
];

export const STATUS_LABELS: Record<OrderStatus, string> = {
  CREATED: 'Created',
  AWAITING_PAYMENT: 'Awaiting payment',
  PROCESSING_PAYMENT: 'Processing payment',
  PAYMENT_AUTHORIZED: 'Payment authorized',
  PAYMENT_CAPTURED: 'Payment captured',
  PAYMENT_FAILED: 'Payment failed',
  VOID_REQUESTED: 'Cancel requested',
  PAYMENT_VOIDED: 'Cancelled',
  PAYMENT_REFUNDED: 'Refunded',
  SHIPPED: 'Shipped',
  DELIVERED: 'Delivered',
};

export type StatusGroup = 'pending' | 'paid' | 'shipped' | 'done' | 'issue';

export const STATUS_GROUPS: Record<OrderStatus, StatusGroup> = {
  CREATED: 'pending',
  AWAITING_PAYMENT: 'pending',
  PROCESSING_PAYMENT: 'pending',
  PAYMENT_AUTHORIZED: 'paid',
  PAYMENT_CAPTURED: 'paid',
  SHIPPED: 'shipped',
  DELIVERED: 'done',
  PAYMENT_FAILED: 'issue',
  VOID_REQUESTED: 'issue',
  PAYMENT_VOIDED: 'issue',
  PAYMENT_REFUNDED: 'issue',
};

export const ACTION_LABELS: Record<OrderAction, string> = {
  SHIP: 'Mark as shipped',
  DELIVER: 'Mark as delivered',
  CANCEL: 'Cancel order',
};

export const ACTION_ICONS: Record<OrderAction, string> = {
  SHIP: 'local_shipping',
  DELIVER: 'task_alt',
  CANCEL: 'cancel',
};

export const ACTION_CONFIRM: Record<OrderAction, string> = {
  SHIP: 'Mark this order as shipped? The customer will see it as shipped.',
  DELIVER: 'Mark this order as delivered?',
  CANCEL:
    'Cancel this order? The payment authorization will be voided, so the customer will not be charged. This cannot be undone.',
};
