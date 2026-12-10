# Spec 0010 — Talep listesinin ortak bileşene taşınması (mini)

- Status: Shipped
- Mode: lite
- Plan: `specs/plans/0010-plan.md`
- Self-critique: done
- Source: B-2 (bootstrap 2026-11-27)
- Design: none — görünüm değişmez (bileşen yer değiştirir)
- Supersedes: 0009/CB-5 (yalnızca B-2 istisnası; ikinci istisna ve kuralın geri kalanı aynen geçerli)

## Intent

Proje detayı ekranı talep listesini talepler modülünden alıyor; bu, mimarideki "özellik modülü başka
bir özellik modülünü import etmez" kuralının bootstrap'tan beri bilinen tek üretim istisnası (B-2).
Ürün sahibi bu istisnanın kapanmasını istiyor: paylaşılan liste ortak bileşenlere taşınır ve sınır
denetimindeki istisna kaldırılır. Başarı: iki ekran birebir aynı görünür ve çalışır; `projects` →
`requests` yönündeki her import check'i kırmızıya çevirir. Bilinçli olarak yapılmayanlar: listenin
görünümünde veya davranışında değişiklik, ikinci istisna (spec 0006 entegrasyon testi), diğer
paylaşılabilir parçalar.

## Changed behavior

- [x] CB-1 — Talep listesi bileşeni ortak bileşenler alanındadır (`components/common`); proje detayı ve
  talepler ekranı onu oradan kullanır; talepler modülünde ayrı bir kopyası veya yönlendirmesi kalmaz.
  Dosya `components/common/request-list.tsx`, bileşen adı `RequestList` aynı kalır (G1).
- [x] CB-2 — `projects` modülündeki herhangi bir dosya (proje detayı dahil) `requests` modülünden
  herhangi bir şey import ederse check kırmızıdır; sınır denetiminde izinli istisna yalnızca spec 0006
  entegrasyon testidir (`analysis/analysis-workspace.test.tsx` → `requests/requests-workspace`).
- [x] CB-3 — Sınır denetiminin kalıcı testi CB-2'yi kanıtlar: proje detayından talep listesi importu
  (eski istisna) yasak örnektir; gerçek özellik dosyalarının etkin ayarlarında yalnızca tek istisna
  açıktır. 0009 testinde eski dosyayı gerçek hedef olarak kullanan örneklerin hedefi başka bir gerçek
  `requests` dosyasına çevrilir; yasak/izinli beklentisi aynı kalır, assert gevşetilmez, test silinmez
  (G2).
- [x] CB-4 — `docs/architecture.md` bilinen istisna olarak B-2'yi artık anmaz (kural 6 altı ve lint
  paragrafı); tek istisnayı anlatır (G4).

## Preserved behavior

- [x] PB-1 — Talepler ekranındaki liste (satırlar, tür/durum/öncelik rozetleri, güncelleme tarihi, proje
  adı, düzenleme için seçme, vurgulanan satır, analiz bağlantısı ve sayısı, boş durum ve "Filtreleri
  temizle") bugünküyle birebir aynıdır; mevcut ekran testleri değişmeden yeşildir; önce/sonra ekran
  görüntüleri aynıdır (G3).
- [x] PB-2 — Proje detayındaki talep listesi ve boş durumu bugünküyle birebir aynıdır; mevcut testleri
  değişmeden yeşildir; önce/sonra ekran görüntüleri aynıdır (G3).
- [x] PB-3 — Sınır denetiminin diğer kuralları (1–4, 6'nın geri kalanı, ikinci istisna) aynen çalışır;
  bugünkü kodda ihlal yoktur.

## Out of scope

- Liste görünümü, metinleri, erişilebilirlik adları (`role="table"`, `aria-label`) — değişmez.
- `request-skeletons` (yalnızca talepler ekranı kullanıyor) ve diğer talep bileşenleri.
- İkinci istisna (spec 0006 entegrasyon testi) ve B-16, B-17, B-18.
- Split: önerilmedi — tek yetenek (B-2 istisnasının kapanması), 7 ölçüt.
- Self-critique G1–G4 işlendi; spec onayı: Sümeyye Yılmaz, 2026-12-10.

## Definition of Done
- [x] `scripts/check` green
- [x] Independent review done; real findings fixed, noise rejected with written rationale, deferred ones in `specs/backlog.md`
- [x] Criterion ↔ evidence table complete for CB-* **and** PB-* (UI: before/after screenshots, agent-captured, judged at SHIP)
- [x] Spec moved to `specs/done/` (immutable there)

## Scorecard (fill at ship — honest numbers make the process improvable)
| Metric | Value |
|---|---|
| Spec revisions | 1 (self-critique G1–G4 onaydan önce; lane /refactor → /change, test değişikliği gerektiği için) |
| Fix rounds | 0 |
| Review findings: real / noise / deferred | review 0 / 1 / 0 (1 tur); VERIFY 0 / 0 / 2 (1 tur; B-19, B-20) |
| Regressions introduced | 0 |
| Bugs escaped to production | 0 (merge öncesi) |
