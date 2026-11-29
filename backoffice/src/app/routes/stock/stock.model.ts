export interface StockItem {
  productId: string;
  quantityOnHand: number;
  quantityReserved: number;
  quantityAvailable: number;
  reorderLevel: number;
  expiryDate: string | null; // yyyy-MM-dd (earliest expiry across batches)
}

// A stock row joined with its product, for display
export interface StockRow extends StockItem {
  name: string;
  sku: string;
}

export type StockLevel = 'in' | 'low' | 'out';
export type StockStatusFilter = 'all' | StockLevel | 'reserved';
export type ExpiryFilter = 'all' | 'expired' | 'soon' | 'none';
export type ExpiryState = 'expired' | 'soon' | 'ok' | 'none';

export const EXPIRY_SOON_DAYS = 30;

export const STOCK_LEVEL_LABELS: Record<StockLevel, string> = {
  in: 'In stock',
  low: 'Low stock',
  out: 'Out of stock',
};

export function levelOf(quantityAvailable: number, threshold: number): StockLevel {
  if (quantityAvailable <= 0) return 'out';
  return quantityAvailable <= threshold ? 'low' : 'in';
}

export function expiryOf(date: string | null): { state: ExpiryState; days: number } {
  if (!date) return { state: 'none', days: 0 };
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const expiry = new Date(`${date}T00:00:00`);
  const days = Math.round((expiry.getTime() - today.getTime()) / 86_400_000);
  if (days < 0) return { state: 'expired', days };
  if (days <= EXPIRY_SOON_DAYS) return { state: 'soon', days };
  return { state: 'ok', days };
}
