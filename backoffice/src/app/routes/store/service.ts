import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Store, UpdateStore } from './models';
import { ConfigService } from '@core/ConfigService';

@Injectable({ providedIn: 'root' })
export class StoreService {
  private readonly http = inject(HttpClient);
  private readonly config = inject(ConfigService);
  private readonly url = `${this.config.get().orderApiUrl}/api/admin/store/me`;

  get() {
    return this.http.get<Store>(this.url);
  }

  update(body: UpdateStore) {
    return this.http.put<Store>(this.url, body);
  }

  uploadAvatar(jpeg: Blob) {
    const data = new FormData();
    data.append('file', jpeg, 'avatar.jpg');
    return this.http.put<Store>(`${this.url}/avatar`, data);
  }

  removeAvatar() {
    return this.http.delete<Store>(`${this.url}/avatar`);
  }
}
