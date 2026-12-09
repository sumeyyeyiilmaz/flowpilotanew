# Security

> Ajanların her plan ve review'da uyduğu temel kurallar. Bugünkü duruş: kimlik doğrulama, gerçek
> veri ve dış servis yok; .NET + PostgreSQL backend'i karar verildi (ADR 0001) ve yalnızca
> yerel/geliştirme ortamında çalışır. Kimlik doğrulama veya gerçek veri geldiğinde bu doküman
> bir ADR ile yeniden yazılır.

## Backend (ADR 0001)
- **Bağlantı bilgisi gizlidir:** PostgreSQL parolası içeren bağlantı dizesi repoya girmez —
  `appsettings*.json` yalnızca parolasız yer tutucu taşır; değer ortam değişkeni veya .NET
  user-secrets ile verilir. Test koşuları geçici veritabanını ortam değişkeniyle alır.
  Docker Compose parolası `.env`'de (git dışı); repoda yalnızca `.env.example` (ADR 0002).
  PostgreSQL portu yalnızca `127.0.0.1`'e açılır.
- **SQL yalnızca parametreli:** EF Core sorguları; ham SQL gerekirse yalnızca
  `FromSql`/`ExecuteSql` ile parametreli — string birleştirme veya `*Raw` + interpolasyon yasak.
- **Girdi her uç noktada doğrulanır;** hatalar RFC 9457 ProblemDetails ile, Türkçe ve alan bazında
  döner. Stack trace, SQL veya iç ayrıntı yanıta girmez (geliştirme ortamı dahil yanıtta değil, logda).
- **Kapalı varsayılan:** API yalnızca `localhost`'a bağlanır; CORS yalnızca yerel frontend
  kaynağına izin verir. Kimlik doğrulama ADR'si olmadan dışarı açılmaz (ADR 0001, madde 5).
- **Next sunucusu da yalnızca `localhost`'a bağlanır** (`npm run dev` / `npm run start` → `-H localhost`):
  sunucu eylemleri (ör. `src/app/talepler/actions.ts`) API'ye yazar; Next ağa açılırsa yalnızca
  `localhost`'taki API dolaylı olarak ağdan yazılabilir hale gelir. `-H` kaldırılmaz — spec 0005 review M-1.

## Secrets
- Secrets never enter the repo, specs, prompts, or chat. `.env` is gitignored; provide `.env.example`.
- Agents never print secret values, even when debugging.
- Bugün uygulamanın hiçbir gizli bilgiye ihtiyacı yoktur; kodda anahtar/token bulunmaz.

## Data
- Yalnızca **sentetik veri**. Gerçek kişi, kurum veya müşteri verisi seed dosyalarına, test
  fixture'larına ve ekran görüntülerine girmez.
- Ekip üyesi adları kurgusaldır; talep sahibi (`requester`) kişi adı değil birim/rol tutar.

## Input & output
- `localStorage`'dan okunan veri **güvenilmez girdi**dir: her okumada `src/lib/demo/validation.ts`
  ile doğrulanır; geçersizse BR-9 uygulanır (`docs/domain.md`).
- URL parametreleri güvenilmez girdidir: çözümleme hata fırlatmamalı, geçersiz değer 404'e düşer
  (`src/proxy.ts`).
- `dangerouslySetInnerHTML`, `eval`, `new Function` kullanılmaz; kullanıcı metni her zaman React'in
  kaçışlamasıyla gösterilir.
- Kullanıcıya stack trace veya ham hata metni gösterilmez (`app/error.tsx`).

## AuthN / AuthZ
- Yok (bilinçli kapsam dışı, `docs/architecture.md`). Uygulama tek kullanıcılı bir tarayıcı
  demosudur. Kimlik doğrulama eklenmesi hassas alan + ADR gerektirir.

## Dependencies
- Yeni bir bağımlılık yalnızca PLAN aşamasında gerekçesiyle (ne için, alternatif, lisans,
  bakım durumu) önerilir ve plan onayıyla eklenir.
- `package-lock.json` her zaman commit'lenir; CI `npm ci` kullanır.
- NuGet: paket sürümleri tam sabitlenir ve `packages.lock.json` commit'lenir (CI `--locked-mode`);
  yeni NuGet paketi de PLAN'da gerekçesiyle onaylanır. `dotnet list package --vulnerable`
  high/critical bulgusu `specs/backlog.md`'ye yazılır.
- `next`, `react`, `react-dom` tam sürümle sabitli kalır; yükseltme kendi spec'iyle yapılır.
- `npm audit --omit=dev` high/critical bulgusu `specs/backlog.md`'ye yazılır; ağa bağımlı ve
  günden güne değiştiği için check/CI'ı kırmaz.

## Review lens
Security is a mandatory dimension of every independent review (see `prompts/review.md`), not a
separate afterthought phase.
