import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { RouterLink } from '@angular/router';
import { Account, AccountInput, AccountingService, Page, accountingError } from '../../core/accounting/accounting.service';
import { taxNumberValidator } from '../../core/validators/tax-number.validator';

@Component({
  imports: [ReactiveFormsModule, MatButtonModule, RouterLink],
  styleUrl: './accounting.scss',
  template: `
    <header><h1>Cari Hesaplar</h1><p>Müşteri ve tedarikçi kartlarını yönetin, cari ekstreye ulaşın.</p></header>
    @if (error()) { <p role="alert" class="error">{{ error() }}</p> }
    @if (notice()) { <p role="status" class="notice">{{ notice() }}</p> }

    <section class="panel">
      <h2>{{ editing() ? 'Kartı düzenle' : 'Yeni kart' }}</h2>
      <form class="stack" [formGroup]="form" (ngSubmit)="save()">
        <div class="fields">
          <label>Cari kodu <input formControlName="code" maxlength="30" /></label>
          <label>Unvan <input formControlName="title" maxlength="250" /></label>
          <label>Tür
            <select formControlName="accountType">
              <option [ngValue]="1">Müşteri</option><option [ngValue]="2">Tedarikçi</option><option [ngValue]="3">Her ikisi</option>
            </select>
          </label>
          <label>VKN / TCKN <input formControlName="taxNumber" maxlength="11" inputmode="numeric" />
            @if (form.controls.taxNumber.dirty && form.controls.taxNumber.hasError('invalidTaxNumber')) {
              <small class="error">Geçerli bir VKN veya TCKN girin.</small>
            }
          </label>
          <label>Ad <input formControlName="firstName" maxlength="100" /></label>
          <label>Soyad <input formControlName="lastName" maxlength="100" /></label>
          <label>Vergi dairesi <input formControlName="taxOffice" maxlength="150" /></label>
          <label>Adres <input formControlName="address" maxlength="500" /></label>
          <label>İlçe <input formControlName="district" maxlength="100" /></label>
          <label>İl <input formControlName="city" maxlength="100" /></label>
          <label>Ülke <input formControlName="country" maxlength="100" /></label>
          <label>E-posta <input type="email" formControlName="email" maxlength="150" /></label>
          <label>Telefon <input type="tel" formControlName="phone" maxlength="30" /></label>
        </div>
        <div class="actions">
          <button mat-flat-button type="submit" [disabled]="form.invalid || busy()">Kaydet</button>
          @if (editing()) { <button mat-button type="button" (click)="reset()" [disabled]="busy()">Vazgeç</button> }
        </div>
      </form>
    </section>

    <section class="panel">
      <form class="toolbar" (ngSubmit)="load(1)">
        <input aria-label="Kartlarda ara" [formControl]="search" placeholder="Kod veya ada göre ara" />
        <label class="check"><input type="checkbox" [formControl]="includeInactive" /> Pasifleri göster</label>
        <button mat-stroked-button type="submit" [disabled]="busy()">Filtrele</button>
      </form>
      <div class="table-scroll">
        <table>
          <thead><tr><th>Kod</th><th>Unvan</th><th>VKN / TCKN</th><th>Durum</th><th>İşlemler</th></tr></thead>
          <tbody>
            @for (row of page()?.items ?? []; track row.id) {
              <tr><td>{{ row.code }}</td><td>{{ row.title }}</td><td>{{ row.taxNumber }}</td>
                <td>{{ row.isActive ? 'Aktif' : 'Pasif' }} · {{ row.isMockTaxpayer ? 'Mock e-Fatura' : 'Mock e-Arşiv' }}</td><td class="actions">
                <a mat-button [routerLink]="['/accounts', row.id, 'statement']">Ekstre</a>
                <button mat-button type="button" (click)="edit(row)" [disabled]="busy()">Düzenle</button>
                @if (row.isActive) {
                  <button mat-button type="button" (click)="deactivate(row.id)" [disabled]="busy()">Pasife al</button>
                }
              </td></tr>
            } @empty { <tr><td colspan="5">{{ busy() ? 'Yükleniyor…' : 'Cari hesap bulunamadı.' }}</td></tr> }
          </tbody>
        </table>
      </div>
      @if (page(); as current) {
        <div class="actions">
          <button mat-button type="button" (click)="load(current.pageNumber - 1)"
            [disabled]="busy() || current.pageNumber <= 1">Önceki</button>
          <span>Sayfa {{ current.pageNumber }} · {{ current.total }} kayıt</span>
          <button mat-button type="button" (click)="load(current.pageNumber + 1)"
            [disabled]="busy() || current.pageNumber * current.pageSize >= current.total">Sonraki</button>
        </div>
      }
    </section>
  `,
})
export class AccountsComponent implements OnInit {
  private readonly fb = inject(FormBuilder).nonNullable;
  private readonly api = inject(AccountingService);
  readonly form = this.fb.group({
    code: ['', [Validators.required, Validators.maxLength(30)]],
    title: ['', [Validators.required, Validators.maxLength(250)]],
    accountType: 1,
    taxNumber: ['', [Validators.required, taxNumberValidator()]],
    firstName: ['', Validators.maxLength(100)], lastName: ['', Validators.maxLength(100)],
    taxOffice: ['', Validators.maxLength(150)],
    address: ['', [Validators.required, Validators.maxLength(500)]],
    district: ['', [Validators.required, Validators.maxLength(100)]],
    city: ['', [Validators.required, Validators.maxLength(100)]],
    country: ['Türkiye', Validators.maxLength(100)],
    email: ['', [Validators.email, Validators.maxLength(150)]], phone: ['', Validators.maxLength(30)],
  });
  readonly search = this.fb.control('');
  readonly includeInactive = this.fb.control(false);
  readonly page = signal<Page<Account> | null>(null);
  readonly editing = signal<string | null>(null);
  readonly error = signal('');
  readonly notice = signal('');
  readonly busy = signal(false);

  async ngOnInit(): Promise<void> {

    await this.load(1);
  }

  async load(page: number): Promise<void> {
    this.busy.set(true);
    this.error.set('');
    try {
      this.page.set(await this.api.accounts(page, this.search.value, this.includeInactive.value));
    } catch (error) {
      this.error.set(accountingError(error));
    } finally {
      this.busy.set(false);
    }
  }

  edit(row: Account): void {
    this.notice.set('');
    this.editing.set(row.id);
    this.form.patchValue({
      ...row, firstName: row.firstName ?? '', lastName: row.lastName ?? '', taxOffice: row.taxOffice ?? '',
      email: row.email ?? '', phone: row.phone ?? '',
    });
  }

  reset(): void {
    this.editing.set(null);
    this.form.reset();
  }

  async save(): Promise<void> {
    if (this.form.invalid || this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    this.notice.set('');
    try {
      const input: AccountInput = this.form.getRawValue();
      if (input.taxNumber.trim().length === 11 && (!input.firstName.trim() || !input.lastName.trim())) {
        this.error.set('TCKN için ad ve soyad zorunludur.');
        return;
      }
      input.email = input.email?.trim() || null;
      await this.api.saveAccount(this.editing(), input);
      this.reset();
      this.notice.set('Kart kaydedildi.');
      await this.load(1);
    } catch (error) {
      this.error.set(accountingError(error));
    } finally {
      this.busy.set(false);
    }
  }

  async deactivate(id: string): Promise<void> {
    this.busy.set(true);
    this.error.set('');
    this.notice.set('');
    try {
      await this.api.deactivateAccount(id);
      if (this.editing() === id) this.reset();
      this.notice.set('Kart pasife alındı.');
      await this.load(1);
    } catch (error) {
      this.error.set(accountingError(error));
    } finally {
      this.busy.set(false);
    }
  }
}
