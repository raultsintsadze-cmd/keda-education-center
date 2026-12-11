# Vercel env cleanup for keda-education-center (run by a person, in the project folder).
#   1. Preview and Development stop using the production database and use the dev database (keda_dev),
#      read from .env.local. Production keeps its DATABASE_URL / DATABASE_URL_UNPOOLED unchanged.
#   2. Removes integration variables the app does not read (checked 2026-12-11, see PROGRESS.md).
# Values are never printed. Nothing the app or Prisma reads is removed.
#
#   powershell -ExecutionPolicy Bypass -File scripts\vercel-env-cleanup.ps1

$ErrorActionPreference = "Stop"
Set-Location (Split-Path $PSScriptRoot -Parent)

function Read-DevValue([string]$name) {
  $line = Get-Content .env.local | Where-Object { $_ -match "^$name=" } | Select-Object -First 1
  if (-not $line) { throw "$name not found in .env.local" }
  $value = ($line -replace "^$name=", "").Trim('"')
  if ($value -notmatch "/keda_dev\?") { throw "$name in .env.local is not the dev database (keda_dev); stopping." }
  return $value
}

# --- 1. Preview + Development -> dev database -------------------------------------------------
$dev = @{ DATABASE_URL = Read-DevValue "DATABASE_URL"; DATABASE_URL_UNPOOLED = Read-DevValue "DATABASE_URL_UNPOOLED" }
foreach ($name in "DATABASE_URL", "DATABASE_URL_UNPOOLED") {
  foreach ($envName in "preview", "development") {
    Write-Host "remove $name from $envName"
    vercel env remove $name --environment $envName --yes
    if ($LASTEXITCODE -ne 0) { throw "Could not remove $name from $envName; stopping before adding the dev value." }
  }
  Write-Host "add dev $name to preview (secret)"
  vercel env add $name --environment preview --value $dev[$name] --sensitive --yes
  Write-Host "add dev $name to development"
  vercel env add $name --environment development --value $dev[$name] --no-sensitive --yes
}

# --- 2. Unused integration variables -------------------------------------------------------------
$unused = @(
  # Neon integration duplicates of DATABASE_URL (the app uses DATABASE_URL / DATABASE_URL_UNPOOLED only)
  "PGHOST", "PGHOST_UNPOOLED", "PGUSER", "PGPASSWORD", "PGDATABASE",
  "POSTGRES_URL", "POSTGRES_PRISMA_URL", "POSTGRES_URL_NON_POOLING", "POSTGRES_URL_NO_SSL",
  "POSTGRES_HOST", "POSTGRES_USER", "POSTGRES_PASSWORD", "POSTGRES_DATABASE",
  # Neon Auth / Data API / AI gateway (auth is next-auth, AI goes through the Vercel AI Gateway)
  "NEON_AUTH_BASE_URL", "NEON_AUTH_JWKS_URL", "VITE_NEON_AUTH_URL", "NEON_DATA_API_URL",
  "NEON_PROJECT_ID", "NEON_AI_GATEWAY_BASE_URL", "NEON_AI_GATEWAY_TOKEN",
  # S3-style storage credentials (photos and files use Vercel Blob)
  "AWS_ACCESS_KEY_ID", "AWS_SECRET_ACCESS_KEY", "AWS_REGION", "AWS_ENDPOINT_URL_S3"
)
# A variable that is not set in one of the environments only prints an error; carry on.
$ErrorActionPreference = "Continue"
foreach ($name in $unused) {
  foreach ($envName in "production", "preview", "development") {
    Write-Host "remove $name from $envName"
    vercel env remove $name --environment $envName --yes
  }
}

Write-Host "`nDone. Remaining variables:"
vercel env ls
