export interface DesktopAppInfo {
  name: string;
  version: string;
  platform: string;
  electronVersion: string;
  isPackaged: boolean;
}

export interface MatrahDesktopApi {
  getAppInfo(): Promise<DesktopAppInfo>;
  saveSecureToken(key: string, value: string): Promise<{ saved: boolean }>;
  getSecureToken(key: string): Promise<string | null>;
  clearSecureToken(key: string): Promise<{ deleted: boolean }>;
  getApiBaseUrl(): Promise<string | null>;
  setApiBaseUrl(url: string): Promise<{ saved: boolean; apiBaseUrl: string }>;
  exportInvoicePdf(html: string, defaultFileName: string): Promise<{ saved: boolean; path?: string }>;
  chooseInvoiceExportFolder(): Promise<boolean>;
  saveMonthlyInvoice(number: string, xml: string, html: string): Promise<{ saved: boolean }>;
  notifyMockDelivery(number: string): Promise<void>;
  openLocalXmlFile(): Promise<{ canceled: boolean; fileName?: string; content?: string }>;
  saveTextFile(
    content: string,
    defaultFileName: string,
    extension: 'xml' | 'xslt'
  ): Promise<{ saved: boolean; path?: string }>;
}

declare global {
  interface Window {
    matrahDesktop?: MatrahDesktopApi;
  }
}
