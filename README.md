# matrah-desktop

**Matrah** Ön Muhasebe & GİB E-Dönüşüm platformunun **Angular 22 + Angular Material 22 + Electron** tabanlı Windows masaüstü istemcisidir.

## Güvenlik ve Masaüstü Mimarisi
- **Process İzolasyonu:** `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`
- **Güvenli IPC (`electron/preload.ts`):** `esbuild` ile tek parça CommonJS olarak paketlenir; sadece dar tip-güvenli metotlar (`window.matrahDesktop`) sunulur.
- **Şifreli Token Depolama:** JWT Refresh Token Windows **DPAPI** (`electron.safeStorage`) ile şifrelenir; Access Token yalnızca bellekte tutulur.
- **Özel Protokol (`matrah://app`):** Üretim paketinde `file://` (`Origin: null`) CORS sorunlarını önler.
- **A4 PDF Motoru:** Gizli `BrowserWindow.webContents.printToPDF()` ile harici araç gerektirmeden yerel A4 PDF üretimi.

## Komutlar

```powershell
# Bağımlılıkları kur
npm install

# Angular + Electron üretim derlemesi
npm run build

# Masaüstü uygulamasını paketlenmiş çıktıdan başlat
npm run start:electron

# Birim testlerini çalıştır (Vitest)
npm test -- --watch=false

# Windows x64 NSIS .exe kurulum paketi oluştur
npm run pack:win
```
