# Usage: $env:DATABASE_URL = "<Supabase session pooler URL>"; .\scripts\backup.ps1
# Needs pg_dump (installed with PostgreSQL), same major version as the server or newer.
if (-not $env:DATABASE_URL) { throw "Set DATABASE_URL first." }
$dir = Join-Path $HOME "pharmacy-backups"
New-Item -ItemType Directory -Force $dir | Out-Null
$file = Join-Path $dir ("pharmacy-{0:yyyy-MM-dd-HHmm}.dump" -f (Get-Date))
pg_dump --format=custom --no-owner --schema=public --file=$file $env:DATABASE_URL
if ($LASTEXITCODE -ne 0) { throw "Backup failed." }
Write-Host "Saved $file"
