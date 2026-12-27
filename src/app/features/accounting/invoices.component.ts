import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { RouterLink } from '@angular/router';
import {
  Account, AccountingService, Invoice, LineInput, Page, Product, accountingError, money, today,
} from '../../core/accounting/accounting.service';
import { invoicePreview } from './invoice-preview';

@Component({
  imports: [ReactiveFormsModule, MatButtonModule, RouterLink],
  styleUrl: './accounting.scss',
  template: `
    <header><h1>Satış Faturaları</h1><p>Taslak oluşturun, kesinleştirin ve fatura bakiyesini takip edin.</p></header>
    @if (error()) { <p class="error" role="alert">{{ error() }}</p> }
    @if (notice()) { <p class="notice" role="status">{{ notice() }}</p> }

    @if (detail(); as invoice) {
      <section class="panel">
        <div class="actions"><h2>{{ invoice.invoiceNumber }}</h2>
          <button mat-button type="button" (click)="reset()">Yeni taslak</button>
        </div>
        <p>{{ invoice.accountTitle }} · {{ invoice.issueDate }} · ETTN {{ invoice.ettn }}</p>
        <div class="table-scroll"><table>
          <thead><tr><th>Kalem</th><th>Miktar</th><th>Fiyat</th><th>İskonto</th><th>KDV</th></tr></thead>
          <tbody>@for (line of invoice.lines; track line.lineNumber) {
            <tr><td>{{ line.itemName }}</td><td>{{ line.quantity }} {{ line.unitCode }}</td>
              <td>{{ money.format(line.unitPrice) }}</td><td>%{{ line.discountRate }}</td><td>%{{ line.vatRate }}</td></tr>
          }</tbody>
        </table></div>
        <div class="totals"><span>Fatura {{ money.format(invoice.payableAmount) }}</span>
          <span>Kalan {{ money.format(invoice.payableAmount - invoice.paidAmount) }}</span>
          <a mat-stroked-button [routerLink]="['/invoices', invoice.id, 'document']">e-Belge önizleme</a>
          <a mat-stroked-button [routerLink]="['/accounts', invoice.accountId, 'statement']"
            [queryParams]="{ invoice: invoice.id }">Ekstre ve tahsilat</a>
        </div>
      </section>
    } @else {
      <section class="panel">
        <h2>{{ editing() ? 'Taslağı düzenle' : 'Yeni fatura taslağı' }}</h2>
        @if (!accounts().length || !products().length) {
          <p>Fatura oluşturmak için aktif bir <a routerLink="/accounts">müşteri</a> ve
            <a routerLink="/products">ürün veya hizmet</a> ekleyin.</p>
        }
        <form class="stack" [formGroup]="form" (ngSubmit)="save()">
          <div class="fields">
            <label>Müşteri <select formControlName="accountId">
              <option value="">Müşteri seçin</option>
              @for (account of accounts(); track account.id) {
                <option [value]="account.id">{{ account.code }} · {{ account.title }}</option>
              }
            </select></label>
            <label>Fatura tarihi <input type="date" formControlName="issueDate" /></label>
            <label>Vade tarihi <input type="date" formControlName="dueDate" /></label>
            <label>Not <input formControlName="notes" maxlength="1000" /></label>
          </div>
          <div formArrayName="lines" class="stack">
            @for (line of lines.controls; track line; let index = $index) {
              <div class="line stack" [formGroupName]="index">
                <div class="fields">
                  <label>Ürün veya hizmet <select formControlName="productId" (change)="selectProduct(index)">
                    <option value="">Kalem seçin</option>
                    @for (product of products(); track product.id) {
                      <option [value]="product.id">{{ product.sku }} · {{ product.name }}</option>
                    }
                  </select></label>
                  <label>Miktar <input type="number" min="0.0001" step="0.0001" formControlName="quantity" /></label>
                  <label>Birim fiyat <input type="number" min="0" step="0.0001" formControlName="unitPrice" /></label>
                  <label>İskonto (%) <input type="number" min="0" max="100" step="0.01" formControlName="discountRate" /></label>
                  <label>KDV (%) <select formControlName="vatRate">
                    @for (rate of vatRates(); track rate) { <option [ngValue]="rate">{{ rate }}</option> }
                  </select></label>
                </div>
                @if (lines.length > 1) {
                  <button mat-button type="button" (click)="removeLine(index)" [disabled]="busy()">Satırı kaldır</button>
                }
              </div>
            }
          </div>
          @let totals = preview();
          <div class="totals">
            <span>İskonto {{ money.format(totals.discount) }}</span><span>Matrah {{ money.format(totals.net) }}</span>
            <span>KDV {{ money.format(totals.vat) }}</span><strong>Toplam {{ money.format(totals.total) }}</strong>
          </div>
          <div class="actions">
            <button mat-stroked-button type="button" (click)="addLine()" [disabled]="busy() || lines.length >= 100">Satır ekle</button>
            <button mat-flat-button type="submit" [disabled]="busy() || form.invalid || totals.total <= 0">Taslağı kaydet</button>
            @if (editing()) { <button mat-button type="button" (click)="reset()" [disabled]="busy()">Vazgeç</button> }
          </div>
        </form>
      </section>
    }

    <section class="panel">
      <div class="table-scroll"><table>
        <thead><tr><th>Fatura</th><th>Cari</th><th>Tarih</th><th>Toplam</th><th>Ödenen</th><th>İşlemler</th></tr></thead>
        <tbody>
          @for (row of page()?.items ?? []; track row.id) {
            <tr><td>{{ row.invoiceNumber ?? 'Taslak' }}</td><td>{{ row.accountTitle }}</td><td>{{ row.issueDate }}</td>
              <td>{{ money.format(row.payableAmount) }}</td><td>{{ money.format(row.paidAmount) }}</td>
              <td class="actions">
                <button mat-button type="button" (click)="open(row.id)" [disabled]="busy()">{{ row.status === 0 ? 'Düzenle' : 'Detay' }}</button>
                @if (row.status === 0) {
                  @if (pendingFinalize() === row.id) {
                    <button mat-flat-button type="button" (click)="finalize(row.id)" [disabled]="busy()">Kesinleştirmeyi onayla</button>
                    <button mat-button type="button" (click)="pendingFinalize.set(null)" [disabled]="busy()">Vazgeç</button>
                  } @else {
                    <button mat-button type="button" (click)="pendingFinalize.set(row.id)"
                      [disabled]="busy() || (editing() === row.id && form.dirty)">Kesinleştir</button>
                    <button mat-button type="button" (click)="deleteDraft(row.id)" [disabled]="busy()">Taslağı sil</button>
                  }
                }
              </td></tr>
          } @empty { <tr><td colspan="6">{{ busy() ? 'Yükleniyor…' : 'Fatura bulunamadı.' }}</td></tr> }
        </tbody>
      </table></div>
      @if (page(); as current) {
        <div class="actions">
          <button mat-button type="button" (click)="load(current.pageNumber - 1)" [disabled]="busy() || current.pageNumber <= 1">Önceki</button>
          <span>Sayfa {{ current.pageNumber }} · {{ current.total }} kayıt</span>
          <button mat-button type="button" (click)="load(current.pageNumber + 1)"
            [disabled]="busy() || current.pageNumber * current.pageSize >= current.total">Sonraki</button>
        </div>
      }
    </section>
  `,
})
export class InvoicesComponent implements OnInit {
  private readonly fb = inject(FormBuilder).nonNullable;
  private readonly api = inject(AccountingService);
  readonly lines = this.fb.array([this.lineForm()]);
  readonly form = this.fb.group({
    accountId: ['', Validators.required], issueDate: [today(), Validators.required],
    dueDate: '', notes: ['', Validators.maxLength(1000)], lines: this.lines,
  });
  readonly accounts = signal<Account[]>([]);
  readonly products = signal<Product[]>([]);
  readonly vatRates = signal<number[]>([0, 1, 10, 20]);
  readonly page = signal<Page<Invoice> | null>(null);
  readonly editing = signal<string | null>(null);
  readonly detail = signal<Invoice | null>(null);
  readonly pendingFinalize = signal<string | null>(null);
  readonly busy = signal(false);
  readonly error = signal('');
  readonly notice = signal('');
  readonly money = money;

  async ngOnInit(): Promise<void> {
    await this.perform(async () => {
      const [accounts, products, codes, invoices] = await Promise.all([
        this.api.activeAccounts(), this.api.activeProducts(), this.api.codes(), this.api.invoices(1),
      ]);
      this.accounts.set(accounts.filter(account => account.accountType !== 2));
      this.products.set(products);
      this.vatRates.set(codes.vatRates);
      this.page.set(invoices);
    });
  }

  load(page: number): Promise<void> {
    return this.perform(async () => this.page.set(await this.api.invoices(page)));
  }

  private lineForm(line: LineInput = { productId: '', quantity: 1, unitPrice: 0, discountRate: 0, vatRate: 20 }) {
    return this.fb.group({
      productId: [line.productId, Validators.required],
      quantity: [line.quantity, [Validators.required, Validators.min(0.0001), Validators.max(1_000_000)]],
      unitPrice: [line.unitPrice, [Validators.required, Validators.min(0), Validators.max(1_000_000)]],
      discountRate: [line.discountRate, [Validators.required, Validators.min(0), Validators.max(100)]],
      vatRate: [line.vatRate, Validators.required],
    });
  }

  addLine(): void {
    this.lines.push(this.lineForm());
    this.form.markAsDirty();
  }

  removeLine(index: number): void {
    this.lines.removeAt(index);
    this.form.markAsDirty();
  }

  selectProduct(index: number): void {
    const line = this.lines.at(index);
    const product = this.products().find(row => row.id === line.controls.productId.value);
    if (product) line.patchValue({ unitPrice: product.unitPrice, vatRate: product.vatRate });
  }

  preview() {
    return invoicePreview(this.lines.getRawValue());
  }

  reset(): void {
    this.editing.set(null);
    this.detail.set(null);
    this.pendingFinalize.set(null);
    this.lines.clear();
    this.lines.push(this.lineForm());
    this.form.reset({ accountId: '', issueDate: today(), dueDate: '', notes: '' });
  }

  open(id: string): Promise<void> {
    return this.perform(async () => {
      const invoice = await this.api.invoice(id);
      this.reset();
      if (invoice.status !== 0) {
        this.detail.set(invoice);
        return;
      }
      this.editing.set(id);
      this.lines.clear();
      for (const line of invoice.lines) this.lines.push(this.lineForm(line));
      this.form.patchValue({
        accountId: invoice.accountId, issueDate: invoice.issueDate, dueDate: invoice.dueDate ?? '', notes: invoice.notes ?? '',
      });
    });
  }

  save(): Promise<void> {
    if (this.form.invalid) return Promise.resolve();
    return this.perform(async () => {
      const values = this.form.getRawValue();
      await this.api.saveInvoice(this.editing(), { ...values, dueDate: values.dueDate || null });
      this.reset();
      this.notice.set('Fatura taslağı kaydedildi.');
      this.page.set(await this.api.invoices(1));
    });
  }

  async finalize(id: string): Promise<void> {
    await this.perform(async () => {
      const invoice = await this.api.finalize(id);
      this.reset();
      this.detail.set(invoice);
      this.notice.set(`${invoice.invoiceNumber} kesinleşti.`);
      this.page.set(await this.api.invoices(this.page()?.pageNumber ?? 1));
    });
  }

  async deleteDraft(id: string): Promise<void> {
    if (!window.confirm('Fatura taslağı silinsin mi?')) return;
    await this.perform(async () => {
      await this.api.deleteDraft(id);
      if (this.editing() === id) this.reset();
      this.notice.set('Fatura taslağı silindi.');
      this.page.set(await this.api.invoices(1));
    });
  }

  private async perform(operation: () => Promise<void>): Promise<void> {
    if (this.busy()) return;
    this.error.set('');
    this.notice.set('');
    this.busy.set(true);
    try {
      await operation();
    } catch (error) {
      this.error.set(accountingError(error));
    } finally {
      this.busy.set(false);
    }
  }
}
