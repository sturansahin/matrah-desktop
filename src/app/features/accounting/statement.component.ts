import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { ActivatedRoute, RouterLink } from '@angular/router';
import {
  Account, AccountingService, Invoice, PaymentInput, Statement, accountingError, money, today,
} from '../../core/accounting/accounting.service';

@Component({
  imports: [ReactiveFormsModule, MatButtonModule, RouterLink],
  styleUrl: './accounting.scss',
  template: `
    <header>
      <div class="actions"><a mat-button routerLink="/accounts">Cari hesaplar</a><h1>Cari Ekstre</h1></div>
      @if (account(); as row) { <p>{{ row.code }} · {{ row.title }} · {{ row.taxNumber }}</p> }
    </header>
    @if (error()) { <p class="error" role="alert">{{ error() }}</p> }
    @if (notice()) { <p class="notice" role="status">{{ notice() }}</p> }
    <section class="panel">
      <form class="toolbar" [formGroup]="dates" (ngSubmit)="loadStatement()">
        <label>Başlangıç <input type="date" formControlName="from" /></label>
        <label>Bitiş <input type="date" formControlName="to" /></label>
        <button mat-stroked-button type="submit" [disabled]="busy()">Ekstreyi getir</button>
      </form>
      @if (statement(); as report) {
        <div class="totals">
          <span>Açılış bakiyesi {{ money.format(report.openingBalance) }}</span>
          <strong>Kapanış bakiyesi {{ money.format(report.closingBalance) }}</strong>
        </div>
        <div class="table-scroll"><table>
          <thead><tr><th>Tarih</th><th>Açıklama</th><th>Borç</th><th>Alacak</th><th>Bakiye</th></tr></thead>
          <tbody>
            @for (row of report.entries; track row.id) {
              <tr><td>{{ row.transactionDate }}</td><td>{{ row.description }}</td>
                <td>{{ money.format(row.debit) }}</td><td>{{ money.format(row.credit) }}</td>
                <td>{{ money.format(row.runningBalance) }}</td></tr>
            } @empty { <tr><td colspan="5">Bu tarih aralığında hareket yok.</td></tr> }
          </tbody>
        </table></div>
      }
    </section>

    <section class="panel">
      <h2>Tahsilat veya ödeme</h2>
      <form [formGroup]="payment" class="stack" (ngSubmit)="record()">
        <div class="fields">
          <label>İşlem yönü <select formControlName="direction" (change)="changeDirection()">
            <option [ngValue]="1">Tahsilat</option><option [ngValue]="2">Ödeme</option>
          </select></label>
          @if (payment.controls.direction.value === 1) {
            <label>Fatura <select formControlName="invoiceId" (change)="chooseInvoice()">
              <option value="">Cari tahsilat</option>
              @for (invoice of invoices(); track invoice.id) {
                <option [value]="invoice.id">{{ invoice.invoiceNumber }} · {{ money.format(invoice.payableAmount - invoice.paidAmount) }}</option>
              }
            </select></label>
          }
          <label>Yöntem <select formControlName="method">
            <option [ngValue]="1">Nakit</option><option [ngValue]="2">Havale / EFT</option><option [ngValue]="3">Kart</option>
          </select></label>
          <label>Tarih <input type="date" formControlName="paymentDate" /></label>
          <label>Tutar (TRY) <input type="number" min="0.01" step="0.01" formControlName="amount" /></label>
          <label>Açıklama <input formControlName="description" maxlength="400" /></label>
        </div>
        <div class="actions"><button mat-flat-button type="submit" [disabled]="busy() || payment.invalid || !account()">İşlemi kaydet</button></div>
      </form>
    </section>
  `,
})
export class StatementComponent implements OnInit {
  private readonly fb = inject(FormBuilder).nonNullable;
  private readonly api = inject(AccountingService);
  private readonly route = inject(ActivatedRoute);
  private readonly accountId = this.route.snapshot.paramMap.get('id')!;
  private paymentAttempt: { signature: string; requestId: string } | null = null;
  readonly account = signal<Account | null>(null);
  readonly statement = signal<Statement | null>(null);
  readonly invoices = signal<Invoice[]>([]);
  readonly dates = this.fb.group({ from: '', to: '' });
  readonly payment = this.fb.group({
    direction: 1, invoiceId: '', method: 1, paymentDate: [today(), Validators.required],
    amount: [0, [Validators.required, Validators.min(0.01), Validators.max(100_000_000_000_000)]],
    description: ['', Validators.maxLength(400)],
  });
  readonly money = money;
  readonly error = signal('');
  readonly notice = signal('');
  readonly busy = signal(false);

  async ngOnInit(): Promise<void> {
    await this.perform(async () => {
      const account = await this.api.account(this.accountId);
      this.account.set(account);
      await Promise.all([this.refreshStatement(), this.refreshInvoices()]);
      const selected = this.route.snapshot.queryParamMap.get('invoice');
      if (selected && this.invoices().some(invoice => invoice.id === selected)) {
        this.payment.controls.invoiceId.setValue(selected);
        this.chooseInvoice();
      }
    });
  }

  loadStatement(): Promise<void> {
    return this.perform(() => this.refreshStatement());
  }

  changeDirection(): void {
    if (this.payment.controls.direction.value !== 1) this.payment.controls.invoiceId.setValue('');
  }

  chooseInvoice(): void {
    const invoice = this.invoices().find(row => row.id === this.payment.controls.invoiceId.value);
    if (invoice) this.payment.controls.amount.setValue(Math.round((invoice.payableAmount - invoice.paidAmount) * 100) / 100);
  }

  record(): Promise<void> {
    if (this.payment.invalid) return Promise.resolve();
    return this.perform(async () => {
      const values = this.payment.getRawValue();
      const payload = { ...values, accountId: this.accountId, invoiceId: values.invoiceId || null };
      const signature = JSON.stringify(payload);
      if (this.paymentAttempt?.signature !== signature) {
        this.paymentAttempt = { signature, requestId: crypto.randomUUID() };
      }
      const input: PaymentInput = { ...payload, requestId: this.paymentAttempt.requestId };
      await this.api.recordPayment(input);
      this.paymentAttempt = null;
      this.payment.reset({ ...values, invoiceId: '', amount: 0, description: '' });
      this.notice.set('Cari hareket kaydedildi.');
      await Promise.all([this.refreshStatement(), this.refreshInvoices()]);
    });
  }

  private async refreshStatement(): Promise<void> {
    const { from, to } = this.dates.getRawValue();
    this.statement.set(await this.api.statement(this.accountId, from, to));
  }

  private async refreshInvoices(): Promise<void> {
    this.invoices.set((await this.api.accountInvoices(this.accountId)).filter(
      invoice => invoice.kind !== 3 && !invoice.returnFinalized && invoice.paidAmount < invoice.payableAmount,
    ));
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
