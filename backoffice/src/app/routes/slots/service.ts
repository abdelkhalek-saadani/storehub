import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import {
  DeliverySlot,
  PagedResult,
  ReservationQuery,
  SlotConfig,
  SlotConfigRequest,
  SlotOverrideRequest,
  SlotReservation,
} from './models';
import { ConfigService } from '@core/ConfigService';

@Injectable({ providedIn: 'root' })
export class SlotsService {
  private readonly http = inject(HttpClient);
  private readonly config = inject(ConfigService);

  private get api() {
    return `${this.config.get().catalogApiUrl}/api/admin`;
  }

  listConfigs(): Observable<SlotConfig[]> {
    return this.http.get<SlotConfig[]>(`${this.api}/slot-configs`);
  }

  createConfig(request: SlotConfigRequest): Observable<SlotConfig> {
    return this.http.post<SlotConfig>(`${this.api}/slot-configs`, request);
  }

  updateConfig(id: string, request: SlotConfigRequest): Observable<SlotConfig> {
    return this.http.put<SlotConfig>(`${this.api}/slot-configs/${id}`, request);
  }

  listSlots(from: string, to: string): Observable<DeliverySlot[]> {
    const params = new HttpParams().set('from', from).set('to', to);
    return this.http.get<DeliverySlot[]>(`${this.api}/slots`, { params });
  }

  overrideSlot(id: string, request: SlotOverrideRequest): Observable<DeliverySlot> {
    return this.http.patch<DeliverySlot>(`${this.api}/slots/${id}`, request);
  }

  listReservations(q: ReservationQuery): Observable<PagedResult<SlotReservation>> {
    let params = new HttpParams()
      .set('page', q.page)
      .set('size', q.size)
      .set('sortBy', q.sortBy)
      .set('sortDir', q.sortDir);
    if (q.status) params = params.set('status', q.status);
    if (q.from) params = params.set('from', q.from);
    if (q.to) params = params.set('to', q.to);
    return this.http.get<PagedResult<SlotReservation>>(`${this.api}/slot-reservations`, { params });
  }

  getSlot(id: string): Observable<DeliverySlot> {
    return this.http.get<DeliverySlot>(
      `${this.config.get().catalogApiUrl}/api/delivery-slots/${id}`,
    );
  }
}
