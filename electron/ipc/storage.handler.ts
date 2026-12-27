import { app, ipcMain, safeStorage } from 'electron';
import * as fs from 'node:fs/promises';
import * as path from 'node:path';

interface SecureStoreData {
  [key: string]: string; // base64 encrypted buffer (DPAPI)
}

const getStorePath = () => path.join(app.getPath('userData'), 'matrah-secure.json');
const getConfigPath = () => path.join(app.getPath('userData'), 'matrah-config.json');

async function readStore(): Promise<SecureStoreData> {
  try {
    const raw = await fs.readFile(getStorePath(), 'utf-8');
    return JSON.parse(raw) as SecureStoreData;
  } catch {
    return {};
  }
}

async function writeStore(data: SecureStoreData): Promise<void> {
  await fs.mkdir(app.getPath('userData'), { recursive: true });
  await fs.writeFile(getStorePath(), JSON.stringify(data, null, 2), 'utf-8');
}

export function registerStorageHandlers(): void {
  ipcMain.handle('storage:save-secret', async (_event, key: string, value: string) => {
    if (!key || typeof value !== 'string') {
      throw new Error('Geçersiz anahtar veya değer.');
    }
    if (!safeStorage.isEncryptionAvailable()) {
      throw new Error('Windows DPAPI / safeStorage bu sistemde kullanılamıyor.');
    }

    const encrypted = safeStorage.encryptString(value).toString('base64');
    const store = await readStore();
    store[key] = encrypted;
    await writeStore(store);
    return { saved: true };
  });

  ipcMain.handle('storage:get-secret', async (_event, key: string): Promise<string | null> => {
    if (!key || !safeStorage.isEncryptionAvailable()) {
      return null;
    }

    const store = await readStore();
    const encoded = store[key];
    if (!encoded) {
      return null;
    }

    try {
      return safeStorage.decryptString(Buffer.from(encoded, 'base64'));
    } catch {
      return null;
    }
  });

  ipcMain.handle('storage:delete-secret', async (_event, key: string) => {
    const store = await readStore();
    delete store[key];
    await writeStore(store);
    return { deleted: true };
  });

  ipcMain.handle('config:get-api-url', async (): Promise<string | null> => {
    try {
      const raw = await fs.readFile(getConfigPath(), 'utf-8');
      const parsed = JSON.parse(raw) as { apiBaseUrl?: string };
      return parsed.apiBaseUrl ?? null;
    } catch {
      return null;
    }
  });

  ipcMain.handle('config:set-api-url', async (_event, apiBaseUrl: string) => {
    const trimmed = apiBaseUrl.trim().replace(/\/+$/, '');
    await fs.mkdir(app.getPath('userData'), { recursive: true });
    await fs.writeFile(getConfigPath(), JSON.stringify({ apiBaseUrl: trimmed }, null, 2), 'utf-8');
    return { saved: true, apiBaseUrl: trimmed };
  });
}
