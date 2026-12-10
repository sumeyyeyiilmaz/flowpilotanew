# Conventions

> Yalnızca gerçek kurallar: her kural ya araçla zorlanır (tercih edilen) ya da review'da kontrol edilir.

## Language
- Chat language (interviews, sessions): **Turkish** (`tr`)
- Document language (docs/, specs, plans, ADRs, review and verify reports): **Turkish** (`tr`)
- Always English (protocol, not prose): ANEW core files, template headings and field labels,
  `Status:` values (Draft / Approved / In progress / Shipped), `Approved by / on:`, `Source:`.
- Code identifiers, branch names, commit messages: kod tanımlayıcıları ve dal adları
  **İngilizce**; commit mesajlarında tip/kapsam İngilizce, açıklama **Türkçe**
  (`docs/git.md`). Arayüz metinleri ve kod yorumları **Türkçe**.
- Agent messages (handoff summaries, refusals, `Next:` lines): chat language; command names, file
  paths and protocol fields verbatim.

## Language & framework versions
- Node 24, npm 11, Next.js 16.4.5, React 19.3.0, TypeScript 5 (`strict`), Tailwind 4, ESLint 9 —
  ayrıntı `docs/architecture.md` (Stack). `next`, `react`, `react-dom` tam sürümle sabitli.
- Backend: .NET 10, C# (nullable açık, uyarılar hata), EF Core + Npgsql, PostgreSQL (ADR 0001).
  Paket sürümleri `backend/Directory.Packages.props`'ta tam sabit; kilit dosyaları
  (`packages.lock.json`) commit'lenir, check `--locked-mode` ile geri yükler.

## Backend (C#) — spec 0002
- **Adlandırma:** .NET standardı — tipler/üyeler PascalCase, özel alanlar `_camelCase`, dosya adı =
  tip adı. Ad alanı klasörü izler (`FlowPilot.Api.Modules.Projects`). Kaynak adları İngilizce ve
  çoğul (`/api/projects`); kod yorumları ve kullanıcıya dönen metinler Türkçe.
- **Veritabanı:** tablo, sütun, kısıt ve indeks adları snake_case ve açıkça verilir
  (`projects`, `start_date`, `pk_projects`, `ix_projects_code`, `ck_projects_status`). Şema
  yalnızca `dotnet ef migrations add` ile üretilen migration'larla değişir; uygulanmış migration
  düzenlenmez. Değer kümeleri (durum vb.) Türkçe metin + CHECK kısıtı. Tarihler `timestamptz`, UTC.
- **JSON:** camelCase (varsayılan); alanlar frontend tipleriyle (`src/lib/domain/types.ts`)
  birebir. Tarihler `IsoDateTimeOffsetConverter` ile `yyyy-MM-ddTHH:mm:ss.fffZ`.
- **Hata yönetimi:** beklenen durumlar (bulunamadı vb.) exception değil, `Results.Problem(...)`
  ile ProblemDetails — Türkçe `title`, iç ayrıntı (stack trace, SQL, tip adı, girdinin yansıması)
  yok. Beklenmeyen hatalar `UseExceptionHandler` + `AddProblemDetails`'a düşer.
- **Yapılandırma:** repodaki bağlantı dizesi parola taşımaz (`appsettings.Development.json`);
  parola `Database:Password` anahtarından (ortam değişkeni `Database__Password` veya user-secrets).
  Migration + seed yalnızca Development açılışında otomatik.
- **Uç noktalar:** Minimal API, modül başına `Map<Modül>Endpoints` uzantısı; okumalar `AsNoTracking`.

## Naming
- Dosyalar kebab-case (`backlog-panel.tsx`); React bileşenleri PascalCase; hook'lar `use…`.
- Alan terimleri için `docs/domain.md` tablosundaki İngilizce tip adı kullanılır
  (Talep → `WorkRequest`, Sprint işi → `WorkItem`, Hata Kaydı → `Defect`).
- Değer kümeleri: `as const` dizi + türetilmiş tip (`PRIORITIES` / `Priority`); arayüz etiketi
  gerekiyorsa `…_LABELS` kaydı.
- Kayıt kodları: `PRJ-`, `TLP-`, `ANL-`, `REQ-`, `PBI-`, `SPR-`, `TC-`, `RUN-`, `BUG-`.
- Rotalar Türkçe ve kebab-case (`/sprintler/pano`, `/hata-yonetimi`).
- Testler: test edilen dosyanın yanında `<ad>.test.ts(x)` (`docs/testing.md`).

## Error handling
- **Reducer'lar exception fırlatmaz.** Geçersiz veya kurala aykırı eylemde `state` aynen döner.
  Arayüz yapılamayacak eylemi önceden engeller ve nedenini gösterir (selector'daki
  `…Blocker` yardımcıları gibi).
- Kullanıcı girdisi hataları doğrulama fonksiyonlarından (`validate…`) alan bazında, Türkçe ve
  anlaşılır mesajla gelir.
- Kayıt hatası gizlenmez: `useDemoStorageStatus` uyarı ve tekrar kaydetme seçeneği gösterir;
  kaydedilemeyen değişiklik "kaydedildi" gibi gösterilmez.
- Beklenmeyen rota hataları `app/error.tsx`'e düşer; kullanıcıya stack trace gösterilmez.

## Data rules
- Zaman damgaları ISO 8601 UTC metni (`ISODateString`); takvim günleri `YYYY-MM-DD` metni.
- Görüntüleme ve gün hesapları her zaman **Europe/Istanbul** + `tr-TR` ile, `src/lib/format.ts`
  üzerinden. Çalışma ortamının yerel saat dilimine güvenilmez (hidrasyon uyumu).
- Story Point yalnızca `STORY_POINTS` (1, 2, 3, 5, 8, 13); tahmini efor ≥ 0 sonlu sayı.
- İlişkiler `xxxId` alanlarıyla kurulur; her kaydın `id`'si vardır.
- Şema her değiştiğinde `DEMO_SCHEMA_VERSION` artırılır ve `migrations.ts`'e geçiş yazılır;
  geçişten önce yedek alınır (hassas alan, BR-9).

## Known traps
- Next.js 16, eğitim verisindeki Next.js'ten farklıdır (`proxy.ts`, `cacheComponents`,
  Partial Prefetching…) — kod yazmadan önce `node_modules/next/dist/docs/` altındaki ilgili rehberi
  oku, deprecation uyarılarına uy — from bootstrap 2026-11-27.
- `next.config.ts`'de `agentRules: false` — `next dev` `AGENTS.md`'ye "nextjs-agent-rules"
  bloğunu eklemez, varsa siler; bu ayarı kaldırma (bilgi zaten bu dosyada ve AGENTS.md'de) —
  from bootstrap 2026-11-27, güncellendi 2026-12-01.
- `tsc --noEmit` öncesinde `next typegen` çalışmazsa rota tipleri eksik kalır ve tip kontrolü
  yanıltır — check bu sırayı uygular — from bootstrap 2026-11-27.
- Hidrasyon: sunucu ve ilk istemci render'ı her zaman seed verisini kullanır; tarayıcı verisi
  hidrasyondan sonra devreye girer. İlk render'da `localStorage`, `Date.now()` veya yerel saat
  dilimine bağlı çıktı üretme — from bootstrap 2026-11-27.
- `dotnet test` (Microsoft.Testing.Platform) çıktısı yönlendirilse bile Linux'ta ANSI kodları
  basar (`[m  total: 6`); çıktıyı ayrıştıran her adım `--no-ansi` kullanır. Windows'ta yeşil
  olmak Linux'u kanıtlamaz — from plan 0002 fix-2, 2026-12-01.
- PostgreSQL bağlantı dizelerinde `Host=localhost` değil `Host=127.0.0.1`: Windows'ta `localhost`
  önce `::1`'e çözülür, compose yalnızca 127.0.0.1'de dinler → her bağlantı yavaşlar, ara sıra
  zaman aşımı (`NpgsqlException: The operation has timed out`) — from plan 0002 fix-4, 2026-12-02.
- Proxy'de (`src/proxy.ts`) `request.nextUrl.pathname` çözülmemiş gelir ve matcher bozuk yüzde
  kodlamasını (`%E0%A4%A`) da eşler; `decodeURIComponent` korumasız çağrılmaz (`URIError` → 500)
  — from BUG-001, 2026-12-02.
- `fetch`'e `signal` (ör. `AbortController` zaman aşımı) verilince Next aynı render'daki istekleri
  birleştirmez; `generateMetadata` ile sayfa aynı veriyi ayrı ayrı çeker ve birbiriyle çelişebilir.
  Aynı render'da paylaşılan okumayı React `cache()` ile sar — from plan 0003 fix-1, 2026-12-04.
- İstemcide yalnızca adresi eşitleyen sorgu parametresi değişikliği (seçim, uyarı kapatma)
  `router.replace`/`router.push` ile yapılmaz: bunlar sunucu bileşenini yeniden çalıştırır (her
  seferinde API okuması, API düşmüşse ekran hata durumuna döner). `window.history.replaceState`
  kullan; Next bunu `useSearchParams` ile eşitler — from plan 0006 fix-1, 2026-12-08.
- `JsonNode.Parse`/`ParseAsync` yinelenen alanlı JSON'u (`{"a":1,"a":2}`) varsayılan olarak kabul eder;
  `JsonObject` hatayı ayrıştırmada değil ilk alan erişiminde fırlatır → `try` dışındaysa 500. Elle okunan
  gövdeyi `JsonDocumentOptions { AllowDuplicateProperties = false }` ile ayrıştır — from plan 0004 fix-1, 2026-12-08.
- `JsonNode` alan adlarını ve metin değerlerini ayrıştırmada değil okunurken UTF-16'ya çevirir: geçersiz
  UTF-8 baytı ya da tek başına surrogate kaçışı (`\uD800`) `JsonException` değil, ilk erişimde
  `InvalidOperationException` fırlatır → `try` dışındaysa 500. Elle okunan gövdenin metinlerini aynı
  `try` içinde bir kez oku. `Utf8.IsValid` yetmez (surrogate kaçışı geçerli UTF-8'dir); `JsonNode.Parse(span)`
  UTF-8 BOM'u atlamaz, `ParseAsync(stream)` atlar — from B-14, 2026-12-10.

## Enforced by tooling
- TypeScript `strict` (`tsc --noEmit`, check `typecheck` adımı).
- ESLint `next/core-web-vitals` + `next/typescript` (check `lint` adımı).
- Mimari sınırlar (`docs/architecture.md`, yasak bağımlılık 1–4 ve 6): ESLint `no-restricted-imports`,
  `no-restricted-globals`, `no-restricted-properties`, çözümlenmiş yola göre `import/no-restricted-paths`,
  düz metin olmayan dinamik import için `no-restricted-syntax` (check `lint` adımı); denetim testi
  `src/architecture-boundaries.test.ts` (check `test` adımı) — spec 0009.
- Birim + bileşen testleri: Vitest (check `test` adımı, fast + full) — `docs/testing.md`.
- `next build` (check `build` adımı, yalnızca full).
