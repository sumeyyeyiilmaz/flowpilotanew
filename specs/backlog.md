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
- **B-2** — Özellik modülü sınırı istisnası: `src/components/projects` → `src/components/requests` import ediyor (docs/architecture.md, yasak bağımlılık 6) — Source: bootstrap 2026-11-27 — Severity: Low
  — Recommendation: paylaşılan parçayı `components/common`'a taşıyan refactor (davranış değişmez) — Deferred by: Sümeyye Yılmaz, 2026-11-27, mevcut kod; bootstrap'ta yalnızca kayda geçirildi
- **B-3** — Yasak bağımlılıklar (docs/architecture.md 1–6) yalnızca review ile uygulanıyor — Source: bootstrap 2026-11-27 — Severity: Medium
  — Recommendation: ESLint `no-restricted-imports` / `no-restricted-globals` (localStorage) kuralları; sonra docs/conventions.md "Enforced by tooling"e taşı — Deferred by: Sümeyye Yılmaz, 2026-11-27, lint yapılandırması kod değişikliği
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
- **B-15** — Demo depolama test boşlukları: (1) v3'te kalmış `requests` alanının ilk kullanıcı değişikliğine kadar depoya yazılmadığı test edilmiyor; (2) "talep yazan store eylemi yok" testi yalnızca eylem adına bakıyor; (3) v1 → v2 kayıpsızlık denetiminin enjeksiyon testi yok; (4) yedek sınırı (3) testte sabitlenmemiş; (5) v3 Agile ilişki kuralları testsiz — Source: spec 0007, VERIFY round 1 F-1…F-5 (`storage.test.ts`, `store.test.ts`, `migrations.test.ts`) — Severity: Low
  — Recommendation: beş küçük test (yazma casusu, `requests` anahtarını denetleyen store testi, `stepV1ToV2` enjeksiyonu, `MAX_BACKUPS === 3`, v3 ilişki ihlali) — Deferred by: Sümeyye Yılmaz, 2026-12-09, davranış canlıda doğru; veri kaybı yolu yok
