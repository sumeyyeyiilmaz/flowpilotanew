# Spec 0003 — Projeler ekranlarını backend'e bağlama (liste ve detay)

- Status: In progress
- Mode: lite
- Plan: `specs/plans/0003-plan.md`
- Self-critique: done

## Intent

Ürün sahibi, ADR 0001'deki aşamalı geçişin ilk adımı olarak Projeler ekranlarının proje
bilgilerini tarayıcıdaki demo verisinden değil, backend'den (sunucudaki yetkili kaynaktan)
okumasını istiyor. Başarı: Projeler listesi ve proje detayı, proje kaydını (kod, ad, açıklama,
sorumlu, durum, tarihler) sunucudan gösterir; sunucudaki bir değişiklik sayfa yeniden açılınca
görünür; sunucu yokken kullanıcı yanıltıcı veri değil, açık bir hata ve "Tekrar dene" görür;
bilinmeyen proje adresi sunucudaki veriye göre gerçek "bulunamadı" sonucu verir. Bilinçli olarak
yapılmayanlar: diğer ekranların (Genel Bakış, Talepler, Agile, talep formu) proje verisini
sunucudan okuması, talep/analiz/gereksinim/hata sayılarının sunucuya taşınması, proje oluşturma
veya düzenleme, tarayıcıdaki demo verisinin yapısında değişiklik.

## Requirements

1. Projeler listesi, sunucudaki tüm projeleri sunucunun verdiği sırayla gösterir; her projenin
   kod, ad, açıklama, sorumlu, durum ve hedef tarihi sunucudaki değerdir.
2. Proje detayı, projenin kayıt bilgilerini (kod, ad, açıklama, sorumlu, durum, tarihler)
   sunucudan gösterir; sayfa başlığı sunucudaki proje adıdır.
3. Proje kartlarındaki ve detaydaki talep / analiz / gereksinim / açık hata sayıları ile detaydaki
   talep listesi ve filtresi, bugünkü gibi tarayıcıdaki demo verisinden hesaplanır (o modüller
   kendi spec'leriyle geçer).
4. Her sayfa açılışı sunucudaki güncel veriyi gösterir; önceki bir açılıştan kalan eski proje
   bilgisi gösterilmez.
5. Sunucuya ulaşılamadığında veya sunucu hata döndürdüğünde ekran bir hata durumu ve
   "Tekrar dene" eylemi gösterir; tarayıcıdaki proje verisine sessizce geri dönülmez.
6. Sunucu hiç proje döndürmezse liste bir boş durum gösterir.
7. Sunucuda bulunmayan bir proje adresi "bulunamadı" sonucunu verir — doğrudan açmada gerçek
   HTTP 404 ile. Bilinen-kimlik kararı tarayıcıdaki başlangıç verisine değil sunucudaki veriye
   dayanır. Sunucuya ulaşılamıyorsa adres "bulunamadı" sayılmaz, hata durumu gösterilir.
8. Sunucuda olup tarayıcı demo verisinde olmayan bir proje de detayda gösterilir; ona ait
   sayılar sıfır, talep listesi boştur.
9. Projeler dışındaki ekranlar sunucu kapalıyken de bugünkü gibi çalışır.

## User experience

- **Flow:** Kenar çubuğu → Projeler → liste yüklenir → bir karta tıklanır → proje detayı yüklenir
  → "Projeler" bağlantısıyla geri dönülür. Akış ve yerleşim bugünküyle aynıdır; yalnızca durumlar
  eklenir.
- **States:**
  - Liste: yükleniyor (kart iskeleti) · başarılı (kartlar) · boş ("Henüz proje yok") · hata
    ("Projeler yüklenemedi" + "Tekrar dene").
  - Detay: yükleniyor (bugünkü iskelet) · başarılı · bulunamadı (standart 404 sayfası) · hata
    ("Proje yüklenemedi" + "Tekrar dene" + "Projeler"e dönüş bağlantısı).
  - Yetkisiz durum yok (kimlik doğrulama yok — ADR 0001, madde 5).
- **Design reference:** none — the flow above is the design. Yeni durumlar mevcut kart, iskelet ve
  düğme bileşenleriyle, bugünkü görsel dilde gösterilir.
- **Accessibility:** yükleniyor alanı `aria-busy` ve açıklayıcı etiket taşır; hata mesajı ekran
  okuyucuya duyurulur (alert), boş durum durum mesajı olarak okunur; "Tekrar dene" klavyeyle
  odaklanır ve Enter/Space ile çalışır; kontrast mevcut tema token'larıyla aynıdır.

## Constraints & out of scope

- API yalnızca yerel/geliştirme ortamında, kimlik doğrulamasız çalışır (ADR 0001, madde 5);
  API'nin adresi yapılandırılabilir, repoda gizli bilgi yoktur (`docs/security.md`).
- Backend'in sözleşmesi (spec 0002: liste, tek proje, 404 ProblemDetails) değişmez; yeni uç nokta
  veya veri yazan işlem eklenmez.
- Hassas alanlara dokunulmaz: tarayıcı veri saklama / şema geçişi (`storage.ts`, `migrations.ts`,
  `validation.ts`, yedek/kurtarma) ve veritabanı şeması/migration'lar değişmez. Demo verisindeki
  projeler yerinde kalır (diğer ekranlar onları kullanır).
- Spec numarası: kurala göre 0003 (en yüksek + 1). ADR 0002, `docs/architecture.md` ve
  `specs/backlog.md` (B-6) "spec 0003"ü konteyner işi için anıyordu; konteyner spec'i açıldığında
  sıradaki numarayı alır. `docs/architecture.md` ve backlog'daki ileriye dönük anma "konteyner
  spec'i" olarak düzeltilir; kabul edilmiş ADR 0002 metni değişmez.
- Kapsam dışı: Genel Bakış, Talepler, talep formu proje seçimi ve Agile ekranlarının proje
  verisini sunucudan okuması; sayıların/istatistiklerin sunucuya taşınması; proje oluşturma,
  düzenleme, sayfalama, filtreleme; çevrimdışı önbellek; backend/frontend'in konteynerde
  çalışması; tarayıcıdaki demo projelerinin kaldırılması.
- Split: proposed 0003a (liste) ve 0003b (detay); kept as one — Sümeyye Yılmaz, 2026-12-03, tek
  kullanıcı yeteneği (proje kaydını sunucudan okumak), iki ekran aynı altyapıyı paylaşıyor
  (11 kabul kriteri).
- Spec onayı: Sümeyye Yılmaz, 2026-12-03 — açık kararlar ve self-critique açıkları (G1–G4)
  önerildiği gibi kabul edildi.

## Acceptance criteria

- [ ] AC-1 — API çalışırken Projeler sayfası API'nin döndürdüğü tüm projeleri koda göre artan
  sırada gösterir; her kartta kod, ad, açıklama, sorumlu, durum rozeti ve hedef tarih API'deki
  değerle aynıdır.
- [ ] AC-2 — Veritabanında bir projenin adı ve durumu değiştirildikten sonra liste ve detay sayfası
  yeniden açıldığında yeni değerler görünür; tarayıcıdaki demo verisindeki proje değişmeden kalır.
- [ ] AC-3 — Kartlardaki talep / analiz / gereksinim / açık hata sayıları, detaydaki dört sayı
  kartı, talep listesi ve Tümü / Yeni İş / Değişiklik filtresi, aynı tarayıcı verisiyle bu
  değişiklikten önceki değerlerin aynısını gösterir.
- [ ] AC-4 — API boş liste döndürdüğünde Projeler sayfası "Henüz proje yok" boş durumunu durum
  mesajı olarak gösterir; hata mesajı göstermez.
- [ ] AC-5 — API'ye ulaşılamazken, API başarısız bir durum kodu (2xx dışı) döndürürken, yanıt
  bozuk/beklenen biçimde değilken veya API 10 saniye içinde yanıt vermezken Projeler sayfası
  "Projeler yüklenemedi" hata durumunu (ekran okuyucuya duyurulan) ve "Tekrar dene" düğmesini
  gösterir; sayfa çökmez ve tarayıcıdaki proje verisi gösterilmez. API yeniden erişilebilir
  olunca "Tekrar dene" (fare veya klavye) sayfa yenilenmeden listeyi yükler.
- [ ] AC-6 — API yanıtı gelene kadar liste ve detay, `aria-busy="true"` ve açıklayıcı etiket
  taşıyan yükleniyor iskeletini gösterir.
- [ ] AC-7 — Var olan bir projenin detay adresi doğrudan açıldığında ve listeden tıklanarak
  gelindiğinde proje bilgileri API'deki değerlerle gösterilir; tarayıcı sekmesinin başlığı
  API'deki proje adını içerir.
- [ ] AC-8 — API'de bulunmayan bir kimlikle detay adresi doğrudan açıldığında HTTP 404 ve standart
  404 sayfası döner; uygulama içi gezinmede de 404 sayfası gösterilir. Bozuk yüzde kodlamalı
  kimlik 500 değil 404 verir (BUG-001 korunur). Bilinen-kimlik kararı API verisine dayanır: API'ye
  eklenmiş, tarayıcı başlangıç verisinde olmayan bir kimlik 404 vermez.
- [ ] AC-9 — Detay adresi açılırken API'ye ulaşılamıyorsa, API 404 dışında başarısız bir durum
  kodu döndürüyorsa, yanıt bozuksa veya API 10 saniye içinde yanıt vermiyorsa 404 sayfası değil,
  "Proje yüklenemedi" hata durumu, "Tekrar dene" düğmesi ve "Projeler" bağlantısı gösterilir;
  sayfa çökmez, HTTP durum kodu 404 değildir ve sekme başlığı "Proje bulunamadı" değil genel
  "Proje" başlığıdır.
- [ ] AC-10 — API'de olup tarayıcı demo verisinde olmayan bir projenin detayı proje bilgilerini
  gösterir; dört sayı kartı 0'dır ve talep listesi boş durumdadır; "Proje demo verisinde
  bulunamadı" mesajı gösterilmez.
- [ ] AC-11 — API kapalıyken Genel Bakış, Talepler, Analiz, Sprint planlama, Pano ve Metrikler
  ekranları bugünkü gibi açılır ve tarayıcı verisiyle çalışır.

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
