import { BrowserWindow, dialog, ipcMain, Notification } from 'electron';
import { constants } from 'node:fs';
import * as fs from 'node:fs/promises';
import path from 'node:path';

async function renderPdf(html: string): Promise<Buffer> {
  const preview = new BrowserWindow({
    show: false,
    webPreferences: { contextIsolation: true, nodeIntegration: false, javascript: false, sandbox: true },
  });
  try {
    await preview.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(html));
    return await preview.webContents.printToPDF({
      pageSize: 'A4', printBackground: true,
      margins: { top: 0.4, bottom: 0.4, left: 0.4, right: 0.4 },
    });
  } finally {
    if (!preview.isDestroyed()) preview.destroy();
  }
}

async function saveDocumentPair(folder: string, number: string, xml: string, html: string): Promise<{ saved: boolean }> {
  if (!/^[A-Z0-9]{3}\d{13}$/.test(number) || xml.length > 2_000_000 || html.length > 4_000_000)
    throw new Error('Belge numarası veya boyutu geçersiz.');

  const targetXml = path.join(folder, number + '.xml');
  const targetPdf = path.join(folder, number + '.pdf');
  for (const target of [targetXml, targetPdf]) {
    try {
      await fs.lstat(target);
      return { saved: false };
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
    }
  }

  const temp = await fs.mkdtemp(path.join(folder, '.matrah-export-'));
  const tempXml = path.join(temp, 'fatura.xml');
  const tempPdf = path.join(temp, 'fatura.pdf');
  let xmlCopied = false;
  try {
    await fs.writeFile(tempXml, xml, 'utf8');
    await fs.writeFile(tempPdf, await renderPdf(html));
    await fs.copyFile(tempXml, targetXml, constants.COPYFILE_EXCL);
    xmlCopied = true;
    await fs.copyFile(tempPdf, targetPdf, constants.COPYFILE_EXCL);
    return { saved: true };
  } catch (error) {
    if (xmlCopied) await fs.unlink(targetXml);
    if ((error as NodeJS.ErrnoException).code === 'EEXIST') return { saved: false };
    throw error;
  } finally {
    await fs.unlink(tempXml).catch(() => {});
    await fs.unlink(tempPdf).catch(() => {});
    await fs.rmdir(temp).catch(() => {});
  }
}

export function registerPdfHandlers(): void {
  const exportFolders = new Map<number, string>();
  ipcMain.handle('pdf:export-html', async (event, html: string, fileName: string) => {
    const owner = BrowserWindow.fromWebContents(event.sender);
    const destination = await dialog.showSaveDialog(owner ?? undefined!, {
      title: 'PDF Fatura Kaydet', defaultPath: fileName.endsWith('.pdf') ? fileName : fileName + '.pdf',
      filters: [{ name: 'PDF Belgesi', extensions: ['pdf'] }],
    });
    if (destination.canceled || !destination.filePath) return { saved: false };
    await fs.writeFile(destination.filePath, await renderPdf(html));
    return { saved: true, path: destination.filePath };
  });

  ipcMain.handle('exports:choose-folder', async event => {
    const owner = BrowserWindow.fromWebContents(event.sender);
    const choice = await dialog.showOpenDialog(owner ?? undefined!, {
      title: 'Aylık fatura dışa aktarım klasörü', properties: ['openDirectory', 'createDirectory'],
    });
    const sender = event.sender.id;
    if (choice.canceled || !choice.filePaths[0]) return false;
    if (!exportFolders.has(sender)) event.sender.once('destroyed', () => exportFolders.delete(sender));
    exportFolders.set(sender, await fs.realpath(choice.filePaths[0]));
    return true;
  });

  ipcMain.handle('exports:save-invoice', (event, number: string, xml: string, html: string) => {
    const folder = exportFolders.get(event.sender.id);
    if (!folder || typeof number !== 'string' || typeof xml !== 'string' || typeof html !== 'string')
      throw new Error('Önce dışa aktarım klasörünü seçin.');
    return saveDocumentPair(folder, number, xml, html);
  });

  ipcMain.handle('app:notify-mock-delivery', (_event, invoiceNumber: string) => {
    if (typeof invoiceNumber !== 'string' || !/^[A-Z0-9]{3}\d{13}$/.test(invoiceNumber) || !Notification.isSupported()) return;
    new Notification({ title: 'MatrahDesk · Mock GİB', body: invoiceNumber + ' mock teslimi tamamlandı.' }).show();
  });
}
