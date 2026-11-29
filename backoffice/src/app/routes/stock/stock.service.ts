import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { StockItem } from './stock.model';
import {ConfigService} from '@core/ConfigService';

@Injectable({ providedIn: 'root' })
export class StockService {
  private readonly http = inject(HttpClient);
  private readonly config = inject(ConfigService);

  list(): Observable<StockItem[]> {
    return this.http.get<StockItem[]>(
      `${this.config.get().catalogApiUrl}/api/admin/inventory/stock`,
    );
  }

  updateReorderLevel(productId: string, reorderLevel: number): Observable<StockItem> {
    return this.http.patch<StockItem>(
      `${this.config.get().catalogApiUrl}/api/admin/inventory/stock/${productId}`,
      { reorderLevel },
    );
  }
}
