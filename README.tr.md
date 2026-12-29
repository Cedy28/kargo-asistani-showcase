# Kargo Asistanı

[English](README.md) | **Türkçe**

[![CI](https://github.com/Cedy28/kargo-asistani-showcase/actions/workflows/ci.yml/badge.svg)](https://github.com/Cedy28/kargo-asistani-showcase/actions/workflows/ci.yml)
[![Status: Active Development](https://img.shields.io/badge/status-active%20development-0071e3)](https://github.com/Cedy28/kargo-asistani-showcase)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

**Canlı Demo:** https://kargo-asistani-showcase.cedy28.workers.dev

Android (Capacitor 8) ve Web PWA için çoklu duraklı saha dağıtım uygulaması. Basılı teslimat fişlerinden elle adres girme ihtiyacını Gemini Vision OCR, 6 sağlayıcılı Türkçe adres doğrulama kapısı, Nearest Neighbor + 2-Opt + OSRM rota sıralaması ve çevrimdışı öncelikli Cloudflare D1 vardiya senkronuyla azaltır.

**Bu proje aktif olarak geliştirilmektedir.** Üretim kod tabanı günlük saha kullanımı nedeniyle gizli (private) tutulur; bu public repo yalnızca bağımsız tarayıcı demosunu, testlerini ve bu teknik özeti içerir.

## İçerik

| Yol | Açıklama |
| --- | --- |
| `index.html`, `styles.css`, `app.js` | Sıfır bağımlılıklı statik demo (2-Opt rota çözücü, Türkçe adres temizleyici, dış kapı no eşleştirici, simüle offline kuyruk ↔ yönetici paneli, ROI hesaplayıcı). Yalnızca `*` ile maskelenmiş örnek veri kullanır. |
| `tests/showcaseLogic.test.mjs` | Demonun çekirdek mantığını doğrulayan Node.js test süiti (negatif XSS girdi testi dahil). |
| `_headers`, `.assetsignore`, `robots.txt`, `.nojekyll` | Statik barındırma ayarları (Cloudflare için CSP, HSTS, `X-Frame-Options`, `nosniff`, önbellek ve `.git`/repo-meta hariç tutma; GitHub Pages için Jekyll devre dışı bırakma). |
| `assets/` | Uygulama ikonu, OG önizleme (`og-preview.png`) ve mobil/yönetici ekran görüntüleri. |
| `.github/workflows/ci.yml` | Node.js 22 üzerinde demo testlerini çalıştıran, en az yetkili ve SHA-pinli CI akışı. |
| `SECURITY.md`, `.gitignore` | Güvenlik bildirimi politikası ve depo hijyen kuralları. |
| `LICENSE` | Yukarıdaki public demo dosyalarını kapsayan MIT Lisansı. |

Bu repoda yer almayanlar: üretim kaynak kodu (`src/core/`, `src/server/`, `src/ui/`), yerel Android projesi (`android/`), Cloudflare Worker/D1 arka ucu (`cloud-worker/`), üretim CI/CD akışları (APK derleme & Cloudflare Worker deploy) ve adres benchmark veri setleri.

## Hızlı Başlangıç

**Gereksinimler:** Demoyu açmak için güncel bir tarayıcı. Testleri veya `npx serve` komutunu çalıştırmak için yalnızca **Node.js 20+**. API anahtarı veya derleme adımı gerekmez.

```bash
git clone https://github.com/Cedy28/kargo-asistani-showcase.git
cd kargo-asistani-showcase

# Demoyu yerelde çalıştır
npx serve .

# Çekirdek mantık testlerini çalıştır (6/6 geçti)
node --test tests/showcaseLogic.test.mjs
```

## Mimari (Üretim Sistemi)

```mermaid
flowchart LR
  subgraph Client["Android APK (Capacitor 8) / Web PWA"]
    UI["Modüler UI + Leaflet Harita\n(çevrimdışı vektör yedek)"]
    Core["Ortak TS Çekirdeği (esbuild)\nparser, cleaner, 2-Opt, keyVault"]
    Native["OcrForegroundService.java\n(dataSync + WebView keep-alive)"]
    Queue["localStorage + SW önbelleği\n(30 vardiyalık offline kuyruk)"]
  end

  subgraph External["OCR, Geocoding & Rota"]
    Gemini["Gemini Vision OCR\n(temp=0, 12 sayfa soğuma)"]
    Geo["Yandex -> Google -> TomTom ->\nArcGIS -> Photon -> Nominatim"]
    OSRM["OSRM\n(ilk 25 durak)"]
  end

  subgraph Cloud["Senkron & Yönetim"]
    Worker["Cloudflare Worker\n(PIN / ADMIN_PASSWORD)"]
    D1[("Cloudflare D1")]
  end

  UI --> Core
  UI --> Native
  UI --> Queue
  Core --> Gemini
  Core --> Geo
  Core --> OSRM
  Queue -- "6 sn gecikmeli senkron" --> Worker
  Worker --> D1
```

Opsiyonel yerel Node.js sunucusu (`src/server/`); OCR proxy, geocoding ve harita bağlantıları için SSRF beyaz listeli kısa link çözümleyici sağlar.

## Temel Teknik Kararlar

| Karar | Alternatif | Gerekçe |
| --- | --- | --- |
| Modüler vanilla UI + `esbuild` TS çekirdeği | React / Next.js | Giriş segment Android telefonlarda daha düşük açılış/hydration yükü; tarayıcı ve Node.js arasında tek ortak TypeScript çekirdeği. |
| 6 sağlayıcılı geocoding zinciri (Yandex öncelikli) | Yalnızca Google Maps | Türkiye sokak/kapı kapsamında daha iyi erişim ve maliyet kontrolü; katı dış kapı no eşitliği ve yönetim seviyesi ilçe kontrolüyle korunur. |
| Capacitor 8 + yerel Java `ForegroundService` | Saf PWA | 15–25 fiş fotoğrafı yüklenirken ekran kilitlenince veya navigasyona geçilince Android arka plan WebView işlemlerini durdurabiliyor. |
| Cloudflare Workers + D1 | Sürekli açık VPS + Postgres | 30 vardiyalık istemci kuyruğuyla desteklenen aralıklı gün sonu senkronlarına düşük bakım yüküyle uyuyor. |
| Demoda yalnızca `textContent` ile DOM yazımı | Şablonlu `innerHTML` | Kullanıcı girişli adres ve özel teslimat notlarında DOM XSS yüzeyini ortadan kaldırır. |

## Kapsam Dışı (Non-Goals)

- **Çok kiracılı SaaS / ödeme / RBAC:** Kurumsal filo lisanslaması değil, basit PIN/admin korumalı küçük kurye operasyonları için tasarlanmıştır.
- **Kesin TSP / MILP optimizasyonu:** Kesin çözücüler veya tam VRP kısıtları (zaman penceresi, araç kapasitesi) yerine Nearest Neighbor + 2-Opt sezgiselini kullanır.
- **Demo için framework/build hattı:** Bilinçli olarak sıfır bağımlılıklı statik HTML/CSS/JS tutuldu.
- **Analitik / izleyici:** Public demo içinde üçüncü taraf script veya telemetri bulunmaz.

## Bilinen Sınırlar

- **25 durakta OSRM kesintisi:** Yol ağı iyileştirmesi eşleşmiş ilk 25 bekleyen durakta çalışır; 26 ve sonraki duraklar Haversine kuş uçuşu 2-Opt sırasıyla kalır.
- **Geocoding gecikmesi ve geri düşme:** Açık Nominatim eşzamanlılık güvenli `1050 ms` aralıkla sınırlandırılır ve tüm zincirin `7,5 sn` global süre sınırı vardır. Yavaş bağlantıda geç sağlayıcılar atlanıp `area_approximate` durumuna düşülebilir.
- **Tarayıcı depolama sınırı:** Çevrimdışı kuyruk 30 vardiya ve cihaz `localStorage` kotasıyla sınırlıdır (yedekleme/kurtarma mantığı mevcuttur).
- **OEM pil yönetimi:** `dataSync` ForegroundService kullanılsa bile agresif üretici pil kısıtlayıcıları kullanıcı izni olmadan arka plan işlerini sonlandırabilir.
- **Mock benchmark kapsamı:** Aşağıdaki 105 vakalı Türkçe adres benchmark'ı canlı harita sağlayıcılarına değil deterministik mock'lara karşı çalışır.

## Test ve Doğrulama

| Süit | Kapsam | Durum |
| --- | --- | --- |
| `node --test tests/showcaseLogic.test.mjs` *(bu repo)* | 2-Opt sıralama, Türkçe adres temizleme, negatif XSS testi, `0850` / mobil ayrımı, ROI hesabı, dış kapı no eşitliği | **6 / 6 geçti** |
| `npm test` *(gizli repo)* | Birim, OCR ayrıştırma, geocoding kapıları, rota, offline kota/çoklu sekme kurtarma, SSRF/yetki regresyonları, UI akışları | **300 / 300 geçti** (63 süit) |
| `npm run bench:address` *(gizli repo)* | 10 kategoride 105 Türkçe adres vakası (**mock mod**) | **105 / 105 geçti** (`%0` yanlış bölge/konum) |

**Doğrulama boşlukları:**
- CI üzerinde otomatik gerçek cihaz Android E2E çiftliği yoktur; foreground service davranışı fiziksel cihazda elle doğrulanır.
- Canlı çok sağlayıcılı doğruluk testi (`bench:compare:live`), API anahtarı ve hız sınırları nedeniyle CI'da çalıştırılmaz.

<details>
<summary>Ekran Görüntüleri (* ile maskelenmiş temsili veri)</summary>

<br>

**Mobil Uygulama (Android APK / Web PWA — Açık Mod, Koyu Mod, Tam Liste):**

![Mobil uygulama görünümleri](assets/app-showcase-strip.png)

**Bulut Yönetici Paneli (Cloudflare Workers + D1 — temsili 60 vardiyalık demo verisi):**

<img src="assets/admin-dashboard.png" alt="Bulut yönetici paneli" width="640">

</details>

## Lisans ve Geliştirici

- Public demo dosyaları [MIT Lisansı](LICENSE) kapsamındadır.
- Geliştirici: [Cedy28](https://github.com/Cedy28). Proje arka planı: [LinkedIn gönderisi](https://lnkd.in/p/dASBYKnn).
