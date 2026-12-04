# Reconcile the production Supabase migration ledger with the checked-in SQL filenames.
# This script changes ONLY supabase_migrations.schema_migrations tracking rows.
# It does not execute migration SQL, alter app tables, or move user data.
# Run only from the repository root after linking the production project.

$ErrorActionPreference = 'Stop'
$expectedProjectRef = 'zvrlblrjrjklypxwjkyf'

Write-Host "RED PLANET PRODUCTION MIGRATION HISTORY REPAIR" -ForegroundColor Cyan
Write-Host "This operation only updates migration history metadata." -ForegroundColor Yellow
Write-Host "All 38 SQL migrations were already applied and the production schema was verified."

$linkedRef = Read-Host "Type the exact linked Supabase project ref"
if ($linkedRef -cne $expectedProjectRef) {
  throw "Wrong project ref. Expected $expectedProjectRef. No changes were made."
}

$confirm = Read-Host "Type REPAIR-PRODUCTION to continue"
if ($confirm -cne 'REPAIR-PRODUCTION') {
  throw "Confirmation did not match. No changes were made."
}

$pairs = @(
  @{ Remote = '20261204062621'; Local = '202611190001' },
  @{ Remote = '20261204062624'; Local = '202611190002' },
  @{ Remote = '20261204062627'; Local = '202611190003' },
  @{ Remote = '20261204062630'; Local = '202611200001' },
  @{ Remote = '20261204062633'; Local = '202611210001' },
  @{ Remote = '20261204062636'; Local = '202611210002' },
  @{ Remote = '20261204062641'; Local = '202611210003' },
  @{ Remote = '20261204062644'; Local = '202611210004' },
  @{ Remote = '20261204062647'; Local = '202611210005' },
  @{ Remote = '20261204062650'; Local = '202611210006' },
  @{ Remote = '20261204062653'; Local = '202611210007' },
  @{ Remote = '20261204062656'; Local = '202611210008' },
  @{ Remote = '20261204062658'; Local = '202611210009' },
  @{ Remote = '20261204062704'; Local = '202611210010' },
  @{ Remote = '20261204062707'; Local = '202611210011' },
  @{ Remote = '20261204062710'; Local = '202611210012' },
  @{ Remote = '20261204062713'; Local = '202611210013' },
  @{ Remote = '20261204062716'; Local = '202611210014' },
  @{ Remote = '20261204062718'; Local = '202611210015' },
  @{ Remote = '20261204062721'; Local = '202611210016' },
  @{ Remote = '20261204062724'; Local = '202611210017' },
  @{ Remote = '20261204062730'; Local = '202611210018' },
  @{ Remote = '20261204062733'; Local = '202611210019' },
  @{ Remote = '20261204062736'; Local = '202611210020' },
  @{ Remote = '20261204062739'; Local = '202611210021' },
  @{ Remote = '20261204062742'; Local = '202611210022' },
  @{ Remote = '20261204062745'; Local = '202611210023' },
  @{ Remote = '20261204062747'; Local = '202611220001' },
  @{ Remote = '20261204062751'; Local = '202611220002' },
  @{ Remote = '20261204062757'; Local = '202611220003' },
  @{ Remote = '20261204062800'; Local = '202611220004' },
  @{ Remote = '20261204062843'; Local = '202612010001' },
  @{ Remote = '20261204062849'; Local = '202612020001' },
  @{ Remote = '20261204062851'; Local = '202612030001' },
  @{ Remote = '20261204062854'; Local = '202612030002' },
  @{ Remote = '20261204062857'; Local = '20261204070000' },
  @{ Remote = '20261204063120'; Local = '20261204080000' },
  @{ Remote = '20261204064358'; Local = '20261204090000' }
)

# Validate that every local migration file exists before changing the remote ledger.
foreach ($pair in $pairs) {
  $file = Get-ChildItem -Path ".\supabase\migrations" -File -Filter "$($pair.Local)_*.sql" |
    Select-Object -First 1
  if (-not $file) {
    throw "Missing local migration file for version $($pair.Local). No changes were made."
  }
}

# Confirm CLI access and show current linked migration status for review.
& npx supabase migration list
if ($LASTEXITCODE -ne 0) {
  throw "Could not list migration history. No changes were made."
}

$go = Read-Host "After reviewing the list above, type APPLY-LEDGER-REPAIR"
if ($go -cne 'APPLY-LEDGER-REPAIR') {
  throw "Repair not confirmed. No changes were made."
}

foreach ($pair in $pairs) {
  Write-Host "Removing connector timestamp $($pair.Remote) from migration history..."
  & npx supabase migration repair --status reverted $pair.Remote
  if ($LASTEXITCODE -ne 0) {
    throw "Failed to mark $($pair.Remote) reverted. Stop and inspect migration list before continuing."
  }

  Write-Host "Marking repository migration $($pair.Local) as already applied..."
  & npx supabase migration repair --status applied $pair.Local
  if ($LASTEXITCODE -ne 0) {
    throw "Failed to mark $($pair.Local) applied. Stop and inspect migration list before continuing."
  }
}

Write-Host "Final migration status:"
& npx supabase migration list
if ($LASTEXITCODE -ne 0) {
  throw "Repair commands completed, but final migration list failed."
}
Write-Host "Ledger repair finished. No SQL migrations were re-executed." -ForegroundColor Green
