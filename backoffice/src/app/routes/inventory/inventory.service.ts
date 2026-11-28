import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { CreateMovement, MovementQuery, PagedResult, StockMovement } from './inventory.model';
import {ConfigService} from '@core/ConfigService';

@Injectable({ providedIn: 'root' })
export class InventoryService {
  private readonly http = inject(HttpClient);
  private readonly config = inject(ConfigService);

  private get url() {
    return `${this.config.get().catalogApiUrl}/api/admin/inventory/movements`;
  }

  list(query: MovementQuery): Observable<PagedResult<StockMovement>> {
    let params = new HttpParams()
      .set('page', query.page)
      .set('size', query.size)
      .set('sortBy', query.sortBy)
      .set('sortDir', query.sortDir);
    if (query.productId) params = params.set('productId', query.productId);
    if (query.type) params = params.set('type', query.type);
    if (query.from) params = params.set('from', query.from);
    if (query.to) params = params.set('to', query.to);
    if (query.q) params = params.set('q', query.q);
    return this.http.get<PagedResult<StockMovement>>(this.url, { params });
  }

  create(movement: CreateMovement): Observable<StockMovement> {
    return this.http.post<StockMovement>(this.url, movement);
  }
}
