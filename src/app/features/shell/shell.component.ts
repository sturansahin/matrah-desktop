import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { AccountingService } from '../../core/accounting/accounting.service';
import { ApiConfigService } from '../../core/config/api-config.service';
import { DesktopBridgeService } from '../../core/desktop/desktop-bridge.service';
import { DesktopAppInfo } from '../../../types/electron';

interface NavItem {
  label: string;
  route?: string;
  phaseBadge?: string;
}

@Component({
  selector: 'app-shell',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, MatButtonModule],
  template: `
    <div class="desktop-shell">
      <aside class="sidebar">
        <div class="sidebar-brand">
          <div class="logo-mark">M</div>
          <div>
            <div class="brand-name">MatrahDesk</div>
            <div class="brand-version">v{{ appInfo()?.version ?? '0.4.0' }}</div>
          </div>
        </div>

        <nav class="nav-list">
          @for (item of navItems; track item.label) {
            @if (item.route) {
              <a
                class="nav-item"
                [routerLink]="item.route"
                routerLinkActive="active"
              >
                <span>{{ item.label }}</span>
              </a>
            } @else {
              <div class="nav-item disabled">
                <span>{{ item.label }}</span>
                <span class="phase-tag">{{ item.phaseBadge }}</span>
              </div>
            }
          }
        </nav>

        <div class="sidebar-footer">
          <div class="runtime-chip">
            {{ desktop.isElectron ? 'Electron Masaüstü' : 'Tarayıcı Geliştirme' }}
          </div>
          <div class="api-url">{{ apiConfig.apiBaseUrl() }}</div>
        </div>
      </aside>

      <div class="workspace">
        <header class="topbar">
          <div class="company-meta">
            <strong>{{ auth.currentUser()?.companyTitle }}</strong>
            <span class="tax-pill">
              {{ auth.currentUser()?.companyTaxIdType === 1 ? 'VKN' : 'TCKN' }}:
              {{ auth.currentUser()?.companyTaxNumber }}
            </span>
          </div>

          <div class="user-actions">
            @if (apiConfig.connectionState() === 'healthy') {
              <span class="status-pill ok">API Çevrimiçi</span>
            } @else {
              <span class="status-pill muted">API: {{ apiConfig.connectionState() }}</span>
            }

            <div class="user-info">
              <span class="user-name">{{ auth.currentUser()?.fullName }}</span>
              <span class="user-role">{{ auth.currentUser()?.role }}</span>
            </div>

            <button mat-stroked-button type="button" (click)="logout()">Çıkış</button>
          </div>
        </header>

        <main class="content">
          <router-outlet></router-outlet>
        </main>
      </div>
    </div>
  `,
  styles: `
    .desktop-shell {
      display: grid;
      grid-template-columns: 256px 1fr;
      height: 100vh;
      overflow: hidden;
    }
    .sidebar {
      background: var(--matrah-sidebar);
      color: #e2e8f0;
      display: flex;
      flex-direction: column;
      padding: 18px 14px;
    }
    .sidebar-brand {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 6px 10px 20px;
      border-bottom: 1px solid rgba(255, 255, 255, 0.08);
    }
    .logo-mark {
      width: 36px;
      height: 36px;
      border-radius: 10px;
      background: linear-gradient(135deg, #2563eb, #06b6d4);
      display: grid;
      place-items: center;
      font-weight: 800;
      font-size: 18px;
      color: #ffffff;
    }
    .brand-name {
      font-weight: 700;
      font-size: 16px;
      color: #ffffff;
    }
    .brand-version {
      font-size: 11px;
      color: #94a3b8;
    }
    .nav-list {
      margin-top: 16px;
      display: flex;
      flex-direction: column;
      gap: 4px;
      flex: 1;
    }
    .nav-item {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 10px 12px;
      border-radius: 8px;
      color: #cbd5e1;
      text-decoration: none;
      font-size: 14px;
      font-weight: 500;
      transition: background 0.15s ease;
    }
    .nav-item:hover:not(.disabled) {
      background: var(--matrah-sidebar-hover);
      color: #ffffff;
    }
    .nav-item.active {
      background: var(--matrah-sidebar-active);
      color: #ffffff;
    }
    .nav-item.disabled {
      opacity: 0.55;
      cursor: not-allowed;
    }
    .phase-tag {
      font-size: 10px;
      padding: 2px 6px;
      border-radius: 999px;
      background: rgba(255, 255, 255, 0.12);
      color: #cbd5e1;
    }
    .sidebar-footer {
      padding-top: 14px;
      border-top: 1px solid rgba(255, 255, 255, 0.08);
      font-size: 11px;
      color: #94a3b8;
    }
    .runtime-chip {
      font-weight: 600;
      color: #e2e8f0;
      margin-bottom: 4px;
    }
    .api-url {
      word-break: break-all;
    }
    .workspace {
      display: flex;
      flex-direction: column;
      overflow: hidden;
    }
    .topbar {
      height: 60px;
      background: var(--matrah-surface);
      border-bottom: 1px solid var(--matrah-border);
      padding: 0 24px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 16px;
    }
    .company-meta {
      display: flex;
      align-items: center;
      gap: 10px;
      font-size: 14px;
    }
    .tax-pill {
      padding: 3px 8px;
      border-radius: 6px;
      background: #f1f5f9;
      color: #334155;
      font-size: 12px;
      font-family: Consolas, monospace;
    }
    .user-actions {
      display: flex;
      align-items: center;
      gap: 14px;
    }
    .user-info {
      display: flex;
      flex-direction: column;
      text-align: right;
      line-height: 1.2;
    }
    .user-name {
      font-size: 13px;
      font-weight: 600;
    }
    .user-role {
      font-size: 11px;
      color: var(--matrah-muted);
    }
    .content {
      flex: 1;
      overflow-y: auto;
      padding: 24px;
    }
  `
})
export class ShellComponent implements OnInit {
  readonly auth = inject(AuthService);
  readonly apiConfig = inject(ApiConfigService);
  readonly desktop = inject(DesktopBridgeService);

  readonly appInfo = signal<DesktopAppInfo | null>(null);
  private readonly accounting = inject(AccountingService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly envelopeStatuses = new Map<string, number>();
  private checkingOutbox = false;

  readonly navItems: NavItem[] = [
    { label: 'Özet Panel (Dashboard)', route: '/dashboard' },
    { label: 'Cari Hesaplar', route: '/accounts' },
    { label: 'Ürün & Hizmetler', route: '/products' },
    { label: 'Satış Faturaları', route: '/invoices' },
    { label: 'UBL-TR & XSLT Stüdyo', route: '/xslt-studio' },
    { label: 'Gelen e-Faturalar', route: '/inbox' },
    { label: 'Şirket Ayarları', route: '/settings' }
  ];

  async ngOnInit(): Promise<void> {
    this.appInfo.set(await this.desktop.getAppInfo());
    await this.apiConfig.testConnection();
    if (this.desktop.isElectron && !this.destroyRef.destroyed) {
      void this.refreshOutbox();
      const timer = window.setInterval(() => void this.refreshOutbox(), 4000);
      this.destroyRef.onDestroy(() => window.clearInterval(timer));
    }
  }

  private async refreshOutbox(): Promise<void> {
    if (this.checkingOutbox) return;
    this.checkingOutbox = true;
    try {
      const entries = await this.accounting.mockOutbox();
      for (const row of entries) {
        const previous = this.envelopeStatuses.get(row.id);
        if (previous !== undefined && previous !== 1300 && row.statusCode === 1300)
          await this.desktop.notifyMockDelivery(row.invoiceNumber);
        this.envelopeStatuses.set(row.id, row.statusCode);
      }
    } catch {
      // The connection indicator remains available while the API is offline.
    } finally {
      this.checkingOutbox = false;
    }
  }

  async logout(): Promise<void> {
    await this.auth.logout();
  }
}
