import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { ApiConfigService } from '../config/api-config.service';
import { DesktopBridgeService } from '../desktop/desktop-bridge.service';
import {
  AuthResponse,
  AuthUserDto,
  LoginRequest,
  RegisterCompanyRequest
} from '../models/api.models';

const REFRESH_TOKEN_KEY = 'matrah_refresh_token';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly apiConfig = inject(ApiConfigService);
  private readonly desktop = inject(DesktopBridgeService);
  private readonly router = inject(Router);

  private readonly accessTokenSignal = signal<string | null>(null);
  readonly currentUser = signal<AuthUserDto | null>(null);
  readonly isBootstrapping = signal<boolean>(true);
  readonly isAuthenticated = computed(() => Boolean(this.accessTokenSignal() && this.currentUser()));

  private refreshInFlight: Promise<boolean> | null = null;

  getAccessToken(): string | null {
    return this.accessTokenSignal();
  }

  async initializeSession(): Promise<void> {
    this.isBootstrapping.set(true);
    try {
      await this.apiConfig.load();
      const storedRefresh = await this.desktop.getSecureToken(REFRESH_TOKEN_KEY);
      if (storedRefresh) {
        await this.tryRefreshSession(storedRefresh);
      }
    } finally {
      this.isBootstrapping.set(false);
    }
  }

  async login(request: LoginRequest): Promise<AuthResponse> {
    const response = await firstValueFrom(
      this.http.post<AuthResponse>(this.apiConfig.endpoint('/api/v1/auth/login'), request)
    );
    await this.applySession(response);
    return response;
  }

  async registerCompany(request: RegisterCompanyRequest): Promise<AuthResponse> {
    const response = await firstValueFrom(
      this.http.post<AuthResponse>(this.apiConfig.endpoint('/api/v1/auth/register'), request)
    );
    await this.applySession(response);
    return response;
  }

  async tryRefreshSession(explicitToken?: string): Promise<boolean> {
    if (this.refreshInFlight) {
      return this.refreshInFlight;
    }

    this.refreshInFlight = (async () => {
      try {
        const token = explicitToken ?? (await this.desktop.getSecureToken(REFRESH_TOKEN_KEY));
        if (!token) return false;

        const response = await firstValueFrom(
          this.http.post<AuthResponse>(this.apiConfig.endpoint('/api/v1/auth/refresh'), {
            refreshToken: token
          })
        );
        await this.applySession(response);
        return true;
      } catch {
        await this.clearLocalSession();
        return false;
      } finally {
        this.refreshInFlight = null;
      }
    })();

    return this.refreshInFlight;
  }

  async logout(): Promise<void> {
    const refreshToken = await this.desktop.getSecureToken(REFRESH_TOKEN_KEY);
    try {
      await firstValueFrom(
        this.http.post<void>(this.apiConfig.endpoint('/api/v1/auth/logout'), { refreshToken })
      );
    } catch {
      // Sunucu erişilemezse bile yerel oturum temizlenir
    }

    await this.clearLocalSession();
    await this.router.navigate(['/auth/login']);
  }

  private async applySession(response: AuthResponse): Promise<void> {
    this.accessTokenSignal.set(response.accessToken);
    this.currentUser.set(response.user);
    await this.desktop.saveSecureToken(REFRESH_TOKEN_KEY, response.refreshToken);
  }

  private async clearLocalSession(): Promise<void> {
    this.accessTokenSignal.set(null);
    this.currentUser.set(null);
    await this.desktop.clearSecureToken(REFRESH_TOKEN_KEY);
  }
}
