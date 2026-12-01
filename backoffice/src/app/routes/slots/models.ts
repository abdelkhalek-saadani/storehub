export type SlotStatus = 'OPEN' | 'FULL' | 'CLOSED' | 'CANCELLED';
export type OverrideStatus = 'OPEN' | 'CLOSED' | 'CANCELLED';
export type ReservationStatus = 'RESERVED' | 'CONFIRMED' | 'RELEASED' | 'EXPIRED';

export interface SlotConfig {
  id: string;
  dayOfWeek: number; // 0 = Sunday ... 6 = Saturday
  startTime: string; // "HH:mm:ss"
  endTime: string;
  slotDurationMin: number;
  maxCapacity: number;
  cutoffMinutes: number;
  extraFee: number | null;
  active: boolean;
}

export interface SlotConfigRequest {
  dayOfWeek: number;
  startTime: string; // "HH:mm"
  endTime: string;
  slotDurationMin: number;
  maxCapacity: number;
  cutoffMinutes: number;
  extraFee: number | null;
  active: boolean;
}

export interface DeliverySlot {
  id: string;
  slotConfigId: string;
  slotDate: string; // yyyy-MM-dd
  startTime: string; // yyyy-MM-ddTHH:mm:ss
  endTime: string;
  maxCapacity: number;
  bookedCount: number;
  status: SlotStatus;
  manualOverride: boolean;
}

export interface SlotOverrideRequest {
  maxCapacity?: number;
  status?: OverrideStatus;
}

export interface SlotReservation {
  id: string;
  slotId: string;
  slotStart: string | null;
  slotEnd: string | null;
  status: ReservationStatus;
  orderId: string | null;
  reservedAt: string;
  expiresAt: string;
}

export interface PagedResult<T> {
  content: T[];
  totalElements: number;
  page: number;
  size: number;
}

export interface ReservationQuery {
  page: number;
  size: number;
  sortBy: string;
  sortDir: 'asc' | 'desc';
  status?: ReservationStatus;
  from?: string; // yyyy-MM-dd
  to?: string; // yyyy-MM-dd, inclusive
}

export const DAY_NAMES = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];
// Monday-first ordering for display
export const dayOrder = (d: number) => (d + 6) % 7;

export const SLOT_STATUSES: SlotStatus[] = ['OPEN', 'FULL', 'CLOSED', 'CANCELLED'];
export const SLOT_STATUS_LABELS: Record<SlotStatus, string> = {
  OPEN: 'Open',
  FULL: 'Full',
  CLOSED: 'Closed',
  CANCELLED: 'Cancelled',
};

export const RESERVATION_STATUSES: ReservationStatus[] = [
  'RESERVED',
  'CONFIRMED',
  'RELEASED',
  'EXPIRED',
];
export const RESERVATION_STATUS_LABELS: Record<ReservationStatus, string> = {
  RESERVED: 'Reserved',
  CONFIRMED: 'Confirmed',
  RELEASED: 'Released',
  EXPIRED: 'Expired',
};

export const hhmm = (time: string) => time.slice(0, 5); // "08:00:00" -> "08:00"
export const timeOf = (dateTime: string) => dateTime.slice(11, 16); // "2026-12-01T10:00:00" -> "10:00"
export const isPast = (dateTime: string) => new Date(dateTime).getTime() <= Date.now();

export function localDate(d = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function addDays(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00`);
  d.setDate(d.getDate() + days);
  return localDate(d);
}

export function daysBetween(from: string, to: string): number {
  return (Date.parse(to) - Date.parse(from)) / 86_400_000;
}
