import { HttpClient } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { DesktopBridgeService } from '../desktop/desktop-bridge.service';
import { HealthResponse } from '../models/api.models';

const DEFAULT_API_URL = 'http://localhost:5080';

@Injectable({ providedIn: 'root' })
export class ApiConfigService {
  private readonly http = inject(HttpClient);
  private readonly desktop = inject(DesktopBridgeService);

  readonly apiBaseUrl = signal<string>(DEFAULT_API_URL);
  readonly lastHealth = signal<HealthResponse | null>(null);
  readonly connectionState = signal<'unknown' | 'checking' | 'healthy' | 'unhealthy'>('unknown');
  readonly connectionError = signal<string | null>(null);

  async load(): Promise<void> {
    const saved = await this.desktop.getApiBaseUrl();
    if (saved) {
      this.apiBaseUrl.set(saved);
    }
  }

  async updateBaseUrl(newUrl: string): Promise<void> {
    const normalized = newUrl.trim().replace(/\/+$/, '');
    this.apiBaseUrl.set(normalized || DEFAULT_API_URL);
    await this.desktop.setApiBaseUrl(this.apiBaseUrl());
  }

  endpoint(path: string): string {
    const cleanPath = path.startsWith('/') ? path : `/${path}`;
    return `${this.apiBaseUrl()}${cleanPath}`;
  }

  async testConnection(): Promise<boolean> {
    this.connectionState.set('checking');
    this.connectionError.set(null);
    try {
      const health = await firstValueFrom(this.http.get<HealthResponse>(this.endpoint('/health')));
      this.lastHealth.set(health);
      const isOk = health.status?.toLowerCase() === 'healthy';
      this.connectionState.set(isOk ? 'healthy' : 'unhealthy');
      if (!isOk) {
        this.connectionError.set(`Sunucu durumu: ${health.status}`);
      }
      return isOk;
    } catch (err: unknown) {
      this.lastHealth.set(null);
      this.connectionState.set('unhealthy');
      const msg = err instanceof Error ? err.message : 'Sunucuya ulaşılamadı.';
      this.connectionError.set(`API bağlantı hatası (${this.apiBaseUrl()}): ${msg}`);
      return false;
    }
  }
}
