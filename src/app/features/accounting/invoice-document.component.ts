import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { DomSanitizer } from '@angular/platform-browser';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { AccountingService, InvoiceDocument, accountingError } from '../../core/accounting/accounting.service';
import { DesktopBridgeService } from '../../core/desktop/desktop-bridge.service';

type DocumentView = 'preview' | 'xml' | 'validation';

@Component({
  imports: [MatButtonModule, RouterLink],
  styleUrl: './accounting.scss',
  styles: [`
    iframe { width: 100%; height: min(70vh, 850px); border: 1px solid #dce4ef; border-radius: 8px; }
    pre { overflow: auto; max-height: 65vh; padding: 12px; background: #f5f8fc; margin: 0; }
    ul { margin: 0; padding-left: 24px; }
    button[aria-pressed='true'] { background: #e6eefc; }
  `],
  template: `
    <header>
      <div class="actions"><a mat-button routerLink="/invoices">Satış Faturaları</a><h1>UBL-TR Fatura Belgesi</h1></div>
      <p>İmzasız demo belgesi · TEMELFATURA / SATIS</p>
    </header>
    @if (error()) { <p class="error" role="alert">{{ error() }}</p> }
    @if (notice()) { <p class="notice" role="status">{{ notice() }}</p> }
    @if (document(); as doc) {
      @if (doc.legacyPartyData) {
        <p class="notice" role="status">Bu belge eski bir faturadan üretildi. Taraf bilgileri için mevcut cari ve şirket kartları kullanıldı.</p>
      }
      <section class="panel">
        <div class="totals">
          <h2>{{ doc.invoiceNumber }}</h2>
          @if (desktop.isElectron) {
            <div class="actions">
              <button mat-stroked-button type="button" (click)="saveXml()" [disabled]="saving()">XML Kaydet</button>
              <button mat-stroked-button type="button" (click)="savePdf()" [disabled]="saving()">A4 PDF Kaydet</button>
            </div>
          }
        </div>
        <div class="actions" role="group" aria-label="Belge görünümü">
          <button mat-button type="button" [attr.aria-pressed]="view() === 'preview'" (click)="view.set('preview')">XSLT Önizleme</button>
          <button mat-button type="button" [attr.aria-pressed]="view() === 'xml'" (click)="view.set('xml')">Ham XML</button>
          <button mat-button type="button" [attr.aria-pressed]="view() === 'validation'" (click)="view.set('validation')">XSD Raporu</button>
        </div>
        @switch (view()) {
          @case ('preview') {
            <iframe title="Fatura XSLT önizlemesi" sandbox="" referrerpolicy="no-referrer" [srcdoc]="safePreview()"></iframe>
          }
          @case ('xml') {
            <pre tabindex="0"><code>{{ doc.xml }}</code></pre>
          }
          @case ('validation') {
            <div class="stack">
              <h3>GİB UBL-TR 1.2.1 XSD sonucu</h3>
              <p [class.error]="doc.validation.status === 'invalid'" role="status">{{ doc.validation.message }}</p>
              @if (doc.validation.issues.length) {
                <ul>
                  @for (issue of doc.validation.issues; track $index) {
                    <li>Satır {{ issue.line }}, sütun {{ issue.column }} · {{ issue.message }}</li>
                  }
                </ul>
              }
            </div>
          }
        }
      </section>
    } @else if (loading()) {
      <p role="status">Fatura belgesi hazırlanıyor…</p>
    }
  `,
})
export class InvoiceDocumentComponent implements OnInit {
  private readonly api = inject(AccountingService);
  private readonly route = inject(ActivatedRoute);
  private readonly sanitizer = inject(DomSanitizer);
  readonly desktop = inject(DesktopBridgeService);
  readonly document = signal<InvoiceDocument | null>(null);
  readonly view = signal<DocumentView>('preview');
  readonly loading = signal(true);
  readonly saving = signal(false);
  readonly error = signal('');
  readonly notice = signal('');

  readonly safePreview = computed(() => {
    const html = this.document()?.html;
    // The API uses its bundled stylesheet. The frame isolates its output from the application.
    return html ? this.sanitizer.bypassSecurityTrustHtml(html) : null;
  });

  async ngOnInit(): Promise<void> {
    try {
      this.document.set(await this.api.invoiceDocument(this.route.snapshot.paramMap.get('id')!));
    } catch (error) {
      this.error.set(accountingError(error));
    } finally {
      this.loading.set(false);
    }
  }

  async saveXml(): Promise<void> {
    const doc = this.document();
    if (doc) {
      await this.save(() => this.desktop.saveInvoiceXml(doc.xml, doc.invoiceNumber + '.xml'), 'XML kaydedildi.');
    }
  }

  async savePdf(): Promise<void> {
    const doc = this.document();
    if (doc) {
      await this.save(() => this.desktop.exportInvoicePdf(doc.html, doc.invoiceNumber + '.pdf'), 'A4 PDF kaydedildi.');
    }
  }

  private async save(saveFile: () => Promise<{ saved: boolean }>, message: string): Promise<void> {
    if (this.saving()) return;
    this.saving.set(true);
    this.error.set('');
    this.notice.set('');
    try {
      if ((await saveFile()).saved) this.notice.set(message);
    } catch (error) {
      this.error.set(accountingError(error));
    } finally {
      this.saving.set(false);
    }
  }
}
