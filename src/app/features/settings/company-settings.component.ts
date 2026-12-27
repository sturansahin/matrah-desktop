import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { AuthService } from '../../core/auth/auth.service';
import { CompanyService } from '../../core/company/company.service';
import { CompanyProfileResponse, ProblemDetails } from '../../core/models/api.models';

@Component({
  selector: 'app-company-settings',
  imports: [ReactiveFormsModule, MatFormFieldModule, MatInputModule, MatButtonModule],
  template: `
    <div class="page-header">
      <div>
        <h1>Şirket Profili &amp; Mali Ayarlar</h1>
        <p>UBL-TR fatura XML'inde satıcı (AccountingSupplierParty) olarak kullanılacak bilgiler.</p>
      </div>
    </div>

    @if (errorMessage()) {
      <div class="alert-banner error">{{ errorMessage() }}</div>
    }
    @if (successMessage()) {
      <div class="alert-banner success">{{ successMessage() }}</div>
    }

    <div class="card settings-card">
      @if (profile()) {
        <div class="readonly-banner">
          <span>
            <strong>{{ profile()!.taxIdType === 1 ? 'VKN' : 'TCKN' }}:</strong>
            {{ profile()!.taxNumber }}
          </span>
          <span><strong>Ülke:</strong> {{ profile()!.country }}</span>
        </div>
      }

      <form [formGroup]="form" (ngSubmit)="save()">
        <div class="grid-2">
          <mat-form-field appearance="outline">
            <mat-label>Ticari Unvan</mat-label>
            <input matInput formControlName="title" />
          </mat-form-field>

          <mat-form-field appearance="outline">
            <mat-label>Vergi Dairesi</mat-label>
            <input matInput formControlName="taxOffice" />
          </mat-form-field>
        </div>

        @if (profile()?.taxIdType === 2) {
          <div class="grid-2">
            <mat-form-field appearance="outline">
              <mat-label>Ad (TCKN Zorunlu)</mat-label>
              <input matInput formControlName="firstName" />
            </mat-form-field>

            <mat-form-field appearance="outline">
              <mat-label>Soyad (TCKN Zorunlu)</mat-label>
              <input matInput formControlName="lastName" />
            </mat-form-field>
          </div>
        }

        <mat-form-field appearance="outline" class="full-width">
          <mat-label>Açık Adres</mat-label>
          <input matInput formControlName="address" />
        </mat-form-field>

        <div class="grid-2">
          <mat-form-field appearance="outline">
            <mat-label>İlçe</mat-label>
            <input matInput formControlName="district" />
          </mat-form-field>

          <mat-form-field appearance="outline">
            <mat-label>İl</mat-label>
            <input matInput formControlName="city" />
          </mat-form-field>
        </div>

        <div class="grid-2">
          <mat-form-field appearance="outline">
            <mat-label>MERSİS No (16 Hane)</mat-label>
            <input matInput formControlName="mersisNo" maxlength="16" />
          </mat-form-field>

          <mat-form-field appearance="outline">
            <mat-label>Ticaret Sicil No</mat-label>
            <input matInput formControlName="tradeRegistryNo" />
          </mat-form-field>
        </div>

        <div class="grid-2">
          <mat-form-field appearance="outline">
            <mat-label>IBAN (TR...)</mat-label>
            <input matInput formControlName="iban" placeholder="TR00 0000 ..." />
          </mat-form-field>

          <mat-form-field appearance="outline">
            <mat-label>GİB PK Etiketi</mat-label>
            <input matInput formControlName="gibAlias" />
          </mat-form-field>
        </div>

        <div class="grid-3">
          <mat-form-field appearance="outline">
            <mat-label>E-posta</mat-label>
            <input matInput formControlName="email" />
          </mat-form-field>

          <mat-form-field appearance="outline">
            <mat-label>Telefon</mat-label>
            <input matInput formControlName="phone" />
          </mat-form-field>

          <mat-form-field appearance="outline">
            <mat-label>Web Sitesi</mat-label>
            <input matInput formControlName="website" />
          </mat-form-field>
        </div>

        <div class="form-actions">
          <button
            mat-flat-button
            color="primary"
            type="submit"
            [disabled]="isSaving() || form.invalid || auth.currentUser()?.role !== 'Admin'"
          >
            {{ isSaving() ? 'Kaydediliyor...' : 'Değişiklikleri Kaydet' }}
          </button>
        </div>
      </form>
    </div>
  `,
  styles: `
    .settings-card {
      max-width: 860px;
    }
    .readonly-banner {
      display: flex;
      gap: 24px;
      padding: 10px 14px;
      border-radius: 8px;
      background: #f8fafc;
      border: 1px solid var(--matrah-border);
      font-size: 13px;
      margin-bottom: 18px;
    }
    .grid-2 {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 12px;
    }
    .grid-3 {
      display: grid;
      grid-template-columns: 1fr 1fr 1fr;
      gap: 12px;
    }
    .form-actions {
      display: flex;
      justify-content: flex-end;
      margin-top: 8px;
    }
  `
})
export class CompanySettingsComponent implements OnInit {
  readonly auth = inject(AuthService);
  private readonly companyService = inject(CompanyService);
  private readonly fb = inject(FormBuilder);

  readonly profile = signal<CompanyProfileResponse | null>(null);
  readonly isSaving = signal(false);
  readonly errorMessage = signal<string | null>(null);
  readonly successMessage = signal<string | null>(null);

  readonly form = this.fb.nonNullable.group({
    title: ['', [Validators.required]],
    taxOffice: ['', [Validators.required]],
    firstName: [''],
    lastName: [''],
    address: ['', [Validators.required]],
    district: ['', [Validators.required]],
    city: ['', [Validators.required]],
    mersisNo: [''],
    tradeRegistryNo: [''],
    iban: [''],
    gibAlias: [''],
    email: [''],
    phone: [''],
    website: ['']
  });

  async ngOnInit(): Promise<void> {
    try {
      const data = await this.companyService.getProfile();
      this.profile.set(data);
      this.form.patchValue({
        title: data.title,
        taxOffice: data.taxOffice,
        firstName: data.firstName ?? '',
        lastName: data.lastName ?? '',
        address: data.address,
        district: data.district,
        city: data.city,
        mersisNo: data.mersisNo ?? '',
        tradeRegistryNo: data.tradeRegistryNo ?? '',
        iban: data.iban ?? '',
        gibAlias: data.gibAlias ?? '',
        email: data.email ?? '',
        phone: data.phone ?? '',
        website: data.website ?? ''
      });
    } catch {
      this.errorMessage.set('Şirket profili yüklenemedi.');
    }
  }

  async save(): Promise<void> {
    if (this.form.invalid) return;
    this.errorMessage.set(null);
    this.successMessage.set(null);
    this.isSaving.set(true);

    const v = this.form.getRawValue();
    try {
      const updated = await this.companyService.updateProfile({
        title: v.title,
        taxOffice: v.taxOffice,
        address: v.address,
        district: v.district,
        city: v.city,
        firstName: v.firstName || null,
        lastName: v.lastName || null,
        mersisNo: v.mersisNo || null,
        tradeRegistryNo: v.tradeRegistryNo || null,
        email: v.email || null,
        phone: v.phone || null,
        website: v.website || null,
        iban: v.iban || null,
        gibAlias: v.gibAlias || null
      });
      this.profile.set(updated);
      this.successMessage.set('Şirket profili başarıyla güncellendi.');
    } catch (err: unknown) {
      if (err instanceof HttpErrorResponse) {
        const problem = err.error as ProblemDetails | undefined;
        this.errorMessage.set(problem?.detail ?? 'Profil güncellenemedi.');
      } else {
        this.errorMessage.set('Beklenmeyen bir hata oluştu.');
      }
    } finally {
      this.isSaving.set(false);
    }
  }
}
