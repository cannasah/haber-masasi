# Haber Masası

## Ortam değişkenleri

Vercel → Project → Settings → Environment Variables bölümünde:

| Ad | Değer |
|---|---|
| `ADMIN_USER` | İlk yönetici için benzersiz kullanıcı adı |
| `ADMIN_PASS` | İlk yönetici için en az 12 karakterli güçlü parola |
| `SESSION_SECRET` | En az 32 karakterlik, paroladan bağımsız rastgele gizli değer |
| `CRON_SECRET` | Uzun rastgele bir metin |
| `DATABASE_URL` | Supabase → Connect → Transaction pooler bağlantı adresi (`:6543`) |

İlk başarılı giriş sırasında, kullanıcı tablosu boşsa uygulama `ADMIN_USER` ve `ADMIN_PASS` değerlerinden yönetici hesabını oluşturur ve parolayı PBKDF2-SHA256 ile hash'leyerek saklar. Sonraki girişlerde kimlik doğrulama veritabanındaki kullanıcı hesabı üzerinden yapılır; ortam değişkenleri mevcut hesapların parolasını değiştirmez.

`SESSION_SECRET`, oturum imzalama/güvenliği için ayrı tutulur. Kaynak koda veya sohbetlere eklenmemelidir. Oturumlar veritabanında saklanır; kullanıcı pasife alındığında veya oturum iptal edildiğinde geçersiz olur.

> Bu aşamada ilk yönetici hesabının veritabanına taşınması ve veritabanı oturumları devrededir. Kullanıcı yönetimi ekranı ve API bazlı rol izinleri ayrı geliştirme paketinde tamamlanacaktır.

## Veritabanı yedeği ve kurtarma

Veritabanı yedeği uygulama kodundan bağımsız alınmalıdır. Böylece sağlayıcıya erişim kesilse bile son yedeğimiz bilgisayarımızda kalır.

### Windows'ta yedek alma

1. PostgreSQL Command Line Tools (pg_dump ve pg_restore) kurulu olmalı.
2. Proje klasöründe PowerShell açın.
3. Aşağıdaki komutu çalıştırın:

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\backup-db.ps1
```

4. İstendiğinde PostgreSQL bağlantı adresini yapıştırın. Giriş gizli tutulur; bağlantı adresini sohbetlere veya kaynak koda yazmayın.
5. Script, yalnızca uygulamanın kullandığı `public` şemasını tarih damgalı özel biçimli `.dump` dosyasına alır ve `pg_restore --list` ile okunabilirliğini doğrular. Supabase'in `auth`, `storage` ve diğer yönetilen şemalarına dokunulmaz.

İsterseniz bağlantı adresini yalnızca açık PowerShell oturumu için `$env:NEON_DATABASE_URL` değişkenine atayabilirsiniz; bu durumda script tekrar sormaz. Terminali kapatınca oturum değişkeni kaybolur.

Yedek dosyaları `backups/` klasörüne yazılır ve Git'e eklenmez. Dosyayı bilgisayardan ayrı, güvenli bir konumda da saklayın. Yedek almak için Neon'da erişimin açık olması gerekir.

### Tablo kayıt sayılarını kontrol etme

Kaynak veya hedef veritabanında tablo kayıt sayılarını görmek için PowerShell'de çalıştırın:

```powershell
powershell -ExecutionPolicy Bypass -File .\\scripts\\verify-db.ps1
```

Bağlantı adresi gizli istemde girilir. Neon ve Supabase için komutu ayrı ayrı çalıştırıp çıktıları karşılaştırın. Taşıma sonrası tüm tablo sayıları ve uygulama girişi doğrulanmadan Vercel Production bağlantısını değiştirmeyin.

> Önemli: Bu betikler yedek alır ve kayıt sayılarını okur; veritabanına veri yazmaz. Supabase'e geri yükleme, hedefteki mevcut tablolar ve şema çakışmaları incelendikten sonra ayrı ve kontrollü adım olarak yapılmalıdır.

### Yedekleme sıklığı

- Haftada en az bir kez.
- Kullanıcı/rol değişikliği veya önemli kaynak düzenlemesi öncesinde.
- Veritabanı sağlayıcısı ya da şema geçişinden hemen önce ve sonra.

Yedekleme işlemi veritabanından veri okuduğu için sağlayıcının ağ aktarımı kotasını kullanır. Bu nedenle gereksiz yere sık yedek almayın; kota durumunu takip edin. Kota engeli başladıktan sonra alınamayan yedeğin yerine geçmez.

### Geri yükleme ilkesi

- Önce yedek dosyasının okunabilirliği doğrulanır.
- Geri yükleme yalnızca hedef veritabanı ve hedef şema kesin olarak kontrol edildikten sonra yapılır.
- Üretim veritabanında `--clean`, `--create` veya şema silme seçenekleri kullanılmaz.
- Eski yedek, yeni yedek başarıyla doğrulanmadan silinmez.
