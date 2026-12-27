import { Injectable } from '@angular/core';
import { DesktopAppInfo } from '../../../types/electron';

const FALLBACK_PREFIX = 'matrah_fallback_';

@Injectable({ providedIn: 'root' })
export class DesktopBridgeService {
  readonly isElectron = typeof window !== 'undefined' && Boolean(window.matrahDesktop);

  async getAppInfo(): Promise<DesktopAppInfo> {
    if (window.matrahDesktop) {
      return window.matrahDesktop.getAppInfo();
    }
    return {
      name: 'MatrahDesk (Web Modu)',
      version: '0.4.0',
      platform: 'browser',
      electronVersion: 'N/A',
      isPackaged: false
    };
  }

  async saveSecureToken(key: string, value: string): Promise<void> {
    if (window.matrahDesktop) {
      await window.matrahDesktop.saveSecureToken(key, value);
      return;
    }
    sessionStorage.setItem(FALLBACK_PREFIX + key, value);
  }

  async getSecureToken(key: string): Promise<string | null> {
    if (window.matrahDesktop) {
      return window.matrahDesktop.getSecureToken(key);
    }
    return sessionStorage.getItem(FALLBACK_PREFIX + key);
  }

  async clearSecureToken(key: string): Promise<void> {
    if (window.matrahDesktop) {
      await window.matrahDesktop.clearSecureToken(key);
      return;
    }
    sessionStorage.removeItem(FALLBACK_PREFIX + key);
  }

  async getApiBaseUrl(): Promise<string | null> {
    if (window.matrahDesktop) {
      return window.matrahDesktop.getApiBaseUrl();
    }
    return localStorage.getItem(FALLBACK_PREFIX + 'api_url');
  }

  async setApiBaseUrl(url: string): Promise<void> {
    const normalized = url.trim().replace(/\/+$/, '');
    if (window.matrahDesktop) {
      await window.matrahDesktop.setApiBaseUrl(normalized);
      return;
    }
    localStorage.setItem(FALLBACK_PREFIX + 'api_url', normalized);
  }

  async chooseInvoiceExportFolder(): Promise<boolean> {
    return (await window.matrahDesktop?.chooseInvoiceExportFolder()) ?? false;
  }

  async saveMonthlyInvoice(number: string, xml: string, html: string): Promise<{ saved: boolean }> {
    return (await window.matrahDesktop?.saveMonthlyInvoice(number, xml, html)) ?? { saved: false };
  }

  async notifyMockDelivery(number: string): Promise<void> {
    await window.matrahDesktop?.notifyMockDelivery(number);
  }

  async openInvoiceXml(): Promise<{ canceled: boolean; fileName?: string; content?: string } | undefined> {
    return window.matrahDesktop?.openLocalXmlFile();
  }

  async saveInvoiceXml(xml: string, fileName: string): Promise<{ saved: boolean; path?: string }> {
    return (await window.matrahDesktop?.saveTextFile(xml, fileName, 'xml')) ?? { saved: false };
  }

  async exportInvoicePdf(html: string, defaultFileName: string): Promise<{ saved: boolean; path?: string }> {
    if (window.matrahDesktop) {
      return window.matrahDesktop.exportInvoicePdf(html, defaultFileName);
    }

    const printWindow = window.open('', '_blank', 'width=900,height=700');
    if (printWindow) {
      printWindow.document.open();
      printWindow.document.write(html);
      printWindow.document.close();
      printWindow.print();
    }
    return { saved: true, path: 'Tarayıcı Yazdırma Penceresi' };
  }
}
