# Spec 0004 — Backend Talepler modülü (okuma ve yazma)

- Status: In progress
- Mode: lite
- Plan: `specs/plans/0004-plan.md`
- Self-critique: done

## Intent

Ürün sahibi, ADR 0001'deki aşamalı geçişin ikinci modülü olarak taleplerin yetkili kaynağının
tarayıcı değil sunucu olmasını istiyor. Bu spec zincirin ilk halkasıdır: sunucu talepleri kalıcı
saklar; listeleme, tek talep görüntüleme, oluşturma, düzenleme ve durum değiştirme işlemlerini
bugünkü Talepler formunun kurallarıyla, yetkili kaynak olarak uygular; başlangıç verisi frontend
seed'indeki taleplerin aynısıdır. Başarı: bu işlemler testle kanıtlanır ve ekranlar hiç
değişmeden çalışmaya devam eder. Bilinçli olarak yapılmayanlar: ekranların sunucuya bağlanması
(spec 0005 Talepler ekranı, spec 0006 talebe bakan diğer ekranlar), talep silme, analiz ve
gereksinimlerin taşınması, kimlik doğrulama, tarayıcıdaki kullanıcı verisinin sunucuya aktarılması.

## Requirements

1. Sunucu talepleri kalıcı saklar; her talep sunucuda var olan bir projeye bağlıdır (BR-1).
2. Talep alanları ve değerleri frontend'in `WorkRequest` tipiyle aynıdır (ortak alanlar + türe
   göre `details`), böylece ekran geçişi mekanik olur.
3. Sunucu tüm talepleri ve tek bir talebi döndürür; bulunmayan talep için iç ayrıntı sızdırmayan
   bir "bulunamadı" yanıtı verir.
4. Sunucu yeni talep oluşturur: kimliği, `TLP-xxx` kodunu, oluşturma ve güncelleme zamanını
   sunucu belirler; istemcinin gönderdiği kimlik, kod veya zaman dikkate alınmaz. Durum
   verilmezse "Taslak" olur.
5. Sunucu var olan bir talebi düzenler (proje, tür, başlık, açıklama, talep sahibi, öncelik,
   durum, bitiş tarihi) ve güncelleme zamanını yeniler. Tür değişirse önceki türün ayrıntıları
   yeni türün boş varsayılanlarıyla değiştirilir (bugünkü davranış); tür aynıysa ayrıntılar
   korunur.
6. Sunucu bir talebin yalnızca durumunu değiştirebilir; bu da güncelleme zamanını yeniler.
7. Oluşturma ve düzenlemede bugünkü formun kuralları uygulanır: başlık ve açıklama kenar
   boşlukları kırpılarak saklanır; başlık 5–120, açıklama 10–2000 karakter; proje zorunlu ve
   sunucuda var; tür, öncelik, durum ve (değişiklik talebinde) etki düzeyi yalnızca tanımlı
   değerlerden biri. Kurala uymayan istek hiçbir şey değiştirmeden reddedilir ve hatalı her alan
   için alan adı ile Türkçe mesaj döner.
8. Geliştirme ortamında frontend seed'indeki taleplerin aynısı yüklenir; tekrar yüklemek kopya
   oluşturmaz. Var olan proje verisi bu değişiklikten etkilenmez.
9. Yeni şema sürümlü migration ile gelir; mevcut veritabanında uygulanınca projeler korunur.

## User experience

none — no user interface (ekranlar bu spec'te değişmez; Talepler ekranı spec 0005'te sunucuya bağlanır).

## Constraints & out of scope

- **Sensitive area: Veritabanı şeması ve migration'lar** (`docs/domain.md`). Clarify kapısı
  soruldu (2026-12-07); her düzeltme turu yeniden review edilir; her kriter bir bilerek bozma ile
  kırmızı kanıtlanır.
- Spec zinciri (clarify 1–2, Sümeyye Yılmaz, 2026-12-07): 0004 backend (bu spec) → 0005 Talepler
  ekranı → 0006 talebe bakan diğer ekranlar + tarayıcıdaki talep kopyasının kaldırılması. 0005 ve
  0006 üst üste dallarda ilerler ve birlikte merge edilir (main'de tutarsızlık penceresi yok).
- Kaynak adları İngilizce (`/api/requests`, spec 0002 ile aynı kural); JSON camelCase; alanlar
  `src/lib/domain/types.ts` `WorkRequest` ile birebir: `id`, `code`, `projectId`, `type`
  (`new` | `change`), `title`, `description`, `requester`, `priority`, `status`, `createdAt`,
  `updatedAt`, isteğe bağlı `dueDate`, `details`. Değerler Türkçe (öncelik Düşük…Kritik; durumlar
  `REQUEST_STATUSES`; etki düzeyi Düşük / Orta / Yüksek). Tarihler spec 0002 biçiminde
  (`yyyy-MM-ddTHH:mm:ss.fffZ`); `dueDate` yoksa alan yanıtta bulunmaz.
- Talep sahibi, bitiş tarihi ve türe özel ayrıntı alanları isteğe bağlıdır (bugünkü form gibi);
  ayrıntı metinleri boş olabilir. Düzenleme ayrıntı alanlarını değiştirmez (bugünkü davranış; yalnızca
  tür değişimi sıfırlar).
- Kod üretimi: mevcut en yüksek `TLP` numarası + 1, üç haneli sıfır dolgulu (`TLP-007`);
  999'dan sonra hane sayısı büyür. Kod benzersizliği veritabanında garantidir (G6).
- Sunucunun ürettiği kimlik benzersiz bir metindir; biçimi sözleşme değildir. Seed kayıtları kendi
  kimliklerini (`tlp-001`…) korur (G7).
- Sunucu tarafı güvenlik sınırları (bugünkü formda bu alanlara bu uzunlukta giriş yok; ekran
  davranışı değişmez): talep sahibi ≤ 120, her ayrıntı metni ≤ 2000 karakter (G4).
- Durum geçişlerinde kısıt yok (bugünkü gibi her durumdan her duruma). Eşzamanlı düzenlemede son
  yazan kazanır (clarify 7); çakışma tespiti kapsam dışı.
- Uç noktalar kimlik doğrulamasız ve yalnızca `localhost` (ADR 0001, madde 5). Seed yalnızca
  Development'ta; testler kendi verisini kurar. Seed değerleri `src/lib/demo/seed.ts`'den alınır,
  frontend seed'i değişmez; eşlik testle korunur (projelerdeki gibi).
- Frontend değişmez; tarayıcı verisine (`localStorage`) dokunulmaz (clarify 6 — 0005/0006'da).
- Self-critique G1–G7 işlendi; spec onayı: Sümeyye Yılmaz, 2026-12-07.
- R-08 (2026-12-07): frontend seed'inde 7 değil 6 talep var — AC-2 sayısı 6, AC-6 ve kod örneği
  `TLP-007`/`TLP-008` olarak düzeltildi (analist sayım hatası; davranış değişmedi) — Sümeyye Yılmaz, 2026-12-07.
- Kapsam dışı: talep silme, sayfalama, sunucu tarafı filtreleme/arama, analiz/gereksinim/agile
  modülleri, kimlik doğrulama, çakışma tespiti, OpenAPI arayüzü, dağıtım.

## Acceptance criteria

- [ ] AC-1 — Boş bir veritabanında migration'lar talepler şemasını oluşturur; ikinci kez
  uygulanınca değişiklik olmaz; spec 0002 şemasında proje verisi bulunan bir veritabanına
  uygulanınca projeler (sayı ve alanlar) aynı kalır.
- [ ] AC-2 — Geliştirme seed'i yüklendiğinde veritabanındaki talepler frontend seed'indeki 6
  taleple (TLP-001…TLP-006) birebir aynıdır (kimlik, kod, proje, tür, tüm alanlar, ayrıntılar, tarih metinleri);
  seed ikinci kez yüklenince talep sayısı değişmez.
- [ ] AC-3 — Liste uç noktası tüm talepleri koda göre artan sırada, `WorkRequest` alan
  adlarıyla 200 ile döndürür; hiç talep yokken 200 ve boş dizi döner.
- [ ] AC-4 — Var olan kimlikle tek talep 200 ile döner; bilinmeyen kimlikle 404 ve
  ProblemDetails (Türkçe başlık), yanıtta stack trace, SQL veya tip adı yoktur.
- [ ] AC-5 — Geçerli bir "Yeni İş Talebi" ve geçerli bir "Mevcut Sistem Değişikliği" oluşturma
  isteği 201 ile oluşturulan talebi döndürür; kayıt sonradan tek talep uç noktasıyla aynı
  değerlerle okunur; durum verilmediğinde "Taslak"tır; başlık ve açıklama kırpılmıştır.
- [ ] AC-6 — Oluşturmada kod, son koddan bir sonrakidir (seed'den sonra `TLP-007`, ardından
  `TLP-008`); istemcinin gönderdiği `id`, `code`, `createdAt`, `updatedAt` yok sayılır;
  `createdAt` ile `updatedAt` eşittir ve isteğin zamanıdır. Aynı anda gelen oluşturma
  istekleri aynı kodu almaz: kod çakışmasında istek 409 döner ve kayıt oluşmaz (G6).
- [ ] AC-7 — Oluşturma ve düzenlemede sınır değerleri: başlık kırpıldıktan sonra 4 ve 121
  karakter → 400; 5 ve 120 → kabul; açıklama 9 ve 2001 → 400; 10 ve 2000 → kabul. Boş/yalnız
  boşluk başlık veya açıklama, eksik ya da sunucuda olmayan proje, tanımsız tür, öncelik, durum
  veya etki düzeyi, 121 karakterlik talep sahibi, 2001 karakterlik ayrıntı metni, ISO biçiminde
  olmayan bitiş tarihi → 400; yanıt hatalı her alanın adını ve Türkçe mesajını içerir. Bozuk JSON
  veya boş gövde → 400 ProblemDetails, iç ayrıntı yok; bilinmeyen alanlar yok sayılır. Hiçbir
  durumda veritabanında kayıt oluşmaz veya değişmez (G3–G5).
- [ ] AC-8 — Düzenleme yalnızca gönderilen alanları günceller (gönderilmeyenler aynı kalır;
  `dueDate: null` bitiş tarihini kaldırır — G2), `updatedAt`'i yeniler, `id`, `code` ve
  `createdAt`'i değiştirmez; tür aynıyken ayrıntılar korunur, tür değişince yeni türün boş
  varsayılanlarına döner (değişiklik talebinde etki düzeyi "Orta"). Bilinmeyen kimlikle
  düzenleme 404 döner.
- [ ] AC-9 — Durum değiştirme yalnızca durumu ve `updatedAt`'i değiştirir; tanımsız durum → 400,
  bilinmeyen kimlik → 404; ikisinde de kayıt değişmez.
- [ ] AC-10 — `./scripts/check --fast` talep kurallarının veritabanısız testlerini, tam profil
  ek olarak gerçek PostgreSQL entegrasyon testlerini çalıştırır; ikisi de yeşildir, CI yeşildir;
  bilerek bozulan bir talep kuralı ilgili profili kırmızıya çevirir.

## Definition of Done
- [ ] Every acceptance criterion mapped to proof (test or reproducible observation)
- [ ] `scripts/check` green
- [ ] Independent review done; real findings fixed, noise rejected with written rationale, deferred ones in `specs/backlog.md`
- [ ] Docs / ADRs updated if behavior or architecture changed
- [ ] Spec moved to `specs/done/` (it becomes immutable there)

## Scorecard (fill at ship — honest numbers make the process improvable)
| Metric | Value |
|---|---|
| Spec revisions | |
| Fix rounds | |
| Review findings: real / noise / deferred | |
| Regressions introduced | |
| Bugs escaped to production | |
