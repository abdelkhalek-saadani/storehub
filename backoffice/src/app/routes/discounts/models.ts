export type DiscountType = 'PERCENTAGE_OFF' | 'FIXED_AMOUNT_OFF' | 'BUY_X_GET_Y' | 'QUANTITY';

// "ruleType" is the discriminator the backend uses to pick the right rule class
export type DiscountRule =
  | { ruleType: 'PERCENTAGE_OFF'; percent: number }
  | { ruleType: 'FIXED_AMOUNT_OFF'; amount: number }
  | { ruleType: 'BUY_X_GET_Y'; requiredQty: number; freeQty: number }
  | { ruleType: 'QUANTITY'; minimumQuantity: number; percentage: number };

export interface Discount {
  name: string;
  id: string;
  type: DiscountType;
  rule: DiscountRule;
  startsAt: string; // ISO instant
  endsAt: string; // ISO instant
  productIds: string[];
}

export interface DiscountRequest {
  name: string;
  rule: DiscountRule;
  startsAt: string;
  endsAt: string;
  productIds: string[];
}

export type DiscountStatus = 'scheduled' | 'active' | 'expired';

export const DISCOUNT_TYPES: DiscountType[] = [
  'PERCENTAGE_OFF',
  'FIXED_AMOUNT_OFF',
  'BUY_X_GET_Y',
  'QUANTITY',
];

export const DISCOUNT_TYPE_LABELS: Record<DiscountType, string> = {
  PERCENTAGE_OFF: 'Percentage off',
  FIXED_AMOUNT_OFF: 'Fixed amount off',
  BUY_X_GET_Y: 'Buy X, get Y free',
  QUANTITY: 'Quantity discount',
};

export const DISCOUNT_TYPE_HINTS: Record<DiscountType, string> = {
  PERCENTAGE_OFF: 'Takes a percentage off the price of the selected products.',
  FIXED_AMOUNT_OFF: 'Takes a fixed amount off the price of the selected products.',
  BUY_X_GET_Y: 'For every X units bought, Y units are free.',
  QUANTITY: 'Percentage off when the customer buys at least a minimum quantity.',
};

export const DISCOUNT_STATUS_LABELS: Record<DiscountStatus, string> = {
  scheduled: 'Scheduled',
  active: 'Active',
  expired: 'Expired',
};

export function describeRule(rule: DiscountRule): string {
  switch (rule.ruleType) {
    case 'PERCENTAGE_OFF':
      return `${rule.percent}% off`;
    case 'FIXED_AMOUNT_OFF':
      return `${rule.amount.toFixed(2)} off`;
    case 'BUY_X_GET_Y':
      return `Buy ${rule.requiredQty}, get ${rule.freeQty} free`;
    case 'QUANTITY':
      return `${rule.percentage}% off from ${rule.minimumQuantity} units`;
  }
}

// Same boundaries as the backend: starts inclusive, ends exclusive
export function statusOf(
  d: { startsAt: string; endsAt: string },
  now = Date.now(),
): DiscountStatus {
  if (now < Date.parse(d.startsAt)) return 'scheduled';
  if (now >= Date.parse(d.endsAt)) return 'expired';
  return 'active';
}

// ISO instant -> "yyyy-MM-ddTHH:mm" in the browser's time zone (for <input type="datetime-local">)
export function toLocalInput(iso: string): string {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

// "yyyy-MM-ddTHH:mm" (local time) -> ISO instant
export function fromLocalInput(value: string): string {
  return new Date(value).toISOString();
}
