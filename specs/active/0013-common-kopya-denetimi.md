# Spec 0013 — Ortak bileşenin özellik modülünde kopyası kalamaz (mini)

- Status: In progress
- Mode: lite
- Plan: `specs/plans/0013-plan.md`
- Self-critique: done
- Source: B-19 (spec 0010, VERIFY round 1 F1)
- Design: none — görünüm değişmez
- Supersedes: none — 0010/CB-1'in ("ayrı bir kopyası veya yönlendirmesi kalmaz") kalıcı korumasıdır;
  0009/0010/0011 ölçütleri aynen geçerli

## Intent

Paylaşılan bir bileşen `components/common`'a taşındığında, eski özellik modülünde aynı adlı bir kopya
ya da yönlendirme dosyası kalabilir ya da sonradan geri eklenebilir; bugün check bunu fark etmiyor
(spec 0010 VERIFY'ında gösterildi). Ürün sahibi, ortak bileşenin tek kaynağının ortak alan olmasını
istiyor. Başarı: böyle bir kopya check'i kırmızıya çevirir ve hangi iki dosyanın çakıştığını söyler;
bugünkü kod yeşil kalır. Bilinçli olarak yapılmayanlar: bileşen taşıma, lint kuralı değişikliği,
farklı adla yapılan kopyalar.

## Changed behavior

- [ ] CB-1 — Ortak alanlardaki (`components/common`, `components/layout`) bir kaynak dosyanın adıyla
  (uzantısız; `.ts`, `.tsx`, `.js`, `.jsx` fark etmez) bir özellik modülünün (`agile`, `analysis`,
  `projects`, `requests`, `dashboard`) herhangi bir alt klasöründe dosya varsa check'in `test` adımı
  kırmızıdır. Örnek: `requests/request-list.tsx` ya da `requests/request-list.ts` geri eklenirse.
- [ ] CB-2 — Aynı ad bir özellik modülünde klasör olarak (`requests/request-list/index.tsx`) bulunursa
  da kırmızıdır.
- [ ] CB-3 — Hata mesajı çakışan iki yolu da (ortak dosya ve özellik modülündeki kopya) gösterir.
- [ ] CB-4 — Ad karşılaştırmasında `.test` eki yok sayılır: özellik modülündeki
  `request-list.test.tsx` da ortak `request-list` ile çakışma sayılır.
- [ ] CB-5 — Denetim kasıtlı bozmayla kanıtlanır: özellik modülüne `request-list` adlı dosya eklenince
  test kırmızı, kaldırılınca yeşil.

## Preserved behavior

- [ ] PB-1 — Bugünkü kodla tam `scripts/check` yeşildir (bugün hiçbir ortak ad özellik modüllerinde
  tekrar etmiyor — ANALYZE'da tarandı).
- [ ] PB-2 — Mevcut mimari sınır testleri ve lint kuralları satır değişmeden geçer; uygulama kodu ve
  ekran testleri değişmez.
- [ ] PB-3 — Ortak alanların kendi aralarındaki (`common` ↔ `layout`) ve `components/ui` ile ad
  benzerlikleri denetlenmez (yalnızca ortak alan → özellik modülü yönü).

## Out of scope

- Farklı adla yapılan kopya ya da özellik modülünden ortak bileşeni yeniden dışa aktaran dosya
  (lint açısından meşru import; içerik karşılaştırması yapılmaz).
- Özellik modülleri arasındaki ad çakışmaları.
- İstisna listesi: bugün gerek yok; meşru bir ad çakışması ihtiyacı doğarsa spec değişikliğidir.

## Definition of Done
- [ ] `scripts/check` green
- [ ] Independent review done; real findings fixed, noise rejected with written rationale, deferred ones in `specs/backlog.md`
- [ ] Criterion ↔ evidence table complete for CB-* **and** PB-* (UI: before/after screenshots, agent-captured, judged at SHIP)
- [ ] Spec moved to `specs/done/` (immutable there)
