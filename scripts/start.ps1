# Double-click start for Windows: finds Node.js or, after asking, loads the official version into this folder.
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
$root = Split-Path -Parent $PSScriptRoot
Set-Location -LiteralPath $root
$minimum = [version]'24.22.2'
$checksum = 'ca1bff5d8ead13c9f2ea404a176db46bd430704d5b5113734049fa365e7799e2'
$german = (Get-UICulture).TwoLetterISOLanguageName -eq 'de'
function Get-Text($de, $en) { if ($german) { $de } else { $en } }
function Test-Node($path) {
  try { return [version]((& $path -p 'process.versions.node') -replace '[^\d.].*$', '') -ge $minimum } catch { return $false }
}
$local = Join-Path $root '.runtime\node\node.exe'
$node = $null
if ((Test-Path -LiteralPath $local) -and (Test-Node $local)) { $node = $local }
if (-not $node) {
  $installed = Get-Command node.exe -ErrorAction SilentlyContinue | Select-Object -First 1
  if ($installed -and (Test-Node $installed.Source)) { $node = $installed.Source }
}
if (-not $node) {
  Write-Host ''
  Write-Host (Get-Text "webdoodle braucht das kostenlose Programm Node.js ($minimum oder neuer)." "webdoodle needs the free program Node.js ($minimum or newer).")
  Write-Host (Get-Text 'Es kann jetzt von nodejs.org geladen werden (etwa 35 MB). Es landet nur in diesem Ordner, dein System bleibt unverändert.' 'It can be downloaded from nodejs.org now (about 35 MB). It only goes into this folder; your system stays unchanged.')
  $answer = Read-Host (Get-Text 'Jetzt laden? [J/n]' 'Download now? [Y/n]')
  if ($answer -match '^\s*n') { exit 1 }
  $runtime = Join-Path $root '.runtime'
  $stage = Join-Path $runtime ('setup-' + [guid]::NewGuid().ToString('N'))
  New-Item -ItemType Directory -Force -Path $stage | Out-Null
  try {
    $archive = Join-Path $stage 'node.zip'
    [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
    Invoke-WebRequest -UseBasicParsing -Uri "https://nodejs.org/dist/v$minimum/node-v$minimum-win-x64.zip" -OutFile $archive
    if ((Get-FileHash -LiteralPath $archive -Algorithm SHA256).Hash -ne $checksum) {
      throw (Get-Text 'Die Prüfsumme der geladenen Datei stimmt nicht. Es wurde nichts installiert.' 'The checksum of the downloaded file does not match. Nothing was installed.')
    }
    Expand-Archive -LiteralPath $archive -DestinationPath $stage
    $target = Join-Path $runtime 'node'
    if (Test-Path -LiteralPath $target) { Move-Item -LiteralPath $target -Destination (Join-Path $stage 'previous') }
    Move-Item -LiteralPath (Join-Path $stage "node-v$minimum-win-x64") -Destination $target
  } catch {
    Write-Host (Get-Text 'Das hat nicht geklappt:' 'That did not work:') $_.Exception.Message -ForegroundColor Red
    Write-Host (Get-Text 'Du kannst Node.js auch selbst von https://nodejs.org installieren („LTS“).' 'You can also install Node.js yourself from https://nodejs.org (“LTS”).')
    exit 1
  } finally {
    Remove-Item -LiteralPath $stage -Recurse -Force -ErrorAction SilentlyContinue
  }
  $node = $local
}
Write-Host ''
Write-Host (Get-Text 'webdoodle startet. Dieses Fenster offen lassen, solange du arbeitest. Zum Beenden einfach schließen.' 'webdoodle is starting. Keep this window open while you work. Close it to stop.')
& $node 'scripts/run.mjs' 'serve.mjs' '--open'
exit $LASTEXITCODE
