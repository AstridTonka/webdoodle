param([Parameter(Mandatory=$true)][string]$ArchivePath,[Parameter(Mandatory=$true)][string]$InventoryPath,[Parameter(Mandatory=$true)][string]$OutputPath)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.IO.Compression.FileSystem
$auditInventory = Get-Content -LiteralPath $InventoryPath -Raw | ConvertFrom-Json
$auditNames = @{}
foreach ($package in $auditInventory) { $auditNames[$package.name] = $true }
$auditReviewed = 0
$auditRelevant = [System.Collections.Generic.List[object]]::new()
$auditZip = [System.IO.Compression.ZipFile]::OpenRead($ArchivePath)
try {
    foreach ($entry in $auditZip.Entries) {
        $entryName = $entry.FullName.Replace('\', '/')
        if (-not $entryName.Contains('/advisories/github-reviewed/') -or -not $entryName.EndsWith('.json')) { continue }
        $reader = [System.IO.StreamReader]::new($entry.Open())
        try { $json = $reader.ReadToEnd() } finally { $reader.Dispose() }
        $auditReviewed++
        if (-not $json.Contains('"npm"')) { continue }
        $record = $json | ConvertFrom-Json
        if ($record.withdrawn) { continue }
        $affected = @($record.affected | Where-Object { $_.package.ecosystem -eq 'npm' -and $auditNames.ContainsKey($_.package.name) })
        if ($affected.Count -gt 0) { $auditRelevant.Add([PSCustomObject]@{ id=$record.id; modified=$record.modified; summary=$record.summary; affected=$affected; references=$record.references }) }
    }
} finally { $auditZip.Dispose() }
[PSCustomObject]@{ reviewedRecords=$auditReviewed; advisories=$auditRelevant.ToArray() } | ConvertTo-Json -Depth 80 | Set-Content -LiteralPath $OutputPath -Encoding UTF8
