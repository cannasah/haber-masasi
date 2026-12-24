# El Turco 24

Yerel ve ulusal haberleri (RSS ve X hesaplarından) tek masada toplayan kişisel haber paneli.
Next.js + Postgres. GitHub'a yükleyip Vercel'de yayınlamak için hazırlandı.

**Özellikler:** Yerel / Ulusal sekmeleri (Ulusal'da kaynağın ülkesine göre ülke sekmeleri) · 14 konu alt başlığı (siyaset, iş, spor, eğlence, sağlık, bilim, teknoloji, hava durumu…) ·
**kaynak seçimi** (sadece seçtiğin kaynakların haberleri) · **favori kaynak** (haberleri listede ★ ile işaretli), favori konu ve favori şehir ·
tarihe göre gezinme · "yayınlandı" damgası (tik) ve Bekleyen/Yayında filtresi · benzer haberleri tek kartta gruplama ·
fotoğraf büyütme · anahtar kelime uyarısı · USD/EUR/BTC göstergeleri · hava durumu · gece/gündüz modu · şifreli giriş.

---

## 0. Neler var (güncel)

**Yerleşim:** solda canlı yayın alanı, ortada haber akışı, sağda paneller (Piyasalar, Dünya saatleri, Hava durumu). Üstteki ince çubukta yalnızca araç düğmeleri vardır (ortalı).

- **Canlı yayın (solda):** «Canlı yayın» düğmesiyle açılır/kapanır. 1-6 ekran, 1-3 sütun (varsayılan 4 ekran, 2 sütun yan yana). **Genişlik:** panelin sağ kenarındaki çubuğu sürükle, ya da panelin üstündeki «Genişlik» kutusuna rakam (px) yaz; klavyede çubuğa odaklanıp sağ/sol ok tuşları da çalışır. «Ekran» ve «Sütun» de rakamla girilir, «Sıfırla» varsayılana döner.
- **Ses düğmeleri videonun dışındadır:** her ekranın altında ses aç/kapat, ses çubuğu, yayını durdur (kaynak tasarrufu) ve yeni sekmede aç düğmeleri bulunur. Yayınlar sessiz başlar (tarayıcılar sesli otomatik oynatmayı engeller). Ses kontrolü YouTube yayınlarında çalışır; başka sitelerin gömme adreslerinde oynatıcının kendi düğmelerini kullan.
- **Piyasalar (sağda):** USD/TRY, EUR/TRY, gram/ons altın, ons gümüş, BIST 100, BTC.
- **Dünya saatleri (sağda):** İstanbul, New York, Londra, Berlin; her birinin tarihi ayrı yazılır.
- **Hava durumu (sağda):** Türkiye ve yurt dışı şehirler (New York, Londra, Berlin, Paris, Moskova, Dubai, Tokyo). ★ ile favori şehri seçersin.
- **Güncelleme yalnızca üst çubuktadır:** «Güncelle» düğmesi son çekme saatini gösterir; hatalı kaynak varsa «Kaynaklar» düğmesinde kırmızı sayı çıkar.
- **X sekmesi:** X kaynaklarının gönderileri haber sitelerinden ayrı, kendi sekmesinde görünür. Üst çubuktaki **X** düğmesi x.com'u telefon boyutunda ayrı bir pencerede açar (X, kendi sitesinin başka sayfaya gömülmesine izin vermediği için paneli kaldırdık).
- **Kendi konuların:** «Konu ekle» ile oluştur, bir kaynağa sabitle ya da anahtar kelime ver.
- **Kaynak adına tıkla:** o kaynağın tüm haberleri açılır.
- **Giriş:** her yeni sekme/pencerede ve tarayıcı kapanıp açılınca şifre sorulur.

### Logo ve site simgesi (favicon)
- **Giriş ekranı logosu:** `public/logo.png` (ya da `public/logo.svg`). Yoksa varsayılan işaret görünür.
- **Sekme simgesi:** `public/favicon.png` dosyasını koy (192×192 ya da 512×512 PNG, kare). İsteğe bağlı olarak `public/favicon.ico` ve iPhone ana ekranı için `public/apple-touch-icon.png` (180×180) da koyabilirsin. Kod bu adları zaten kullanıyor; dosyayı GitHub'da `public` klasörüne yüklemen yeterli. Eski simge görünmeye devam ederse sayfayı Ctrl+F5 ile yenile (tarayıcı önbelleği).

### Oturum süresi
Şifre her yeni sekmede ve tarayıcı kapandıktan sonra yeniden istenir. Ayrıca panel 30 dakika hiç kullanılmazsa (sekme açık olsa bile, bilgisayar uyursa) oturum kapanır. Süreyi Vercel'de `SESSION_IDLE_MIN` ile değiştirebilirsin (dakika).

### Canlı yayınlar nasıl eklenir
Üstte «Canlı yayın» → «Yayınlar» ile bir YouTube linki ekle:
- `youtube.com/@kanaladi` ya da `youtube.com/channel/UC…` (kanal adresi): yayın yeniden başlasa bile o kanalın **güncel** canlı yayını açılır. Tercih edilen budur.
- `watch?v=…`, `youtu.be/…`, `/live/…` (video linki): yayın bitince çalışmaz.
- Başka bir sitenin https gömme (embed) adresi de eklenebilir.
Her ekranın üstündeki listeden o ekranda hangi yayının oynayacağını seçersin. Bazı kanallar yayınını başka sitelere gömmeye izin vermez, o zaman «yeni sekmede aç» düğmesini kullan.

### Altın, gümüş, BIST 100
Yahoo Finance'in resmi olmayan, anahtarsız grafik ucundan alınır (ons altın = GC=F, ons gümüş = SI=F, BIST 100 = XU100.IS). Gram altın, ons fiyatı ve USD/TRY'den hesaplanır, Kapalıçarşı fiyatından biraz farklı olabilir. Piyasa kapalıyken son kapanış görünür. Yahoo bir gün engellerse altın için yedek (PAX Gold) devreye girer, gümüş ve BIST için «—» görünür.

### Hız notları
Panel sekmesi arka plandayken (gizliyken) kendini yenilemeyi durdurur ve sekmeye dönünce hemen yeniler. Pencereler (kaynaklar, konular, yayınlar…) yalnızca açıldığında yüklenir. Kullanmadığın yayın ekranını «durdur» ile kapatırsan o yayın ağ ve işlemci harcamaz. Bir haber kümesinde en fazla 12 kaynak ayrıntılı gösterilir, kalanı sayı olarak yazılır. Aramalar ve «Uyarılı» filtresi en yeni 3000 eşleşmeyi tarar.

## 1. Yayınlama (yaklaşık 15 dakika)

### a) GitHub
1. github.com'da yeni bir **private** depo aç (ör. `haber-masasi`).
2. Bu klasörün içindekileri (klasörün kendisini değil, içindekileri) depoya yükle. En kolayı: depo sayfasında **Add file → Upload files**, dosyaları sürükle.
   `node_modules` ve `.next` klasörleri zaten pakette yok.

### b) Vercel
1. vercel.com → **Add New → Project** → GitHub deposunu seç → **Import**. Ayarlara dokunma, **Deploy** de (ilk deneme veritabanı olmadığı için boş açılır, sorun değil).
2. Projede **Storage** sekmesi → **Create Database** → **Neon (Postgres)** → ücretsiz planı seç → projeye bağla.
   Bu işlem `DATABASE_URL` değişkenini kendiliğinden ekler. Tabloları panel ilk açılışta kendisi oluşturur.
3. **Settings → Environment Variables** bölümüne şunları ekle:

| Ad | Değer |
|---|---|
| `ADMIN_USER` | Uzun ve benzersiz bir yönetici kullanıcı adı |
| `ADMIN_PASS` | En az 16 karakterli, benzersiz ve rastgele bir parola |
| `SESSION_SECRET` | En az 32 bayt rastgele, paroladan bağımsız gizli değer |\n| `CRON_SECRET` | Uzun rastgele bir metin |

4. **Deployments → son dağıtımın yanındaki ⋯ → Redeploy**. Siteyi aç, belirlediğin yönetici bilgileriyle giriş yap.
5. Sağ üstten **Kaynaklar → Hazır kaynaklar**'a gir, istediklerini işaretle, ekle. Haberler birkaç saniyede gelir.

> Yönetici parolasını başka hiçbir yerde kullanma. `SESSION_SECRET` değerini paroladan bağımsız, kriptografik olarak rastgele üret ve kaynak koduna/sohbetlere ekleme. Bu sürümde çok kullanıcılı giriş henüz devreye alınmadığından mevcut tek-yönetici girişi çalışmaya devam eder.

---

## 2. Verinin 5 dakikada bir çekilmesi

Vercel sunucusuz çalışır, arka planda sürekli açık bir program yoktur. Bu yüzden üç katman var:

1. **Panel açıkken (otomatik):** Sayfa açıkken her dakika kontrol edilir, veri 5 dakikadan eskiyse hemen yenilenir. **Şimdi çek** düğmesi (sağ üstte ve yan sütunda) elle çeker.
2. **Panel kapalıyken (önerilen, ücretsiz):** [cron-job.org](https://cron-job.org)'da hesap aç, yeni bir cron job oluştur:
   - Adres: `https://SENIN-SITEN.vercel.app/api/cron?key=CRON_SECRET_DEGERIN`
   - Aralık: her 5 dakika
   Böylece yeni haberler, kurlar ve hava sen yokken de toplanır. Yerinde sadece 5 dakikadan eskiyse çeker, boşuna yüklenmez.
3. **Vercel Cron:** `vercel.json`'da günde bir kez çalışacak şekilde ayarlı. Vercel'in ücretsiz (Hobby) planı günde birden sık cron'a izin vermez, sık yazarsan dağıtım hata verir. Ücretli (Pro) plandaysan `vercel.json` içindeki `0 5 * * *` yerine `*/5 * * * *` yazabilirsin, o zaman 2. adıma gerek kalmaz.

### Güncelleme (kod değişince)
Her güncellemede sana yalnızca **değişen dosyaların** bulunduğu küçük bir paket (`el-turco-24-guncelleme.zip`) da veriyorum; içindeki `GUNCELLEME_NOTLARI.txt` hangi dosyanın yeni, hangisinin üstüne yazılacağını söyler. Dosyaları GitHub'daki depoya aynı adlarla yükleyip değiştir (**Add file → Upload files**), Vercel kendiliğinden yeniden yayınlar. Veritabanı kendini günceller:
eski sürümdeki «Dünya» kaynakları Ulusal'a taşınır ve ülkeleri atanır, kaynaklarının hiçbiri silinmez.

## 3. Haber sınırı ve haftalık silme

- `MAX_ITEMS` (varsayılan **8000**): bu sayıyı aşınca en eski haberler silinir. **Yayınlandı işaretli haberler silinmez.**
- Haftalık silmeye geçmek istediğinde Vercel'de `RETENTION_DAYS=7` ekle: 7 günden eski, yayınlanmamış haberler silinir.

## 4. X (Twitter) hesapları

Kaynaklar penceresinde adres kutusuna `@saglikbakanligi` gibi yaz, kategori seç, ekle. Bakanlık gibi resmi hesaplar için iki yol var, ikisinden **birini** kurman gerekir:

**A) Resmi X API (önerilen):** [developer.x.com](https://developer.x.com)'dan hesap aç, bir uygulama oluştur, **Bearer Token**'ı al, Vercel'e `X_BEARER_TOKEN` olarak ekle.
X API kullandıkça ödeme modelinde çalışıyor. Güncel fiyatlar [docs.x.com/x-api/getting-started/pricing](https://docs.x.com/x-api/getting-started/pricing) sayfasında. Benim baktığımda gönderi okuma okunan gönderi başına yaklaşık 0,005 $, hesap arama 0,01 $ idi (fiyat değişebilir, kendin kontrol et).
Panel her hesap için kullanıcı kimliğini bir kez alır, sonra sadece **yeni** gönderileri ister (`since_id`), yani aynı gönderiye iki kez ödenmez. Yanıtlar, retweetler ve alıntılar hariç tutulur. 20 hesabın günde toplam 200 gönderi atması yaklaşık 1 $/gün eder; harcama sınırını X geliştirici panelinden koy.

**B) Kendi RSS köprün:** [RSSHub](https://docs.rsshub.app) gibi bir aracı kendi sunucunda çalıştırıp `X_RSS_TEMPLATE` değişkenine adresini yaz (`{user}` hesap adının yerine gelir). Ücretsiz sayılır ama X'in giriş bilgisini ister, sık bozulur ve X kullanım şartlarına uyumu sende kalır.

Sitelerinden scraping yapan hazır bir çözümü bilerek koymadım: X bunu şartlarında yasaklıyor ve sık bozuluyor.
Ek ipucu: bakanlıkların kendi sitelerinde "haberler/duyurular" için RSS varsa onu normal kaynak olarak eklemek ücretsiz ve daha sağlamdır.

Hiçbiri kurulu değilken eklenen X hesabı, Kaynaklar listesinde sebebini yazan bir hata gösterir.

## 5. Telegram uyarısı (isteğe bağlı)

Anahtar kelime uyarılarını sayfa kapalıyken de telefonuna almak için: Telegram'da `@BotFather` ile `/newbot` yap, token'ı al; botuna bir mesaj yazıp
`https://api.telegram.org/bot<TOKEN>/getUpdates` adresindeki `chat.id` değerini bul. `TELEGRAM_TOKEN` ve `TELEGRAM_CHAT_ID` olarak Vercel'e ekle.

## 6. Kendi bilgisayarında çalıştırma

```
npm install
cp .env.example .env.local     # içini doldur (ücretsiz bir Neon veritabanı adresi yeterli)
npm run dev
```
`http://localhost:3000` adresinde açılır.

## 6.1 Kaynaklar, ülkeler ve favoriler

- Her kaynağın bir **kategorisi** (Yerel/Ulusal), **ülkesi** ve istersen sabit bir **konusu** vardır. Ulusal sekmesinde birden çok ülkeden kaynak varsa «Ülke» sekmeleri kendiliğinden görünür.
- Üstteki **Kaynaklar** düğmesi hangi kaynakların haberlerinin görüneceğini seçtirir. Hiçbiri seçili değilse hepsi görünür. Seçimin kaydedilir, telefonda da aynı gelir.
- Kaynak adının yanındaki ★ ile (haber kartında ya da seçici pencerede) kaynağı favorilersin. Favori kaynağın haberlerinde yıldız dolu görünür.
- Bir konu düğmesini seçince yanında ★ çıkar, favori konular konu sırasının başına geçer. Hava durumunda şehrin yanındaki ★ ana şehri belirler.
- Kendi şehrinin haberi için Kaynaklar'dan şu biçimde bir Google Haberler adresi ekleyebilirsin (ŞEHİR yerine adı yaz, Türkçe harfleri adres kodlamasına çevirmek gerekir): `https://news.google.com/rss/search?q=ŞEHİR&hl=tr&gl=TR&ceid=TR:tr`

## 7. Nasıl çalışıyor / dosyalar

- `lib/refresh.js` tüm kaynakları, kuru ve havayı çeker (aynı anda tek çalıştırıcı, 60 sn bütçe). `lib/feeds.js` RSS/Atom/RDF okur (Türkçe `windows-1254` kodlamayı da), fotoğrafı olmayan haberlerin sayfasından `og:image` alır, X'i çeker.
- `lib/markets.js`: Kur ve bitcoin için CoinGecko (anlık, USD/TRY ve EUR/TRY BTC çaprazından hesaplanır), `open.er-api.com` günlük referansla sağlama ve yedek. Hava: Open-Meteo. Hiçbiri anahtar istemez. Şehir listesini `lib/config.js` içindeki `CITIES`'ten değiştirebilirsin.
- `lib/text.js`: konu sınıflandırma (kaynağın kendi etiketi → başlık/özet kelimeleri), benzer haber gruplama, Türkçe karakterden bağımsız arama.
- Kaynağın konusunu sabitlersen (ör. spor feedi → Spor) o kaynağın tüm haberleri o konuya girer. «Otomatik»te başlığa bakılır; yanlış çıkarsa kaynağın konusunu elle seç.

## Sorun giderme

- **Haberler yüklenemedi / DATABASE_URL hatası:** Storage'dan Neon'u projeye bağladığından ve sonra Redeploy yaptığından emin ol.
- **Kaynaklarda "HTTP 403/429":** O site Vercel sunucusunu engelliyor olabilir, başka bir adres dene. Türkiye dışından engelleyen siteler için `vercel.json`'daki bölgeyi (`fra1`) değiştirebilirsin.
- **Fotoğraf görünmüyor:** Bazı siteler görseli dışarıdan göstermeyi engeller. Büyütme penceresindeki "Orijinal" düğmesi yeni sekmede açar.
- **Kur "güncel değil" yazıyor:** Son 20 dakikada çekilememiş demektir, cron-job.org'u kontrol et ya da «Şimdi çek»'e bas.
- Haber başlığı ve görselleri kaynağına aittir. Yayınlarken kendi cümlenle yaz ve fotoğraf telifini ayrıca düşün.
