[CmdletBinding()]
param(
  [string]$OutputDirectory = ".\\backups"
)

$ErrorActionPreference = "Stop"

function Find-PostgresTool([string]$Name) {
  if ($env:PG_BIN) {
    $candidate = Join-Path $env:PG_BIN "$Name.exe"
    if (Test-Path $candidate) { return $candidate }
  }

  $candidates = @(
    "C:\\Program Files\\PostgreSQL\\19\\bin\\$Name.exe",
    "C:\\Program Files\\PostgreSQL\\18\\bin\\$Name.exe",
    "C:\\Program Files\\PostgreSQL\\17\\bin\\$Name.exe"
  )
  foreach ($candidate in $candidates) {
    if (Test-Path $candidate) { return $candidate }
  }

  $command = Get-Command "$Name.exe" -ErrorAction SilentlyContinue
  if ($command) { return $command.Source }
  throw "$Name.exe bulunamadı. PostgreSQL Command Line Tools kurun veya PG_BIN değişkenini ayarlayın."
}

$pgDump = Find-PostgresTool "pg_dump"
$pgRestore = Find-PostgresTool "pg_restore"

$connectionString = $env:NEON_DATABASE_URL
if (-not $connectionString) {
  Write-Host "Neon PostgreSQL bağlantı adresini girin (ekranda görünmez)." -ForegroundColor Cyan
  $secure = Read-Host "Neon bağlantı adresi" -AsSecureString
  $ptr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
  try {
    $connectionString = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr)
  }
  finally {
    [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr)
  }
}
if ([string]::IsNullOrWhiteSpace($connectionString)) {
  throw "Neon bağlantı adresi girilmedi."
}

New-Item -ItemType Directory -Force -Path $OutputDirectory | Out-Null
$stamp = Get-Date -Format "yyyyMMdd-HHmmss"
$backupFile = Join-Path $OutputDirectory "haber-masasi-public-$stamp.dump"

try {
  Write-Host "Yalnızca uygulamanın public şeması yedekleniyor: $backupFile" -ForegroundColor Cyan
  & $pgDump --format=custom --schema=public --no-owner --no-acl --verbose --file $backupFile --dbname $connectionString
  if ($LASTEXITCODE -ne 0) {
    throw "pg_dump başarısız oldu (çıkış kodu: $LASTEXITCODE). Neon erişim/kota durumunu ve bağlantı yöntemini kontrol edin."
  }

  Write-Host "Yedek dosyası doğrulanıyor..." -ForegroundColor Cyan
  $list = & $pgRestore --list $backupFile 2>&1
  if ($LASTEXITCODE -ne 0 -or -not $list) {
    throw "Yedek dosyası pg_restore tarafından okunamadı."
  }

  $file = Get-Item $backupFile
  Write-Host "Yedek başarıyla oluşturuldu ve okunabilirliği doğrulandı." -ForegroundColor Green
  Write-Host ("Dosya: {0}" -f $file.FullName)
  Write-Host ("Boyut: {0:N2} MB" -f ($file.Length / 1MB))
  Write-Host "Bu yedek yalnızca public şemasını içerir; Supabase'in auth/storage gibi yönetilen şemalarını kapsamaz." -ForegroundColor Yellow
}
catch {
  if (Test-Path $backupFile) { Remove-Item -Force $backupFile }
  throw
}
finally {
  $connectionString = $null
  if ($secure) { $secure.Dispose() }
}
