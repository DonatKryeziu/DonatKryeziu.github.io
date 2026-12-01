# Copies the published notes from the D vault into content\ (the folder the website is built from).
# A note is copied only when its properties contain "publish: true", so private notes never reach
# the public repository. Images and files that a published note embeds or links to come along.
# Never copied: .obsidian (plugin settings, may contain secrets), .trash, private folders, Welcome.md.
param(
  [Parameter(Mandatory = $true)][string]$Vault,
  [Parameter(Mandatory = $true)][string]$Dest
)

$ErrorActionPreference = "Stop"
$vaultRoot = (Resolve-Path -LiteralPath $Vault).Path.TrimEnd('\')
$skip = '(^|\\)(\.obsidian|\.trash|private)\\'

function Get-Rel([string]$full) {
  return $full.Substring($vaultRoot.Length).TrimStart('\')
}

function Test-Published([string]$path) {
  $lines = @(Get-Content -LiteralPath $path -TotalCount 80 -Encoding UTF8)
  if ($lines.Count -eq 0 -or $lines[0].Trim() -ne '---') { return $false }
  for ($i = 1; $i -lt $lines.Count; $i++) {
    $line = $lines[$i]
    if ($line.Trim() -eq '---') { return $false }
    if ($line -match "^\s*publish\s*:\s*(true|`"true`"|'true')\s*$") { return $true }
  }
  return $false
}

$stage = Join-Path ([IO.Path]::GetTempPath()) ("d-site-sync-" + [guid]::NewGuid().ToString("N"))
try {
  $files = @(Get-ChildItem -LiteralPath $vaultRoot -Recurse -File | Where-Object { (Get-Rel $_.FullName) -notmatch $skip })
  $published = @($files | Where-Object { $_.Extension -eq '.md' -and $_.Name -ne 'Welcome.md' -and (Test-Published $_.FullName) })

  $byName = @{}
  foreach ($f in $files) {
    if ($f.Extension -ne '.md' -and -not $byName.ContainsKey($f.Name.ToLower())) { $byName[$f.Name.ToLower()] = $f }
  }
  $attachments = @{}
  foreach ($note in $published) {
    $text = Get-Content -LiteralPath $note.FullName -Raw -Encoding UTF8
    if (-not $text) { continue }
    $refs = @()
    $refs += [regex]::Matches($text, '!?\[\[([^\]|#^]+)') | ForEach-Object { $_.Groups[1].Value.Trim() }
    $refs += [regex]::Matches($text, '!?\[[^\]]*\]\(([^)\s]+)') | ForEach-Object { [uri]::UnescapeDataString($_.Groups[1].Value.Trim()) }
    foreach ($ref in $refs) {
      $leaf = (($ref -replace '/', '\') -split '\\')[-1].ToLower()
      if ($byName.ContainsKey($leaf)) { $attachments[$byName[$leaf].FullName] = $byName[$leaf] }
    }
  }

  New-Item -ItemType Directory -Path $stage | Out-Null
  foreach ($f in @($published) + @($attachments.Values)) {
    $target = Join-Path $stage (Get-Rel $f.FullName)
    $dir = Split-Path -Parent $target
    if (-not (Test-Path -LiteralPath $dir)) { New-Item -ItemType Directory -Path $dir -Force | Out-Null }
    Copy-Item -LiteralPath $f.FullName -Destination $target
  }

  robocopy $stage $Dest /MIR /NFL /NDL /NJH /NJS /NP | Out-Null
  if ($LASTEXITCODE -ge 8) { throw "robocopy failed with exit code $LASTEXITCODE" }
  Write-Output ("Synced {0} published notes and {1} attachments from {2}" -f $published.Count, $attachments.Count, $vaultRoot)
  exit 0
}
catch {
  Write-Output ("Sync failed: " + $_.Exception.Message)
  exit 1
}
finally {
  if (Test-Path -LiteralPath $stage) { Remove-Item -LiteralPath $stage -Recurse -Force -ErrorAction SilentlyContinue }
}
