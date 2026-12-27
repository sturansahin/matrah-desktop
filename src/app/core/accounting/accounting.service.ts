import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { ApiConfigService } from '../config/api-config.service';
import { ProblemDetails } from '../models/api.models';

export interface Page<T> {
  items: T[];
  total: number;
  pageNumber: number;
  pageSize: number;
}

export interface AccountInput {
  code: string;
  title: string;
  accountType: number;
  taxNumber: string;
  firstName: string;
  lastName: string;
  taxOffice: string;
  address: string;
  district: string;
  city: string;
  country: string;
  email: string | null;
  phone: string;
}

export interface Account extends AccountInput {
  isMockTaxpayer: boolean;
  mockGibAlias: string | null;
  id: string;
  isActive: boolean;
}

export interface ProductInput {
  sku: string;
  name: string;
  productType: number;
  unitCode: string;
  unitPrice: number;
  vatRate: number;
  openingStock?: number | null;
}

export interface Product extends ProductInput {
  id: string;
  stockQuantity: number;
  isActive: boolean;
}

export interface LineInput {
  productId: string;
  quantity: number;
  unitPrice: number;
  discountRate: number;
  vatRate: number;
}

export interface VatTreatment {
  code: string;
  name: string;
  percent: number;
}

export interface XsltTemplateInput {
  name: string;
  heading: string;
  iban: string;
  logoBase64: string | null;
  stylesheet: string;
}

export interface XsltTemplate extends XsltTemplateInput {
  id: string;
}

export interface LocalInvoicePreview {
  html: string;
  templateSource: 'default' | 'default-unsupported' | 'embedded' | 'selected';
  validation: InvoiceDocument['validation'];
}

export interface InvoiceInput {
  profile?: number;
  kind?: number;
  vatTreatmentCode?: string | null;
  originalInvoiceId?: string | null;
  accountId: string;
  issueDate: string;
  dueDate: string | null;
  notes: string;
  lines: LineInput[];
}

export interface Invoice extends Omit<InvoiceInput, 'lines'> {
  profile: number;
  kind: number;
  vatTreatmentCode: string | null;
  originalInvoiceId: string | null;
  withheldVatAmount: number;
  returnFinalized: boolean;
  id: string;
  accountTitle: string;
  invoiceNumber: string | null;
  ettn: string | null;
  status: number;
  totalDiscount: number;
  netAmount: number;
  vatAmount: number;
  payableAmount: number;
  paidAmount: number;
  lines: (LineInput & { lineNumber: number; itemName: string; unitCode: string })[];
}

export interface MockInboxRow {
  id: string;
  ettn: string;
  invoiceNumber: string;
  supplierTitle: string;
  productName: string;
  quantity: number;
  payableAmount: number;
  receivedAtUtc: string;
  replyByUtc: string;
  status: 0 | 1 | 2 | 3;
  posted: boolean;
  reversed: boolean;
  hasReply: boolean;
}

export interface MockInboxDetail {
  invoice: MockInboxRow;
  xml: string;
  html: string;
  validation: InvoiceDocument['validation'];
  responseXml: string | null;
}

export interface DashboardMonth {
  month: string;
  revenue: number;
  vat: number;
}

export interface DashboardSummary extends DashboardMonth {
  overdueReceivables: number;
  pendingOutbox: number;
  pendingInbox: number;
  months: DashboardMonth[];
}

export interface MonthlyInvoiceExport {
  id: string;
  invoiceNumber: string;
  incoming: boolean;
}

export interface MockGibEnvelope {
  id: string;
  invoiceId: string;
  invoiceNumber: string;
  statusCode: number;
  history: { statusCode: number; message: string; occurredAtUtc: string }[];
}

export interface InvoiceDocument {
  invoiceNumber: string;
  xml: string;
  html: string;
  validation: {
    status: 'valid' | 'invalid' | 'unavailable';
    message: string;
    issues: { line: number; column: number; message: string }[];
  };
  legacyPartyData: boolean;
  profile: string;
  invoiceType: string;
}

export interface StatementEntry {
  id: number;
  transactionDate: string;
  transactionType: number;
  description: string;
  debit: number;
  credit: number;
  runningBalance: number;
}

export interface Statement {
  openingBalance: number;
  closingBalance: number;
  entries: StatementEntry[];
}

export interface PaymentInput {
  requestId: string;
  accountId: string;
  invoiceId: string | null;
  paymentDate: string;
  direction: number;
  method: number;
  amount: number;
  description: string;
}

export interface AccountingCodes {
  units: string[];
  vatRates: number[];
  withholding: VatTreatment[];
  exemptions: VatTreatment[];
}

@Injectable({ providedIn: 'root' })
export class AccountingService {
  private readonly http = inject(HttpClient);
  private readonly config = inject(ApiConfigService);

  private url(path: string): string {
    return this.config.endpoint(`/api/v1/${path}`);
  }

  private getPage<T>(path: string, page: number, filters: Record<string, string | boolean> = {},
    pageSize = 30): Promise<Page<T>> {
    const params = new HttpParams({ fromObject: { page, pageSize, ...filters } });
    return firstValueFrom(this.http.get<Page<T>>(this.url(path), { params }));
  }

  private async all<T>(path: string, filters: Record<string, string | boolean> = {}): Promise<T[]> {
    const first = await this.getPage<T>(path, 1, filters, 100);
    const items = [...first.items];
    for (let page = 2; (page - 1) * first.pageSize < first.total; page++) {
      items.push(...(await this.getPage<T>(path, page, filters, first.pageSize)).items);
    }
    return items;
  }

  accounts(page: number, search: string, includeInactive: boolean): Promise<Page<Account>> {
    return this.getPage('accounts', page, { search, includeInactive });
  }

  products(page: number, search: string, includeInactive: boolean): Promise<Page<Product>> {
    return this.getPage('products', page, { search, includeInactive });
  }

  activeAccounts(): Promise<Account[]> {
    return this.all('accounts');
  }

  activeProducts(): Promise<Product[]> {
    return this.all('products');
  }

  invoices(page: number): Promise<Page<Invoice>> {
    return this.getPage('invoices', page);
  }

  accountInvoices(accountId: string): Promise<Invoice[]> {
    return this.all('invoices', { accountId, status: '1' });
  }

  account(id: string): Promise<Account> {
    return firstValueFrom(this.http.get<Account>(this.url(`accounts/${id}`)));
  }

  invoice(id: string): Promise<Invoice> {
    return firstValueFrom(this.http.get<Invoice>(this.url(`invoices/${id}`)));
  }

  xsltTemplates(): Promise<XsltTemplate[]> {
    return firstValueFrom(this.http.get<XsltTemplate[]>(this.url('xslt-templates')));
  }

  saveXsltTemplate(id: string | null, input: XsltTemplateInput): Promise<XsltTemplate> {
    return this.save('xslt-templates', id, input);
  }

  deleteXsltTemplate(id: string): Promise<void> {
    return firstValueFrom(this.http.delete<void>(this.url('xslt-templates/' + id)));
  }

  previewLocalInvoice(xml: string, templateId: string | null): Promise<LocalInvoicePreview> {
    return firstValueFrom(this.http.post<LocalInvoicePreview>(this.url('edocument/preview-raw-xml'), { xml, templateId }));
  }

  mockInbox(page: number): Promise<Page<MockInboxRow>> {
    return this.getPage('edocument/inbox', page, {}, 50);
  }

  mockIncoming(id: string): Promise<MockInboxDetail> {
    return firstValueFrom(this.http.get<MockInboxDetail>(this.url('edocument/inbox/' + id)));
  }

  receiveMockInvoice(productId: string, requestId: string): Promise<MockInboxRow> {
    return firstValueFrom(this.http.post<MockInboxRow>(this.url('edocument/sync-inbox'), { productId, requestId }));
  }

  postMockIncoming(id: string): Promise<MockInboxRow> {
    return firstValueFrom(this.http.post<MockInboxRow>(this.url('edocument/inbox/' + id + '/post'), {}));
  }

  respondMockIncoming(id: string, accept: boolean, reason: string): Promise<MockInboxRow> {
    return firstValueFrom(this.http.post<MockInboxRow>(this.url('edocument/inbox/' + id + '/respond'), { accept, reason }));
  }

  cancelMockIncoming(id: string): Promise<MockInboxRow> {
    return firstValueFrom(this.http.post<MockInboxRow>(this.url('edocument/inbox/' + id + '/cancel'), {}));
  }

  dashboardSummary(): Promise<DashboardSummary> {
    return firstValueFrom(this.http.get<DashboardSummary>(this.url('dashboard/summary')));
  }

  monthlyExport(year: number, month: number, page: number): Promise<Page<MonthlyInvoiceExport>> {
    return this.getPage('edocument/monthly-export', page, { year: String(year), month: String(month) }, 30);
  }

  mockOutbox(): Promise<MockGibEnvelope[]> {
    return firstValueFrom(this.http.get<MockGibEnvelope[]>(this.url('edocument/mock/outbox')));
  }

  mockEnvelope(invoiceId: string): Promise<MockGibEnvelope> {
    return firstValueFrom(this.http.get<MockGibEnvelope>(this.url('invoices/' + invoiceId + '/gib-envelope')));
  }

  sendMockInvoice(invoiceId: string): Promise<MockGibEnvelope> {
    return firstValueFrom(this.http.post<MockGibEnvelope>(this.url('invoices/' + invoiceId + '/send-gib'), {}));
  }

  advanceMockEnvelope(id: string, expectedStatusCode: number): Promise<MockGibEnvelope> {
    return firstValueFrom(this.http.post<MockGibEnvelope>(this.url('edocument/mock/advance-status/' + id), { expectedStatusCode }));
  }

  invoiceDocument(id: string, templateId = ''): Promise<InvoiceDocument> {
    const params = templateId ? new HttpParams().set('templateId', templateId) : undefined;
    return firstValueFrom(this.http.get<InvoiceDocument>(this.url('invoices/' + id + '/document'), { params }));
  }

  codes(): Promise<AccountingCodes> {
    return firstValueFrom(this.http.get<AccountingCodes>(this.url('catalogs/gib-codes')));
  }

  saveAccount(id: string | null, input: AccountInput): Promise<Account> {
    return this.save('accounts', id, input);
  }

  saveProduct(id: string | null, input: ProductInput): Promise<Product> {
    return this.save('products', id, input);
  }

  saveInvoice(id: string | null, input: InvoiceInput): Promise<Invoice> {
    return this.save('invoices', id, input);
  }

  private save<T>(path: string, id: string | null, input: object): Promise<T> {
    return firstValueFrom(id ? this.http.put<T>(this.url(`${path}/${id}`), input)
      : this.http.post<T>(this.url(path), input));
  }

  deactivateAccount(id: string): Promise<void> {
    return firstValueFrom(this.http.delete<void>(this.url(`accounts/${id}`)));
  }

  deactivateProduct(id: string): Promise<void> {
    return firstValueFrom(this.http.delete<void>(this.url(`products/${id}`)));
  }

  deleteDraft(id: string): Promise<void> {
    return firstValueFrom(this.http.delete<void>(this.url(`invoices/${id}`)));
  }

  finalize(id: string): Promise<Invoice> {
    return firstValueFrom(this.http.post<Invoice>(this.url(`invoices/${id}/finalize`), {}));
  }

  statement(id: string, from: string, to: string): Promise<Statement> {
    let params = new HttpParams();
    if (from) params = params.set('from', from);
    if (to) params = params.set('to', to);
    return firstValueFrom(this.http.get<Statement>(this.url(`accounts/${id}/statement`), { params }));
  }

  recordPayment(input: PaymentInput): Promise<void> {
    return firstValueFrom(this.http.post<void>(this.url('payments'), input));
  }
}

export function accountingError(error: unknown): string {
  if (error instanceof HttpErrorResponse) {
    const problem = error.error as (ProblemDetails & { errors?: Record<string, string[]> }) | null;
    return problem?.detail ?? Object.values(problem?.errors ?? {}).flat()[0]
      ?? (error.status === 0 ? 'API bağlantısı kurulamadı.' : 'İşlem tamamlanamadı.');
  }
  return 'İşlem tamamlanamadı.';
}

export function today(): string {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export const money = new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY' });
