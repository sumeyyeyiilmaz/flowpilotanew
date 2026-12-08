# Spec 0006 — Talebe bakan ekranların sunucudan okuması

- Status: Shipped
- Mode: lite
- Plan: `specs/plans/0006-plan.md`
- Self-critique: done

## Intent

Ürün sahibi, Talepler ekranından sonra talebe bakan diğer ekranların da (Projeler, Analiz, Sprint
planlama ve Pano'daki iş formu) talepleri sunucudan okumasını istiyor; böylece bir talep sunucuda
oluşturulduğunda veya değiştirildiğinde her ekran aynı talebi görür (ADR 0001 aşamalı geçiş, spec
0005'in ardından). Başarı: Talepler ekranında oluşturulan bir talep Projeler'deki sayılarda ve proje
detayındaki listede görünür, Analiz ekranında açılıp analizi yazılabilir ve Sprint iş formunda
bağlanabilir; sunucuya ulaşılamazsa her ekran ne olduğunu söyler ve yanlış bağlantı oluşturmaz.
Analiz, gereksinim, hata ve iş öğeleri bugünkü gibi tarayıcıda kalır; onlar sunucudaki taleplere
talep kimliğiyle eşlenir. Bilinçli olarak yapılmayanlar: tarayıcıdaki talep kopyasının ve talep
eylemlerinin kaldırılması ve tarayıcı verisinin şema geçişi (spec 0007), yetim kayıtların silinmesi,
sekmeler arası eşitleme, görsel yeniden tasarım.

## Requirements

1. Projeler listesi ve proje detayı talep sayılarını (toplam, Yeni İş, Değişiklik) sunucudaki
   taleplerden; analiz, gereksinim ve açık hata sayılarını tarayıcıdaki kayıtlardan, sunucudaki
   taleplerle talep kimliği üzerinden eşleşerek gösterir. Proje detayındaki talep listesi
   sunucudandır (clarify 5).
2. Analiz ekranı bağlantıdaki talebi sunucudan okur; başlık bilgileri (kod, başlık, proje, tür,
   durum) sunucudaki değerlerdir. Sunucuda oluşturulmuş bir talep için analiz oluşturulabilir;
   önerilen bölümler sunucudaki talebin türüne göre gelir (clarify 4).
3. Sprint planlama ve Pano'daki iş formunda talep seçenekleri, seçili projenin sunucudaki
   talepleridir; gereksinim (ve ona bağlı hata) seçenekleri bu taleplere göre süzülür. İş öğesi,
   analizi ve gereksinimi aynı projede olmalıdır kuralı (BR-2) sunucudaki talebin projesiyle
   denetlenir (clarify 7).
4. Sunucuda bulunmayan bir talebe bağlı tarayıcı kaydı (yetim) silinmez: Analiz ekranında
   "Talep bulunamadı" gösterilir, proje sayılarına girmez (clarify 2).
5. Sunucuya ulaşılamadığında: Projeler bugünkü hata durumunu gösterir; Analiz "Talep yüklenemedi"
   ve "Tekrar dene" gösterir; Sprint planlama ve Pano çalışmaya devam eder, ancak iş formunda talebe
   bağlı bağlantı alanları devre dışıdır ve "Talepler yüklenemedi" der; bu durumda yeni talep
   bağlantısı kurulamaz (clarify 3, 7).
6. Her ekran açılışında talepler sunucudan yeniden okunur; başka sekmedeki değişiklik o sekme
   yeniden açılınca görünür (clarify 6).
7. Talepler ekranı (spec 0005) ve talebe bakmayan ekranlar değişmez; tarayıcı verisine yazılan
   biçim değişmez.

## User experience

- **Flow:** (a) Kenar çubuğu → Projeler → kartlarda sayılar → bir proje → detayda sayılar ve talep
  listesi. (b) Talepler → bir talebin "Analizleri aç" bağlantısı → Analiz çalışma alanı → "Yeni
  analiz" → önerilen bölümlerle analiz. (c) Sprintler → planlama veya Pano → iş öğesi oluştur /
  düzenle → Talep, Analiz, Gereksinim, Hata seçimi → Kaydet. Akış ve yerleşim bugünküyle aynıdır;
  yalnızca veri kaynağı ve durumlar değişir.
- **States:**
  - Projeler listesi ve detay: yükleniyor (bugünkü iskelet) · başarılı · hata (bugünkü "Projeler
    yüklenemedi" / "Proje yüklenemedi" + "Tekrar dene"; talepler okunamadığında da aynı) · talepsiz
    proje (sayılar 0, detayda bugünkü boş talep mesajı).
  - Analiz: yükleniyor (iskelet, `aria-busy`) · başarılı · talep bulunamadı ("Talep bulunamadı",
    "Bağlantıdaki talep sunucuda yok. Silinmiş ya da bağlantı hatalı olabilir." + "Taleplere dön")
    · hata ("Talep yüklenemedi" + "Tekrar dene"; ekran okuyucuya duyurulur).
  - İş formu: başarılı (sunucu talepleri) · talepler okunamadı (Talep, Analiz, Gereksinim ve Hata
    alanları devre dışı, "Talepler yüklenemedi" açıklamasıyla; diğer alanlar ve Kaydet çalışır).
  - Yetkisiz durum yok (kimlik doğrulama yok — ADR 0001, madde 5).
- **Design reference:** none — the flow above is the design. Yeni durumlar mevcut iskelet, uyarı ve
  form bileşenleriyle gösterilir (spec 0003, 0005 kalıbı).
- **Accessibility:** yükleniyor alanı `aria-busy` ve açıklayıcı etiket taşır; yükleme hatası
  alert ile duyurulur; devre dışı alanın açıklaması `aria-describedby` ile alana bağlanır;
  "Tekrar dene" klavyeyle çalışır; kontrast mevcut tema token'larıyla aynıdır.

## Constraints & out of scope

- Spec zinciri (kullanıcı kararı, 2026-12-08): 0005 Talepler ekranı → **0006 talebe bakan
  ekranlar (bu spec)** → 0007 tarayıcıdaki talep kopyasının ve talep eylemlerinin kaldırılması +
  tarayıcı verisinin şema geçişi (hassas alan "Veri saklama ve şema geçişi"). Üçü üst üste dallarda
  ilerler ve tek PR ile birlikte merge edilir; main'de ekranların farklı talep kaynakları gösterdiği
  bir ara durum olmaz.
- Tarayıcıdaki talep kopyası bu spec'te yerinde kalır ama hiçbir ekran ondan talep okumaz;
  kaldırılması 0007'dedir. Tarayıcı verisinin saklanan biçimi değişmez.
- Seed talepleri sunucuda ve tarayıcıda aynı kimliklerle bulunur (0004 seed); seed analiz,
  gereksinim, hata ve iş öğesi bağlantıları bu yüzden aynı kalır.
- Genel Bakış (statik veri), Gereksinimler ve İzlenebilirlik (yer tutucu), Hata ve Test yönetimi
  (yer tutucu) ve Sprint metrikleri talebe bakmaz; değişmez.
- Sunucu yalnızca yerel/geliştirme ortamında, kimlik doğrulamasız çalışır (ADR 0001, madde 5);
  zaman aşımı ve hata kalıbı spec 0003/0005 ile aynıdır (10 saniye).
- B-13 bu spec'te kapanır (aynı API yardımcılarına dokunulur).
- Split: kullanıcı kararıyla tek spec (üç ekran aynı geçişin okuma tarafı; 0007 ayrı; G5).
- Talepler okunamadığında Projeler'de yarım sayı gösterilmez, sayfa hata durumuna geçer (G4).
  İş formunda Talep, Analiz, Gereksinim ve Hata alanlarının dördü de talebin projesine bağlı
  olduğu için devre dışı kalır (G3).
- Self-critique G1–G5 işlendi; spec onayı: Sümeyye Yılmaz, 2026-12-08.
- Kapsam dışı: yetim kayıtları silme veya taşıma, sekmeler arası eşitleme, analiz/gereksinim/hata/
  iş öğesinin sunucuya taşınması, talep düzenleme veya oluşturmanın başka ekranlara eklenmesi,
  görsel yeniden tasarım.

## Acceptance criteria

- [x] AC-1 — Projeler listesinde her kartın talep, Yeni İş ve Değişiklik sayıları sunucudaki o
  projeye ait taleplerin sayılarıdır; sunucuda yeni oluşturulan bir talep sayfa yeniden açılınca
  sayıya eklenir, yalnızca tarayıcı verisinde bulunan bir talep sayılmaz.
- [x] AC-2 — Analiz, gereksinim ve açık hata sayıları (liste ve detay) tarayıcıdaki kayıtlardan,
  yalnızca sunucuda bulunan talepler üzerinden hesaplanır; aynı tarayıcı verisiyle seed projelerinin
  sayıları bu değişiklikten önceki değerlerle aynıdır; sunucuda bulunmayan bir talebe bağlı analiz
  sayılmaz.
- [x] AC-3 — Proje detayındaki talep listesi sunucudaki o projenin taleplerini bugünkü sırayla
  gösterir; talebi olmayan projede bugünkü boş mesaj görünür.
- [x] AC-4 — Projeler listesi veya proje detayı açılırken talepler sunucudan okunamazsa (erişilemez,
  2xx dışı, bozuk yanıt, 10 sn zaman aşımı) bugünkü "Projeler yüklenemedi" / "Proje yüklenemedi"
  hata durumu ve "Tekrar dene" gösterilir; tarayıcıdaki talepler gösterilmez.
- [x] AC-5 — Analiz ekranı bağlantıdaki talebi sunucudan okur; kod, başlık, proje adı, tür ve durum
  sunucudaki değerlerdir; veritabanında başlık değiştirilip ekran yeniden açılınca yeni başlık
  görünür. Seed taleplerinde analiz listesi, seçim ve gereksinimler bugünkü gibidir. Yanıt
  gelene kadar `aria-busy` ve etiketli iskelet görünür.
- [x] AC-6 — Sunucuda oluşturulmuş (tarayıcı verisinde olmayan) bir talep Analiz ekranında açılır;
  "Yeni analiz" bu talebin türüne göre önerilen bölümlerle analiz oluşturur, analiz listede görünür
  ve sayfa yeniden açıldığında kalır; bu talebin Talepler ekranındaki analiz sayısı 1 olur.
- [x] AC-7 — Bağlantıdaki talep sunucuda yoksa (veya bağlantıda talep yoksa) "Talep bulunamadı",
  "Bağlantıdaki talep sunucuda yok. Silinmiş ya da bağlantı hatalı olabilir." ve "Taleplere dön"
  gösterilir; o talebe bağlı tarayıcı kayıtları silinmez.
- [x] AC-8 — Analiz ekranı talebi okurken sunucuya ulaşılamazsa, sunucu 2xx/404 dışı bir yanıt
  veya bozuk yanıt verirse ya da 10 sn içinde yanıt vermezse "Talep yüklenemedi" (alert) ve
  "Tekrar dene" gösterilir; sunucu yeniden erişilebilir olduğunda "Tekrar dene" ekranı yükler.
- [x] AC-9 — İş formunda Talep seçenekleri seçili projenin sunucudaki talepleridir (sunucuda
  oluşturulmuş talep dahil, başka projenin talebi hariç); gereksinim ve hata seçenekleri bu
  taleplere göre süzülür; sunucuda oluşturulmuş bir talebe bağlı iş öğesi kaydedilir ve Pano'da
  görünür. Başka projenin talebine, analizine veya gereksinimine bağlama BR-2 ile reddedilir.
  Sunucuda bulunmayan bir talebe bağlı mevcut iş öğesi düzenlenirken bu bağlantı formda "Talep
  bulunamadı" olarak görünür, değiştirilmezse korunur ve kayıt reddedilmez; sunucuda bulunmayan bir
  talep yeni bağlantı olarak seçilemez (G1).
- [x] AC-10 — Sprint planlama veya Pano açılırken talepler okunamazsa ekran çalışır, iş öğeleri
  görünür ve bağlantısız iş öğesi oluşturulup düzenlenebilir; iş formunda Talep, Analiz, Gereksinim
  ve Hata alanları devre dışıdır ve `aria-describedby` ile bağlı "Talepler yüklenemedi" açıklaması
  görünür; bu durumda hiçbir yeni talep bağlantısı kaydedilmez. Bağlantıları olan bir iş öğesi bu
  durumda düzenlenip kaydedilirse mevcut bağlantıları değişmeden korunur (G2).
- [x] AC-11 — Talepler ekranı (spec 0005 AC'leri) ve talebe bakmayan ekranlar mevcut testleriyle
  yeşil kalır; ekranlar arasında gezinmek tarayıcı verisini değiştirmez (iş öğesi/analiz kaydı
  dışında). B-13: geçerli gövdeli 5xx yanıtın hata sayıldığı testle korunur.

## Definition of Done
- [x] Every acceptance criterion mapped to proof (test or reproducible observation)
- [x] `scripts/check` green
- [x] Independent review done; real findings fixed, noise rejected with written rationale, deferred ones in `specs/backlog.md`
- [x] Docs / ADRs updated if behavior or architecture changed
- [x] Spec moved to `specs/done/` (it becomes immutable there)

## Scorecard (fill at ship — honest numbers make the process improvable)
| Metric | Value |
|---|---|
| Spec revisions | 1 (self-critique G1–G5, onaydan önce) |
| Fix rounds | 2 |
| Review findings: real / noise / deferred | review 4 / 2 / 0 (M-1, L-1, L-2, L-3 / I-1, I-2); VERIFY 0 / 3 / 1 (F-4 → B-14) |
| Regressions introduced | 1 (L-3, fix-1'in getirdiği; review 2. turda yakalandı, fix-2'de düzeldi) |
| Bugs escaped to production | 0 (merge öncesi) |
