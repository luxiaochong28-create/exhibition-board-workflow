# Build a layered PSD on Windows: powershell -ExecutionPolicy Bypass -File build_psd.ps1 -Manifest board.json
# Talks to the installed Photoshop through COM and starts it if needed. ASCII only, so PowerShell 5.1 reads it correctly.
param([Parameter(Mandatory = $true)][string]$Manifest, [string]$ProgId = 'Photoshop.Application')
$ErrorActionPreference = 'Stop'
function JsString([string]$s) { $b = New-Object Text.StringBuilder; foreach ($c in $s.ToCharArray()) { $n = [int]$c; if ($c -eq '\') { [void]$b.Append('/') } elseif ($n -lt 32 -or $n -gt 126 -or $c -eq '"') { [void]$b.Append('\u' + $n.ToString('x4')) } else { [void]$b.Append($c) } }; '"' + $b.ToString() + '"' }
$json = (Resolve-Path -LiteralPath $Manifest).ProviderPath
$jsx = Join-Path $PSScriptRoot 'build_psd.jsx'
try { $ps = New-Object -ComObject $ProgId } catch { Write-Host 'ERROR cannot start Photoshop through COM. Open Photoshop, run File > Scripts > Browse, pick build_psd.jsx, then choose the manifest.'; Write-Host $_; exit 1 }
$r = [string]$ps.DoJavaScript('$.global.BOARD_MANIFEST = ' + (JsString $json) + '; $.evalFile(new File(' + (JsString $jsx) + ')); $.global.BOARD_RESULT;')
Write-Host $r
if ($r -notmatch 'ALL DONE') { exit 1 }
