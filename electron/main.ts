import { app, BrowserWindow, ipcMain, net, protocol } from 'electron';
import * as path from 'node:path';
import { pathToFileURL } from 'node:url';
import { registerFileHandlers } from './ipc/files.handler';
import { registerPdfHandlers } from './ipc/pdf.handler';
import { registerStorageHandlers } from './ipc/storage.handler';

const isDev = !app.isPackaged && Boolean(process.env['MATRAH_DEV_URL']);
const devUrl = process.env['MATRAH_DEV_URL'] || 'http://localhost:4200';

// Üretim paketinde file:// (Origin: null) CORS tuzaklarını önlemek için özel güvenli protokol
protocol.registerSchemesAsPrivileged([
  {
    scheme: 'matrah',
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      corsEnabled: true
    }
  }
]);

const singleInstanceLock = app.requestSingleInstanceLock();
if (!singleInstanceLock) {
  app.quit();
}

let mainWindow: BrowserWindow | null = null;

function registerAppProtocol(): void {
  const browserDistDir = path.join(__dirname, '..', 'dist', 'matrah-desktop', 'browser');

  protocol.handle('matrah', (request) => {
    const parsed = new URL(request.url);
    const relativePath = parsed.pathname === '/' ? 'index.html' : parsed.pathname.replace(/^\/+/, '');
    const resolved = path.normalize(path.join(browserDistDir, relativePath));

    // Path traversal koruması
    if (!resolved.startsWith(browserDistDir)) {
      return new Response('Forbidden', { status: 403 });
    }

    return net.fetch(pathToFileURL(resolved).toString());
  });
}

function createMainWindow(): void {
  mainWindow = new BrowserWindow({
    width: 1320,
    height: 840,
    minWidth: 1024,
    minHeight: 680,
    title: 'MatrahDesk — Ön Muhasebe & E-Dönüşüm',
    backgroundColor: '#f5f7fa',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });

  if (isDev) {
    mainWindow.loadURL(devUrl);
    mainWindow.webContents.openDevTools({ mode: 'detach' });
  } else {
    mainWindow.loadURL('matrah://app/index.html');
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

app.on('second-instance', () => {
  if (mainWindow) {
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.focus();
  }
});

app.whenReady().then(() => {
  registerAppProtocol();
  registerStorageHandlers();
  registerPdfHandlers();
  registerFileHandlers();

  ipcMain.handle('app:info', () => ({
    name: app.getName(),
    version: app.getVersion(),
    platform: process.platform,
    electronVersion: process.versions.electron,
    isPackaged: app.isPackaged
  }));

  createMainWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createMainWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
