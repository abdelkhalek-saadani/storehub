import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { PagedResult } from '../inventory/inventory.model';
import { ReservationQuery, StockReservation } from './models';
import { ConfigService } from '@core/ConfigService';

@Injectable({ providedIn: 'root' })
export class StockReservationsService {
  private readonly http = inject(HttpClient);
  private readonly config = inject(ConfigService);

  private get url() {
    return `${this.config.get().catalogApiUrl}/api/admin/inventory/reservations`;
  }

  list(q: ReservationQuery): Observable<PagedResult<StockReservation>> {
    let params = new HttpParams()
      .set('page', q.page)
      .set('size', q.size)
      .set('sortBy', q.sortBy)
      .set('sortDir', q.sortDir);
    if (q.productId) params = params.set('productId', q.productId);
    if (q.orderId) params = params.set('orderId', q.orderId);
    if (q.status) params = params.set('status', q.status);
    if (q.overdue) params = params.set('overdue', true);
    if (q.from) params = params.set('from', q.from);
    if (q.to) params = params.set('to', q.to);
    return this.http.get<PagedResult<StockReservation>>(this.url, { params });
  }

  release(id: string): Observable<StockReservation> {
    return this.http.post<StockReservation>(`${this.url}/${id}/release`, {});
  }
}
