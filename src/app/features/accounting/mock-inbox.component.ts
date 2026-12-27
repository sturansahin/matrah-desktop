import { Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialog, MatDialogModule } from '@angular/material/dialog';
import { DomSanitizer } from '@angular/platform-browser';
import { firstValueFrom } from 'rxjs';
import {
  AccountingService, MockInboxDetail, MockInboxRow, Page, Product, accountingError, money,
} from '../../core/accounting/accounting.service';
import { DesktopBridgeService } from '../../core/desktop/desktop-bridge.service';

type InboxAction = 'accept' | 'reject' | 'cancel';

@Component({
  imports: [MatButtonModule, MatDialogModule, ReactiveFormsModule],
  template: `
    <h2 mat-dialog-title>{{ label }}</h2>
    <mat-dialog-content>
      <p>{{ data.invoiceNumber }} numaralı demo fatura.</p>
      @if (data.action !== 'cancel') {
        <label>Açıklama <textarea [formControl]="reason" rows="2" maxlength="500"></textarea></label>
      }
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button mat-dialog-close type="button">Vazgeç</button>
      <button mat-flat-button [mat-dialog-close]="reason.value.trim()" type="button">Onayla</button>
    </mat-dialog-actions>
  `,
  styles: ['label { display: grid; gap: 8px; margin-top: 14px; } textarea { font: inherit; padding: 8px; }'],
})
export class InboxDecisionDialog {
  readonly data = inject<{ action: InboxAction; invoiceNumber: string }>(MAT_DIALOG_DATA);
  readonly reason = inject(FormBuilder).nonNullable.control('');
  readonly label = { accept: 'Faturayı kabul et', reject: 'Faturayı reddet', cancel: 'Kabulü iptal et' }[this.data.action];
}

@Component({
  imports: [ReactiveFormsModule, MatButtonModule, MatDialogModule],
  styleUrl: './accounting.scss',
  styles: [`
    iframe { width: 100%; height: 460px; border: 1px solid #dce4ef; border-radius: 8px; }
    .summary { display: flex; flex-wrap: wrap; gap: 14px; }
  `],
  template: `
    <header><h1>Gelen e-Faturalar</h1><p>Mock ticari faturaları alın, inceleyin ve muhasebeleştirin.</p></header>
    @if (error()) { <p class="error" role="alert">{{ error() }}</p> }
    @if (notice()) { <p class="notice" role="status">{{ notice() }}</p> }
    <section class="panel">
      <div class="actions">
        <label>Mock fatura ürünü <select [formControl]="selectedProduct">
          <option value="">Ürün seçin</option>
          @for (product of products(); track product.id) { <option [value]="product.id">{{ product.sku }} · {{ product.name }}</option> }
        </select></label>
        <button mat-flat-button type="button" (click)="receive()" [disabled]="busy() || !selectedProduct.value">Mock fatura al</button>
        <button mat-button type="button" (click)="load(page()?.pageNumber ?? 1)" [disabled]="busy()">Yenile</button>
      </div>
      <div class="table-scroll"><table>
        <thead><tr><th>Fatura</th><th>Tedarikçi</th><th>Tutar</th><th>Durum</th><th>Yanıt süresi</th><th>İşlem</th></tr></thead>
        <tbody>@for (row of page()?.items ?? []; track row.id) {
          <tr><td>{{ row.invoiceNumber }}</td><td>{{ row.supplierTitle }}</td><td>{{ money.format(row.payableAmount) }}</td>
            <td>{{ labels[row.status] }}</td><td>{{ deadline(row) }}</td>
            <td><button mat-button type="button" (click)="open(row.id)" [disabled]="busy()">Detay</button></td></tr>
        } @empty { <tr><td colspan="6">{{ busy() ? 'Yükleniyor…' : 'Gelen fatura yok.' }}</td></tr> }</tbody>
      </table></div>
      @if (page(); as current) {
        <div class="actions">
          <button mat-button type="button" (click)="load(current.pageNumber - 1)" [disabled]="busy() || current.pageNumber <= 1">Önceki</button>
          <span>Sayfa {{ current.pageNumber }} · {{ current.total }} kayıt</span>
          <button mat-button type="button" (click)="load(current.pageNumber + 1)" [disabled]="busy() || current.pageNumber * current.pageSize >= current.total">Sonraki</button>
        </div>
      }
    </section>

    @if (detail(); as document) {
      @let row = document.invoice;
      <section class="panel">
        <div class="totals"><h2>{{ row.invoiceNumber }}</h2><strong>{{ labels[row.status] }}</strong></div>
        <p class="summary"><span>{{ row.supplierTitle }}</span><span>{{ row.productName }} · {{ row.quantity }}</span>
          <span>{{ money.format(row.payableAmount) }}</span>
          @if (row.reversed) { <span>Ters cari ve stok kaydı işlendi.</span> }
          @else if (row.posted) { <span>Muhasebeleştirildi.</span> }</p>
        <div class="actions">
          @if (!row.posted && row.status <= 1) {
            <button mat-stroked-button type="button" (click)="post(row.id)" [disabled]="busy()">Muhasebeleştir</button>
          }
          @if (row.status === 0 && deadline(row) !== 'Süresi doldu') {
            <button mat-flat-button type="button" (click)="decide(row, 'accept')" [disabled]="busy()">Kabul</button>
            <button mat-stroked-button type="button" (click)="decide(row, 'reject')" [disabled]="busy()">Red</button>
          }
          @if (row.status === 1) {
            <button mat-button type="button" (click)="decide(row, 'cancel')" [disabled]="busy()">Kabulü iptal et</button>
          }
          @if (desktop.isElectron) {
            <button mat-button type="button" (click)="saveXml(false)" [disabled]="busy()">Fatura XML</button>
            @if (document.responseXml) {
              <button mat-button type="button" (click)="saveXml(true)" [disabled]="busy()">Yanıt XML</button>
            }
          }
        </div>
        <p>{{ document.validation.message }}</p>
        <iframe title="Gelen fatura XSLT önizlemesi" sandbox="" referrerpolicy="no-referrer" [srcdoc]="html()"></iframe>
      </section>
    }
  `,
})
export class MockInboxComponent implements OnInit {
  private readonly api = inject(AccountingService);
  private readonly fb = inject(FormBuilder).nonNullable;
  private readonly dialog = inject(MatDialog);
  private readonly sanitizer = inject(DomSanitizer);
  private readonly destroyRef = inject(DestroyRef);
  private polling = false;
  private revision = 0;
  readonly desktop = inject(DesktopBridgeService);
  readonly products = signal<Product[]>([]);
  readonly selectedProduct = this.fb.control('');
  readonly page = signal<Page<MockInboxRow> | null>(null);
  readonly detail = signal<MockInboxDetail | null>(null);
  readonly busy = signal(false);
  readonly error = signal('');
  readonly notice = signal('');
  readonly labels = ['Bekliyor', 'Kabul edildi', 'Reddedildi', 'İptal edildi'];
  readonly money = money;
  private receiveAttempt: { productId: string; id: string } | null = null;

  private readonly previewSource = computed(() => this.detail()?.html);
  readonly html = computed(() => {
    const html = this.previewSource();
    return html ? this.sanitizer.bypassSecurityTrustHtml(html) : null;
  });

  async ngOnInit(): Promise<void> {
    await this.loadInitial();
    if (!this.destroyRef.destroyed) {
      const timer = window.setInterval(() => void this.refreshInBackground(), 2500);
      this.destroyRef.onDestroy(() => window.clearInterval(timer));
    }
  }

  private loadInitial(): Promise<void> {
    return this.run(async () => {
      const [products, page] = await Promise.all([this.api.activeProducts(), this.api.mockInbox(1)]);
      this.products.set(products);
      this.page.set(page);
    });
  }

  load(page: number): Promise<void> {
    return this.run(async () => this.page.set(await this.api.mockInbox(page)));
  }

  open(id: string): Promise<void> {
    return this.run(async () => this.detail.set(await this.api.mockIncoming(id)));
  }

  receive(): Promise<void> {
    const productId = this.selectedProduct.value;
    return this.run(async () => {
      if (this.receiveAttempt?.productId !== productId) this.receiveAttempt = { productId, id: crypto.randomUUID() };
      const row = await this.api.receiveMockInvoice(productId, this.receiveAttempt.id);
      this.receiveAttempt = null;
      this.notice.set('Mock fatura gelen kutusuna alındı.');
      await this.refresh(row.id);
    });
  }

  post(id: string): Promise<void> {
    return this.run(async () => {
      await this.api.postMockIncoming(id);
      this.notice.set('Cari ve stok kaydı işlendi.');
      await this.refresh(id);
    });
  }

  async decide(row: MockInboxRow, action: InboxAction): Promise<void> {
    const reason = await firstValueFrom(this.dialog.open(InboxDecisionDialog, { data: { action, invoiceNumber: row.invoiceNumber } }).afterClosed());
    if (typeof reason !== 'string') return;
    await this.run(async () => {
      if (action === 'cancel') await this.api.cancelMockIncoming(row.id);
      else await this.api.respondMockIncoming(row.id, action === 'accept', reason);
      this.notice.set('Mock fatura durumu güncellendi.');
      await this.refresh(row.id);
    });
  }

  saveXml(response: boolean): Promise<void> {
    return this.run(async () => {
      const doc = this.detail();
      const xml = response ? doc?.responseXml : doc?.xml;
      if (!doc || !xml) return;
      const suffix = response ? '-yanit.xml' : '.xml';
      if ((await this.desktop.saveInvoiceXml(xml, doc.invoice.invoiceNumber + suffix)).saved) {
        this.notice.set('XML kaydedildi.');
      }
    });
  }

  deadline(row: MockInboxRow): string {
    if (row.status !== 0) return '—';
    const hours = Math.ceil((Date.parse(row.replyByUtc) - Date.now()) / 3_600_000);
    if (hours <= 0) return 'Süresi doldu';
    const days = Math.floor(hours / 24);
    return days ? days + ' gün' + (hours % 24 ? ' ' + hours % 24 + ' saat' : '') : hours + ' saat';
  }

  private async refreshInBackground(): Promise<void> {
    const current = this.page();
    if (!current || this.busy() || this.polling || document.hidden) return;
    const revision = this.revision;
    const selected = this.detail()?.invoice;
    const isCurrent = () => !this.destroyRef.destroyed && revision === this.revision;
    this.polling = true;
    try {
      const page = await this.api.mockInbox(current.pageNumber);
      if (!isCurrent()) return;
      this.page.set(page);
      if (selected) {
        const updated = page.items.find(row => row.id === selected.id);
        if (!updated || updated.status !== selected.status || updated.posted !== selected.posted ||
          updated.reversed !== selected.reversed || updated.hasReply !== selected.hasReply) {
          const detail = await this.api.mockIncoming(selected.id);
          if (isCurrent()) this.detail.set(detail);
        }
      }
    } catch {
      // Keep the existing list when background refresh can't reach the API.
    } finally {
      this.polling = false;
    }
  }

  private async refresh(id: string): Promise<void> {
    const [page, detail] = await Promise.all([this.api.mockInbox(this.page()?.pageNumber ?? 1), this.api.mockIncoming(id)]);
    this.page.set(page);
    this.detail.set(detail);
  }

  private async run(operation: () => Promise<void>): Promise<void> {
    if (this.busy()) return;
    this.revision++;
    this.busy.set(true);
    this.error.set('');
    this.notice.set('');
    try {
      await operation();
    } catch (error) {
      this.error.set(accountingError(error));
    } finally {
      this.busy.set(false);
    }
  }
}
