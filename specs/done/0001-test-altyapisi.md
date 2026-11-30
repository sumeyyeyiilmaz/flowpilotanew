# Spec 0001 — Test altyapısı ve ilk reducer testleri (BR-4, BR-6)

- Status: Shipped
- Mode: lite
- Plan: `specs/plans/0001-plan.md`
- Self-critique: done

## Intent

Ekip, FlowPilot'un iş kurallarının değişikliklerle sessizce bozulmadığını kanıtlayabilmek istiyor.
Bugün depoda hiç test yok; "bitti" kanıtı yalnızca lint, tip kontrolü ve build. Başarı: testler
tek doğrulama komutunun (`./scripts/check`, hızlı ve tam profil) parçası olur, makineden bağımsız
aynı sonucu verir ve en kritik iki agile kuralı — bir projede tek aktif sprint (BR-4) ve
tamamlanmış sprintteki işlerin kilitli olması (BR-6) — testle korunur. Bilinçli olarak
yapılmayanlar: uygulama davranışında değişiklik, diğer iş kurallarının testleri, e2e testleri,
kapsam (coverage) eşiği.

## Requirements

1. Proje, birim ve bileşen testlerini çalıştırabilen bir test altyapısına sahip olur
   (`docs/testing.md`, Frameworks & layout: Vitest + Testing Library + jsdom).
2. Testler `./scripts/check`'in bir adımıdır; hem hızlı (`--fast`) hem tam profilde koşar. Bir test
   başarısız olursa check kırmızıdır.
3. Testler deterministiktir: saat dilimi Europe/Istanbul, yerel ayar `tr-TR`, saat sabitlenebilir;
   sonuç çalıştıran makinenin saat dilimine bağlı değildir.
4. Test çalıştırması geride süreç bırakmaz (residue testi her iki profilde temiz).
5. BR-4 mevcut davranışıyla testle sabitlenir: sprint başlatma kuralları.
6. BR-6 mevcut davranışıyla testle sabitlenir: tamamlanmış sprintteki işlerin düzenleme ve
   silme kilitleri.
7. Bu testler mevcut davranışı belgeler (karakterizasyon); uygulama kodu değiştirilmez.

## User experience

none — no user interface

## Constraints & out of scope

- **Uygulama davranışı değişmez.** `src/` altındaki üretim kodu yalnızca test dosyalarının
  eklenmesiyle değişir. Bir test mevcut kodun BR-4/BR-6'yı ihlal ettiğini gösterirse: dur, R-02
  (`prompts/recovery/`); düzeltme ayrı bir iştir, bu spec içinde yapılmaz.
- Yeni geliştirme bağımlılıkları (test çalıştırıcı, Testing Library, DOM ortamı) PLAN'da
  gerekçesiyle listelenir ve plan onayıyla eklenir (`docs/security.md`, Dependencies). Üretim
  bağımlılığı eklenmez.
- Kapsam dışı: BR-1…BR-3, BR-5, BR-7…BR-9 testleri; e2e; coverage raporu/eşiği; mevcut
  `next`/`react` sürümlerinde değişiklik; CI iş akışında `check` dışında yeni iş.
- Hassas alan: yok — veri saklama/şema geçişine (`storage.ts`, `migrations.ts`,
  `validation.ts`) dokunulmaz.
- Test verisi `createSeedState()` üzerine test içinde yapılan küçük değişikliklerle kurulur; seed
  dosyaları değiştirilmez.
- Kullanıcıya gösterilen neden metinleri tam metinle değil, anlamlı parçasıyla (ör. sprint kodu)
  doğrulanır — Türkçe metin düzeltmesi testi kırmamalı.
- Split: proposed (a) altyapı AC-1…4, (b) BR testleri AC-5…10; kept as one — Sümeyye Yılmaz,
  2026-11-27, altyapı gerçek bir test olmadan AC-3'ü kanıtlayamaz ve iki parça da küçük.

## Acceptance criteria

- [x] AC-1 — `./scripts/check` ve `./scripts/check --fast` test adımını çalıştırır ve testler
  geçtiğinde yeşildir; bilerek başarısız yapılan bir test her iki profili kırmızıya çevirir
  (VERIFY'da geçici bozma ile gösterilir, geri alınır; bozuk test asla commit'lenmez).
- [x] AC-2 — Testler, çalıştıran ortamın saat dilimi farklı olsa da (ör. `TZ=UTC` ile check)
  aynı sonucu verir; tarih biçimlendirmesi Europe/Istanbul ve `tr-TR` ile yapılır. Saat dilimini
  test kurulumunun kendisi sabitler; yalnızca check komutundaki ortam değişkenine güvenilmez.
- [x] AC-3 — Residue testi her iki profilde temizdir ve test adımının raporladığı test sayısı
  sıfırdan büyüktür ve iki profilde aynıdır (sessizce sıfır test koşmaz).
- [x] AC-4 — Bileşen testi katmanı çalışır: en az bir **mevcut** React bileşeni (yeni bileşen
  yazılmaz; hangisi olduğunu plan seçer) DOM ortamında render edilip kullanıcıya görünen metni
  üzerinden doğrulanır ve bu test check içinde koşar.
- [x] AC-5 — (BR-4) Projesinde aktif sprint olmayan "Planlandı" durumundaki sprint başlatılınca
  durumu "Aktif" olur.
- [x] AC-6 — (BR-4) Projesinde zaten aktif sprint varken aynı projenin planlanan sprinti
  başlatılamaz: durum değişmez ve kullanıcıya gösterilen neden mevcut aktif sprintin kodunu içerir.
- [x] AC-7 — (BR-4) Başka bir projedeki aktif sprint engel değildir; "Aktif" veya "Tamamlandı"
  durumundaki bir sprint ise başlatılamaz ve durumu değişmez.
- [x] AC-8 — (BR-6) Tamamlanmış sprintteki bir işte tür, Story Point, tahmini efor veya hata
  bağlantısı değişikliği reddedilir (iş değişmez); aynı işin başlığı ve açıklaması değiştirilebilir.
- [x] AC-9 — (BR-6) Tamamlanmış sprintteki iş silinemez; tamamlanmış bir sprintin kapanış
  özetinde yer alıp sonradan Product Backlog'a dönmüş iş de silinemez; her iki durumda kullanıcıya
  gösterilecek bir neden vardır.
- [x] AC-10 — (BR-6, sınır) Hiçbir sprint geçmişinde yer almayan Product Backlog işi silinebilir.

## Definition of Done
- [x] Every acceptance criterion mapped to proof (test or reproducible observation)
- [x] `scripts/check` green
- [x] Independent review done; real findings fixed, noise rejected with written rationale, deferred ones in `specs/backlog.md`
- [x] Docs / ADRs updated if behavior or architecture changed
- [x] Spec moved to `specs/done/` (it becomes immutable there)

## Scorecard (fill at ship — honest numbers make the process improvable)
| Metric | Value |
|---|---|
| Spec revisions | 0 (self-critique folded in before approval) |
| Fix rounds | 1 |
| Review findings: real / noise / deferred | 2 / 0 / 0 (F-1 Medium, F-2 Low) |
| Regressions introduced | 0 |
| Bugs escaped to production | — (not yet released; demo MVP) |
