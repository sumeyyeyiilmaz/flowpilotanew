# ADR 0002 — Yerel geliştirme ortamı Docker Compose ile

- Status: Accepted
- Date: 2026-11-30

## Context

ADR 0001 (madde 6) testlerde ve geliştirmede PostgreSQL'in geliştirici makinesine **yerel
kurulumla** gelmesine karar vermişti; o gün makinede Docker yoktu ve "Docker'ın gelmesi" bir
yeniden açma koşuluydu. Ürün sahibi (Sümeyye Yılmaz, 2026-11-30) Docker kurdu ve PostgreSQL'in
Docker'da çalışmasını, ardından backend ve frontend'in de Docker'da ayağa kalkmasını istedi.
Spec 0002 (backend iskeleti) Docker'ı kapsam dışı bırakmıştı ve BUILD'i PostgreSQL yokluğu
yüzünden 2. adımda bekliyordu.

## Decision

Yerel geliştirme ortamı repo kökündeki **`compose.yaml`** ile kurulur. İlk servis **PostgreSQL 17**
(adlandırılmış volume ile kalıcı veri); backend ve frontend servisleri ayrı bir spec (0003) ile
eklenir. Gizli değerler (`POSTGRES_PASSWORD`) git dışındaki `.env` dosyasında durur; repoya yalnızca
`.env.example` girer. Entegrasyon testleri, ADR 0001'deki yaklaşımla aynı şekilde
`FLOWPILOT_TEST_PG` üzerinden bu servise bağlanır ve her koşuda kendi geçici veritabanını
oluşturup siler. CI `services: postgres` ile aynı imajı kullanır. **Bu karar ADR 0001'in 6.
maddesindeki "yerel kurulum" kısmının yerini alır;** ADR 0001'in geri kalanı geçerlidir.

## Consequences

**Kazançlar**
- PostgreSQL kurulumu tek komut (`docker compose up -d postgres`); sürüm herkes için aynı (17).
- Geliştirici makinesi ile CI aynı imajı kullanır; "bende çalışıyor" farkları azalır.
- Backend ve frontend'in konteynerde çalışması (spec 0003) için zemin hazır.
- Test yaklaşımı (geçici veritabanı, tek bağlantı değişkeni) değişmez; testler yeniden yazılmaz.

**Maliyetler**
- Docker Desktop her geliştirici makinesinde gerekir ve çalışır durumda olmalıdır (bellek, lisans
  koşulları kuruma göre değişebilir).
- PostgreSQL konteyneri check'in dışında, uzun yaşayan bir süreçtir: check onu başlatmaz ve
  durdurmaz; yalnızca hazır olduğunu `requires` ile denetler. Residue testi onu "not from check"
  olarak listeler.
- Volume'daki geliştirme verisi silinene kadar kalır; temiz başlangıç için `docker compose down -v`.

## Alternatives considered

- **PostgreSQL'i yerel kurulumla sürdürmek (ADR 0001'in ilk hali)** — Docker gerektirmez, ama
  sürüm farkları ve kurulum adımları her makinede tekrar eder; ürün sahibi Docker'ı tercih etti.
- **Testcontainers** — her test koşusu kendi PostgreSQL konteynerini açar ve kapatır; tam izolasyon.
  Ancak test kurulumunu değiştirir, check sırasında konteyner yaşam döngüsü yönetimi ekler (resource
  hygiene riski: yarıda kesilen koşu konteyner bırakabilir) ve her koşuyu yavaşlatır. Mevcut
  "geçici veritabanı" yaklaşımı aynı veri izolasyonunu daha ucuza sağlıyor.
- **Uygulamaları ve veritabanını tek spec'te konteynerleştirmek** — spec 0002'nin onaylı kapsamını
  ikiye katlar; uygulama konteynerleri spec 0003'e bırakıldı.

## Revisit triggers

- Test koşuları arasında veri sızıntısı veya paralel koşu ihtiyacı → Testcontainers.
- Docker Desktop'ın kurum içinde kullanılamaması (lisans/politika) → yerel kurulum veya Podman.
- Uygulamanın bir sunucuya kurulması → üretim ortamı için ayrı ADR (compose yalnızca yerel içindir).
