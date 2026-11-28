import {inject, Injectable} from '@angular/core';
import {Observable } from 'rxjs';
import {CreateProduct, Product, UpdateProduct} from './models/product.model';
import {HttpClient} from '@angular/common/http';
import {ConfigService} from '@core/ConfigService';

@Injectable({ providedIn: 'root' })
export class ProductsService {


  private readonly http = inject(HttpClient);
  private readonly config = inject(ConfigService);
  private categoriesUrl = `${this.config.get().catalogApiUrl}/api/admin/subcategories`;

  list(): Observable<Product[]> {
    return this.http.get<Product[]>(`${this.config.get().catalogApiUrl}/api/admin/products`);
  }

  create (data: CreateProduct, image?:File): Observable<Product> {
    const fd = new FormData();
    fd.append('product', new Blob([JSON.stringify(data)], { type: 'application/json' }));
    if (image) fd.append('image', image);
    return this.http.post<Product>(`${this.config.get().catalogApiUrl}/api/products`, fd);
  }

  update(id: string, data: UpdateProduct, image?: File): Observable<void> {
    const fd = new FormData();
    fd.append('product', new Blob([JSON.stringify(data)], { type: 'application/json' }));
    if (image) fd.append('image', image);
    return this.http.put<void>(`${this.config.get().catalogApiUrl}/api/admin/products/${id}`, fd);
  }

  delete(id: string): Observable<void> {
    return this.http.delete<void>(`${this.config.get().catalogApiUrl}/api/admin/products/${id}`);
  }

  getSubCategories(): Observable<CategoryResponse[]> {
    return this.http.get<CategoryResponse[]>(this.categoriesUrl);
  }
}

export interface CategoryResponse {
  id: string;
  name: string;
}
