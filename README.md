# Matrah Desktop

MatrahDesk'in Windows istemcisi. Angular ve Angular Material arayüzü Electron'da çalışır ve şirket verilerine Matrah API üzerinden erişir.

## Özellikler

- Şirket kaydı, oturum açma ve şirket profili.
- API adresi ayarı ve giriş ekranından bağlantı testi.
- İzole Electron süreçleri, dar kapsamlı preload IPC ve paketli uygulama için `matrah://` protokolü.
- Windows'ta yenileme belirteci için Electron `safeStorage` ve yerel PDF üretimi için `printToPDF()` altyapısı.

## Yerel kurulum

Windows, Node.js 24.15 veya daha yeni bir Node 24 sürümü, npm ve çalışan Matrah API gerekir. API kurulumu ayrı repoda yer alır. [matrah-api](https://github.com/sturansahin/matrah-api#yerel-kurulum)

```powershell
npm ci
npm run start:electron
```

Uygulama açılınca API adresinin `http://localhost:5080` olduğunu doğrula ve **Test Et** düğmesine bas. İlk oturum için **Yeni Şirket Oluştur** ekranında sentetik demo verisi kullan.

## Faz 1 · Demo akışı

1. Cari Hesaplar ekranında bir müşteri kartı oluştur.
2. Ürün ve Hizmetler ekranında bir stoklu ürün ve açılış miktarı kaydet.
3. Satış Faturaları ekranında müşteri ve ürün seç, satırları doldur ve taslağı kaydet.
4. Faturayı kesinleştir. Fatura numarası, ETTN ve kalan tutarı detayda incele.
5. Cari ekstreye geç, faturaya tahsilat kaydet ve yürüyen bakiyeyi kontrol et.

Bu ekranlar için Matrah API'nin Faz 1 sürümüyle aynı geliştirme dalını kullan.

## Faz 2 · Belge önizleme

Kesinleşmiş bir satış faturasının detayından **e-Belge önizleme** ekranına gir. Karekodlu XSLT görünümünü ve ham UBL-TR XML’i inceleyebilir, API’nin XSD raporunu okuyabilir ve Electron üzerinden XML ya da A4 PDF kaydedebilirsin. Fatura formunda temel, ticari ve e-Arşiv senaryoları ile satış, tevkifat, istisna ve tam iade türleri bulunur.

**UBL-TR & XSLT Stüdyo** yerel XML açar ve şirket şablonlarını yönetir. Yerleşik önizlemeye PNG logo, başlık ve IBAN eklenebilir. Uyumlu bir gömülü XSLT varsa görüntüleyici onu kullanır.

Bu ekran Faz 2 Matrah API'ye bağlanır. XSD raporu için API'nin resmî şema yapılandırmasını kullan. [Matrah API Faz 2 kurulumu](https://github.com/sturansahin/matrah-api/tree/develop#faz-2--ubl-tr-satış-belgesi)

## Faz 3 · Mock GİB ve gelen kutusu

Kesinleşmiş faturanın **e-Belge önizleme** ekranında **Mock GİB’e gönder** düğmesi bir simülasyon zarfı oluşturur. **Mock durumu ilerlet** ile zarf adımlarını izleyebilirsin. Arka plan çalışanı zarfı ilerletir. Son durum ve Windows bildirimi masaüstünde görünür.

**Gelen e-Faturalar** ekranından bir demo ticari fatura alıp XML/XSLT önizlemesini açabilirsin. Kabul/red kararı XML uygulama yanıtı oluşturur. Muhasebeleştirilmiş belge reddedilir veya iptal edilirse cari ve stok hareketi terslenir.

**Özet Panel** aylık net satış, KDV ve vadesi geçmiş alacakları gösterir. Seçilen ayın gelen ve giden faturalarını bir klasöre XML/A4 PDF çiftleri olarak aktarır.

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
