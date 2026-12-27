import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { DomSanitizer } from '@angular/platform-browser';
import { AccountingService, LocalInvoicePreview, XsltTemplate, accountingError } from '../../core/accounting/accounting.service';
import { DesktopBridgeService } from '../../core/desktop/desktop-bridge.service';

@Component({
  imports: [ReactiveFormsModule, MatButtonModule],
  styleUrl: './accounting.scss',
  styles: [`
    textarea { width: 100%; min-height: 96px; box-sizing: border-box; padding: 9px; font-family: monospace; }
    iframe { width: 100%; height: min(68vh, 850px); border: 1px solid #dce4ef; border-radius: 8px; }
    pre { max-height: 60vh; overflow: auto; }
    button[aria-pressed='true'] { background: #e6eefc; }
  `],
  template: `
    <header><h1>XSLT Stüdyo</h1><p>Fatura şablonlarını düzenleyin ve yerel UBL-TR XML dosyalarını görüntüleyin.</p></header>
    @if (error()) { <p class="error" role="alert">{{ error() }}</p> }
    @if (notice()) { <p class="notice" role="status">{{ notice() }}</p> }

    <section class="panel">
      <h2>Şirket şablonları</h2>
      <div class="actions">
        <label>Şablon <select [formControl]="selected" (change)="selectTemplate()">
          <option value="">Varsayılan / Yeni şablon</option>
          @for (template of templates(); track template.id) { <option [value]="template.id">{{ template.name }}</option> }
        </select></label>
        @if (selected.value) { <button mat-button type="button" (click)="deleteTemplate()" [disabled]="busy()">Şablonu sil</button> }
      </div>
      <form class="stack" [formGroup]="form" (ngSubmit)="save()">
        <div class="fields">
          <label>Şablon adı <input formControlName="name" maxlength="100" /></label>
          <label>Fatura başlığı <input formControlName="heading" maxlength="100" /></label>
          <label>IBAN <input formControlName="iban" maxlength="42" placeholder="TR…" /></label>
          <label>PNG logo <input type="file" accept="image/png,.png" (change)="chooseLogo($event)" /></label>
        </div>
        @if (logo()) { <button mat-button type="button" (click)="logo.set(null)">Logoyu kaldır</button> }
        <label>Özel XSLT <textarea formControlName="stylesheet" maxlength="32000" spellcheck="false"></textarea></label>
        <p>Başlık, logo ve IBAN varsayılan düzenle gösterilir. Özel XSLT için basit alan ve satır şablonları kullanılabilir.</p>
        <div class="actions"><button mat-flat-button type="submit" [disabled]="form.invalid || busy()">Şablonu kaydet</button></div>
      </form>
    </section>

    <section class="panel">
      <h2>Yerel XML görüntüleyici</h2>
      <div class="actions">
        @if (desktop.isElectron) {
          <button mat-stroked-button type="button" (click)="openLocal()" [disabled]="busy()">XML dosyası aç</button>
        }
        <button mat-stroked-button type="button" (click)="previewInvoice()" [disabled]="busy() || !xml.value.trim()">XML’i önizle</button>
        @if (desktop.isElectron && preview()) {
          <button mat-button type="button" (click)="savePdf()" [disabled]="busy()">A4 PDF Kaydet</button>
        }
      </div>
      <label>Fatura XML’i <textarea [formControl]="xml" maxlength="2000000" spellcheck="false"></textarea></label>
      @if (preview(); as result) {
        <p role="status">{{ result.validation.message }}</p>
        @if (result.templateSource === 'default-unsupported') {
          <p role="status">Gömülü XSLT desteklenmedi. MatrahDesk’in varsayılan şablonu kullanıldı.</p>
        }
        @if (result.validation.issues.length) {
          <ul>@for (issue of result.validation.issues; track $index) { <li>{{ issue.message }}</li> }</ul>
        }
        <iframe title="Yerel fatura önizlemesi" sandbox="" referrerpolicy="no-referrer" [srcdoc]="html()"></iframe>
      }
    </section>
  `,
})
export class XsltStudioComponent implements OnInit {
  private readonly api = inject(AccountingService);
  private readonly fb = inject(FormBuilder).nonNullable;
  private readonly sanitizer = inject(DomSanitizer);
  readonly desktop = inject(DesktopBridgeService);
  readonly selected = this.fb.control('');
  readonly xml = this.fb.control('');
  readonly form = this.fb.group({ name: ['', Validators.required], heading: '', iban: '', stylesheet: '' });
  readonly logo = signal<string | null>(null);
  readonly templates = signal<XsltTemplate[]>([]);
  readonly preview = signal<LocalInvoicePreview | null>(null);
  readonly busy = signal(false);
  readonly error = signal('');
  readonly notice = signal('');
  readonly html = computed(() => {
    const output = this.preview()?.html;
    return output ? this.sanitizer.bypassSecurityTrustHtml(output) : null;
  });

  ngOnInit(): Promise<void> {
    return this.run(async () => this.templates.set(await this.api.xsltTemplates()));
  }

  selectTemplate(): void {
    const template = this.templates().find(row => row.id === this.selected.value);
    this.form.reset({
      name: template?.name ?? '', heading: template?.heading ?? '', iban: template?.iban ?? '',
      stylesheet: template?.stylesheet ?? '',
    });
    this.logo.set(template?.logoBase64 ?? null);
  }

  async chooseLogo(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.item(0);
    if (!file) return;
    if (file.size > 102400 || !file.name.toLowerCase().endsWith('.png')) {
      this.error.set('En fazla 100 KB boyutunda bir PNG seçin.');
      return;
    }
    await this.run(async () => {
      const bytes = new Uint8Array(await file.arrayBuffer());
      this.logo.set(btoa(Array.from(bytes, byte => String.fromCharCode(byte)).join('')));
    });
    input.value = '';
  }

  save(): Promise<void> {
    if (this.form.invalid) return Promise.resolve();
    return this.run(async () => {
      const saved = await this.api.saveXsltTemplate(this.selected.value || null,
        { ...this.form.getRawValue(), logoBase64: this.logo() });
      this.templates.set(await this.api.xsltTemplates());
      this.selected.setValue(saved.id);
      this.selectTemplate();
      this.notice.set('Şablon kaydedildi.');
    });
  }

  deleteTemplate(): Promise<void> {
    if (!this.selected.value || !window.confirm('Seçili şablon silinsin mi?')) return Promise.resolve();
    return this.run(async () => {
      await this.api.deleteXsltTemplate(this.selected.value);
      this.templates.set(await this.api.xsltTemplates());
      this.selected.setValue('');
      this.selectTemplate();
      this.notice.set('Şablon silindi.');
    });
  }

  openLocal(): Promise<void> {
    return this.run(async () => {
      const picked = await this.desktop.openInvoiceXml();
      if (!picked?.content) return;
      this.xml.setValue(picked.content);
      await this.readPreview();
    });
  }

  previewInvoice(): Promise<void> {
    return this.run(() => this.readPreview());
  }

  savePdf(): Promise<void> {
    return this.run(async () => {
      const result = this.preview();
      if (result && (await this.desktop.exportInvoicePdf(result.html, 'MatrahDesk-Fatura.pdf')).saved) {
        this.notice.set('A4 PDF kaydedildi.');
      }
    });
  }

  private async readPreview(): Promise<void> {
    this.preview.set(null);
    this.preview.set(await this.api.previewLocalInvoice(this.xml.value, this.selected.value || null));
  }

  private async run(operation: () => Promise<void>): Promise<void> {
    if (this.busy()) return;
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
