import { contextBridge, ipcRenderer } from 'electron';

contextBridge.exposeInMainWorld('matrahDesktop', {
  getAppInfo: () => ipcRenderer.invoke('app:info'),
  saveSecureToken: (key: string, value: string) =>
    ipcRenderer.invoke('storage:save-secret', key, value),
  getSecureToken: (key: string) =>
    ipcRenderer.invoke('storage:get-secret', key),
  clearSecureToken: (key: string) =>
    ipcRenderer.invoke('storage:delete-secret', key),
  getApiBaseUrl: () => ipcRenderer.invoke('config:get-api-url'),
  setApiBaseUrl: (url: string) => ipcRenderer.invoke('config:set-api-url', url),
  exportInvoicePdf: (html: string, defaultFileName: string) =>
    ipcRenderer.invoke('pdf:export-html', html, defaultFileName),
  openLocalXmlFile: () => ipcRenderer.invoke('files:open-xml'),
  saveTextFile: (content: string, defaultFileName: string, extension: 'xml' | 'xslt') =>
    ipcRenderer.invoke('files:save-text', content, defaultFileName, extension)
});
