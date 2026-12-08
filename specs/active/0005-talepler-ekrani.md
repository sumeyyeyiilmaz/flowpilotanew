# Spec 0005 — Talepler ekranını sunucuya bağlama

- Status: In progress
- Mode: lite
- Plan: `specs/plans/0005-plan.md`
- Self-critique: done

## Intent

Ürün sahibi, Talepler ekranında görülen, oluşturulan ve düzenlenen taleplerin tarayıcıdan değil
sunucudan gelmesini istiyor; böylece taleplerin tek ve kalıcı kaynağı sunucu olur (ADR 0001
aşamalı geçiş, spec 0004'ün ardından). Başarı: kullanıcı Talepler ekranını açtığında sunucudaki
talepleri bugünkü görünüm, filtre ve aramayla görür; oluşturduğu veya düzenlediği talep sunucuya
kaydedilir, sayfa yenilenince ya da başka bir tarayıcıdan açılınca da görünür; sunucuya
ulaşılamazsa veya kayıt reddedilirse ne olduğunu anlar ve girdiği bilgiyi kaybetmez. Bilinçli
olarak yapılmayanlar: talebe bakan diğer ekranlar ve tarayıcıdaki talep kopyasının kaldırılması
(spec 0006), talep silme, tarayıcıda oluşturulmuş taleplerin sunucuya aktarılması, görsel yeniden
tasarım.

## Requirements

1. Talepler ekranı talepleri ve proje seçeneklerini (filtre ve form) sunucudan gösterir; tarayıcı
   demo verisindeki talep ve projelere bakmaz, onlara sessizce geri dönmez (clarify 1–2).
2. Her açılış sunucudaki güncel veriyi gösterir; önceki bir açılıştan kalan eski talep gösterilmez.
3. Sıralama, tür sekmeleri ve sayıları, proje ve durum filtreleri, arama ve "x / y talep
   gösteriliyor" bilgisi bugünkü davranışla aynıdır; yalnızca veri kaynağı değişir.
4. Sunucuya ulaşılamadığında veya sunucu hata verdiğinde ekran bir hata durumu ve "Tekrar dene"
   eylemi gösterir (clarify 3, spec 0003 ile aynı kalıp). Sunucu hiç talep döndürmezse bugünkü boş
   durum gösterilir.
5. Yeni talep oluşturma ve var olan talebi düzenleme sunucuya kaydedilir. Kod, kimlik ve zamanları
   sunucu belirler; ekran kayıttan sonra listeyi sunucudan yeniden okur, bugünkü "oluşturuldu /
   güncellendi" bildirimini ve satır vurgusunu gösterir (clarify 5).
6. Kayıt reddedilir veya başarısız olursa form açık kalır ve girilen değerler korunur. Sunucunun
   alan hataları ilgili alanın altında, diğer hatalar formun üstünde genel bir uyarı olarak
   gösterilir. Kayıt sürerken kaydetme ikinci kez tetiklenemez (clarify 4).
7. Listedeki analiz sayısı ve analiz bağlantısı bugünkü gibi tarayıcıdaki analizlerden, talep
   kimliğiyle eşleşerek gösterilir (clarify 6).
8. Talepler dışındaki ekranlar bu spec'te değişmez ve bugünkü gibi tarayıcı verisiyle çalışır.

## User experience

- **Flow:** Kenar çubuğu → Talepler → liste yüklenir → (isteğe bağlı) filtre/arama → "Yeni talep"
  veya bir talebe tıklama → form → Kaydet → form kapanır, bildirim görünür, liste sunucudan
  yenilenir ve kaydedilen satır vurgulanır. Akış ve yerleşim bugünküyle aynıdır; yalnızca durumlar
  eklenir.
- **States:**
  - Liste: yükleniyor (iskelet) · başarılı (satırlar) · boş ("Henüz talep yok. İlk talebi
    oluşturun." + "Yeni talep") · filtreyle boş (bugünkü mesaj + "Filtreleri temizle") · hata
    ("Talepler yüklenemedi" + "Tekrar dene").
  - Form: düzenleniyor · kaydediliyor (Kaydet düğmesi devre dışı, "Kaydediliyor…"; İptal, Esc ve
    dışarı tıklama da devre dışı) · istemci
    doğrulama hatası (bugünkü gibi) · sunucu alan hatası (ilgili alanın altında) · kayıt hatası
    (formun üstünde "Talep kaydedilemedi. Lütfen tekrar deneyin.") · başarılı (form kapanır).
  - Yetkisiz durum yok (kimlik doğrulama yok — ADR 0001, madde 5).
- **Design reference:** none — the flow above is the design. Yeni durumlar mevcut iskelet, uyarı,
  düğme ve form bileşenleriyle, bugünkü görsel dilde gösterilir (spec 0003 Projeler durumlarıyla
  aynı).
- **Accessibility:** yükleniyor alanı `aria-busy` ve açıklayıcı etiket taşır; yükleme ve kayıt
  hataları ekran okuyucuya duyurulur (alert); sunucu alan hatası alanla ilişkilendirilir
  (`aria-invalid`, `aria-describedby`) ve ilk hatalı alana odak gider; "Tekrar dene" ve Kaydet
  klavyeyle çalışır; kontrast mevcut tema token'larıyla aynıdır.

## Constraints & out of scope

- Spec zinciri (spec 0004 clarify 1–2): 0004 backend (shipped) → **0005 Talepler ekranı (bu spec)**
  → 0006 talebe bakan diğer ekranlar + tarayıcıdaki talep kopyasının kaldırılması. 0005 ve 0006
  üst üste dallarda ilerler ve birlikte merge edilir; main'de ekranların farklı talep kaynakları
  gösterdiği bir ara durum olmaz.
- Tarayıcıda daha önce oluşturulmuş talepler sunucuya aktarılmaz ve ekranda bunun için bir uyarı
  gösterilmez (clarify 2; veriler sentetik demo verisidir). Tarayıcı verisine (`localStorage`)
  bu spec'te dokunulmaz; kopyanın kaldırılması 0006'dadır.
- Sunucuda yeni oluşturulan bir talebin analiz sayısı 0 görünür; analiz ekranının sunucudaki
  talebi tanıması 0006'nın işidir (clarify 6).
- B-12 bu spec'te kapanır, sunucu davranışı değişmez: form ayrıntı alanlarını düzenlemez ve
  göndermez (clarify 7).
- Talep sahibi bugünkü gibi formda alan olarak yoktur; oluşturmada bugünkü sabit demo değeri
  gönderilir. Bitiş tarihi formda yoktur (bugünkü gibi).
- Değişiklik yapılmadan Kaydet'e basılırsa sunucuya gidilmez; form bildirimsiz kapanır (G2 —
  bugünkü "Talep güncellenemedi…" hatası kalkar, gereksiz kayıt satırı en üste taşımaz).
- Sunucunun formda karşılığı olmayan alanlar (talep sahibi, bitiş tarihi, ayrıntılar) için
  döndürdüğü hata ve düzenlenen talebin sunucuda bulunamaması genel kayıt hatası olarak gösterilir
  (G4, G5).
- Kayıt başarılı olup ardından liste sunucudan okunamazsa form kapanır, bildirim gösterilir ve
  liste AC-5'teki hata durumuna geçer (G6).
- Sıralama, filtreleme ve arama ekranda yapılır (sunucu tarafı filtreleme 0004'te kapsam dışı).
- Sunucu yalnızca yerel/geliştirme ortamında, kimlik doğrulamasız çalışır (ADR 0001, madde 5);
  zaman aşımı ve hata kalıbı spec 0003 ile aynıdır (10 saniye).
- Split: tek kullanıcı yeteneği (Talepler ekranı); okuma ve yazmayı ayırmak, sunucudan okuyup
  tarayıcıya yazan bir ara ekran üretirdi — tek spec olarak tutulması önerilir.
- Self-critique G1–G7 işlendi; spec onayı: Sümeyye Yılmaz, 2026-12-08.
- Kapsam dışı: talep silme, durum için ayrı bir eylem (durum bugünkü gibi formda değişir), bitiş
  tarihi ve ayrıntı alanlarının formda düzenlenmesi, sayfalama, eşzamanlı düzenleme çakışma
  tespiti (son yazan kazanır, 0004), çevrimdışı kullanım, görsel yeniden tasarım.

## Acceptance criteria

- [ ] AC-1 — Sunucu çalışırken Talepler ekranı sunucunun döndürdüğü tüm talepleri bugünkü sırayla
  (güncellenme zamanına göre en yeni önce) gösterir; her satırdaki kod, başlık, proje adı, tür,
  durum, öncelik ve güncelleme tarihi sunucudaki değerlerle aynıdır; "x / y talep gösteriliyor"
  sunucudaki talep sayısını verir.
- [ ] AC-2 — Veritabanında bir talebin başlığı ve durumu değiştirildikten sonra ekran yeniden
  açıldığında yeni değerler görünür; yalnızca tarayıcı verisinde bulunan bir talep ekranda
  görünmez ve tarayıcı verisi değişmeden kalır.
- [ ] AC-3 — Tür sekmeleri (Tümü / Yeni İş / Değişiklik) ve sayıları, proje filtresi, durum
  filtresi ve arama sunucu verisi üzerinde bugünkü gibi çalışır; proje filtresi ve formdaki proje
  seçenekleri sunucudaki projelerdir (sunucuda olup tarayıcı verisinde olmayan bir proje de
  seçilebilir).
- [ ] AC-4 — Sunucu boş talep listesi döndürdüğünde "Henüz talep yok. İlk talebi oluşturun." boş
  durumu ve "Yeni talep" düğmesi gösterilir; hata mesajı gösterilmez.
- [ ] AC-5 — Talepler veya projeler okunurken sunucuya ulaşılamıyorsa, sunucu 2xx dışı bir durum
  kodu döndürüyorsa, yanıt bozuk/beklenen biçimde değilse veya sunucu 10 saniye içinde yanıt
  vermiyorsa ekran "Talepler yüklenemedi" hata durumunu (ekran okuyucuya duyurulan) ve "Tekrar
  dene" düğmesini gösterir; sayfa çökmez, tarayıcıdaki talep verisi gösterilmez. Sunucu yeniden
  erişilebilir olduğunda "Tekrar dene" listeyi yükler.
- [ ] AC-6 — Sunucu yanıtı gelene kadar liste, `aria-busy="true"` ve açıklayıcı etiket taşıyan
  yükleniyor iskeletini gösterir.
- [ ] AC-7 — Geçerli bir "Yeni İş Talebi" ve geçerli bir "Mevcut Sistem Değişikliği" formdan
  oluşturulduğunda talep sunucuya kaydedilir; form kapanır, "<sunucunun verdiği kod> oluşturuldu."
  bildirimi görünür, filtreler temizlenir, liste sunucudan yenilenir ve yeni satır vurgulanır;
  sayfa yeniden açıldığında talep listededir. Tarayıcı verisine talep eklenmez.
- [ ] AC-8 — Bir talep formdan düzenlendiğinde (başlık, açıklama, proje, tür, öncelik, durum)
  değişiklik sunucuya kaydedilir; "<kod> güncellendi." bildirimi görünür, liste sunucudan yenilenir,
  talep sunucunun verdiği güncellenme zamanıyla listenin en üstüne çıkar ve vurgulanır; sayfa
  yeniden açıldığında yeni değerler görünür. Tarayıcı verisindeki talep değişmez. Düzenleme
  formunun açıklaması "Talep bilgilerini güncelleyin. Değişiklikler sunucuya kaydedilir." olur
  (G1, G7). Hiçbir alan değiştirilmeden Kaydet'e basılırsa sunucuya istek gitmez, form bildirimsiz
  kapanır ve hata gösterilmez (G2).
- [ ] AC-9 — Sunucu kaydı alan hatalarıyla reddettiğinde (ör. proje sunucuda yok) form açık
  kalır, girilen değerler korunur, her hata ilgili alanın altında sunucunun mesajıyla gösterilir
  (`aria-invalid`, `aria-describedby`) ve odak ilk hatalı alana gider; hiçbir talep oluşmaz veya
  değişmez.
- [ ] AC-10 — Kayıt sırasında sunucuya ulaşılamazsa, sunucu formdaki alanlara ait olmayan bir hata
  (ör. 404, 409, 5xx, formda bulunmayan alan için alan hatası) döndürürse veya 10 saniye içinde
  yanıt vermezse form açık kalır, değerler korunur ve formun
  üstünde "Talep kaydedilemedi. Lütfen tekrar deneyin." uyarısı (alert) gösterilir. Kayıt sürerken
  Kaydet düğmesi devre dışıdır ve "Kaydediliyor…" yazar; İptal, Esc ve dışarı tıklama formu
  kapatmaz; Kaydet'e art arda basmak tek bir talep oluşturur (G3–G5). Kayıt başarılı olup liste
  ardından okunamazsa form kapanır, bildirim gösterilir ve liste AC-5 hata durumunu gösterir (G6).
- [ ] AC-11 — Aynı tarayıcı verisiyle seed taleplerinin analiz sayıları ve analiz bağlantıları bu
  değişiklikten önceki değerlerin aynısıdır; sunucuda yeni oluşturulan bir talebin analiz sayısı
  0'dır.
- [ ] AC-12 — Talepler dışındaki ekranlar (Genel Bakış, Projeler, Analiz, Sprint planlama, Pano,
  Metrikler) bugünkü gibi açılır ve aynı tarayıcı verisiyle aynı içeriği gösterir.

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
