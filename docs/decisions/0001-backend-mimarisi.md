# ADR 0001 — Backend: .NET 10 modüler monolit + PostgreSQL

- Status: Accepted
- Date: 2026-11-30

## Context

FlowPilot bugün yalnızca tarayıcıda çalışan bir demo MVP: tüm veri `localStorage`'da, iş kuralları
(BR-1…BR-9) TypeScript reducer'larında (`src/lib/demo`). `docs/architecture.md` sunucu tarafını,
veritabanını ve kimlik doğrulamayı bilinçli olarak kapsam dışı bırakmıştı. Ürün sahibi
(Sümeyye Yılmaz, 2026-11-30) mevcut ekranlara karşılık gelen bir backend istedi: **.NET**,
**monolitik mimari**, **PostgreSQL**.

Kısıtlar: küçük ekip; ürün demo aşamasında, veri sentetik; bu makinede .NET 10 SDK (10.0.404)
kurulu, Docker ve PostgreSQL kurulu değil; frontend her an çalışır durumda kalmalı; ANEW'in tek
doğrulama sözleşmesi (`scripts/check`) korunmalı.

## Decision

FlowPilot'a, aynı repoda `backend/` altında, **.NET 10 (LTS) ASP.NET Core Minimal API + EF Core
(Npgsql) ile PostgreSQL kullanan bir modüler monolit** eklenir. Ayrıntılar:

1. **Repo:** monorepo — `backend/` klasörü; tek `scripts/check`, tek CI, tek PR akışı.
2. **Platform:** .NET 10, ASP.NET Core Minimal API, EF Core + Npgsql, şema EF Core migration'larıyla.
3. **İç yapı:** tek dağıtım birimi, tek veritabanı; ekran gruplarına göre modüller — Projeler,
   Talepler, Analiz/Gereksinim, Agile, Test/Hata. Her modül kendi tablolarının sahibidir; modüller
   arası erişim yalnızca açık arayüzlerle. İş kuralları (BR-1…BR-9) sunucuda yetkili kaynaktır.
4. **Frontend geçişi:** aşamalı. Backend önce kendi testleriyle kurulur; frontend `localStorage`
   ile çalışmaya devam eder; her modül ayrı spec'le API'ye geçer.
5. **Kimlik doğrulama:** ilk aşamada yok. API yalnızca yerel/geliştirme ortamında ve sentetik
   veriyle çalışır. Herhangi bir sunucuya kurulmadan veya gerçek veri girilmeden önce kimlik
   doğrulama ADR'si zorunludur.
6. **Testlerde PostgreSQL:** gerçek PostgreSQL — geliştirici makinesinde yerel kurulum, CI'da
   `services: postgres`. Her test koşusu kendi geçici veritabanını oluşturur ve siler. Saf iş
   kuralı testleri veritabanısız (hızlı profil); veritabanı testleri yalnızca tam profil.
7. **Hassas alanlar:** "Veritabanı şeması ve migration'lar" eklenir; "Kişisel veri", kimlik
   doğrulama veya gerçek veri geldiğinde eklenir.

## Consequences

**Kazançlar**
- Veri kalıcı ve paylaşılabilir hale gelebilir; iş kuralları tek yetkili yerde (sunucu) korunur.
- Monorepo: API ile ekran aynı PR'da değişebilir; tek doğrulama komutu ve tek CI.
- Modül sınırları, ileride bir modülü ayırmayı mümkün bırakır; monolitin işletme basitliği korunur.
- Gerçek PostgreSQL ile test, migration ve sorgu hatalarını üretimden önce yakalar.
- Aşamalı geçiş sayesinde demo hiçbir an bozulmaz.

**Maliyetler**
- İkinci bir teknoloji yığını: .NET bilgisi, ikinci araç zinciri, daha uzun check süresi.
- Geçiş bitene kadar iş kurallarının iki kopyası olur (TypeScript reducer'lar + C#); ikisinin
  ayrışma riski var — her modül geçişi TS kopyasını kaldırmakla biter.
- Her geliştirici makinesine ve CI'a PostgreSQL gerekir (ortam gereksinimi; `requires` satırı).
- Kimlik doğrulama olmadan API dışarı açılamaz; kurulum (deploy) ayrı bir karara bağlıdır.
- Hassas alan genişler: şema/migration işleri lite modda da clarify ve bilerek bozma ister.

## Alternatives considered

- **Ayrı backend reposu** — iki doğrulama sözleşmesi, API değişikliklerinin iki repoya bölünmesi;
  küçük ekip için koordinasyon maliyeti kazancından yüksek.
- **Controller tabanlı ASP.NET Core Web API** — olgun ve tanıdık, ama Minimal API'nin modül bazlı
  uç nokta gruplarına göre daha çok tekrar eden kod; bu boyutta ek kazanç yok.
- **Dapper / elle SQL** — performans ve kontrol, ama şema geçişi ve eşleme elle; hassas alan
  olan migration'ları izlenebilir kılmak zorlaşır.
- **Çok projeli Clean Architecture** — katmanları derleyici seviyesinde ayırır, ama bu ürün
  boyutunda proje/arayüz sayısını katlar; modül sınırları klasör + review ile yeterli.
- **Next.js içinde API (Route Handlers) + PostgreSQL** — tek dil, ek araç zinciri yok; ancak ürün
  sahibinin açık tercihi .NET ve ekip .NET bilgisini kullanmak istiyor.
- **Tüm frontend'i tek seferde API'ye geçirmek** — iki kopya dönemini kısaltır, ama etki alanı çok
  büyük, demo uzun süre kırık kalabilir, review ve kanıt pratikte imkânsız.
- **Testlerde EF Core InMemory / SQLite** — kurulum gerektirmez, ama PostgreSQL gibi davranmaz
  (kısıtlar, tipler, sorgu çevirisi); yanıltıcı yeşil verir.
- **Testcontainers (Docker)** — her koşuda temiz, izole PostgreSQL; bu makinede Docker yok.

## Revisit triggers

- Uygulamanın bir sunucuya kurulması veya gerçek veri girilmesi → kimlik doğrulama ADR'si.
- Docker'ın geliştirici makinelerine gelmesi → Testcontainers'a geçiş değerlendirilir.
- Bir modülün bağımsız ölçeklenme veya ayrı ekip ihtiyacı → modülün ayrılması.
- Ekibin büyümesi veya iki kopya döneminin uzaması → geçiş planının ve modun gözden geçirilmesi.
