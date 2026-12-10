# Spec 0009 — Yasak bağımlılıkların otomatik denetimi (mini)

- Status: Shipped
- Mode: lite
- Plan: `specs/plans/0009-plan.md`
- Self-critique: done
- Source: B-3 (bootstrap 2026-11-27)
- Design: none — no user interface
- Supersedes: none — bu kuralları tanımlayan shipped bir spec yok (kurallar bootstrap'ta `docs/architecture.md`'ye yazıldı)

## Intent

Mimari sınırlar (`docs/architecture.md`, "Forbidden dependencies") bugün yalnızca review ile
korunuyor ve gözden kaçabilir; sıradaki modül geçişleri (Analiz, Gereksinimler, Agile, Test/Hata)
çok dosyaya dokunacak. Ürün sahibi yasak bağımlılıkların `scripts/check` tarafından otomatik
yakalanmasını istiyor. Başarı: yasak bir import ya da `storage.ts` dışında `localStorage` erişimi
check'i kırmızıya çevirir; bugünkü kod yeşil kalır. Bilinçli olarak yapılmayanlar: kullanıcının
gördüğü davranış, B-2'nin düzeltilmesi, import kuralıyla ifade edilemeyen kurallar (kural 5).

## Changed behavior

Ortak (G2, G3, G6): "import" burada `@/` takma adıyla ya da göreli yolla (`../components/…`) yazılmış
`import`, yalnızca tip `import type` ve `export … from` biçimlerinin hepsidir; hedefi depoda var olan import,
yazımından bağımsız olarak çözüldüğü dosyaya göre de denetlenir (dinamik `import()` dahil); hata mesajı Türkçedir ve
`docs/architecture.md`'deki kural numarasını gösterir. Test dosyası (G7): `**/*.test.ts`,
`**/*.test.tsx`, `src/test/**`.

- [x] CB-1 — `src/lib` altındaki bir dosya `src/components` veya `src/app` altından bir modül
  import ederse check kırmızıdır (kural 1).
- [x] CB-2 — `src/lib/domain` altındaki bir dosya `src/lib/domain` dışından herhangi bir modül
  (projeden ya da React dahil bir paketten) import ederse veya bir tarayıcı nesnesine (`window`,
  `document`, `localStorage`, `sessionStorage`, `navigator`) erişirse check kırmızıdır; `lib/domain`
  kendi içinde import edebilir (kural 2; G1).
- [x] CB-3 — `src/components/ui` altındaki bir dosya `components/ui` ve `lib/utils` dışında projeden
  bir modül import ederse check kırmızıdır (kural 3).
- [x] CB-4 — `src/lib/demo/storage.ts` ve test dosyaları dışında bir dosya `localStorage`'a
  (`localStorage`, `window.localStorage`, `globalThis.localStorage` biçimlerinden herhangi biriyle)
  erişirse check kırmızıdır; test muafiyeti yalnızca bu kural içindir (kural 4; clarify 2, 5; G7).
- [x] CB-5 — Bir özellik modülü (`agile`, `analysis`, `projects`, `requests`, `dashboard`) başka bir
  özellik modülünden import ederse check kırmızıdır. İzinli istisnalar yalnızca ikidir, her biri tek
  dosya ve tek hedef: `projects/project-detail.tsx` → `requests/request-list` (B-2) ve spec 0006
  entegrasyon testi `analysis/analysis-workspace.test.tsx` → `requests/requests-workspace`; bu
  dosyalardan başka hedefe ya da başka dosyadan aynı hedefe her import kırmızıdır (kural 6; clarify 1;
  G5; revizyon 2026-12-10).
- [x] CB-6 — Her kural için kalıcı bir otomatik denetim vardır: en az bir yasak örnek hata, en az bir
  izinli örnek temiz verir; bir kural kapatılır veya gevşetilirse bu denetim kırmızıdır. Ayrıca
  `src/components` altındaki her klasör ya özellik listesindedir ya da {`common`, `layout`, `ui`}
  içindedir; sınıflandırılmamış yeni bir klasör denetimi kırmızıya çevirir (clarify 4; G4).
- [x] CB-7 — `docs/architecture.md` hangi kuralların otomatik denetlendiğini, kural 5'in review ile
  uygulanmaya devam ettiğini ve B-2 istisnasını söyler; `docs/conventions.md` "Enforced by tooling"
  bu denetimi listeler (clarify 3).

## Preserved behavior

- [x] PB-1 — Bugünkü kod check'te yeşildir; kurallar yüzünden hiçbir üretim veya test dosyası
  değişmez.
- [x] PB-2 — İzinli bağımlılıklar hata vermez: aynı modül içi importlar, `components` → `lib`,
  `app` → `components`, `components/*` → `components/ui` ve `components/common`, `components/ui` →
  `lib/utils`, üçüncü taraf paketler; test dosyalarında `localStorage` erişimi.
- [x] PB-3 — Kullanıcının gördüğü davranış ve mevcut testler değişmez; mevcut lint kuralları
  (`next/core-web-vitals`, `next/typescript`) etkin kalır.

## Out of scope

- Sensitive area: Veri saklama ve şema geçişi (`docs/domain.md`) — kural 4 bu alanın sınırını
  korur; uygulama kodu değişmez.
- B-2'nin düzeltilmesi (ayrı `/refactor`; istisna orada kaldırılır) — clarify 1.
- Kural 5 (bileşenler durumu doğrudan değiştirmez): import kuralıyla ifade edilemez, review ile
  uygulanır — clarify 3.
- `sessionStorage` (kodda kullanılmıyor) — clarify 5; yalnızca `lib/domain`'de tarayıcı nesnesi
  olarak yasak (CB-2).
- Hedefi depoda olmayan dinamik `import()` (kalıp kuralları dinamik importu görmez; hedefi var olan
  dinamik import çözümlenmiş yola göre denetlenir) — G3, revizyon 2026-12-10.
- TypeScript tip ifadesi `import("…")` (ör. `typeof import("./store").x`): spec'in saydığı import
  biçimlerinden değil, çalışma anında etkisi yok; mevcut iki test meşru biçimde kullanıyor — B-17
  (VERIFY 1 F2; triage: Sümeyye Yılmaz, 2026-12-10).
- Numarasız sınırlar: "`lib/api` yalnızca `lib/domain` import eder", "bileşenler `app`'i import
  etmez" — aday; bu spec'te otomatikleşmez — clarify 6.
- Backend modül sınırları (ADR 0001).
- Split: önerilmedi — tek yetenek (sınırların otomatik denetimi), 10 ölçüt.
- Self-critique G1–G7 işlendi; spec onayı: Sümeyye Yılmaz, 2026-12-09.
- Revizyon (R-10, 2026-12-10, onay: Sümeyye Yılmaz): review 2'de çözümlenmiş yola göre denetim (plan
  A-1) mevcut bir testteki dinamik importu (spec 0006) ortaya çıkardı; G3'teki "kodda dinamik import
  yok" varsayımı test dosyaları için yanlıştı. CB-5'e ikinci dar istisna eklendi, G3 düzeltildi.

## Definition of Done
- [x] `scripts/check` green
- [x] Independent review done; real findings fixed, noise rejected with written rationale, deferred ones in `specs/backlog.md`
- [x] Criterion ↔ evidence table complete for CB-* **and** PB-* (UI: before/after screenshots, agent-captured, judged at SHIP)
- [x] Spec moved to `specs/done/` (immutable there)

## Scorecard (fill at ship — honest numbers make the process improvable)
| Metric | Value |
|---|---|
| Spec revisions | 2 (self-critique G1–G7 onaydan önce; R-10 revizyonu 2026-12-10: ikinci dar istisna, G3 düzeltmesi; VERIFY 1 F2 Out of scope satırı) |
| Fix rounds | 4 (fix-1…fix-4) + plan amendment A-1 (çözümlenmiş yola göre denetim) |
| Review findings: real / noise / deferred | review 9 / 2 / 1 (5 tur; B-16); VERIFY 4 / 3 / 2 (2 tur; B-17, B-18) |
| Regressions introduced | 0 |
| Bugs escaped to production | 0 (merge öncesi) |
