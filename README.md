# Matrah Desktop

MatrahDesk'in Windows istemcisi. Angular ve Angular Material arayüzü Electron'da çalışır ve şirket verilerine Matrah API üzerinden erişir.

## Özellikler

- Şirket kaydı, oturum açma ve şirket profili.
- API adresi ayarı ve giriş ekranından bağlantı testi.
- İzole Electron süreçleri, dar kapsamlı preload IPC ve paketli uygulama için `matrah://` protokolü.
- Windows'ta yenileme belirteci için Electron `safeStorage` ve yerel PDF üretimi için `printToPDF()` altyapısı.

## Yerel kurulum

Gereksinimler: Windows, Node.js 24 LTS, npm ve çalışan Matrah API. API kurulumu ayrı repoda yer alır. [matrah-api](https://github.com/sturansahin/matrah-api#yerel-kurulum)

```powershell
npm ci
npm run start:electron
```

Uygulama açılınca API adresinin `http://localhost:5080` olduğunu doğrula ve **Test Et** düğmesine bas. İlk oturum için **Yeni Şirket Oluştur** ekranında sentetik demo verisi kullan.

## Geliştirme

| Komut | İşlev |
| --- | --- |
| `npm run start` | Angular geliştirme sunucusunu açar |
| `npm run dev:desktop` | Angular ve Electron geliştirme oturumunu başlatır |
| `npm run build` | Angular, Electron main ve preload çıktılarını üretir |
| `npm test -- --watch=false` | Testleri bir kez çalıştırır |
| `npm run pack:win` | Windows x64 NSIS kurulum paketini oluşturur |

## Depo yapısı

- `src/app/features` — Sayfalar ve masaüstü kabuğu.
- `src/app/core` — API erişimi, oturum yönetimi ve masaüstü köprüsü.
- `electron` — Pencere, preload, özel protokol ve IPC işleyicileri.

## İlgili depolar

- [MatrahDesk mimari dokümanları](https://github.com/sturansahin/MatrahDesk)
- [Matrah REST API](https://github.com/sturansahin/matrah-api)
