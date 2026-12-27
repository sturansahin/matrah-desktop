import { Component, OnInit, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { CompanyService } from '../../core/company/company.service';
import { ApiConfigService } from '../../core/config/api-config.service';
import { DesktopBridgeService } from '../../core/desktop/desktop-bridge.service';
import { CompanyProfileResponse } from '../../core/models/api.models';

@Component({
  selector: 'app-dashboard',
  imports: [MatButtonModule, RouterLink],
  template: `
    <div class="page-header">
      <div>
        <h1>Özet Panel</h1>
        <p>Faz 0 altyapı doğrulaması, şirket profili ve canlı MSSQL/API bağlantı durumu.</p>
      </div>
      <div class="actions">
        <button mat-stroked-button type="button" (click)="refreshHealth()">
          Bağlantıyı Yenile
        </button>
        <button mat-flat-button color="primary" type="button" (click)="testPdfExport()">
          Test A4 PDF Çıktısı Al
        </button>
      </div>
    </div>

    @if (pdfMessage()) {
      <div class="alert-banner success">{{ pdfMessage() }}</div>
    }

    <div class="kpi-grid">
      <div class="card kpi-card">
        <span class="kpi-label">API &amp; MSSQL Durumu</span>
        <div class="kpi-value">
          @if (apiConfig.connectionState() === 'healthy') {
            <span class="status-pill ok">Sağlıklı (Healthy)</span>
          } @else {
            <span class="status-pill err">{{ apiConfig.connectionState() }}</span>
          }
        </div>
        <span class="kpi-sub">
          Servis: {{ apiConfig.lastHealth()?.service ?? 'Matrah.Api' }}
          @if (apiConfig.lastHealth()?.checks?.['mssql']) {
            · MSSQL {{ apiConfig.lastHealth()?.checks?.['mssql']?.durationMs }} ms
          }
        </span>
      </div>

      <div class="card kpi-card">
        <span class="kpi-label">Aktif Mükellef</span>
        <div class="kpi-value">{{ company()?.title ?? auth.currentUser()?.companyTitle }}</div>
        <span class="kpi-sub">
          {{ company()?.taxOffice ?? 'Vergi Dairesi' }} · {{ company()?.city ?? '' }}
        </span>
      </div>

      <div class="card kpi-card">
        <span class="kpi-label">GİB PK Etiketi (Mock)</span>
        <div class="kpi-value mono">{{ company()?.gibAlias ?? '-' }}</div>
        <span class="kpi-sub">Faz 2 UBL-TR &amp; Faz 3 Mock GİB için hazır</span>
      </div>

      <div class="card kpi-card">
        <span class="kpi-label">Çalışma Ortamı</span>
        <div class="kpi-value">
          {{ desktop.isElectron ? 'Electron Masaüstü (DPAPI)' : 'Web Geliştirme' }}
        </div>
        <span class="kpi-sub">JWT Refresh Token Rotation Aktif</span>
      </div>
    </div>

    <div class="card roadmap-card">
      <div class="roadmap-header">
        <h3>Faz 0 → Faz 3 İlerleme Durumu</h3>
        <a mat-stroked-button routerLink="/settings">Şirket Bilgilerini Düzenle</a>
      </div>
      <div class="phase-list">
        <div class="phase-row done">
          <strong>Faz 0 — Çekirdek Altyapı</strong>
          <span>.NET 10 + MSSQL + JWT Rotation + Angular 22 + Electron Kabuğu tamamlandı.</span>
        </div>
        <div class="phase-row next">
          <strong>Faz 1 — Ön Muhasebe MVP (Sıradaki)</strong>
          <span>Cari Hesaplar, Ürün/Hizmet, Fatura Kesinleştirme (UPDLOCK), Cari Ekstre.</span>
        </div>
        <div class="phase-row">
          <strong>Faz 2 — E-Dönüşüm Motoru</strong>
          <span>UBL-TR 1.2.1 XML, XSD Doğrulama, XSLT 1.0 → HTML/A4 PDF, GİB Karekod.</span>
        </div>
        <div class="phase-row">
          <strong>Faz 3 — Mock GİB &amp; .exe Paketleme</strong>
          <span>Zarf 1200/1220/1300, Gelen Kutusu Kabul/Red (ApplicationResponse), NSIS Setup.exe.</span>
        </div>
      </div>
    </div>
  `,
  styles: `
    .actions {
      display: flex;
      gap: 10px;
    }
    .kpi-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
      gap: 16px;
      margin-bottom: 20px;
    }
    .kpi-card {
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    .kpi-label {
      font-size: 12px;
      font-weight: 600;
      color: var(--matrah-muted);
      text-transform: uppercase;
      letter-spacing: 0.04em;
    }
    .kpi-value {
      font-size: 17px;
      font-weight: 700;
    }
    .kpi-value.mono {
      font-family: Consolas, monospace;
      font-size: 13px;
      word-break: break-all;
    }
    .kpi-sub {
      font-size: 12px;
      color: var(--matrah-muted);
    }
    .roadmap-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 14px;
    }
    .roadmap-header h3 {
      margin: 0;
      font-size: 16px;
    }
    .phase-list {
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    .phase-row {
      display: flex;
      flex-direction: column;
      gap: 3px;
      padding: 12px 14px;
      border-radius: 8px;
      border: 1px solid var(--matrah-border);
      background: #f8fafc;
      font-size: 13px;
    }
    .phase-row.done {
      background: #ecfdf5;
      border-color: #a7f3d0;
    }
    .phase-row.next {
      background: #eff6ff;
      border-color: #bfdbfe;
    }
    .phase-row span {
      color: var(--matrah-muted);
    }
  `
})
export class DashboardComponent implements OnInit {
  readonly auth = inject(AuthService);
  readonly apiConfig = inject(ApiConfigService);
  readonly desktop = inject(DesktopBridgeService);
  private readonly companyService = inject(CompanyService);

  readonly company = signal<CompanyProfileResponse | null>(null);
  readonly pdfMessage = signal<string | null>(null);

  async ngOnInit(): Promise<void> {
    await Promise.all([this.refreshHealth(), this.loadCompany()]);
  }

  async refreshHealth(): Promise<void> {
    await this.apiConfig.testConnection();
  }

  private async loadCompany(): Promise<void> {
    try {
      this.company.set(await this.companyService.getProfile());
    } catch {
      // Hata durumunda AuthUser bilgisi gösterilmeye devam eder
    }
  }

  async testPdfExport(): Promise<void> {
    const c = this.company();
    const html = `<!doctype html><html lang="tr"><head><meta charset="utf-8"><style>
      body { font-family: Arial, sans-serif; padding: 24px; color: #111; }
      h1 { border-bottom: 2px solid #0f172a; padding-bottom: 8px; }
      .meta { margin-top: 16px; line-height: 1.8; }
    </style></head><body>
      <h1>MatrahDesk — Faz 0 A4 PDF Motoru Doğrulama</h1>
      <div class="meta">
        <div><strong>Şirket:</strong> ${c?.title ?? this.auth.currentUser()?.companyTitle ?? '-'}</div>
        <div><strong>VKN/TCKN:</strong> ${c?.taxNumber ?? this.auth.currentUser()?.companyTaxNumber ?? '-'}</div>
        <div><strong>Vergi Dairesi:</strong> ${c?.taxOffice ?? '-'}</div>
        <div><strong>Tarih:</strong> ${new Date().toLocaleString('tr-TR')}</div>
      </div>
    </body></html>`;

    const result = await this.desktop.exportInvoicePdf(html, 'MatrahDesk-Faz0-Test.pdf');
    if (result.saved) {
      this.pdfMessage.set(`PDF oluşturuldu: ${result.path}`);
    }
  }
}
