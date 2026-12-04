import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, tap } from 'rxjs';
import { PagedResult } from '../inventory/inventory.model';
import { AdminOrderDetail, AdminOrderSummary, OrderAction, OrderQuery } from './models';
import { ConfigService } from '@core/ConfigService';

@Injectable({ providedIn: 'root' })
export class OrdersService {
  private readonly http = inject(HttpClient);
  private readonly config = inject(ConfigService);

  private get url() {
    return `${this.config.get().orderApiUrl}/api/admin/orders`;
  }

  list(q: OrderQuery): Observable<PagedResult<AdminOrderSummary>> {
    let params = new HttpParams()
      .set('page', q.page)
      .set('size', q.size)
      .set('sortBy', q.sortBy)
      .set('sortDir', q.sortDir);
    if (q.status) params = params.set('status', q.status);
    if (q.from) params = params.set('from', q.from);
    if (q.to) params = params.set('to', q.to);
    if (q.q) params = params.set('q', q.q);
    return this.http.get<PagedResult<AdminOrderSummary>>(this.url, { params });
  }

  get(id: string): Observable<AdminOrderDetail> {
    return this.http
      .get<AdminOrderDetail>(`${this.url}/${id}`)
      .pipe(tap((res) => console.log(res)));
  }

  // SHIP -> /ship, DELIVER -> /deliver, CANCEL -> /cancel
  act(id: string, action: OrderAction): Observable<AdminOrderDetail> {
    return this.http.post<AdminOrderDetail>(`${this.url}/${id}/${action.toLowerCase()}`, {});
  }
}
