# Spec 0002 — Backend iskeleti: .NET 10 + PostgreSQL, Projeler (salt okunur)

- Status: Shipped
- Mode: lite
- Plan: `specs/plans/0002-plan.md`
- Self-critique: done

## Intent

Ekip, ADR 0001'de verilen backend kararının (.NET 10 modüler monolit + PostgreSQL) gerçekten
çalıştığını en küçük uçtan uca dilimle görmek istiyor. Başarı: API PostgreSQL'e bağlanır, ilk
migration ile şemayı kurar, frontend'deki sentetik projelerin aynısını yükler ve bunları API'den
okutur; sağlık durumu sorgulanabilir; hepsi testle kanıtlanır ve `./scripts/check` ile CI'ın
parçasıdır. Bilinçli olarak yapılmayanlar: frontend'in API'ye bağlanması, veri yazan uç noktalar,
kimlik doğrulama, Projeler dışındaki modüller.

## Requirements

1. Repoda `backend/` altında .NET 10 ile çalışan bir API uygulaması ve test projeleri bulunur
   (modüler monolit; modüller uygulama içinde klasör — ADR 0001).
2. Uygulama PostgreSQL'e bağlanır; bağlantı bilgisi repoda parola taşımaz (`docs/security.md`).
3. Veritabanı şeması sürümlü migration'larla kurulur; boş bir veritabanında migration'lar şemayı
   oluşturur, tekrar çalıştırmak bir şey değiştirmez.
4. Geliştirme ortamında, frontend seed'indeki projelerin aynısı (kimlik, kod, ad, açıklama,
   sorumlu, durum, tarihler) veritabanına yüklenir; yükleme tekrar çalıştırılınca kopya oluşmaz.
5. API proje listesini ve tek bir projeyi döndürür; alan adları ve değerleri frontend'in `Project`
   tipiyle aynıdır, böylece frontend geçişi mekanik olur.
6. Bulunmayan proje için anlamlı bir "bulunamadı" yanıtı döner; yanıt iç ayrıntı sızdırmaz.
7. Uygulamanın sağlık durumu sorgulanabilir; veritabanına erişilemiyorsa sağlıksız raporlanır.
8. Backend'in derlemesi ve testleri tek doğrulama sözleşmesinin (`./scripts/check`) ve CI'ın
   parçasıdır: veritabanısız testler hızlı profilde, gerçek PostgreSQL testleri tam profilde.
9. Test koşuları geride veritabanı veya süreç bırakmaz.

## User experience

none — no user interface

## Constraints & out of scope

- **Sensitive area: Veritabanı şeması ve migration'lar** (`docs/domain.md`). Clarify kapısı
  soruldu (2026-11-30); her düzeltme turu yeniden review edilir; her kriter bir bilerek bozma ile
  kırmızı kanıtlanır.
- Uç noktalar yalnızca okur; veri yazan uç nokta yok. Kimlik doğrulama yok; API yalnızca
  `localhost`'a bağlanır (ADR 0001, madde 5).
- Kaynak adları İngilizce (`/api/projects`); JSON camelCase; alanlar `src/lib/domain/types.ts`
  `Project` ile birebir: `id`, `code`, `name`, `description`, `owner`, `status`, `startDate`,
  `targetDate`. Durum değerleri Türkçe: Planlandı / Aktif / Beklemede / Tamamlandı.
- Seed yalnızca geliştirme ortamında yüklenir; testler kendi verisini kurar. Seed değerleri
  frontend seed'inden (`src/lib/demo/seed.ts`) alınır; frontend seed'i değişmez.
- Frontend değişmez (Projeler ekranının API'ye geçişi bir sonraki spec).
- PostgreSQL 17 yerelde repo kökündeki `compose.yaml` servisinden gelir (ADR 0002; revize
  2026-11-30, Sümeyye Yılmaz — önceki hali "yerel kurulum"); check onu başlatmaz, yalnızca hazır
  olduğunu `requires` ile denetler. CI'da `services: postgres`.
- Tarihler veritabanında `timestamptz` (UTC); API'de JavaScript `toISOString()` çıktısıyla birebir
  aynı biçimde: `yyyy-MM-ddTHH:mm:ss.fffZ` (ör. `2026-08-04T00:00:00.000Z`).
- Migration ve seed yalnızca Development ortamında uygulama açılışında otomatik uygulanır (önce
  migration, sonra seed); diğer ortamlarda otomatik migration yoktur.
- Yarıda kesilmiş bir koşudan kalan `flowpilot_test_*` veritabanlarını bir sonraki koşunun test
  kurulumu temizler.
- C# adlandırma, hata yönetimi ve veri kuralları `docs/conventions.md`'ye eklenir (plan dosya listesi).
- AC-10'un kanıtı dalın GitHub'a gönderilmiş commit'i üzerindeki CI koşusudur; bu, açık git
  kararının (feature dalının uzak `main` üzerine yeniden kurulması) VERIFY'dan önce verilmesini gerektirir.
- Split: proposed (a) altyapı + sağlık, (b) Projeler okuma; kept as one — Sümeyye Yılmaz,
  2026-11-30, iskelet gerçek bir uç nokta olmadan kanıtlanamaz.
- Kapsam dışı: diğer modüller (Talepler, Analiz/Gereksinim, Agile, Test/Hata), yazma işlemleri,
  sayfalama/filtreleme, kimlik doğrulama, dağıtım (deploy), backend/frontend'in konteynerde
  çalışması (spec 0003), OpenAPI arayüzü.

## Acceptance criteria

- [x] AC-1 — Veritabanına erişilebiliyorken sağlık uç noktası 200 ve "Healthy" döner;
  erişilemiyorken 503 ve "Unhealthy" döner.
- [x] AC-2 — Boş bir PostgreSQL veritabanında migration'lar uygulanınca projeler şeması oluşur;
  migration'lar ikinci kez uygulanınca hiçbir değişiklik olmaz ve hata vermez.
- [x] AC-3 — Geliştirme seed'i yüklendiğinde veritabanındaki projeler frontend seed'indeki
  projelerle birebir aynıdır (sayı, kimlik, kod, ad, açıklama, sorumlu, durum, tarihler); seed
  ikinci kez yüklenince proje sayısı değişmez.
- [x] AC-4 — Proje listesi uç noktası tüm projeleri koda göre artan sırada, `Project` tipindeki
  alan adlarıyla (camelCase) ve 200 ile döndürür; `startDate` ve `targetDate` frontend seed'indeki
  metinle birebir aynıdır (ör. `2026-08-04T00:00:00.000Z`).
- [x] AC-5 — Var olan bir projenin kimliğiyle tek proje uç noktası o projeyi 200 ile döndürür.
- [x] AC-6 — Bilinmeyen bir kimlikle tek proje uç noktası 404 ve ProblemDetails gövdesi (Türkçe
  başlık) döndürür; yanıt stack trace, SQL veya tip adı içermez.
- [x] AC-7 — Hiç proje yokken liste uç noktası 200 ve boş dizi döndürür.
- [x] AC-8 — `./scripts/check --fast` backend derlemesini ve veritabanısız testleri çalıştırır;
  `./scripts/check` ek olarak gerçek PostgreSQL'e karşı entegrasyon testlerini çalıştırır; her iki
  profilde bilerek başarısız yapılan bir backend testi check'i kırmızıya çevirir.
- [x] AC-9 — Entegrasyon test koşusu (yeşil ya da kırmızı biten) sonrasında testlerin oluşturduğu
  hiçbir veritabanı kalmaz; yarıda kesilmiş bir koşudan kalan test veritabanı bir sonraki koşuda
  temizlenir; residue testi iki profilde temizdir ve backend test sayıları sıfırdan
  büyüktür.
- [x] AC-10 — CI, tam profili PostgreSQL servisiyle çalıştırır ve yeşildir; repoda parola içeren
  bağlantı dizesi yoktur.

## Definition of Done
- [x] Every acceptance criterion mapped to proof (test or reproducible observation)
- [x] `scripts/check` green
- [x] Independent review done; real findings fixed, noise rejected with written rationale, deferred ones in `specs/backlog.md`
- [x] Docs / ADRs updated if behavior or architecture changed
- [x] Spec moved to `specs/done/` (it becomes immutable there)

## Scorecard (fill at ship — honest numbers make the process improvable)
| Metric | Value |
|---|---|
| Spec revisions | 0 (spec değişmedi; plan A-1…A-4) |
| Fix rounds | 4 (fix-1…fix-4; review 3 tur, VERIFY 2 tur) |
| Review findings: real / noise / deferred | 8 / 1 / 4 (review R1: 3/1/2, R2: 2/0/0, R3: temiz; VERIFY R1: 3/0/2 — B-5…B-8) |
| Regressions introduced | 0 ürün; 1 süreç: #5 kırmızı CI ile merge edildi, `main` fix-2'ye kadar kırmızı (Linux'ta MTP ANSI) |
| Bugs escaped to production | 0 (yerel/geliştirme kapsamı; dağıtım yok) |
