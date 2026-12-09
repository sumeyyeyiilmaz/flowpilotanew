# Spec 0008 — Demo depolama güvencelerinin testle sabitlenmesi (mini)

- Status: Shipped
- Mode: lite
- Plan: `specs/plans/0008-plan.md`
- Self-critique: done
- Source: B-15 (spec 0007, VERIFY round 1 F-1…F-5)
- Design: none — no user interface
- Supersedes: none — spec 0007'nin hiçbir kriteri değişmez

## Intent

Spec 0007'nin doğrulamasında tarayıcıdaki demo verisinin saklanması ve şema geçişine ait beş
güvencenin otomatik testle korunmadığı görüldü (B-15). Bugünkü davranış doğru; ancak biri kodu
bozarsa testler fark etmez ve bu hassas alanda sessiz veri kaybı veya yanlış geçiş demektir. Ürün
sahibi bu beş güvencenin her birinin, bozulduğunda kırmızı olan bir otomatik denetimle
sabitlenmesini istiyor. Başarı: doğrulamada yeşil kalan beş kasıtlı bozma artık kırmızıdır.
Bilinçli olarak yapılmayanlar: kullanıcının gördüğü davranışta değişiklik, yedek sınırı veya geçiş
kurallarında değişiklik, yedek listesinin görünürlüğü (F-6), backend (B-14).

## Changed behavior

- none — no observable behavior change (clarify 2: v1 → v2 adımının test için ayrılması yalnızca
  yeniden düzenlemedir; geçiş sonucu bugünküyle birebir aynıdır)

## Preserved behavior

- [x] PB-1 — Güncel şemadaki (v3) veride kalmış bir talep alanı varken uygulama açılıp okunduğunda,
  kullanıcı bir değişiklik yapana kadar depodaki veri karakteri karakterine aynı kalır; veri
  okunurken veya uygulama yüklenirken depoya yazım yapılırsa kırmızı olan bir otomatik denetim
  vardır (F-1; clarify 4; G3).
- [x] PB-2 — Uygulamadaki hiçbir veri değiştiren işlem (analiz, gereksinim ve Agile işlemlerinin
  her türü) tarayıcı verisine talep yazmaz; her işlem türü ayrı ayrı denetlenir, işlemin adından
  bağımsızdır ve denetime eklenmemiş yeni bir işlem türü otomatik denetimi geçemez (F-2; clarify 3;
  G1).
- [x] PB-3 — v1 → v2 geçiş adımı bir kaydı değiştirir, siler, ekler veya sırasını bozarsa geçiş
  iptal edilir ve veri kurtarma moduna düşer (ham veri silinmez, yedeklenir); bu adımın kayıpsızlık
  denetimi tek başına kapatılırsa kırmızı olan bir otomatik denetim vardır (F-3; clarify 2).
- [x] PB-4 — Yedek sınırı 3'tür: 2 yedek varken yeni bir yedek alınır, 3 yedek varken alınmaz ve
  mevcutlar silinmez; sınır 3'ten farklı bir değere değişirse kırmızı olan bir otomatik denetim
  vardır (F-4; clarify 4).
- [x] PB-5 — Güncel şemadaki (v3) veride Agile ilişki kurallarından biri bozuksa (ör. iş öğesi
  olmayan bir projeye bağlı) veri doğrulanamaz ve kurtarma moduna düşer; v3 doğrulamasında ilişki
  denetimi kapatılırsa kırmızı olan bir otomatik denetim vardır (F-5; G2).
- [x] PB-6 — Spec 0007'nin AC-1…AC-10 davranışı ve diğer tüm ekranlar değişmez: mevcut testler
  değiştirilmeden ve zayıflatılmadan yeşildir; v1 verisinin geçiş sonucu bugünküyle birebir aynıdır
  (G4, G5).

## Out of scope

- Sensitive area: Veri saklama ve şema geçişi (`docs/domain.md`).
- Kullanıcının gördüğü herhangi bir davranış veya metin; yedek sınırı, yedek anahtarları, geçiş
  kuralları.
- Başarılı geçişten sonra yedek listesinin görünürlüğü ve sınır dolu bildiriminin başlığı (F-6,
  spec 0007 triage'ında noise).
- `POST /api/requests` geçersiz UTF-8 yanıtı (B-14, backend).
- "Demo verisini sıfırla" (spec 0007 testleriyle kapsanıyor).
- Split: önerilmedi — tek yetenek (mevcut güvencelerin sabitlenmesi), 6 ölçüt.
- Self-critique G1–G5 işlendi; spec onayı: Sümeyye Yılmaz, 2026-12-09.

## Definition of Done
- [x] `scripts/check` green
- [x] Independent review done; real findings fixed, noise rejected with written rationale, deferred ones in `specs/backlog.md`
- [x] Criterion ↔ evidence table complete for CB-* **and** PB-* (UI: before/after screenshots, agent-captured, judged at SHIP)
- [x] Spec moved to `specs/done/` (immutable there)

## Scorecard (fill at ship — honest numbers make the process improvable)
| Metric | Value |
|---|---|
| Spec revisions | 1 (self-critique G1–G5, onaydan önce) |
| Fix rounds | 1 (fix-1, yalnızca test) |
| Review findings: real / noise / deferred | review 0 / 1 / 0 (I-1); VERIFY 2 / 3 / 0 (F-1, F-2 / F-3, F-4, not) |
| Regressions introduced | 0 |
| Bugs escaped to production | 0 (merge öncesi) |
