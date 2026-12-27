import { Component, OnInit, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { CompanyService } from '../../core/company/company.service';
import { AccountingService, DashboardSummary, accountingError, money, today } from '../../core/accounting/accounting.service';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { ApiConfigService } from '../../core/config/api-config.service';
import { DesktopBridgeService } from '../../core/desktop/desktop-bridge.service';
import { CompanyProfileResponse } from '../../core/models/api.models';

@Component({
  selector: 'app-dashboard',
  imports: [MatButtonModule, RouterLink, ReactiveFormsModule],
  template: `
    <div class="page-header">
      <div>
        <h1>Özet Panel</h1>
        <p>Şirket bilgilerine, bağlantı durumuna ve ön muhasebe işlemlerine buradan ulaşın.</p>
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

    @if (dashboardError()) { <p class="alert-banner error" role="alert">{{ dashboardError() }}</p> }
    @if (summary(); as data) {
      <div class="kpi-grid">
        <div class="card kpi-card"><span class="kpi-label">Bu ay net satış</span><span class="kpi-value">{{ money.format(data.revenue) }}</span></div>
        <div class="card kpi-card"><span class="kpi-label">Bu ay satış KDV</span><span class="kpi-value">{{ money.format(data.vat) }}</span></div>
        <div class="card kpi-card"><span class="kpi-label">Vadesi geçmiş alacak</span><span class="kpi-value">{{ money.format(data.overdueReceivables) }}</span></div>
        <div class="card kpi-card"><span class="kpi-label">Mock e-belge kuyruğu</span><span>{{ data.pendingOutbox }} zarf · {{ data.pendingInbox }} gelen fatura</span></div>
      </div>
      <section class="card accounting-links">
        <h2>Son 6 ay net satış</h2>
        <div class="sales-chart" role="list">
          @for (item of data.months; track item.month) {
            <div class="sales-month" role="listitem">
              <span>{{ item.month }}</span>
              <div class="sales-track" aria-hidden="true"><div [class.negative]="item.revenue < 0" [style.width.%]="barWidth(item.revenue)"></div></div>
              <strong>{{ money.format(item.revenue) }}</strong>
            </div>
          }
        </div>
      </section>
    }
    @if (desktop.isElectron) {
      <section class="card accounting-links monthly-export">
        <h2>Aylık belge dışa aktarımı</h2>
        <div class="actions">
          <label>Ay <input type="month" [formControl]="exportMonth" /></label>
          <button mat-stroked-button type="button" (click)="exportDocuments()" [disabled]="exporting() || !exportMonth.value">XML + PDF klasöre aktar</button>
        </div>
      </section>
    }

    <section class="card accounting-links">
      <h2>Ön Muhasebe</h2>
      <div class="actions">
        <a mat-stroked-button routerLink="/accounts">Cari Hesaplar</a>
        <a mat-stroked-button routerLink="/products">Ürün ve Hizmetler</a>
        <a mat-stroked-button routerLink="/invoices">Satış Faturaları</a>
        <a mat-button routerLink="/settings">Şirket Ayarları</a>
      </div>
    </section>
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
    .sales-chart { display: grid; gap: 9px; }
    .sales-month { display: grid; grid-template-columns: 85px minmax(48px, 1fr) minmax(100px, auto); gap: 12px; align-items: center; }
    .sales-track { background: #e7eef5; border-radius: 6px; height: 13px; }
    .sales-track div { background: #246cb1; border-radius: 6px; height: 100%; }
    .sales-track .negative { background: #a3354e; }
    .monthly-export { margin: 16px 0; }
    .accounting-links h2 {
      margin: 0 0 12px;
      font-size: 16px;
    }
    .accounting-links .actions {
      flex-wrap: wrap;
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
  private readonly accounting = inject(AccountingService);
  readonly exportMonth = inject(FormBuilder).nonNullable.control(today().slice(0, 7));
  readonly summary = signal<DashboardSummary | null>(null);
  readonly dashboardError = signal('');
  readonly exporting = signal(false);
  readonly money = money;

  async ngOnInit(): Promise<void> {
    await Promise.all([this.refreshHealth(), this.loadCompany(), this.loadSummary()]);
  }

  async refreshHealth(): Promise<void> {
    await this.apiConfig.testConnection();
  }

  private async loadSummary(): Promise<void> {
    try {
      this.summary.set(await this.accounting.dashboardSummary());
    } catch (error) {
      this.dashboardError.set(accountingError(error));
    }
  }

  barWidth(value: number): number {
    const max = Math.max(1, ...(this.summary()?.months ?? []).map(row => Math.abs(row.revenue)));
    return Math.abs(value) / max * 100;
  }

  async exportDocuments(): Promise<void> {
    if (this.exporting()) return;
    const [year, month] = this.exportMonth.value.split('-').map(Number);
    if (year < 2000 || year > 9998 || month < 1 || month > 12 || !Number.isInteger(month)) return;
    this.exporting.set(true);
    this.dashboardError.set('');
    this.pdfMessage.set(null);
    let saved = 0;
    let skipped = 0;
    try {
      const first = await this.accounting.monthlyExport(year, month, 1);
      if (!first.total) {
        this.pdfMessage.set('Seçilen ayda aktarılacak fatura yok.');
        return;
      }
      if (!(await this.desktop.chooseInvoiceExportFolder())) return;
      for (let page = 1; (page - 1) * first.pageSize < first.total; page++) {
        const rows = page === 1 ? first : await this.accounting.monthlyExport(year, month, page);
        for (const item of rows.items) {
          const document = item.incoming
            ? await this.accounting.mockIncoming(item.id)
            : await this.accounting.invoiceDocument(item.id);
          const result = await this.desktop.saveMonthlyInvoice(item.invoiceNumber, document.xml, document.html);
          if (result.saved) saved++;
          else skipped++;
        }
      }
      this.pdfMessage.set(saved + ' XML/PDF çifti kaydedildi.' + (skipped ? ' ' + skipped + ' mevcut dosya çifti atlandı.' : ''));
    } catch (error) {
      this.dashboardError.set(saved + ' belge kaydedildi. ' + accountingError(error));
    } finally {
      this.exporting.set(false);
    }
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
