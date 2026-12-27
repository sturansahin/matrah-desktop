import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { Product, ProductInput, AccountingService, Page, accountingError, money } from '../../core/accounting/accounting.service';

@Component({
  imports: [ReactiveFormsModule, MatButtonModule],
  styleUrl: './accounting.scss',
  template: `
    <header><h1>Ürün ve Hizmetler</h1><p>Satış faturalarında kullanılacak stoklu ürün ve hizmetleri yönetin.</p></header>
    @if (error()) { <p role="alert" class="error">{{ error() }}</p> }
    @if (notice()) { <p role="status" class="notice">{{ notice() }}</p> }

    <section class="panel">
      <h2>{{ editing() ? 'Kartı düzenle' : 'Yeni kart' }}</h2>
      <form class="stack" [formGroup]="form" (ngSubmit)="save()">
        <div class="fields">
          <label>Stok kodu <input formControlName="sku" maxlength="50" /></label>
          <label>Ad <input formControlName="name" maxlength="250" /></label>
          @if (editing()) {
            <p>Tür · {{ form.controls.productType.value === 1 ? 'Stoklu ürün' : 'Hizmet' }}</p>
          } @else {
            <label>Tür <select formControlName="productType">
              <option [ngValue]="1">Stoklu ürün</option><option [ngValue]="2">Hizmet</option>
            </select></label>
          }
          <label>Birim <select formControlName="unitCode">
            @for (unit of units(); track unit) { <option [value]="unit">{{ unit }}</option> }
          </select></label>
          <label>Birim fiyat (TRY) <input type="number" min="0" step="0.0001" formControlName="unitPrice" /></label>
          <label>KDV (%) <select formControlName="vatRate">
            @for (rate of vatRates(); track rate) { <option [ngValue]="rate">{{ rate }}</option> }
          </select></label>
          @if (!editing() && form.controls.productType.value === 1) {
            <label>Açılış stoku <input type="number" min="0" step="0.0001" formControlName="openingStock" /></label>
          }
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
          <thead><tr><th>Kod</th><th>Ad</th><th>Birim fiyat</th><th>KDV</th><th>Stok</th><th>Durum</th><th>İşlemler</th></tr></thead>
          <tbody>
            @for (row of page()?.items ?? []; track row.id) {
              <tr><td>{{ row.sku }}</td><td>{{ row.name }}</td><td>{{ money.format(row.unitPrice) }}</td>
                <td>%{{ row.vatRate }}</td><td>{{ row.productType === 1 ? row.stockQuantity + ' ' + row.unitCode : 'Hizmet' }}</td>
                <td>{{ row.isActive ? 'Aktif' : 'Pasif' }}</td><td class="actions"><button mat-button type="button" (click)="edit(row)" [disabled]="busy()">Düzenle</button>
                @if (row.isActive) {
                  <button mat-button type="button" (click)="deactivate(row.id)" [disabled]="busy()">Pasife al</button>
                }</td></tr>
            } @empty { <tr><td colspan="7">{{ busy() ? 'Yükleniyor…' : 'Ürün veya hizmet bulunamadı.' }}</td></tr> }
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
export class ProductsComponent implements OnInit {
  private readonly fb = inject(FormBuilder).nonNullable;
  private readonly api = inject(AccountingService);
  readonly form = this.fb.group({
    sku: ['', [Validators.required, Validators.maxLength(50)]],
    name: ['', [Validators.required, Validators.maxLength(250)]],
    productType: 1,
    unitCode: ['C62', Validators.required],
    unitPrice: [0, [Validators.required, Validators.min(0), Validators.max(1_000_000)]],
    vatRate: 20,
    openingStock: [0, [Validators.min(0), Validators.max(1_000_000)]],
  });
  readonly search = this.fb.control('');
  readonly includeInactive = this.fb.control(false);
  readonly page = signal<Page<Product> | null>(null);
  readonly editing = signal<string | null>(null);
  readonly error = signal('');
  readonly notice = signal('');
  readonly busy = signal(false);
  readonly units = signal<string[]>(['C62']);
  readonly vatRates = signal<number[]>([20]);
  readonly money = money;

  async ngOnInit(): Promise<void> {
    try {
      const codes = await this.api.codes();
      this.units.set(codes.units);
      this.vatRates.set(codes.vatRates);
    } catch (error) {
      await this.load(1);
      this.error.set(accountingError(error));
      return;
    }
    await this.load(1);
  }

  async load(page: number): Promise<void> {
    this.busy.set(true);
    this.error.set('');
    try {
      this.page.set(await this.api.products(page, this.search.value, this.includeInactive.value));
    } catch (error) {
      this.error.set(accountingError(error));
    } finally {
      this.busy.set(false);
    }
  }

  edit(row: Product): void {
    this.notice.set('');
    this.editing.set(row.id);
    this.form.patchValue({ ...row, openingStock: 0 });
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
      const input: ProductInput = this.form.getRawValue();
      if (this.editing() || input.productType === 2) input.openingStock = null;
      await this.api.saveProduct(this.editing(), input);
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
      await this.api.deactivateProduct(id);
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
