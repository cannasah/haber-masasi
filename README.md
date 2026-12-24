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
