# El Turco 24 — Haber Masası

**Haberleri takip et. Gelişmeleri fark et. Editoryal çalışmayı tek ekrandan yönet.**

El Turco 24, profesyonel haber merkezlerinin, editörlerin ve gündemi yakından takip eden ekiplerin günlük çalışmalarını tek bir web tabanlı çalışma alanında birleştiren haber takip ve editoryal koordinasyon uygulamasıdır.

Yerel, ulusal ve uluslararası haber kaynakları, canlı yayınlar, piyasa göstergeleri, dünya saatleri ve hava durumu aynı ekranda izlenebilir. Ürün, özellikle masaüstünde yüksek bilgi yoğunluğu, hızlı erişim ve kesintisiz haber takibi için tasarlanmıştır.

**[Canlı uygulamayı aç](https://haber-masasi-cannasah.vercel.app)** · [Kaynak kod](https://github.com/cannasah/haber-masasi)

> El Turco 24, haberleri yeniden yayımlayan bir haber sitesi değil; kaynakları izlemeyi, haberleri değerlendirmeyi ve editoryal takibi kolaylaştıran bir çalışma aracıdır. Uygulamaya hesapla giriş yapılır.

## Ürün özellikleri

| Modül | İşlev |
| --- | --- |
| **Haber akışı** | RSS kaynakları ve yapılandırıldığında X içeriklerini tek çalışma havuzunda izleme. |
| **Canlı yayın merkezi** | Aynı anda 12 yayına kadar, tek veya çift sütunlu izleme. |
| **Piyasalar** | Döviz, altın, gümüş, BIST 100 ve Bitcoin göstergelerini tek panelde takip etme. |
| **Dünya saatleri** | İstanbul, New York, Londra ve Berlin'deki güncel saat ve tarih bilgisi. |
| **Hava durumu** | Şehir bazlı güncel koşullar ve tahminler. |
| **Kaynaklar ve uyarılar** | Haber kaynaklarını yönetme, kaynak hatalarını izleme ve anahtar kelime uyarıları tanımlama. |
| **Kullanıcı yönetimi** | Hesaplar, roller ve kullanıcıya özel erişim izinleri. |

### Merkezi haber akışı

- Başlık, spot, yayın zamanı, kaynak ve mevcut haber görselleriyle hızlı tarama.
- Yerel/ulusal haberler, X, ülke, konu, kaynak, tarih, saat aralığı ve yayın durumu filtreleri.
- Başlık ve spotta arama; benzer içerikleri gruplama ve alternatif kaynakları görüntüleme.
- Metne dayalı konu sınıflandırma; reklam, sponsorlu içerik ve Amerikan futbolu gibi istenmeyen içerikleri azaltmaya yönelik kurallar.
- Varsayılan **48 saatlik hareketli haber penceresi**; sonuçları sayfalayarak yükleme.
- Kaynak favorileri, anahtar kelime uyarıları, haber bağlantısı, başlığı ve görsel bağlantısını kopyalama.
- Haberleri yayınlandı olarak işaretleme ve bu durumu ortak çalışma havuzunda izleme. İşaretleme, haberin harici bir yayın sistemine otomatik gönderildiği anlamına gelmez.

### Canlı yayın merkezi

- En fazla 12 yayın ekranı; yayın sayısı, tek/çift sütun ve pencere genişliği ayarlanabilir.
- Yayın kaynağı seçme, yayın ekleme, durdurma/başlatma ve yeni sekmede açma kontrolleri görüntünün üstündedir.
- Desteklenen YouTube yayınlarında sessize alma ve yatay ses seviyesi kontrolü.
- Kullanılmayan yayın pencereleri kapatılabilir; durdurulan yayın oynatıcısı kaldırılır.
- Yayınların oynatılması ve harici ses kontrolü kaynak sağlayıcısının gömme ve tarayıcı izinlerine bağlıdır.

### Kompakt çalışma alanı

Uygulama, özellikle %100 tarayıcı ölçeğinde tek ekranda daha fazla veriyi okunabilir biçimde gösterecek şekilde düzenlenmiştir.

- **Genel takip:** Haber akışı, canlı yayınlar ve yardımcı bilgi panelleri aynı çalışma alanında.
- **Haber akışı:** Dikkati haber takibine vermek için yardımcı panelleri kapatan görünüm.
- Panelleri ayrı ayrı açma/kapatma ve masaüstünde tutamaçlarla yeniden boyutlandırma.
- Üst çubukta beyaz El Turco 24 logosu, canlı durum göstergesi ve son veri güncelleme saati.
- Haber akışı başlığında manuel güncelleme düğmesi; profil menüsünde kullanıcı baş harfleri ve tema seçimi.
- Koyu/açık tema, kompakt kontroller ve dar ekranlara uyarlanan yerleşim.
- Ayrı kaydırma alanları, fare ve klavye ile pencere kontrolleri.

### Editoryal erişim ve güvenlik

- Ortak haber havuzu; sunucu tarafında yetki kontrolü.
- Yönetici, editör ve izleyici rolleri; rol izinleri ve kullanıcıya özel izinler.
- Kullanıcı hesabı yönetimi, parola doğrulama ve sunucu tarafında izlenen oturumlar.
- Eşzamanlı tercih değişikliklerinde atomik JSONB birleştirme; kaynak kayıtlarında sürüm tabanlı çakışma kontrolü.
- Baş harfli profil görünümü için ayrı fotoğraf depolaması veya ek profil sorgusu gerekmez.

## Performans yaklaşımı

- Haber sorgularında 48 saatlik varsayılan zaman sınırı ve sayfalama.
- Yeni filtre seçimlerinde eski istemci isteklerinin iptal edilmesi; tekrarlanan sayfa kayıtlarının ayıklanması.
- Pencere görünümü değişirken haber listesinin gereksiz yeniden yüklenmesini önleme.
- Görsellerin ve yayın iframe'lerinin gecikmeli yüklenmesi.
- Görünmeyen tarayıcı sekmelerinde arka plan güncelleme ve saat işlemlerini azaltma.
- PostgreSQL bağlantı havuzu ve ayrı yapılandırılabilir çalışma alanı panelleri.

## Teknoloji ve mimari

| Katman | Teknoloji |
| --- | --- |
| Web uygulaması | Next.js 15, React 19 |
| Çalışma zamanı | Node.js 20 veya üzeri |
| Arayüz | CSS, Inter Variable, React bileşenleri |
| Veri | PostgreSQL, Supabase, `pg` |
| Kaynak işleme | RSS/XML ayrıştırma (`fast-xml-parser`), yapılandırıldığında X |
| Dağıtım | Vercel |
| Test | Node.js yerleşik test çalıştırıcısı (`node --test`) |

### Proje yapısı

```text
app/          Uygulama sayfaları, API uç noktaları ve genel stiller
components/   Haber masası, kartlar, canlı yayın ve bilgi panelleri
lib/          Veritabanı, erişim kontrolü ve haber işleme yardımcıları
public/       Marka görselleri ve statik dosyalar
scripts/      Veritabanı yedekleme ve doğrulama betikleri
tests/        Otomatik testler
```

## Yerel geliştirme

Node.js 20 veya üzeri ve npm gerekir. Uygulamayı geliştirmek için ayrı bir test PostgreSQL veritabanı kullanılması önerilir.

```bash
git clone https://github.com/cannasah/haber-masasi.git
cd haber-masasi
npm ci
npm run dev
```

Gerekli ortam değişkenlerini önce `.env.local` dosyasında tanımlayın. Ardından [http://localhost:3000](http://localhost:3000) adresinden uygulamaya erişebilirsiniz.

```bash
npm test       # Otomatik testler
npm run build  # Üretim derlemesi
npm start      # Derlenmiş uygulamayı başlatma
```

### Ortam değişkenleri

Yerel geliştirmede `.env.local`, Vercel'de Project → Settings → Environment Variables bölümünü kullanın.

| Değişken | Amaç |
| --- | --- |
| `SUPABASE_DATABASE_URL` | Öncelikli Supabase PostgreSQL bağlantı adresi. |
| `DATABASE_URL` | Alternatif PostgreSQL bağlantı adresi. |
| `POSTGRES_URL` | Alternatif PostgreSQL bağlantı adresi. |
| `ADMIN_USER` | Kullanıcı tablosu boşsa oluşturulacak ilk yönetici hesabı. |
| `ADMIN_PASS` | İlk yönetici için en az 12 karakterli güçlü parola. |
| `SESSION_SECRET` | Oturum yapılandırması için bağımsız, uzun ve rastgele gizli değer. |
| `CRON_SECRET` | Zamanlanmış görev uç noktalarının korunması için gizli değer. |
| `RETENTION_HOURS` | Haber zaman penceresi; varsayılan 48 saat. |
| `SESSION_IDLE_MIN` | Hareketsiz oturum zaman aşımı, dakika cinsinden. |
| `SESSION_MAX_HOURS` | Oturumun azami ömrü, saat cinsinden. |

Veritabanı bağlantı adreslerinden yalnızca uygun olanı tanımlamak yeterlidir. İlk yönetici kurulumu mevcut kullanıcı kayıtlarını üzerine yazmaz. Gerçek bağlantı adresleri, parolalar ve gizli anahtarlar Git'e eklenmemelidir.

### Dağıtım

GitHub deposu Vercel projesine bağlıdır. Önizleme dağıtımları değişiklikleri canlı sürümden ayrı değerlendirmek için kullanılır. Onaylanan sürüm ana dala birleştirilerek üretime alınır. Önizleme ve üretimde ayrı veritabanı ortamları kullanılması tavsiye edilir.

## Veritabanı yedeği ve kurtarma

Veritabanı yedeği uygulama kodundan bağımsız alınmalıdır. Böylece sağlayıcıya erişim kesilse bile son yedek ayrı bir ortamda korunabilir.

### Windows'ta yedek alma

1. PostgreSQL Command Line Tools (`pg_dump` ve `pg_restore`) kurulu olmalı.
2. Proje klasöründe PowerShell açın.
3. Aşağıdaki komutu çalıştırın:

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\backup-db.ps1
```

4. İstendiğinde PostgreSQL bağlantı adresini girin. Bağlantı adresini sohbetlere veya kaynak koda yazmayın.
5. Betik, uygulamanın kullandığı `public` şemasını tarih damgalı özel biçimli `.dump` dosyasına alır ve `pg_restore --list` ile okunabilirliğini doğrular.

Yedek dosyaları `backups/` klasörüne yazılır ve Git'e eklenmez. Dosyayı bilgisayardan ayrı, güvenli bir konumda da saklayın.

### Tablo kayıt sayılarını kontrol etme

Kaynak veya hedef veritabanındaki tablo kayıt sayılarını görmek için PowerShell'de çalıştırın:

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\verify-db.ps1
```

Bağlantı adresi istendiğinde güvenli biçimde girilir. Taşıma öncesi ve sonrası çıktıları karşılaştırarak kayıt sayılarını doğrulayın.

### Yedekleme ve geri yükleme ilkeleri

- Haftalık ve önemli değişikliklerden önce yedek alın.
- Yedek dosyasının okunabilirliğini geri yükleme öncesinde doğrulayın.
- Üretim veritabanında şema veya veri silen seçenekleri kontrol etmeden kullanmayın.
- Yeni yedek doğrulanmadan eski yedekleri silmeyin.
- Yedekleme ve geri yükleme işlemlerini üretim verisini koruyacak kontrollü adımlar olarak yürütün.

---

**El Turco 24 — Gündem tek ekranda.**

*Bir haber merkezinin günlük takip, izleme ve editoryal koordinasyon ihtiyaçları için geliştirilmektedir.*
