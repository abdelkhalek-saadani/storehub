import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { PagedResult } from '../inventory/inventory.model';
import { AdminPaymentDetail, AdminPaymentSummary, PaymentAction, PaymentQuery } from './models';
import { ConfigService } from '@core/ConfigService';

@Injectable({ providedIn: 'root' })
export class PaymentsService {
  private readonly http = inject(HttpClient);
  private readonly config = inject(ConfigService);

  private get url() {
    return `${this.config.get().paymentApiUrl}/api/admin/payments`;
  }

  list(q: PaymentQuery): Observable<PagedResult<AdminPaymentSummary>> {
    let params = new HttpParams()
      .set('page', q.page)
      .set('size', q.size)
      .set('sortBy', q.sortBy)
      .set('sortDir', q.sortDir);
    if (q.status) params = params.set('status', q.status);
    if (q.from) params = params.set('from', q.from);
    if (q.to) params = params.set('to', q.to);
    if (q.q) params = params.set('q', q.q);
    return this.http.get<PagedResult<AdminPaymentSummary>>(this.url, { params });
  }

  get(id: string): Observable<AdminPaymentDetail> {
    return this.http.get<AdminPaymentDetail>(`${this.url}/${id}`);
  }

  // CAPTURE -> /capture, REFUND -> /refund, VOID -> /
  act(id: string, action: PaymentAction): Observable<AdminPaymentDetail> {
    return this.http.post<AdminPaymentDetail>(`${this.url}/${id}/${action.toLowerCase()}`, {});
  }
}
