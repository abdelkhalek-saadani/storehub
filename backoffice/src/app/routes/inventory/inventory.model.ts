export type MovementType = 'NEW_BATCH' | 'DEDUCT' | 'ADJUSTMENT';

export interface StockMovement {
  id: string;
  productId: string;
  type: MovementType;
  quantityDelta: number;
  referenceId: string | null;
  note: string | null;
  createdAt: string; // ISO instant
}

export interface PagedResult<T> {
  content: T[];
  totalElements: number;
  page: number;
  size: number;
}

export interface MovementQuery {
  page: number;
  size: number;
  sortBy: string;
  sortDir: 'asc' | 'desc';
  productId?: string;
  type?: MovementType;
  from?: string; // ISO instant, inclusive
  to?: string; // ISO instant, exclusive
  q?: string;
}

export interface CreateMovement {
  productId: string;
  type: 'NEW_BATCH' | 'ADJUSTMENT';
  quantityDelta: number; // signed
  expiryDate: string | null; // yyyy-MM-dd
  note: string | null;
}

export const MOVEMENT_TYPE_LABELS: Record<MovementType, string> = {
  NEW_BATCH: 'New batch',
  ADJUSTMENT: 'Adjustment',
  DEDUCT: 'Order deduction',
};
