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
- **B-16** — `src/lib/domain` test dosyaları `vitest`'i import edemiyor (kural 2 testlerde de geçerli; spec 0009 G7: muafiyet yalnızca kural 4) — Source: spec 0009, review round 1 (`eslint.config.mjs`, kural 2 bloğu) — Severity: Info
  — Recommendation: ilk domain birim testini getiren spec'te kural 2'nin import kısmına domain test dosyaları için `vitest` izni (spec değişikliği) ya da "domain testleri `src/lib/domain` dışında durur" kuralı — Deferred by: Sümeyye Yılmaz, 2026-12-10, bugün `lib/domain`'de test yok (yalnızca `types.ts`); karar gerçek ihtiyaçla verilir
- **B-17** — TypeScript tip ifadesi `import("…")` (ör. `typeof import("@/components/requests/request-list").X`) mimari sınır denetimini atlatıyor (kural 1, 2, 6) — Source: spec 0009, VERIFY round 1 F2 (`eslint.config.mjs`) — Severity: Low
  — Recommendation: `TSImportType` için hedef çözümleyen bir denetim (ör. küçük yerel ESLint kuralı ya da `no-restricted-syntax` + çözümlenmiş yol); mevcut iki test (`load-error.test.tsx`, `request-free-actions.test.ts`) meşru kullanıyor, toptan yasak olmaz — Deferred by: Sümeyye Yılmaz, 2026-12-10, çalışma anında etkisi yok; spec'in saydığı biçimlerden değil, kapsam dışı yazıldı
- **B-18** — Henüz var olmayan alt klasörlerde aynı modül içi göreli import yanlış pozitif verir (`lib/domain/sub/x.ts` → `../types`, `components/ui/sub/x.tsx` → `../button`) — Source: spec 0009, VERIFY round 1 F5 (`eslint.config.mjs`, kural 2 ve 3 kalıpları) — Severity: Info
  — Recommendation: ilk alt klasör geldiğinde kalıplar çözümlenmiş yol katmanına bırakılsın ya da modül içi göreli yol tanınsın; geçici çözüm `@/` yazımı — Deferred by: Sümeyye Yılmaz, 2026-12-10, bugün alt klasör yok, etkisi yok
- **B-24** — `docs/PRODUCT_OVERVIEW.md` hâlâ tüm verilerin yalnızca kullanılan tarayıcıda saklandığını söylüyor (:7 demo bandı, :177 bilinen sınırlar); projeler ve talepler sunucuda olduğu için README ve arayüz notuyla çelişiyor — Source: B-23 triage taraması (`docs/PRODUCT_OVERVIEW.md:7,177`) — Severity: Low
  — Recommendation: iki cümleyi README demo bandı ve "Bilinen sınırlar" ile aynı anlama getiren belge değişikliği (trivial lane); belgenin geri kalanı da backend sonrası duruma göre gözden geçirilir — Deferred by: Sümeyye Yılmaz, 2026-12-15, ikinci dosya B-23'ün tek dosyalık kapsamı dışında
- **B-25** — Talepler ekranında sunucuya başarıyla kaydedilen talep için `SaveNotice`, tarayıcı deposu durumu "ok" değilse sarı uyarı ve "Ancak değişiklik tarayıcıya kaydedilmedi." gösteriyor; talepler tarayıcıda saklanmadığı için uyarı yanıltıcı — Source: B-23 trivial review round 1, Info 3 (`src/components/requests/requests-workspace.tsx:125`, `src/components/common/save-notice.tsx:12,29`) — Severity: Low
  — Recommendation: sunucu kayıtları için depo durumuna bakmayan bir bildirim (ör. `SaveNotice`'e kaydın nerede tutulduğunu belirten bir seçenek) ve bunu kanıtlayan test; ortak bileşen olduğu için CHANGE lane — Deferred by: Sümeyye Yılmaz, 2026-12-15, B-23'ün tek dosyalık metin kapsamı dışında; yalnızca tarayıcı deposu bozukken görünür
