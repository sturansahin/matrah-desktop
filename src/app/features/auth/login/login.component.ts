import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../../core/auth/auth.service';
import { ApiConfigService } from '../../../core/config/api-config.service';
import { ProblemDetails } from '../../../core/models/api.models';

@Component({
  selector: 'app-login',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatProgressSpinnerModule
  ],
  template: `
    <div class="auth-layout">
      <aside class="brand-panel">
        <div class="brand-badge">MATRAH</div>
        <h1>Ön Muhasebe &amp; GİB E-Dönüşüm Masaüstü Platformu</h1>
        <p>
          UBL-TR 1.2.1 e-Fatura / e-Arşiv üretimi, XSLT görselleştirme ve cari hesap yönetimi tek
          masaüstü uygulamasında.
        </p>
        <ul class="highlights">
          <li>.NET 10 LTS + MSSQL (Turkish_CI_AS)</li>
          <li>Windows DPAPI (safeStorage) Şifreli Oturum</li>
          <li>Doğrudan A4 PDF (Electron printToPDF)</li>
        </ul>
      </aside>

      <main class="form-panel">
        <div class="card auth-card">
          <h2>Oturum Aç</h2>
          <p class="subtitle">Şirket hesabınızla MatrahDesk'e giriş yapın.</p>

          @if (errorMessage()) {
            <div class="alert-banner error">{{ errorMessage() }}</div>
          }

          <form [formGroup]="form" (ngSubmit)="submit()">
            <mat-form-field appearance="outline" class="full-width">
              <mat-label>E-posta</mat-label>
              <input matInput type="email" formControlName="email" placeholder="admin@sirket.com" />
            </mat-form-field>

            <mat-form-field appearance="outline" class="full-width">
              <mat-label>Şifre</mat-label>
              <input matInput type="password" formControlName="password" />
            </mat-form-field>

            <button
              mat-flat-button
              color="primary"
              type="submit"
              class="full-width submit-btn"
              [disabled]="isSubmitting() || form.invalid"
            >
              @if (isSubmitting()) {
                <mat-spinner diameter="18"></mat-spinner>
              } @else {
                Giriş Yap
              }
            </button>
          </form>

          <div class="auth-footer">
            Henüz şirket hesabınız yok mu?
            <a routerLink="/auth/register">Yeni Şirket Oluştur</a>
          </div>

          <section class="server-box">
            <div class="server-header">
              <span>API Sunucu Bağlantısı</span>
              @if (apiConfig.connectionState() === 'healthy') {
                <span class="status-pill ok">Bağlı (MSSQL Hazır)</span>
              } @else if (apiConfig.connectionState() === 'unhealthy') {
                <span class="status-pill err">Erişilemiyor</span>
              } @else if (apiConfig.connectionState() === 'checking') {
                <span class="status-pill info">Kontrol ediliyor...</span>
              } @else {
                <span class="status-pill muted">Test Edilmedi</span>
              }
            </div>

            <div class="server-row">
              <mat-form-field appearance="outline" class="server-input">
                <mat-label>Sunucu Adresi (URL)</mat-label>
                <input matInput [formControl]="serverUrlControl" placeholder="http://localhost:5080" />
              </mat-form-field>
              <button
                mat-stroked-button
                type="button"
                (click)="testServer()"
                [disabled]="apiConfig.connectionState() === 'checking'"
              >
                Test Et
              </button>
            </div>

            @if (apiConfig.connectionError()) {
              <div class="server-err">{{ apiConfig.connectionError() }}</div>
            }
          </section>
        </div>
      </main>
    </div>
  `,
  styles: `
    .auth-layout {
      min-height: 100vh;
      display: grid;
      grid-template-columns: 420px 1fr;
    }
    .brand-panel {
      background: linear-gradient(160deg, #0f172a 0%, #1e3a8a 100%);
      color: #f8fafc;
      padding: 48px 36px;
      display: flex;
      flex-direction: column;
      justify-content: center;
      gap: 16px;
    }
    .brand-badge {
      display: inline-block;
      width: fit-content;
      padding: 6px 12px;
      border-radius: 6px;
      background: rgba(255, 255, 255, 0.14);
      letter-spacing: 0.14em;
      font-size: 12px;
      font-weight: 700;
    }
    .brand-panel h1 {
      margin: 0;
      font-size: 28px;
      line-height: 1.25;
    }
    .brand-panel p {
      margin: 0;
      color: #cbd5e1;
      line-height: 1.6;
      font-size: 14px;
    }
    .highlights {
      margin: 12px 0 0;
      padding-left: 18px;
      color: #e2e8f0;
      font-size: 13px;
      line-height: 1.9;
    }
    .form-panel {
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 32px;
    }
    .auth-card {
      width: 100%;
      max-width: 440px;
      padding: 28px;
    }
    .auth-card h2 {
      margin: 0 0 4px;
      font-size: 22px;
    }
    .subtitle {
      margin: 0 0 20px;
      font-size: 13px;
      color: var(--matrah-muted);
    }
    .submit-btn {
      height: 44px;
      margin-top: 4px;
    }
    .auth-footer {
      margin-top: 18px;
      text-align: center;
      font-size: 13px;
      color: var(--matrah-muted);
    }
    .auth-footer a {
      color: #1d4ed8;
      font-weight: 600;
      text-decoration: none;
      margin-left: 4px;
    }
    .server-box {
      margin-top: 22px;
      padding-top: 16px;
      border-top: 1px solid var(--matrah-border);
    }
    .server-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      font-size: 12px;
      font-weight: 600;
      color: var(--matrah-muted);
      margin-bottom: 10px;
    }
    .server-row {
      display: flex;
      align-items: flex-start;
      gap: 8px;
    }
    .server-input {
      flex: 1;
    }
    .server-err {
      font-size: 12px;
      color: var(--matrah-danger);
      margin-top: -8px;
    }
    @media (max-width: 900px) {
      .auth-layout {
        grid-template-columns: 1fr;
      }
      .brand-panel {
        display: none;
      }
    }
  `
})
export class LoginComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  readonly apiConfig = inject(ApiConfigService);

  readonly isSubmitting = signal(false);
  readonly errorMessage = signal<string | null>(null);

  readonly serverUrlControl = this.fb.nonNullable.control(this.apiConfig.apiBaseUrl());
  readonly form = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required]]
  });

  async ngOnInit(): Promise<void> {
    this.serverUrlControl.setValue(this.apiConfig.apiBaseUrl());
    await this.apiConfig.testConnection();
  }

  async testServer(): Promise<void> {
    await this.apiConfig.updateBaseUrl(this.serverUrlControl.value);
    await this.apiConfig.testConnection();
  }

  async submit(): Promise<void> {
    if (this.form.invalid) return;
    this.errorMessage.set(null);
    this.isSubmitting.set(true);

    try {
      await this.apiConfig.updateBaseUrl(this.serverUrlControl.value);
      await this.auth.login(this.form.getRawValue());
      await this.router.navigate(['/dashboard']);
    } catch (err: unknown) {
      if (err instanceof HttpErrorResponse) {
        const problem = err.error as ProblemDetails | undefined;
        this.errorMessage.set(
          problem?.detail ?? 'Giriş yapılamadı. API bağlantınızı ve bilgilerinizi kontrol edin.'
        );
      } else {
        this.errorMessage.set('Beklenmeyen bir hata oluştu.');
      }
    } finally {
      this.isSubmitting.set(false);
    }
  }
}
