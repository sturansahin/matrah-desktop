import { BrowserWindow, dialog, ipcMain } from 'electron';
import * as fs from 'node:fs/promises';

export function registerPdfHandlers(): void {
  ipcMain.handle(
    'pdf:export-html',
    async (event, htmlContent: string, defaultFileName: string) => {
      const parentWindow = BrowserWindow.fromWebContents(event.sender);
      const saveResult = await dialog.showSaveDialog(parentWindow ?? undefined!, {
        title: 'PDF Fatura Kaydet',
        defaultPath: defaultFileName.endsWith('.pdf') ? defaultFileName : `${defaultFileName}.pdf`,
        filters: [{ name: 'PDF Belgesi', extensions: ['pdf'] }]
      });

      if (saveResult.canceled || !saveResult.filePath) {
        return { saved: false };
      }

      const hiddenWin = new BrowserWindow({
        show: false,
        webPreferences: {
          contextIsolation: true,
          nodeIntegration: false,
          javascript: false,
          sandbox: true
        }
      });

      try {
        await hiddenWin.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(htmlContent)}`);
        const pdfBuffer = await hiddenWin.webContents.printToPDF({
          pageSize: 'A4',
          printBackground: true,
          margins: { top: 0.4, bottom: 0.4, left: 0.4, right: 0.4 }
        });

        await fs.writeFile(saveResult.filePath, pdfBuffer);
        return { saved: true, path: saveResult.filePath };
      } finally {
        if (!hiddenWin.isDestroyed()) {
          hiddenWin.destroy();
        }
      }
    }
  );
}
