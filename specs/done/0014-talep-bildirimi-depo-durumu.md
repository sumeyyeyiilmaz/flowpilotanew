# Spec 0014 — Talep kayıt bildirimi tarayıcı deposunun durumuna bağlı değildir (mini)

- Status: Shipped
- Mode: lite
- Plan: `specs/plans/0014-plan.md`
- Self-critique: done (G1–G4, Sümeyye Yılmaz, 2026-12-17)
- Source: B-25 (B-23 trivial review round 1, Info 3)
- Design: none — yeni tasarım yok; talep bildirimi bugünkü yeşil "kaydedildi" görünümünü kullanır,
  diğer ekranların sarı uyarı görünümü değişmez
- Supersedes: none — 0005/AC-7 ve AC-8 aynen geçerli; bu spec onların tarayıcı deposu bozukken ne
  göstereceğini (0005'te tanımsız) belirler

## Intent

Talepler sunucuda saklanıyor; tarayıcı deposu (analiz, gereksinim, Agile kayıtları) bozuk, dolu ya da
erişilemez olduğunda talep oluşturma ve düzenleme yine başarıyla sunucuya kaydediliyor. Buna rağmen
talepler ekranındaki bildirim sarıya dönüyor ve "Ancak değişiklik tarayıcıya kaydedilmedi." diyor;
kullanıcı kaydın başarısız olduğunu sanıyor. Ürün sahibi, sunucuya kaydedilen talebin bildiriminin
yalnızca sunucu sonucunu yansıtmasını istiyor. Bilinçli olarak yapılmayanlar: tarayıcıya yazan
ekranların uyarısı ve uygulama genelindeki depo uyarı bandı değişmez.

## Changed behavior

- [x] CB-1 — Tarayıcı deposu durumu "kurtarma", "erişilemiyor" ya da "kayıt hatası" iken yeni bir talep
  formdan oluşturulduğunda bildirim, depo durumu "ok" iken gösterilenle aynıdır: yeşil başarı görünümü,
  "<kod> oluşturuldu." metni; "Ancak değişiklik tarayıcıya kaydedilmedi." ifadesi ve sarı uyarı
  görünümü yoktur; bildirime ek bir not da eklenmez (G1).
- [x] CB-2 — Aynı üç depo durumunda var olan bir talep düzenlendiğinde bildirim "<kod> güncellendi."
  metniyle aynı yeşil görünümdedir; tarayıcı uyarı ifadesi yoktur.
- [x] CB-3 — Bildirim gösterilirken depo durumu değişirse (ör. "ok" → "kayıt hatası") talep bildirimi
  değişmez (G3).

## Preserved behavior

- [x] PB-1 — Analiz çalışma alanı, Product Backlog/sprint planlama ve Kanban panosundaki kayıt
  bildirimleri bugünkü gibi depo durumuna bağlıdır: durum "ok" değilse sarı görünüm ve "Ancak
  değişiklik tarayıcıya kaydedilmedi." ifadesi görünür; "ok" iken yeşil başarı görünümü. Bugün bu
  davranışı koruyan test olmadığı için otomatik testle kanıtlanır (G4).
- [x] PB-2 — Talep bildiriminin bugünkü davranışı aynen kalır: depo "ok" iken metin, görünüm,
  kapatma düğmesi ("Bildirimi kapat"), `role="status"` / `aria-live="polite"` duyurusu ve satır
  vurgusu (0005/AC-7, AC-8).
- [x] PB-3 — Uygulama genelindeki depo uyarı bandı (kurtarma, erişilemiyor, kayıt hatası) talepler
  ekranında da bugünkü gibi görünür; içeriği ve davranışı değişmez (G2).
- [x] PB-4 — Tam `scripts/check` yeşildir; mevcut testler değişmeden geçer (assert zayıflatma,
  silme, atlama yok — kural 5).

## Out of scope

- Uygulama genelindeki depo uyarı bandının talepler ekranında gizlenmesi ya da metninin değişmesi.
- Talep kaydı başarısız olduğunda gösterilen form hataları (0005/AC-9, AC-10; değişmez).
- Analiz, gereksinim ve Agile ekranlarının bildirim metinleri ve renkleri.
- Tarayıcı deposu kodu (`src/lib/demo/storage.ts` vb.; hassas alan) — dokunulmaz.

## Definition of Done
- [x] `scripts/check` green
- [x] Independent review done; real findings fixed, noise rejected with written rationale, deferred ones in `specs/backlog.md`
- [x] Criterion ↔ evidence table complete for CB-* **and** PB-* (UI: before/after screenshots, agent-captured, judged at SHIP)
- [x] Spec moved to `specs/done/` (immutable there)

## Scorecard (fill at ship — honest numbers make the process improvable)
| Metric | Value |
|---|---|
| Spec revisions | 1 (self-critique G1–G4 onaydan önce) |
| Fix rounds | 0 |
| Review findings: real / noise / deferred | 0 / 0 / 0 (1 tur, one-pass review + VERIFY) |
| Regressions introduced | 0 |
| Bugs escaped to production | 0 (merge öncesi) |
