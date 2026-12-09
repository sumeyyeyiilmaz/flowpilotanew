# Spec 0007 — Tarayıcıdaki talep kopyasının kaldırılması

- Status: Shipped
- Mode: lite
- Plan: `specs/plans/0007-plan.md`
- Self-critique: done

## Intent

Talepler artık sunucudan okunuyor ve sunucuya yazılıyor (spec 0005, 0006); ancak her kullanıcının
tarayıcı verisinde eski talep kopyası ve onu değiştiren eylemler duruyor. ADR 0001'e göre her modül
geçişi tarayıcıdaki kopyanın kaldırılmasıyla biter; ürün sahibi talepler için bu son adımın atılmasını
ve iki kopya döneminin kapanmasını istiyor. Başarı: tarayıcı verisinde talep kalmaz; mevcut kullanıcı
verisi geçişten önce yedeklenerek ve talepler dışındaki hiçbir kayıt değişmeden yeni şemaya taşınır;
analiz, gereksinim ve sprint kayıtları sunucudaki taleplere talep kimliğiyle bağlı kalır ve hiçbir
ekranın davranışı değişmez. Bilinçli olarak yapılmayanlar: tarayıcıdaki taleplerin sunucuya
aktarılması, tarayıcıdaki proje kopyasının kaldırılması, yetim kayıtların silinmesi, analiz ve sprint
modüllerinin sunucuya taşınması.

## Requirements

1. Tarayıcıda saklanan veri talep içermez. Talep içeren önceki şemadaki veri okunduğunda talepleri
   çıkarılarak yeni şemaya geçirilir; talepler dışındaki tüm kayıtlar içerikleri ve sıralarıyla
   birebir korunur (clarify 1, 5).
2. Geçişten önce verinin olduğu gibi bir yedeği alınır. Yedek alınamazsa (yedek sınırı dolu veya
   depolama yazılamıyor) geçiş yapılmaz; veri olduğu gibi korunur ve kullanıcıya kurtarma bildirimi
   gösterilir. Mevcut hiçbir yedek silinmez veya üzerine yazılmaz (BR-9; clarify 3).
3. Geçiş bellekte yapılır; yeni şemadaki veri depoya kullanıcının bir sonraki değişikliğinde yazılır
   (clarify 3).
4. Daha eski şemadaki (v1) veri aynı kurallarla, tek bir geçiş öncesi yedekle güncel şemaya taşınır;
   ara adımların her birinde kayıpsızlık korunur (clarify 4).
5. Geçiş başarısız olursa veya veri doğrulanamazsa bugünkü davranış sürer: ham veri silinmez,
   yedeklenir ve uygulama kurtarma moduna geçer (clarify 5).
6. Yalnızca tarayıcıda bulunan (sunucuda karşılığı olmayan) talepler sunucuya aktarılmaz; geçiş
   öncesi yedekte kalır. Onlara bağlı analiz, gereksinim, hata ve iş kayıtları silinmez; ekranlarda
   bugünkü (spec 0006) yetim davranışıyla görünür (clarify 2).
7. Tarayıcı verisinde talep oluşturma, düzenleme ve durum değiştirme yolu kalmaz; talepler yalnızca
   Talepler ekranından sunucuya yazılır (spec 0005).
8. "Demo verisini sıfırla" ile gelen başlangıç verisi talep içermez; başlangıç verisindeki analiz,
   gereksinim ve iş kayıtlarının bağlandığı her talep kimliği sunucunun başlangıç taleplerinde
   bulunur (clarify 6).
9. Aynı içerik için ikinci geçiş öncesi yedek alınmaz; önceki şemada yeniden yazılmış veri (ör. eski
   sürümle açık kalmış başka bir sekme) bir sonraki okumada yeniden geçirilir (clarify 7).
10. Talepler, Projeler, Analiz, Sprint planlama, Pano ve diğer ekranların davranışı değişmez.

## User experience

- **Flow:** Kullanıcı uygulamayı her zamanki gibi açar; geçiş arka planda, bildirim göstermeden olur.
  Geçiş yapılamazsa bugünkü kurtarma bildirimi ve yedek listesi görünür; kullanıcı yedeği indirebilir
  veya demo verisini açıkça sıfırlayabilir.
- **States:**
  - Geçiş başarılı: ekranlar bugünkü gibi; ayrı bir bildirim yok.
  - Geçiş yapılamadı (yedek alınamadı): kurtarma bildirimi verinin hangi eski şemada (v1 veya v2)
    olduğunu, yedek alınamadığı için geçiş yapılmadığını ve verinin korunduğunu söyler.
  - Veri okunamadı / geçiş başarısız: bugünkü kurtarma modu.
  - Yedek listesi: geçiş öncesi yedek "şema geçişi öncesi" olarak işaretlidir; indirilen dosyanın
    adı yedeğin hangi şemadan alındığını gösterir.
  - Yetkisiz durum yok (kimlik doğrulama yok — ADR 0001, madde 5).
- **Design reference:** none — the flow above is the design. Mevcut kurtarma bildirimi ve yedek
  listesi kullanılır.
- **Accessibility:** kurtarma bildirimi ve yedek listesi bugünkü erişilebilirlik davranışını korur
  (duyurulur, klavyeyle kullanılır); yeni etkileşim eklenmez.

## Constraints & out of scope

- Sensitive area: Veri saklama ve şema geçişi (`docs/domain.md`).
- Spec zinciri (kullanıcı kararı, 2026-12-08): 0005 Talepler ekranı → 0006 talebe bakan ekranlar →
  **0007 tarayıcıdaki talep kopyasının kaldırılması (bu spec)**. Üçü üst üste dallarda ilerler ve tek
  PR ile birlikte merge edilir.
- Yedek sınırı (3), yedek anahtar adları ve ana veri anahtarı değişmez; geçiş öncesi yedek bu sınıra
  dahildir (bugünkü kural).
- Geçiş kullanıcıya ayrıca duyurulmaz (bugünkü v1 → v2 geçişi gibi).
- Uygulama içinde yedekten geri yükleme yoktur (bugün de yok); yedekler indirilebilir dosyalardır.
- Split: önerilmedi — tek yetenek (veri geçişi), ölçütler aynı geçişin yollarıdır (G5).
- Self-critique G1–G5 işlendi; spec onayı: Sümeyye Yılmaz, 2026-12-09.
- Kapsam dışı: tarayıcıdaki taleplerin sunucuya aktarılması, tarayıcıdaki proje kopyasının
  kaldırılması, yetim kayıtları silme veya taşıma, sekmeler arası eşitleme veya kilit, analiz /
  gereksinim / hata / iş öğesinin sunucuya taşınması, görsel değişiklik.

## Acceptance criteria

- [x] AC-1 — Talep içeren geçerli v2 veri okunduğunda uygulama güncel şemadaki veriyle açılır: veride
  talep yoktur; projeler, analizler, gereksinimler, test senaryoları, test koşuları, hatalar, ekip
  üyeleri, işler, sprintler ve günlük scrum kayıtları içerik ve sırayla birebir aynıdır.
- [x] AC-2 — AC-1'deki geçişten önce verinin değiştirilmemiş hali tek bir yedeğe yazılır; yedek
  listesinde "şema geçişi öncesi" olarak görünür ve indirilen dosyanın adı v2'den alındığını gösterir;
  v1 → v2 döneminden kalan geçiş öncesi yedekler de "şema geçişi öncesi" olarak görünmeye ve indirilen
  dosya adlarında v1'i göstermeye devam eder (G3).
  Ana veri, kullanıcı bir değişiklik yapana kadar depoda olduğu gibi kalır; ilk değişiklikten sonra
  depodaki veri güncel şemadadır ve talep içermez.
- [x] AC-3 — Yedek sınırı doluyken (3 yedek) veya yedek yazılamazken talep içeren v2 veri okunursa
  geçiş yapılmaz: ana veri ve mevcut yedekler değişmez, kurtarma bildirimi verinin v2 şemasında
  olduğunu, yedek alınamadığı için geçiş yapılmadığını ve verinin korunduğunu söyler.
- [x] AC-4 — Geçerli v1 veri okunduğunda tek bir geçiş öncesi yedekle (indirilen dosya adı v1'i
  gösterir) güncel şemaya taşınır: talep yoktur, v1'deki diğer kayıtlar birebir aynıdır; Agile
  başlangıç verisi kuralı bugünküyle aynıdır.
- [x] AC-5 — Doğrulanamayan v1 veya v2 veri ya da kayıpsızlık denetimini geçemeyen bir geçiş bugünkü
  kurtarma moduna düşer: ham veri silinmez, üzerine yazılmaz ve yedeklenir. Uygulamanın tanımadığı daha
  yeni bir şemadaki veri de bugünkü gibi "desteklenmeyen şema sürümü" kurtarma moduna düşer (G2).
- [x] AC-6 — Güncel şemadaki veri geçiş ve yedek olmadan okunur; ikinci açılışta yeni yedek alınmaz.
  Aynı v2 içerik yeniden okunursa (ör. başka sekme v2 yazdıysa) yeniden geçirilir ama aynı içerik için
  ikinci yedek alınmaz ("aynı içerik": saklanan metin karakteri karakterine aynı — bugünkü yedek
  kuralı; G4). Güncel şemadaki veride talep alanı bulunursa görmezden gelinir, kurtarma moduna
  düşülmez ve bir sonraki yazımda depodan çıkar (G1).
- [x] AC-7 — Sunucuda karşılığı olmayan bir tarayıcı talebine bağlı analiz, gereksinim, hata ve iş
  kayıtları geçişten sonra silinmeden durur; Analiz ekranı bu talep için "Talep bulunamadı" gösterir,
  Projeler sayıları onları saymaz (spec 0006 davranışı); talebin kendisi geçiş öncesi yedekte bulunur.
- [x] AC-8 — "Demo verisini sıfırla" sonrası veri talep içermez; başlangıç verisindeki her talep
  bağlantısı sunucunun başlangıç taleplerinde bulunan bir kimliğe işaret eder (biri değişip diğeri
  değişmezse kırmızı olan otomatik denetim); sıfırlamadan sonra Projeler, Analiz ve Sprint ekranları
  sunucunun başlangıç talepleriyle bugünkü sayıları ve bağlantıları gösterir.
- [x] AC-9 — Uygulamada tarayıcı verisine talep yazan hiçbir yol kalmaz; Talepler ekranı spec 0005'in
  kabul ölçütlerini karşılamaya devam eder.
- [x] AC-10 — Talepler, Projeler, Analiz, Sprint planlama, Pano, Genel Bakış ve diğer ekranlar mevcut
  testleriyle yeşildir ve canlı gezintide bugünkü gibi davranır; tarayıcıda yalnızca bugünkü ana veri
  ve yedek anahtarları bulunur.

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
| Fix rounds | 1 (yalnızca test ve belge) |
| Review findings: real / noise / deferred | review 2 / 0 / 0 (L-1, I-1); VERIFY 0 / 2 / 5 (F-6, F-7 / F-1…F-5 → B-15) |
| Regressions introduced | 0 |
| Bugs escaped to production | 0 (merge öncesi) |
