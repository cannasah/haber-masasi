[CmdletBinding()]
param()

$ErrorActionPreference = "Stop"

function Find-Psql {
  if ($env:PG_BIN) {
    $candidate = Join-Path $env:PG_BIN "psql.exe"
    if (Test-Path $candidate) { return $candidate }
  }
  foreach ($version in @("19","18","17")) {
    $candidate = "C:\\Program Files\\PostgreSQL\\$version\\bin\\psql.exe"
    if (Test-Path $candidate) { return $candidate }
  }
  $command = Get-Command "psql.exe" -ErrorAction SilentlyContinue
  if ($command) { return $command.Source }
  throw "psql.exe bulunamadı. PostgreSQL Command Line Tools kurun veya PG_BIN değişkenini ayarlayın."
}

$psql = Find-Psql
Write-Host "Kontrol edilecek PostgreSQL bağlantı adresini girin (ekranda görünmez)." -ForegroundColor Cyan
$secure = Read-Host "DATABASE_URL" -AsSecureString
$ptr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
try {
  $connectionString = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr)
}
finally {
  [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr)
}
if ([string]::IsNullOrWhiteSpace($connectionString)) { throw "Bağlantı adresi girilmedi." }

$sql = @"
SELECT 'sources' AS table_name, COUNT(*)::bigint AS row_count FROM public.sources
UNION ALL SELECT 'items', COUNT(*)::bigint FROM public.items
UNION ALL SELECT 'topics', COUNT(*)::bigint FROM public.topics
UNION ALL SELECT 'streams', COUNT(*)::bigint FROM public.streams
UNION ALL SELECT 'alerts', COUNT(*)::bigint FROM public.alerts
UNION ALL SELECT 'kv', COUNT(*)::bigint FROM public.kv
UNION ALL SELECT 'market_ticks', COUNT(*)::bigint FROM public.market_ticks
UNION ALL SELECT 'login_attempts', COUNT(*)::bigint FROM public.login_attempts
UNION ALL SELECT 'roles', COUNT(*)::bigint FROM public.roles
UNION ALL SELECT 'permissions', COUNT(*)::bigint FROM public.permissions
UNION ALL SELECT 'users', COUNT(*)::bigint FROM public.users
UNION ALL SELECT 'role_permissions', COUNT(*)::bigint FROM public.role_permissions
UNION ALL SELECT 'user_permissions', COUNT(*)::bigint FROM public.user_permissions
UNION ALL SELECT 'sessions', COUNT(*)::bigint FROM public.sessions
UNION ALL SELECT 'user_preferences', COUNT(*)::bigint FROM public.user_preferences
ORDER BY table_name;
"@

try {
  & $psql --no-psqlrc --no-align --tuples-only --field-separator=" | " --set=ON_ERROR_STOP=1 --dbname $connectionString --command $sql
  if ($LASTEXITCODE -ne 0) { throw "Veritabanı kontrolü başarısız oldu (çıkış kodu: $LASTEXITCODE)." }
}
finally {
  $connectionString = $null
  if ($secure) { $secure.Dispose() }
}
