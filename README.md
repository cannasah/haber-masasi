# Elturco24 Haber Masası

**Elturco24 Haber Masası**, profesyonel bir haber merkezinin günlük izleme, takip ve editoryal koordinasyon ihtiyaçları için geliştirilen web tabanlı bir haber merkezi çalışma alanıdır. Haber akışını, haber kaynaklarını, canlı yayınları, piyasa verilerini ve dünya gündemini tek bir yönetim ekranında bir araya getirir.

Uygulama; hızlı tarama, yoğun bilgi görünürlüğü ve kişiselleştirilebilir çalışma alanı ilkeleriyle tasarlanmıştır. Masaüstü kullanımında pencereler yeniden boyutlandırılabilir; haber akışı tek başına veya yardımcı panellerle birlikte görüntülenebilir.

## Ürün özellikleri

### Merkezi haber akışı
- RSS ve tanımlı haber kaynaklarından içerik toplama ve tek akışta görüntüleme.
- Başlık, spot, kaynak, yayın zamanı ve haber görselleriyle hızlı haber tarama.
- Kategori, konu, ülke ve zaman aralığı gibi filtrelerle akışı daraltma.
- Yinelenen ve editoryal açıdan ilgisiz içerikleri azaltmaya yönelik filtreleme seçenekleri.
- Son 48 saatlik hareketli zaman penceresiyle güncel haber akışına odaklanma.
- Haberlerin ortak çalışma havuzunda görüntülenmesi ve editoryal durumlarının takip edilmesi.

### Canlı yayın merkezi
- Bir çalışma alanında aynı anda 12 yayına kadar izleme.
- Tek veya çift sütunlu yayın yerleşimi.
- Yayın sayısı ve panel genişliğini ayarlama.
- Yayın ekleme ve yayın seçimini yönetme.
- Ses seviyesini yayın kartının üzerine gelindiğinde açılan yatay kontrolle düzenleme.

### Piyasalar ve dünya gündemi
- Piyasa verilerini ayrı ve boyutlandırılabilir panelde izleme.
- Dünya saatlerini ve hava durumu bilgisini çalışma alanına ekleme.
- Panelleri bağımsız açıp kapatma ve ekran düzenini ihtiyaca göre değiştirme.

### Editoryal yönetim ve kullanıcı erişimi
- Kullanıcı hesaplarını ve erişim yetkilerini yönetme.
- Rol ve izin temelli erişim yaklaşımı.
- Kullanıcıları aktif/pasif duruma alma ve hesap yönetimi.
- Haber kaynaklarını, kaynak durumlarını ve uyarıları yönetme.

### Çalışma alanı ve arayüz
- Haber akışı odaklı görünüm ile tüm panellerin açık olduğu görünüm arasında geçiş.
- Sürüklenebilir ve yeniden boyutlandırılabilir paneller.
- Gece ve gündüz teması.
- Son kullanılan çalışma alanı tercihlerinin saklanması.
- Yoğun haber masası kullanımına uygun, sabit ve kompakt üst kontrol çubuğu.

## Teknoloji ve dağıtım

- **Uygulama:** Next.js
- **Dağıtım:** Vercel
- **Veritabanı:** Supabase üzerinde PostgreSQL
- **Veri erişimi:** Uygulama sunucu tarafında PostgreSQL bağlantısı
- **Kaynak entegrasyonu:** RSS ve uygulama içi kaynak yönetimi

## Ortam değişkenleri

Vercel → Project → Settings → Environment Variables bölümünde, kullanılan ortama uygun değişkenleri tanımlayın.

| Değişken | Amaç |
|---|---|
| `SUPABASE_DATABASE_URL` | Supabase PostgreSQL bağlantı adresi. Uygulama bu değişkene öncelik verir. |
| `DATABASE_URL` | Alternatif PostgreSQL bağlantı adresi. |
| `POSTGRES_URL` | Alternatif PostgreSQL bağlantı adresi. |
| `ADMIN_USER` | İlk yönetici hesabı oluşturulurken kullanılacak kullanıcı adı. |
| `ADMIN_PASS` | İlk yönetici hesabı oluşturulurken kullanılacak güçlü parola. |
| `SESSION_SECRET` | Oturum güvenliği için bağımsız, uzun ve rastgele gizli değer. |
| `CRON_SECRET` | Zamanlanmış görev uç noktalarının korunması için gizli değer. |

İlk yönetici hesabının oluşturulması, mevcut kullanıcı kayıtları ve kimlik doğrulama davranışı uygulamanın sunucu tarafındaki kurulum akışına bağlıdır. Ortam değişkenleri kaynak koda veya herkese açık dokümantasyona gerçek değerleriyle eklenmemelidir. Parolalar ve gizli anahtarlar Git'e commit edilmemelidir.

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

## Proje

Kaynak kod: [github.com/cannasah/haber-masasi](https://github.com/cannasah/haber-masasi)

Canlı uygulama: [haber-masasi-cannasah.vercel.app](https://haber-masasi-cannasah.vercel.app)

---

*Elturco24 Haber Masası — Haber merkezinin gündemi tek ekrandan takip etmesi ve editoryal iş akışını yönetmesi için.*
