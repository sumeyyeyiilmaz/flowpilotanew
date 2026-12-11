# Architecture

> Kararlaştırılmış mimari — hedef değil, bugünkü gerçek. Ajanlar plan yapmadan önce bunu okur.

## System overview

FlowPilot, tek bir **Next.js 16 (App Router)** uygulamasıdır; sunucu tarafı veri katmanı, API veya
veritabanı yoktur. Tüm durum tarayıcıda tutulur: `lib/demo` içindeki dış (external) store,
`useSyncExternalStore` ile React'e bağlanır, değişiklikleri saf reducer'lar üretir, okumaları
selector'lar yapar ve `localStorage`'a yalnızca `storage.ts` yazar. Stil **katmanlı bir
modüler monolit**tir: rotalar ince, ekranlar özellik modüllerinde, mantık `lib/` altında. Seçim
nedeni: demo MVP için en az hareketli parça; `lib/demo` sınırı, ileride bir sunucu veri
katmanının yerine geçebileceği tek nokta olarak tutulur.

**Backend (karar: [ADR 0001](decisions/0001-backend-mimarisi.md), 2026-11-30).** Aynı repoda
`backend/` altında **.NET 10 ASP.NET Core Minimal API + EF Core (Npgsql) + PostgreSQL** ile bir
**modüler monolit** kurulur. Durum: iskelet spec 0002 ile kuruldu (Projeler, salt okunur); her
modül kendi spec'iyle API'ye geçene kadar frontend `localStorage` ile çalışır (aşamalı geçiş). **Geçen modüller:**
Projeler ekranlarındaki proje kaydı (spec 0003) — Next.js sunucu tarafında `src/lib/api` ile API'den
okunur (tarayıcı API'ye doğrudan gitmez, CORS yok); sayılar hâlâ `localStorage`'dan. Talepler
modülünün backend'i hazır (spec 0004: okuma + yazma, iş kuralları sunucuda); Talepler ekranı spec 0005 ile
sunucuya bağlı — liste sunucu tarafında okunur, oluşturma/düzenleme Next.js sunucu eylemleriyle
(`src/app/talepler/actions.ts`) API'ye yazılır. Talebe bakan diğer ekranlar (Projeler sayıları ve
talep listesi, Analiz çalışma alanı, Sprint planlamadaki iş formu) spec 0006 ile talepleri sunucudan
okur; analiz, gereksinim, hata ve iş öğeleri tarayıcıda kalır ve sunucudaki taleplere talep kimliğiyle
bağlanır (BR-2 sunucudaki talebin projesiyle denetlenir). Spec 0007 ile tarayıcıdaki talep kopyası ve
talep eylemleri kaldırıldı: tarayıcı verisi (şema v3) talep içermez; v1/v2 veri geçiş öncesi yedekle
talepsiz v3'e taşınır. Talepler modülünün geçişi böylece tamamlandı. Henüz geçmemiş
modüllerde, geçiş süresince iş kurallarının iki kopyası vardır; sunucudaki yetkili kaynaktır.

**Stack (onaylı, bootstrap 2026-11-27).**

| Katman | Sürüm / araç |
|---|---|
| Çalışma ortamı | Node **24** (LTS), npm 11, `package-lock.json` |
| Framework | **Next.js 16.4.5** — App Router, `src/`, `cacheComponents`, `partialPrefetching`, `src/proxy.ts` (Next 16'da middleware'in yerini alır) |
| UI | **React 19.3.0**, Tailwind CSS 4 (Turbopack loader), shadcn/ui + Radix, lucide-react |
| Dil | **TypeScript 5**, `strict`, alias `@/*` → `src/*` |
| Kalite | ESLint 9 (`next/core-web-vitals` + `next/typescript`), `next typegen` + `tsc --noEmit` |
| Test | Vitest + Testing Library + jsdom (spec 0001 — `docs/testing.md`) |
| Veri | Tarayıcı `localStorage` (modüller API'ye geçene kadar; talepler artık tarayıcıda saklanmaz — spec 0007); proje kayıtları (spec 0003) ve talepler (spec 0005, 0006) API'den (`FLOWPILOT_API_URL`, varsayılan `http://localhost:5080`) |
| Backend | **.NET 10** (LTS), ASP.NET Core Minimal API, EF Core + Npgsql — `backend/` (ADR 0001; spec 0002 ile) |
| Veritabanı | **PostgreSQL 17** — şema EF Core migration'larıyla; yerelde `compose.yaml` (Docker, ADR 0002), CI'da `services: postgres` |
| Yerel ortam | **Docker Compose** (`compose.yaml`, `.env` git dışı / `.env.example`) — şimdilik yalnızca PostgreSQL; backend + frontend konteynerleri ayrı bir konteyner spec'iyle |

## Modules / components and ownership

```
app/ (rotalar, ince) → components/<özellik> → lib/demo (store, reducer, selectors, storage) → lib/domain (tipler, saf)
                         ↘ components/common · layout · ui
```

| Module | Single responsibility | Owns |
|---|---|---|
| `src/app/` | Rotalar, layout'lar, `error.tsx`; sayfayı özellik bileşenine bağlar. İş mantığı yok. | URL yapısı (Türkçe rotalar) |
| `src/proxy.ts` | Bilinmeyen proje adreslerinde gerçek HTTP 404; karar API'ye sorularak verilir (API'ye ulaşılamazsa istek geçer, sayfa hata durumu gösterir). | — |
| `src/components/agile` | Backlog, sprint planlama, Kanban, Daily Scrum, Burndown/Velocity ekranları. | Agile ekran durumu (yalnızca UI) |
| `src/components/analysis` | Analiz çalışma alanı, bölüm editörü, gereksinim diyalogları. | — |
| `src/components/projects` · `requests` · `dashboard` | Proje listesi/detayı · talep listesi/formu · Genel Bakış kartları. | — |
| `src/components/common` · `layout` | Paylaşılan parçalar · uygulama kabuğu, menü, demo veri/yedek kontrolleri. | — |
| `src/components/ui` | shadcn temel bileşenleri. | — |
| `src/lib/demo` | Store, reducer'lar (`reducer.ts`, `agile-reducer.ts`), selector'lar, seed, doğrulama, migration, `storage.ts`. | **Demo durumu** (`DemoState`) ve tarayıcı kaydı |
| `src/lib/api` | Backend HTTP istemcisi (yalnızca sunucu tarafı: sayfalar, sunucu eylemleri ve proxy). 10 sn zaman aşımı, yanıt doğrulama, okumada `ok` / `not-found` / `error`, yazmada `ok` / `invalid` (alan hataları) / `error` sonucu; exception fırlatmaz. Yalnızca `lib/domain` import eder. Bileşenler buradan yalnızca tip import eder. | — |
| `src/lib/domain` | Alan tipleri ve değer kümeleri. | Alan modeli |
| `src/lib/format.ts` · `utils` | Tarih biçimlendirme (Europe/Istanbul, `tr-TR`) · `cn` yardımcıları. | — |

## Communication rules

- Bileşenler durumu yalnızca store'un dışa açtığı eylemlerle (reducer) değiştirir, yalnızca
  selector'larla okur. Doğrudan durum mutasyonu yoktur. Sunucuya geçmiş modüllerde (Talepler,
  spec 0005) kayıt, rotanın sunucu eylemleriyle (`src/app/<rota>/actions.ts`) yapılır; sayfa eylemleri
  bileşene prop olarak verir — bileşenler `app/`'i import etmez (yön `app → components`).
- Reducer'lar saftır ve exception fırlatmaz (`docs/conventions.md`, Error handling).
- Sekmeler arası eşitleme ve kayıt durumu store üzerinden yürür; bileşen `localStorage`'a dokunmaz.

## Forbidden dependencies (make them testable)

1. `src/lib/**` hiçbir zaman `src/components/**` veya `src/app/**` import etmez.
2. `src/lib/domain/**` projeden hiçbir modülü import etmez (React, tarayıcı API'si de yok).
3. `src/components/ui/**` yalnızca `components/ui` ve `lib/utils` import eder — özellik
   bileşenlerini veya `lib/demo`'yu asla.
4. `localStorage` erişimi yalnızca `src/lib/demo/storage.ts` içindedir (hassas alan sınırı).
5. Bileşenler durumu doğrudan değiştirmez; yalnızca store/reducer eylemleriyle.
6. Bir özellik modülü (`agile`, `analysis`, `projects`, `requests`, `dashboard`) başka bir özellik
   modülünü import etmez; paylaşılan parça `components/common`'a taşınır (ör. talep listesi,
   `components/common/request-list.tsx` — bootstrap'taki `projects` → `requests` istisnası spec 0010 ile
   kapandı). Ortak alanlar (`components/common`, `components/layout`) da hiçbir özellik modülünü import
   etmez — test dosyaları dahil; aksi hâlde ortak alandaki aracı bir dosya bu kuralı dolaylı atlatırdı
   (spec 0011). Ortak alana taşınan bir dosyanın özellik modüllerinde aynı adlı kopyası (dosya ya da
   klasör) kalmaz; `src/architecture-boundaries.test.ts` denetler (spec 0013).

Kural 1–4 ve 6 ESLint ile otomatik denetlenir (`eslint.config.mjs`, spec 0009): ihlal check'in `lint`
adımını kırmızıya çevirir; mesaj kural numarasını gösterir. `@/` ve göreli yollar, `import type` ve
`export … from` da sayılır; yolun ortasında `..` olan yazımlar (`./../x`, `@/lib/../x`) sınır bloklarında
yasaktır. `.js`/`.jsx`/`.mjs` dosyaları da denetlenir (`src`'de CommonJS `.cjs` yoktur). Test dosyaları (`*.test.*`, `src/test/**`)
yalnızca kural 4'ten muaftır.
Hedefi depoda var olan importlar ayrıca gerçek dosyaya çözülerek denetlenir (`import/no-restricted-paths`):
yazım biçimi ve dinamik `import()` önemsizdir; dinamik import yolu düz metin olmak zorundadır (template literal ya da
değişken yasak). TypeScript tip ifadesi `import("…")` denetim dışıdır (B-17). Lint'te izinli tek istisna, tek dosya ve tek hedeftir
(`eslint.config.mjs`, `EXCEPTIONS`): spec 0006 entegrasyon testi (`analysis/analysis-workspace.test.tsx` →
`requests/requests-workspace`). Yeni bir özellik klasörü `eslint.config.mjs`
(`FEATURES`) ve `src/architecture-boundaries.test.ts` listelerine eklenir; sınıflandırılmamış bir
`src/components` klasörü denetim testini kırmızıya çevirir. **Kural 5 review ile uygulanır** (import
kuralıyla ifade edilemez).

### Backend modülleri ve sınırları (ADR 0001)

- Tek dağıtım birimi, tek veritabanı. Modüller ekran gruplarına karşılık gelir: **Projeler**,
  **Talepler**, **Analiz/Gereksinim**, **Agile** (backlog, sprint, Kanban, Daily Scrum, metrikler),
  **Test/Hata**. Her modül `backend/` içinde kendi klasöründe (yerleşim aşağıda, spec 0002).

7. Her modül yalnızca kendi tablolarına yazar ve okur; başka modülün verisine yalnızca o modülün
   açık arayüzü üzerinden erişir — başka modülün EF varlıklarına veya tablolarına doğrudan asla.
   İstisna: yalnızca bütünlük için başka modülün tablosuna yabancı anahtar tanımlanabilir
   (`fk_requests_projects`, plan 0004 R2); sorgu ve yazma yine o modülün arayüzünden (`ProjectLookup`).
8. İş kuralları (BR-1…BR-9) sunucuda alan katmanında uygulanır; HTTP uç noktaları ince kalır
   (doğrulama + çağrı + yanıt), kural içermez.
9. Frontend backend'e yalnızca HTTP API üzerinden erişir; ortak kod veya ortak veritabanı erişimi yoktur.

```
backend/
  FlowPilot.slnx · global.json · Directory.Build.props · Directory.Packages.props (tam sürümler)
  .config/dotnet-tools.json            dotnet-ef (yalnızca migration üretimi)
  src/FlowPilot.Api/
    Program.cs                         kayıtlar, /health, uç nokta eşlemeleri; Development'ta migrate + seed
    Infrastructure/                    FlowPilotDbContext, JSON tarih dönüştürücü, Migrations/, Seed/
    Modules/<Modül>/                   varlıklar + uç noktalar + kurallar (bugün: Projects, Requests)
  tests/FlowPilot.UnitTests/           veritabanısız (hızlı profil)
  tests/FlowPilot.IntegrationTests/    gerçek PostgreSQL, [Trait("Category","Integration")] (tam profil)
```

| Modül | Sorumluluk | Sahip olduğu |
|---|---|---|
| `Infrastructure` | EF bağlamı, migration'lar, geliştirme seed'i, JSON biçimi. İş kuralı yok. | Şema (migration'lar) |
| `Modules/Projects` | Projeler — salt okunur `GET /api/projects`, `GET /api/projects/{id}`; diğer modüllere `ProjectLookup` (proje var mı). | `projects` tablosu |
| `Modules/Requests` | Talepler — `GET /api/requests`, `GET /api/requests/{id}`, `POST /api/requests`, `PATCH /api/requests/{id}` (kısmi), `PATCH /api/requests/{id}/status`. Kurallar `RequestRules`'ta (saf, birim testli); uç noktalar ince (spec 0004). | `requests` tablosu |

## Deliberately out of scope

- Kimlik doğrulama ve yetkilendirme; API'nin yerel/geliştirme ortamı dışına kurulması
  (ADR 0001, madde 5 — önce kimlik doğrulama ADR'si).
- Dış entegrasyonlar.
- Cihazlar/tarayıcılar arası veri paylaşımı; çoklu sekmede eşzamanlı düzenleme çatışma çözümü
  (son yazan kazanır).
- Arayüzden proje oluşturma.
