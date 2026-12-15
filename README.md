# FlowPilot

**Agile odaklı Proje Yönetim Sistemi — demo MVP**

FlowPilot; projeleri, talepleri, analiz çalışmalarını, gereksinimleri ve sprint süreçlerini birbirine bağlı olarak tek bir uygulamada yöneten, Agile odaklı bir proje yönetim sistemidir.

> **Demo sürümü:** Uygulamadaki tüm proje, talep, analiz, ekip ve sprint kayıtları sentetik demo verisidir; gerçek bir kurum, müşteri veya kişiyle ilişkisi yoktur. Projeler ve talepler yerel backend'in PostgreSQL veritabanında, diğer kayıtlar yalnızca kullanılan tarayıcıda saklanır. Uygulamaya gerçek veya hassas veri girmeyin.

---

## FlowPilot nedir?

FlowPilot, bir işin talep olarak ortaya çıkmasından sprintte tamamlanmasına kadar geçen süreci izlenebilir biçimde yönetir. Bir proje altında açılan talepler, bu taleplere ait analiz çalışmaları, analizlerden doğan gereksinimler ve bu gereksinimleri karşılayan sprint işleri birbirine bağlıdır.

Hedeflenen ilişki zinciri:

```
Proje → Talep → Analiz → Gereksinim → Sprint işi → Test Senaryosu → Test Sonucu → Hata Kaydı
```

Zincirin **proje, talep, analiz, gereksinim ve sprint işi** halkaları kullanılabilir durumdadır. Test senaryosu, test sonucu ve hata kaydı veri modelinde ve sentetik verilerde yer alır; bunlara ait yönetim ekranları henüz geliştirilmemiştir.

## Projenin amacı ve hedefi

- **Tek kaynak:** Talep, analiz, gereksinim ve sprint bilgisini dağınık dokümanlar yerine tek bir yerde, birbirine bağlı olarak tutmak.
- **Esnek analiz:** Analiz dokümanını sabit bir şablona bağlamadan, ihtiyaca göre bölüm eklenip çıkarılabilen bir çalışma alanında hazırlamak.
- **İzlenebilirlik:** Bir sprint işinin hangi talepten, hangi analizden ve hangi gereksinimden geldiğini görebilmek.
- **Agile teslimat:** Product Backlog, sprint planlama, Kanban, Daily Scrum, Burndown ve Velocity ile teslimatı yönetmek.
- **Güvenilir demo:** Gerçek veriye ihtiyaç duymadan yerel ortamda çalışan ve kayıtlı veriyi koruyan bir MVP sunmak.

---

## Mevcut özellikler

Bu bölümdeki özelliklerin tamamı geliştirilmiş ve kullanılabilir durumdadır.

### Uygulama kabuğu
- Masaüstünde sabit, mobilde açılır sol menü ve mobil uyumlu arayüz.
- **Genel Bakış** sayfası: istatistik kartları, proje ilerlemesi ve son aktiviteler. Bu sayfadaki göstergeler sabit sentetik değerlerdir; demo veri deposuna bağlı değildir.

### Projeler — `/projeler`
- Proje listesi: durum, sorumlu, hedef tarih ve proje başına talep, analiz, gereksinim ve açık hata sayıları.
- Proje detayı: proje özeti ve projeye bağlı talepler (talep türü filtresiyle).
- Bilinmeyen proje adresleri için HTTP 404 yanıtı.

### Talepler — `/talepler`
- Tüm projelerin taleplerini listeleme; talep türü, proje, durum ve metin aramasıyla filtreleme.
- İki talep türü: **yeni iş ihtiyacı** ve **mevcut sistem değişikliği**.
- Doğrulamalı talep oluşturma ve düzenleme (başlık, açıklama, proje, tür, öncelik, durum).

### Analiz çalışma alanı — `/talepler/analiz`
- Bir talep için birden fazla analiz; önceki analizler korunur.
- Analiz başlığı, açıklaması ve durumu; değişiklikler otomatik olarak kaydedilir.
- Sabit şablon gerektirmeyen bölümler: metin, liste ve kontrol listesi bölümleri eklenebilir, düzenlenebilir, silinebilir ve sıralanabilir. Talep türüne göre isteğe bağlı başlangıç bölümleri sunulur.
- Boş başlık ve maddelerin güvenli temizliği.
- **Gereksinimler:** analiz içinden oluşturma ve düzenleme. Her gereksinim talebe ve analize bağlıdır; analiz bölümüne bağlantı isteğe bağlıdır.

### Agile ve sprint yönetimi — `/sprintler`
- **Product Backlog:** iş oluşturma, düzenleme, onaylı silme ve öncelik sıralama; iş türü (Story, Görev, Hata, Spike), Story Point (1, 2, 3, 5, 8, 13), tahmini efor ve kişi atama.
- **Bağlantılar:** işler talep, analiz ve gereksinimlere bağlanabilir. "Hata" türündeki iş, mevcut bir hata kaydına bağlanır; aynı hata kaydı ikinci bir işe bağlanamaz.
- **Sprint planlama:** sprint oluşturma, düzenleme, başlatma ve kapatma; işleri sprinte ekleme ve sprintten çıkarma; aktif, planlanan ve tamamlanan sprint görünümü. Bir projede aynı anda tek aktif sprint bulunur.
- **Sprint geçmişi:** sprint kapatılırken değişmez bir özet kaydedilir; tamamlanmamış işler Product Backlog'a döner; tamamlanmış sprintlerdeki işler kilitlenir.
- **Sprint panosu — `/sprintler/pano`:** dört sütunlu Kanban (Yapılacak, Devam Ediyor, İncelemede, Tamamlandı). Durum değişikliği yalnızca aktif sprintte yapılabilir; tamamlanmış sprintler salt okunurdur.
- **Daily Scrum:** kişi ve gün bazında dün, bugün ve engeller kaydı. Aynı sprint, kişi ve tarih için mevcut kayıt güncellenir.
- **Metrikler — `/sprintler/metrikler`:**
  - **Burndown:** gerçekleşen kalan puan ve ideal çizgi. Gelecek günler için değer üretilmez. Hesaplama günlük geçmiş anlık görüntülerine dayanmaz; bu durum ekranda belirtilir.
  - **Velocity:** yalnızca tamamlanmış sprintlerin kapanış özetlerinden hesaplanır.
  - Tamamlanan sprint karşılaştırması ve proje özet kartları. Veri yetersiz olduğunda grafik yerine açıklayıcı bir boş durum gösterilir.
  - Tarih hesapları Europe/Istanbul saat dilimine göre yapılır.

### Demo verisi, saklama ve kurtarma
- Demo verileri tarayıcının `localStorage` alanında saklanır; talepler bunun dışındadır, yalnızca backend'dedir (spec 0007).
- Okunan veri yapısıyla ve kayıtlar arası kurallarla doğrulanır. Eski şemadaki (v1, v2) veri, geçişten önce yedeklenerek güncel şemaya (v3) geçirilir; v2'den geçişte tarayıcıdaki talep kopyası çıkarılır (yedekte kalır). Yedek alınamazsa geçiş yapılmaz, veri korunur.
- Okunamayan veri silinmez ve üzerine yazılmaz; yedeklenir ve uygulama kurtarma moduna geçer. En fazla üç yedek saklanır; yedekler kullanıcı onayı olmadan silinmez.
- Mevcut veri ve yedekler, kaynağı belirtilen dosya adlarıyla indirilebilir. Demo verisi kullanıcı onayıyla sıfırlanabilir.
- Kayıt başarısız olursa açık bir uyarı ve "Tekrar kaydet" seçeneği gösterilir. Sayfa hatalarında uygulama menüsü içinde bir hata ekranı açılır.

---

## Gelecek geliştirmeler

Bu bölümdeki alanlar henüz geliştirilmemiştir. Menüde yer alan ilgili sayfalar şu an "geliştirme aşamasında" bilgisini gösterir.

- **Merkezi talep havuzu:** taleplerin projeye atanmadan önce toplandığı, değerlendirildiği ve önceliklendirildiği ortak giriş noktası.
- **Gereksinim yönetimi:** gereksinimlerin tüm projeler genelinde listelendiği ve yönetildiği bağımsız ekran (`/gereksinimler`). Gereksinimler şu an yalnızca analiz çalışma alanı içinden yönetilebilmektedir.
- **Test yönetimi:** test senaryoları ve test sonuçlarının yönetimi (`/test-yonetimi`).
- **Hata yönetimi:** hata kayıtlarının oluşturulduğu ve izlendiği ekran (`/hata-yonetimi`).
- **İzlenebilirlik görünümü:** talepten hata kaydına kadar zincirin tek ekranda gösterimi (`/izlenebilirlik`) ve gereksinimden doğrudan sprint işi oluşturma.
- **Genel Bakış** sayfasının demo veri deposundaki kayıtlara bağlanması.
- Arayüzde **tema değiştirici** (koyu tema stilleri mevcuttur; kullanıcı tarafından seçilememektedir).
- Analiz, gereksinim, Agile, test ve hata kayıtlarının sunucuya taşınması (projeler ve talepler sunucuda); kimlik doğrulama ve yetkilendirme.
- İleri seviye Agile özellikleri: sürükle-bırak, kapsam değişikliklerini gösteren Burndown, iş günü takvimi.

---

## Kullanılan teknolojiler

| Alan | Teknoloji |
|---|---|
| Uygulama çatısı | Next.js 16.4 — App Router, Turbopack, Cache Components, Partial Prefetching |
| Arayüz kütüphanesi | React 19.3 |
| Programlama dili | TypeScript 5.9 (strict mod) |
| Stil | Tailwind CSS 4 |
| Arayüz bileşenleri | shadcn/ui (Radix UI tabanlı, Nova stili), lucide-react ikonları |
| Kod denetimi | ESLint 9 (`eslint-config-next`) |
| Grafikler | Ek kütüphane kullanılmadan, satır içi SVG |
| Veri katmanı (frontend) | Projeler ve talepler backend API'sinden (`src/lib/api`); diğer kayıtlar tarayıcı içi demo veri deposunda (`useSyncExternalStore` ve saf reducer'lar, `localStorage`) |
| Backend | .NET 10 Minimal API (modüler monolit), EF Core + Npgsql |
| Veritabanı | PostgreSQL 17 (yerelde Docker Compose, `compose.yaml`) |
| Testler | Vitest + Testing Library (frontend), xUnit v3 (backend; entegrasyon testleri gerçek PostgreSQL'e karşı) |
| Paket yöneticisi | npm (frontend), NuGet (backend) |

## Mevcut geliştirme aşaması

FlowPilot demo MVP aşamasındadır (sürüm `0.1.0`).

| Alan | Durum |
|---|---|
| Uygulama kabuğu, projeler, talepler, analiz çalışma alanı ve gereksinim bağlantıları | Tamamlandı |
| Demo veri deposu; doğrulama, şema geçişi, yedekleme ve kurtarma | Tamamlandı |
| Agile modülü: Product Backlog, sprint planlama, Kanban, Daily Scrum, Burndown ve Velocity | Tamamlandı |
| Merkezi talep havuzu, gereksinim yönetimi, test yönetimi, hata yönetimi ve izlenebilirlik ekranları | Planlandı |
| Sunucu tarafında kalıcı veri saklama (.NET 10 + PostgreSQL): projeler (salt okunur) ve talepler (okuma ve yazma) | Tamamlandı |
| Diğer kayıtların (analiz, gereksinim, Agile, test ve hata kayıtları) sunucuya taşınması ve kimlik doğrulama | Planlandı |
| Otomatik testler: Vitest birim ve bileşen testleri, xUnit backend ve PostgreSQL entegrasyon testleri; `scripts/check` ve CI | Tamamlandı |

Bilinen sınırlar:
- Projeler ve talepler sunucudan okunur (projelerin tarayıcıdaki demo kopyası diğer ekranlarda kullanılmaya devam eder); diğer kayıtlar yalnızca kullanılan tarayıcıda saklanır ve farklı tarayıcı veya cihazlar arasında paylaşılmaz.
- Aynı kayıt aynı anda birden fazla yerde düzenlendiğinde son kaydedilen değişiklik geçerli olur.

---

## Kurulum ve yerel ortamda çalıştırma

### Gereksinimler
- Node.js 24 veya üzeri (gereken sürüm depo kökündeki `.nvmrc` dosyasında; nvm kullanıyorsanız `nvm use`)
- npm
- .NET 10 SDK (sürüm `backend/global.json` dosyasında)
- Docker (PostgreSQL için, `compose.yaml`)

### Kurulum

```bash
git clone <depo-adresi> flowpilot
cd flowpilot
npm ci
```

### Geliştirme sunucusu

```bash
npm run dev
```

Uygulama http://localhost:3000 adresinde açılır (sunucu yalnızca bu makinenin loopback adresine bağlanır, ağdan erişilmez; `127.0.0.1` mi `[::1]` mi olacağı işletim sistemine bağlıdır — her zaman `http://localhost:3000` kullanın, `docs/security.md`). İlk açılışta sentetik demo verisiyle başlar; projeler ve talepler dışındaki değişiklikler tarayıcıda saklanır. Tarayıcıdaki başlangıç verisine dönmek için sol menünün altındaki **Demo verisini sıfırla** düğmesi kullanılabilir (sunucudaki projeleri ve talepleri etkilemez).

### Backend

**Projeler** listesi ve proje detayı proje bilgilerini ve talepleri backend API'sinden okur (spec 0003,
0006). API çalışmıyorsa bu iki ekran "yüklenemedi" hatası ve **Tekrar dene** düğmesi gösterir.

```bash
docker compose up -d postgres                       # .env.example → .env (parola)
cd backend
ASPNETCORE_ENVIRONMENT=Development Database__Password=<.env'deki parola> \
  dotnet run --project src/FlowPilot.Api   # http://localhost:5080 — açılışta migration + seed
```

Talepler API'si de hazırdır (`/api/requests` — liste, detay, oluşturma, düzenleme, durum; spec 0004).
Talepler ekranı talepleri bu API'den okur ve oluşturma/düzenlemeyi ona kaydeder (spec 0005); API
kapalıyken ekran "Talepler yüklenemedi" gösterir. Analiz çalışma alanı ve Sprint planlamadaki iş formu
da talepleri bu API'den okur (spec 0006): API kapalıyken Analiz "Talep yüklenemedi" gösterir; Sprint
ekranları çalışmaya devam eder, yalnızca iş formundaki talep bağlantı alanları devre dışı kalır.
Analiz, gereksinim ve sprint kayıtları tarayıcıda saklanmaya devam eder.

API başka bir adresteyse frontend için `FLOWPILOT_API_URL` ortam değişkenini verin (varsayılan
`http://localhost:5080`; `127.0.0.1` değil — backend yalnızca `localhost` Host başlığını kabul eder).

### Kontroller ve production derlemesi

```bash
scripts/check --fast   # Hızlı profil: tip kontrolü, lint, frontend testleri, backend derlemesi ve birim testleri
scripts/check          # Tam profil: hızlı profil + PostgreSQL entegrasyon testleri ve production derlemesi (FLOWPILOT_TEST_PG gerekir)
npx tsc --noEmit       # TypeScript tip kontrolü
npm run lint           # ESLint denetimi
npm test               # Vitest birim ve bileşen testleri
npm run build          # Production derlemesi
npm run start          # Derlenmiş uygulamayı çalıştırma
```

Test kurulumu ve `FLOWPILOT_TEST_PG` biçimi için `docs/testing.md`'ye bakın.

### Proje yapısı

```
src/
├── app/                  Sayfalar (App Router) ve hata ekranı
│   ├── projeler/         Proje listesi ve proje detayı
│   ├── talepler/         Talepler ve analiz çalışma alanı
│   └── sprintler/        Sprint planlama, sprint panosu ve metrikler
├── components/
│   ├── agile/            Backlog, sprint, Kanban, Daily Scrum ve metrik bileşenleri
│   ├── analysis/         Analiz çalışma alanı bileşenleri
│   ├── requests/         Talep formları ve talepler çalışma alanı
│   ├── projects/         Proje bileşenleri
│   ├── dashboard/        Genel Bakış kartları
│   ├── common/           Özellik modüllerinin paylaştığı bileşenler (talep listesi, durum rozetleri, hata ve kayıt bildirimleri)
│   ├── layout/           Uygulama kabuğu, kayıt durumu ve yedek bileşenleri
│   └── ui/               shadcn/ui bileşenleri
├── lib/
│   ├── api/              Backend API istemcisi (projeler, talepler)
│   ├── domain/           Alan modeli (tipler)
│   └── demo/             Demo veri deposu, reducer'lar, selector'lar, doğrulama,
│                         şema geçişi, saklama ve sentetik başlangıç verisi
└── proxy.ts              Bilinmeyen proje adresleri için HTTP 404 yanıtı

backend/
├── src/FlowPilot.Api/    .NET 10 Minimal API: modüller (Projects, Requests), altyapı (migration, seed)
└── tests/
    ├── FlowPilot.UnitTests/         Veritabanısız birim testleri
    └── FlowPilot.IntegrationTests/  Gerçek PostgreSQL'e karşı entegrasyon testleri
```
