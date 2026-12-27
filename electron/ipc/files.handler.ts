import { BrowserWindow, dialog, ipcMain } from 'electron';
import * as fs from 'node:fs/promises';
import * as path from 'node:path';

export function registerFileHandlers(): void {
  ipcMain.handle('files:open-xml', async (event) => {
    const parentWindow = BrowserWindow.fromWebContents(event.sender);
    const result = await dialog.showOpenDialog(parentWindow ?? undefined!, {
      title: 'UBL-TR XML Fatura Seç',
      properties: ['openFile'],
      filters: [{ name: 'UBL-TR XML Dosyası', extensions: ['xml'] }]
    });

    if (result.canceled || result.filePaths.length === 0) {
      return { canceled: true };
    }

    const filePath = result.filePaths[0];
    if ((await fs.stat(filePath)).size > 2_000_000) {
      throw new Error('XML dosyası en fazla 2 MB olabilir.');
    }
    const content = await fs.readFile(filePath, 'utf-8');
    return {
      canceled: false,
      fileName: path.basename(filePath),
      content
    };
  });

  ipcMain.handle(
    'files:save-text',
    async (event, content: string, defaultFileName: string, extension: 'xml' | 'xslt') => {
      const parentWindow = BrowserWindow.fromWebContents(event.sender);
      const label = extension === 'xml' ? 'UBL-TR XML' : 'XSLT Şablonu';
      const result = await dialog.showSaveDialog(parentWindow ?? undefined!, {
        title: `${label} Kaydet`,
        defaultPath: defaultFileName,
        filters: [{ name: label, extensions: [extension] }]
      });

      if (result.canceled || !result.filePath) {
        return { saved: false };
      }

      await fs.writeFile(result.filePath, content, 'utf-8');
      return { saved: true, path: result.filePath };
    }
  );
}
