import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { UpdateProfile, UserProfile } from './models';
import { ConfigService } from '@core/ConfigService';

@Injectable({ providedIn: 'root' })
export class ProfileService {
  private readonly http = inject(HttpClient);
  private readonly config = inject(ConfigService);

  private get url() {
    return `${this.config.get().orderApiUrl}/api/user/me`;
  }

  get(): Observable<UserProfile> {
    return this.http.get<UserProfile>(this.url);
  }

  update(body: UpdateProfile): Observable<UserProfile> {
    return this.http.put<UserProfile>(this.url, body);
  }

  uploadAvatar(image: Blob): Observable<UserProfile> {
    const fd = new FormData();
    fd.append('image', image, 'avatar.jpg');
    return this.http.put<UserProfile>(`${this.url}/avatar`, fd);
  }

  removeAvatar(): Observable<UserProfile> {
    return this.http.delete<UserProfile>(`${this.url}/avatar`);
  }

  getAvatar(): Observable<Blob> {
    return this.http.get(`${this.url}/avatar`, { responseType: 'blob' });
  }
}
