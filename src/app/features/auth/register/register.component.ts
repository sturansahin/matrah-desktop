import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../../core/auth/auth.service';
import { ProblemDetails } from '../../../core/models/api.models';
import { taxNumberValidator } from '../../../core/validators/tax-number.validator';

@Component({
  selector: 'app-register',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatProgressSpinnerModule
  ],
  template: `
    <div class="register-page">
      <div class="card register-card">
        <div class="header-row">
          <div>
            <h2>Yeni Şirket &amp; Yönetici Kaydı</h2>
            <p class="subtitle">
              GİB UBL-TR standartlarına uygun şirket kimliğinizi ve ilk Admin kullanıcınızı oluşturun.
            </p>
          </div>
          <a routerLink="/auth/login" class="back-link">Giriş Ekranına Dön</a>
        </div>

        @if (errorMessage()) {
          <div class="alert-banner error">{{ errorMessage() }}</div>
        }

        <form [formGroup]="form" (ngSubmit)="submit()">
          <h3 class="section-title">1. Şirket Mali Bilgileri</h3>
          <div class="grid-2">
            <mat-form-field appearance="outline">
              <mat-label>VKN (10 Hane) veya TCKN (11 Hane)</mat-label>
              <input
                matInput
                formControlName="taxNumber"
                maxlength="11"
                (input)="taxNumberInput.set($any($event.target).value)"
                placeholder="Örn: 1234567890"
              />
              @if (form.controls.taxNumber.hasError('invalidTaxNumber')) {
                <mat-error>Geçersiz VKN/TCKN doğrulama kodu.</mat-error>
              }
            </mat-form-field>

            <mat-form-field appearance="outline">
              <mat-label>Vergi Dairesi</mat-label>
              <input matInput formControlName="taxOffice" placeholder="Örn: Seyhan" />
            </mat-form-field>
          </div>

          @if (isTckn()) {
            <div class="grid-2">
              <mat-form-field appearance="outline">
                <mat-label>Ad (TCKN için zorunlu)</mat-label>
                <input matInput formControlName="firstName" />
              </mat-form-field>

              <mat-form-field appearance="outline">
                <mat-label>Soyad (TCKN için zorunlu)</mat-label>
                <input matInput formControlName="lastName" />
              </mat-form-field>
            </div>
          }

          <mat-form-field appearance="outline" class="full-width">
            <mat-label>Ticari Unvan</mat-label>
            <input matInput formControlName="companyTitle" placeholder="Örn: Matrah Teknoloji A.Ş." />
          </mat-form-field>

          <mat-form-field appearance="outline" class="full-width">
            <mat-label>Açık Adres</mat-label>
            <input matInput formControlName="address" placeholder="Atatürk Bulvarı No:10" />
          </mat-form-field>

          <div class="grid-2">
            <mat-form-field appearance="outline">
              <mat-label>İlçe</mat-label>
              <input matInput formControlName="district" placeholder="Seyhan" />
            </mat-form-field>

            <mat-form-field appearance="outline">
              <mat-label>İl</mat-label>
              <input matInput formControlName="city" placeholder="Adana" />
            </mat-form-field>
          </div>

          <h3 class="section-title">2. Yönetici (Admin) Hesabı</h3>
          <div class="grid-2">
            <mat-form-field appearance="outline">
              <mat-label>Ad Soyad</mat-label>
              <input matInput formControlName="adminFullName" />
            </mat-form-field>

            <mat-form-field appearance="outline">
              <mat-label>E-posta</mat-label>
              <input matInput type="email" formControlName="adminEmail" />
            </mat-form-field>
          </div>

          <mat-form-field appearance="outline" class="full-width">
            <mat-label>Şifre (En az 8 karakter, büyük/küçük harf ve rakam)</mat-label>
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
              Şirketi Oluştur ve Başla
            }
          </button>
        </form>
      </div>
    </div>
  `,
  styles: `
    .register-page {
      min-height: 100vh;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 28px;
    }
    .register-card {
      width: 100%;
      max-width: 680px;
      padding: 28px;
    }
    .header-row {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 16px;
      margin-bottom: 16px;
    }
    .header-row h2 {
      margin: 0 0 4px;
      font-size: 22px;
    }
    .subtitle {
      margin: 0;
      font-size: 13px;
      color: var(--matrah-muted);
    }
    .back-link {
      font-size: 13px;
      font-weight: 600;
      color: #1d4ed8;
      text-decoration: none;
      white-space: nowrap;
    }
    .section-title {
      margin: 12px 0 10px;
      font-size: 13px;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: var(--matrah-muted);
    }
    .grid-2 {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 12px;
    }
    .submit-btn {
      height: 44px;
      margin-top: 8px;
    }
  `
})
export class RegisterComponent {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  readonly isSubmitting = signal(false);
  readonly errorMessage = signal<string | null>(null);
  readonly taxNumberInput = signal('');
  readonly isTckn = computed(() => this.taxNumberInput().trim().length === 11);

  readonly form = this.fb.nonNullable.group({
    taxNumber: ['', [Validators.required, taxNumberValidator()]],
    companyTitle: ['', [Validators.required, Validators.maxLength(250)]],
    taxOffice: ['', [Validators.required, Validators.maxLength(150)]],
    address: ['', [Validators.required, Validators.maxLength(500)]],
    district: ['', [Validators.required, Validators.maxLength(100)]],
    city: ['', [Validators.required, Validators.maxLength(100)]],
    firstName: [''],
    lastName: [''],
    adminFullName: ['', [Validators.required, Validators.maxLength(150)]],
    adminEmail: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(8)]]
  });

  async submit(): Promise<void> {
    if (this.form.invalid) return;
    this.errorMessage.set(null);
    this.isSubmitting.set(true);

    const v = this.form.getRawValue();
    try {
      await this.auth.registerCompany({
        ...v,
        firstName: this.isTckn() ? v.firstName : null,
        lastName: this.isTckn() ? v.lastName : null
      });
      await this.router.navigate(['/dashboard']);
    } catch (err: unknown) {
      if (err instanceof HttpErrorResponse) {
        const problem = err.error as ProblemDetails | undefined;
        this.errorMessage.set(problem?.detail ?? 'Şirket kaydı oluşturulamadı.');
      } else {
        this.errorMessage.set('Beklenmeyen bir hata oluştu.');
      }
    } finally {
      this.isSubmitting.set(false);
    }
  }
}
