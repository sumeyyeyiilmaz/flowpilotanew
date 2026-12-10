# Backlog — deferred findings

Findings a human triaged as **defer**: real, but fixed later by decision (`workflows/feature-development.md`,
step 7). Nothing lands here without that decision; noise is rejected in the triage record, not parked here.

- A criterion moved out at the ship gate (R-08, `→ moved to B-<n>`) lands here too, by the
  human's ship decision; the entry names the spec and criterion.
- One entry per finding, newest last. Delete the entry in the commit of the work that closes it.
- An entry that grows into new behavior becomes a spec (`specs/active/`), not a fix.

<!-- Format (labels stay English):
- **B-<n>** — <finding, one line> — Source: spec <NNNN>, review round <n> (<file:line>) — Severity: <…>
  — Recommendation: <the reviewer's action> — Deferred by: <name>, <YYYY-MM-DD>, <why>
  A decision deferred at bootstrap (its REPORT) uses Source: bootstrap <YYYY-MM-DD>.
-->

- **B-1** — Node sürümü `package.json` `engines` / `.nvmrc` ile sabitlenmemiş (yalnızca check.conf `requires` ve CI denetliyor) — Source: bootstrap 2026-11-27 — Severity: Low
  — Recommendation: `engines.node: ">=24"` ve `.nvmrc` (24) ekleyen küçük bir CHANGE — Deferred by: Sümeyye Yılmaz, 2026-11-27, kod/paket değişikliği bootstrap kapsamı dışında (kural 1)
- **B-5** — Entegrasyon fixture'ının artık temizliği aynı sunucudaki canlı bir koşunun `flowpilot_test_*` veritabanlarını da siler (eşzamanlı koşuda aralıklı kırmızı) — Source: spec 0002, review round 1 (`backend/tests/FlowPilot.IntegrationTests/PostgresFixture.cs:34-40,81`) — Severity: Low
  — Recommendation: veritabanı adına zaman damgası (`flowpilot_test_<yyyyMMddHHmmss>_<guid>`), yalnızca belirli süreden (ör. 1 saat) eski olanları sil — Deferred by: Sümeyye Yılmaz, 2026-12-01, CI'da etkisiz (job başına ayrı servis); yerelde docs/testing.md notu yeterli
- **B-6** — `AllowedHosts: "localhost"` 127.0.0.1 ve konteyner servis adıyla gelen istekleri reddeder (400) — Source: spec 0002, review round 1 (`backend/src/FlowPilot.Api/appsettings.json:8`) — Severity: Info
  — Recommendation: bugün eylem yok; konteyner spec'inin (konteynerde API) planında ele al; spec 0003 frontend'in API adresini bu yüzden `localhost` ile kurdu — Deferred by: Sümeyye Yılmaz, 2026-12-01, spec 0002'nin "yalnızca localhost" kısıtıyla tutarlı
- **B-7** — AC-9 temizliğini (test sonu / koşu sonu / koşu başı DB silme) koruyan otomatik test yok; temizlik bozulunca check yeşil kalıyor, kanıt yalnızca gözlem komutu — Source: spec 0002, VERIFY round 1 (`backend/tests/FlowPilot.IntegrationTests/PostgresFixture.cs`) — Severity: Info
  — Recommendation: koşu sonrası `flowpilot_test_*` sayı sorgusunu check adımına ya da bir teste bağla — Deferred by: Sümeyye Yılmaz, 2026-12-02, kriter gözlemle kanıtlı; otomasyon sonraki backend spec'ine
- **B-8** — AC-10 grep deseni (`password=`) JSON `"Password": "…"` ve `Pwd=` yazımlarını kaçırır — Source: spec 0002, VERIFY round 1 (plan A-2) — Severity: Info
  — Recommendation: CI'a gizli tarayıcı (ör. gitleaks) — Deferred by: Sümeyye Yılmaz, 2026-12-02, HEAD geniş `git grep -i password` ile de temiz
- **B-9** — `src/proxy.test.ts` geçiş testi yalnızca "404 değil" diyor; 500 ya da beklenmeyen rewrite da geçer — Source: BUG-001, review round 1 (`src/proxy.test.ts:12`) — Severity: Info
  — Recommendation: geçişte `x-middleware-next === "1"`, 404'te `x-middleware-rewrite` `/__flowpilot-bulunamadi` ile biter de doğrulansın — Deferred by: Sümeyye Yılmaz, 2026-12-02, koruyucu test; hata testini etkilemiyor
- **B-10** — Projeler listesindeki kartların Link prefetch'i proxy üzerinden her detay için API'ye istek atar; API asılıyken bu istekler de 10 sn asılı kalır, yük kart sayısıyla artar — Source: spec 0003, VERIFY round 1 (`src/proxy.ts`, `src/components/projects/project-list.tsx`) — Severity: Info
  — Recommendation: proxy'de prefetch isteklerinde (`next-router-prefetch` / `purpose: prefetch` başlığı) API kontrolünü atla ya da kartlarda `prefetch={false}`; proje sayısı büyüyünce ele al — Deferred by: Sümeyye Yılmaz, 2026-12-07, yerelde 5 kart için etkisiz
- **B-11** — Uygulama içinden bilinmeyen proje kimliğine gidince 404 sayfası tam sayfa yüklemeyle gelir ve sekme başlığı "FlowPilot" olur — Source: spec 0003, VERIFY round 1 (`src/proxy.ts`, `src/app/projeler/[projeId]/page.tsx`) — Severity: Info
  — Recommendation: 404 sayfasına anlamlı başlık (`not-found` metadata); istemci gezinmesinde proxy rewrite davranışını incele — Deferred by: Sümeyye Yılmaz, 2026-12-07, AC-8'in istediği 404 sayfası gösteriliyor
- **B-14** — `POST /api/requests` geçersiz UTF-8 gövdeyle 400 yerine 500 dönüyor (`DecoderFallbackException`) — Source: spec 0006, VERIFY round 1 (`RequestRules.ReadString`) — Severity: Info
  — Recommendation: gövde çözümleme hatasını doğrulama hatası olarak 400'e çeviren küçük bir fix ve test — Deferred by: Sümeyye Yılmaz, 2026-12-08, backend; spec 0006 kapsamı dışında
- **B-16** — `src/lib/domain` test dosyaları `vitest`'i import edemiyor (kural 2 testlerde de geçerli; spec 0009 G7: muafiyet yalnızca kural 4) — Source: spec 0009, review round 1 (`eslint.config.mjs`, kural 2 bloğu) — Severity: Info
  — Recommendation: ilk domain birim testini getiren spec'te kural 2'nin import kısmına domain test dosyaları için `vitest` izni (spec değişikliği) ya da "domain testleri `src/lib/domain` dışında durur" kuralı — Deferred by: Sümeyye Yılmaz, 2026-12-10, bugün `lib/domain`'de test yok (yalnızca `types.ts`); karar gerçek ihtiyaçla verilir
- **B-17** — TypeScript tip ifadesi `import("…")` (ör. `typeof import("@/components/requests/request-list").X`) mimari sınır denetimini atlatıyor (kural 1, 2, 6) — Source: spec 0009, VERIFY round 1 F2 (`eslint.config.mjs`) — Severity: Low
  — Recommendation: `TSImportType` için hedef çözümleyen bir denetim (ör. küçük yerel ESLint kuralı ya da `no-restricted-syntax` + çözümlenmiş yol); mevcut iki test (`load-error.test.tsx`, `request-free-actions.test.ts`) meşru kullanıyor, toptan yasak olmaz — Deferred by: Sümeyye Yılmaz, 2026-12-10, çalışma anında etkisi yok; spec'in saydığı biçimlerden değil, kapsam dışı yazıldı
- **B-18** — Henüz var olmayan alt klasörlerde aynı modül içi göreli import yanlış pozitif verir (`lib/domain/sub/x.ts` → `../types`, `components/ui/sub/x.tsx` → `../button`) — Source: spec 0009, VERIFY round 1 F5 (`eslint.config.mjs`, kural 2 ve 3 kalıpları) — Severity: Info
  — Recommendation: ilk alt klasör geldiğinde kalıplar çözümlenmiş yol katmanına bırakılsın ya da modül içi göreli yol tanınsın; geçici çözüm `@/` yazımı — Deferred by: Sümeyye Yılmaz, 2026-12-10, bugün alt klasör yok, etkisi yok
- **B-19** — `components/common`'a taşınan bir bileşenin özellik modülünde aynı adlı kopyası/yönlendirmesi kalırsa check yeşil (ör. `requests/request-list.tsx` geri eklenirse) — Source: spec 0010, VERIFY round 1 F1 (`src/components/requests/`) — Severity: Low
  — Recommendation: "common'daki bir dosyanın özellik modüllerinde aynı adlı kopyası yok" denetim testi — Deferred by: Sümeyye Yılmaz, 2026-12-10, sınır ihlali değil (kullanan `projects` dosyası lint'te kırmızı); bugün kopya yok
- **B-20** — `components/common` özellik modüllerini import edebiliyor; requests'i re-export eden bir common dosyası üzerinden kural 6 dolaylı aşılır — Source: spec 0010, VERIFY round 1 F2 (`eslint.config.mjs`) — Severity: Low
  — Recommendation: "`components/common` özellik modülü import etmez" kuralı (docs/architecture.md) + lint bloğu + denetim testi; mini spec — Deferred by: Sümeyye Yılmaz, 2026-12-10, 0010 öncesi de var, bu değişiklik büyütmedi; yeni kural spec gerektirir
