export type ReservationStatus = 'ACTIVE' | 'CONFIRMED' | 'RELEASED' | 'EXPIRED';

// "OVERDUE" is a filter choice, not a stored status: ACTIVE and past its expiry
export type StatusFilter = ReservationStatus | 'OVERDUE';

export interface StockReservation {
  id: string;
  productId: string;
  orderId: string | null; // null until the order is created
  quantity: number;
  status: ReservationStatus;
  createdAt: string; // ISO instant
  expiresAt: string;
  resolvedAt: string | null;
}

export interface ReservationQuery {
  page: number;
  size: number;
  sortBy: string;
  sortDir: 'asc' | 'desc';
  productId?: string;
  orderId?: string;
  status?: ReservationStatus;
  overdue?: boolean;
  from?: string; // ISO instant, inclusive
  to?: string; // ISO instant, exclusive
}

export const STATUS_LABELS: Record<ReservationStatus, string> = {
  ACTIVE: 'Active',
  CONFIRMED: 'Confirmed',
  RELEASED: 'Released',
  EXPIRED: 'Expired',
};

export const STATUS_OPTIONS: { value: StatusFilter; label: string }[] = [
  { value: 'ACTIVE', label: 'Active' },
  { value: 'OVERDUE', label: 'Active, hold expired' },
  { value: 'CONFIRMED', label: 'Confirmed' },
  { value: 'RELEASED', label: 'Released' },
  { value: 'EXPIRED', label: 'Expired' },
];

export const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isOverdue(r: Pick<StockReservation, 'status' | 'expiresAt'>): boolean {
  return r.status === 'ACTIVE' && Date.parse(r.expiresAt) <= Date.now();
}
