# Spec 0012 — Node sürümü depoda bildirilir (mini)

- Status: In progress
- Mode: lite
- Plan: `specs/plans/0012-plan.md`
- Self-critique: done
- Source: B-1 (bootstrap 2026-11-27)
- Design: none — kullanıcı arayüzü yok
- Supersedes: none — yürürlükteki bir spec ölçütü değişmez

## Intent

Proje Node 24 ile çalışıyor; bunu bugün yalnızca check'in ön koşulu ve CI biliyor. Depoyu yeni
açan bir geliştirici ya da sürüm yöneticisi (nvm, fnm) hangi Node'un gerektiğini depodan
öğrenemiyor; README ise hâlâ "Node.js 20.9.0 veya üzeri" diyor. Başarı: gereken sürüm depoda tek
anlamlı biçimde bildirilir, eski Node ile kurulumda npm uyarır, bugünkü kurulum ve check aynen
çalışır. Bilinçli olarak yapılmayanlar: kurulumu eski Node'da durdurmak, CI'ın sürümü okuma
biçimini değiştirmek, npm sürümünü sabitlemek.

## Changed behavior

- [ ] CB-1 — `package.json` Node gereksinimini `>=24` olarak bildirir (`npm pkg get engines.node`
  → `">=24"`); `package-lock.json` kök paket kaydı aynı gereksinimi taşır.
- [ ] CB-2 — Depo kökünde `.nvmrc` vardır ve içeriği `24`'tür; bu dosyayı okuyan sürüm yöneticisi
  Node 24'ü seçer.
- [ ] CB-3 — Node 24'ten eski bir sürümle `npm ci` çalıştırılınca npm, `flowpilot` paketi ve `>=24`
  gereksinimini adıyla anan bir motor uyarısı (`EBADENGINE`) basar; kurulum durdurulmaz.
- [ ] CB-4 — README'nin "Gereksinimler" bölümü Node.js 24 (veya üzeri) der ve `.nvmrc`'yi anar;
  "20.9.0" ifadesi kalmaz.

## Preserved behavior

- [ ] PB-1 — Node 24 ile `npm ci` motor uyarısı vermeden tamamlanır ve tam `scripts/check` yeşildir.
- [ ] PB-2 — Bağımlılık sürümleri değişmez: `package-lock.json` farkı yalnızca kök paketin
  `engines` alanıdır; `dependencies` / `devDependencies` aynıdır.
- [ ] PB-3 — CI iş akışı (`.github/workflows/check.yml`) ve `scripts/check.conf` değişmez; PR'ın
  CI koşusu yeşildir.

## Out of scope

- Kurulumu eski Node'da durduran `engine-strict` (`.npmrc`): check zaten Node 24'ü zorunlu tutuyor;
  uyarı yeterli.
- CI'ın Node sürümünü `.nvmrc`'den okuması (`node-version-file`): ayrı bir CI değişikliği.
- npm sürümünü (`engines.npm`, `packageManager`) sabitlemek.
- README'nin bu bölüm dışındaki eskimiş ifadeleri (ör. "Depoda otomatik test altyapısı
  bulunmamaktadır.").

## Definition of Done
- [ ] `scripts/check` green
- [ ] Independent review done; real findings fixed, noise rejected with written rationale, deferred ones in `specs/backlog.md`
- [ ] Criterion ↔ evidence table complete for CB-* **and** PB-* (UI: before/after screenshots, agent-captured, judged at SHIP)
- [ ] Spec moved to `specs/done/` (immutable there)
