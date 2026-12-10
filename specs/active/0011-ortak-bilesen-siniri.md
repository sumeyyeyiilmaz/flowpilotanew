# Spec 0011 — Ortak bileşenler özellik modülü import etmez (mini)

- Status: In progress
- Mode: lite
- Plan: `specs/plans/0011-plan.md`
- Self-critique: done
- Source: B-20 (spec 0010, VERIFY round 1 F2)
- Design: none — görünüm değişmez
- Supersedes: none — 0009'un sınır kurallarına yeni bir yön eklenir; mevcut ölçütler aynen geçerli

## Intent

Kural 6 özellik modüllerinin birbirini import etmesini yasaklıyor ve paylaşılan parçaların
`components/common`'a taşınmasını istiyor; ama ortak alanın kendisi özellik modüllerini import
edebiliyor. Bu yüzden bir özellik modülü, başka bir modülü ortak alandaki bir aracı dosya üzerinden
dolaylı olarak kullanabiliyor ve check yeşil kalıyor (spec 0010 VERIFY'ında gösterildi). Ürün sahibi bu
dolaylı yolun kapanmasını istiyor: ortak alanlar özellik modüllerine bağlanamaz. Başarı: böyle bir
import check'i kırmızıya çevirir, bugünkü kod yeşil kalır. Bilinçli olarak yapılmayanlar: bileşen
taşıma, görünüm değişikliği, B-19 ve diğer ertelenmiş sınır maddeleri.

## Changed behavior

- [ ] CB-1 — `src/components/common` altındaki herhangi bir dosya (test dosyaları dahil) bir özellik
  modülünden (`agile`, `analysis`, `projects`, `requests`, `dashboard`) bir şey import ederse check'in
  `lint` adımı kırmızıdır; hata mesajı mimari kural numarasını (6) gösterir. Test dosyaları muaf
  değildir (G3).
- [ ] CB-2 — Aynı kural `src/components/layout` için de geçerlidir (G1).
- [ ] CB-3 — Kural, kural 6'nın denetlediği bütün yazımlarda çalışır: `@/` ve göreli yol, `import type`,
  `export … from`, yolun ortasında `..`, hedefi var olan dosyalarda yazım biçiminden bağımsız
  çözümlenmiş yol ve dinamik `import()` — kural 6 ile aynı iki denetim katmanı (G4).
- [ ] CB-4 — Sınır denetiminin kalıcı testi CB-1…CB-3'ü kanıtlar; spec 0010'da gösterilen dolaylı yol
  (ortak alanda bir özellik modülünü yeniden dışa aktaran aracı dosya) yasak örnek olarak yer alır.
- [ ] CB-5 — `docs/architecture.md` kuralı kural 6'nın parçası olarak anlatır ("ortak alanlar
  (`common`, `layout`) özellik modülü import etmez"); yeni kural numarası açılmaz (G2).

## Preserved behavior

- [ ] PB-1 — Bugünkü kodda ihlal yoktur: `common` ve `layout` hiçbir özellik modülünü import etmiyor;
  check değişiklik olmadan yeşildir, uygulama kodunda ve ekran testlerinde değişiklik yoktur.
- [ ] PB-2 — Ortak alanlar bugün izinli olanları import etmeye devam eder (`components/ui`, `lib/*`,
  birbirleri); özellik modülleri ortak alanları import etmeye devam eder.
- [ ] PB-3 — Sınır denetiminin diğer kuralları (1–4, 6 ve tek istisnası) aynen çalışır; mevcut denetim
  testleri değişmeden yeşildir.

## Out of scope

- `components/ui` (kural 3 zaten yalnızca `ui` ve `lib/utils`'e izin veriyor).
- `src/app` → özellik modülü importları (sayfalar özellik bileşenlerini bağlar; izinli).
- B-19 (ortak alana taşınan dosyanın özellik modülünde kopyası), B-16, B-17, B-18.
- Split: önerilmedi — tek yetenek (ortak alanların sınırı), 8 ölçüt.
- Self-critique G1–G4 işlendi; spec onayı: Sümeyye Yılmaz, 2026-12-10.

## Definition of Done
- [ ] `scripts/check` green
- [ ] Independent review done; real findings fixed, noise rejected with written rationale, deferred ones in `specs/backlog.md`
- [ ] Criterion ↔ evidence table complete for CB-* **and** PB-* (UI: before/after screenshots, agent-captured, judged at SHIP)
- [ ] Spec moved to `specs/done/` (immutable there)
