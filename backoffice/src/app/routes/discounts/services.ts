import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { Discount, DiscountRequest } from './models';
import {ConfigService} from '@core/ConfigService';

@Injectable({ providedIn: 'root' })
export class DiscountsService {
  private readonly http = inject(HttpClient);
  private readonly config = inject(ConfigService);

  private get url() {
    return `${this.config.get().catalogApiUrl}/api/admin/discounts`;
  }

  list(): Observable<Discount[]> {
    return this.http.get<Discount[]>(this.url);
  }

  create(request: DiscountRequest): Observable<Discount> {
    return this.http.post<Discount>(this.url, request);
  }

  update(id: string, request: DiscountRequest): Observable<Discount> {
    return this.http.put<Discount>(`${this.url}/${id}`, request);
  }

  delete(id: string): Observable<void> {
    return this.http.delete<void>(`${this.url}/${id}`);
  }
}
