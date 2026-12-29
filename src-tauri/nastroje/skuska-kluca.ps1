# SPDX-License-Identifier: MPL-2.0
#
# Skúška skriptu podpisovy-kluc.ps1 vo Windows PowerShell 5.1 (workflow android.yml, úloha „kluc“).
# Prejde celý rozhovor ako vlastník, len klávesnicu nahradí funkcia Read-Host nižšie, a kľúčom podpíše
# skutočnú APK nástrojom apksigner. Kľúč je skúšobný a s behom zanikne.
param([Parameter(Mandatory)][string]$Pracovny)
Set-StrictMode -Version 2
$ErrorActionPreference = 'Stop'
$skript = Join-Path $PSScriptRoot 'podpisovy-kluc.ps1'
$global:Chyby = 0

function Over([bool]$podmienka, [string]$text) {
  if ($podmienka) { Write-Host "v poriadku  $text" } else { Write-Host "CHYBA       $text"; $global:Chyby++ }
}
function Zlyha([scriptblock]$praca) { try { & $praca *>&1 | Out-Null; $false } catch { $true } }
function Schranka { Add-Type -AssemblyName System.Windows.Forms; [System.Windows.Forms.Clipboard]::GetText() }
# Program zo sady Androidu píše upozornenia na chybový výstup; rozhoduje len návratový kód.
function Spusti([string]$program, [string[]]$argumenty) {
  $ErrorActionPreference = 'Continue'
  $vystup = & $program @argumenty 2>&1 | ForEach-Object { "$_" }
  if ($LASTEXITCODE -ne 0) { throw "$program skončil s kódom $LASTEXITCODE`: $($vystup -join "`n")" }
  $vystup
}

# Človek: heslo zo schránky si „uloží“, na požiadanie ho odtiaľ vloží a do GitHubu dá to, čo je v schránke.
$global:Clovek = @{ spravca = $null; github = New-Object System.Collections.ArrayList; zleHeslo = 0; zakazy = @(); otazky = 0 }
function global:Read-Host {
  param([Parameter(Position = 0)][string]$Prompt, [switch]$AsSecureString)
  Add-Type -AssemblyName System.Windows.Forms
  $global:Clovek.otazky++
  if ($AsSecureString) {
    $heslo = if ($global:Clovek.zleHeslo -gt 0) { $global:Clovek.zleHeslo--; 'nespravne' } else { $global:Clovek.spravca }
    return (ConvertTo-SecureString " $heslo " -AsPlainText -Force)
  }
  if ($Prompt -like '*je uložené*') {
    $global:Clovek.spravca = [System.Windows.Forms.Clipboard]::GetText()
    $global:Clovek.zakazy = [System.Windows.Forms.Clipboard]::GetDataObject().GetFormats()
  } elseif ($Prompt -like '*Add secret*') { [void]$global:Clovek.github.Add([System.Windows.Forms.Clipboard]::GetText()) }
  ''
}

New-Item -ItemType Directory -Force $Pracovny | Out-Null
$subor = Join-Path $Pracovny 'poznamkovnik-podpis.p12'

# ── vytvorenie ──
$global:Clovek.zleHeslo = 1
$vypis = (& $skript -Priecinok $Pracovny *>&1 | Out-String)
Write-Host $vypis
$heslo = $global:Clovek.spravca
Over ($heslo -cmatch '^[A-HJ-NP-Za-km-z2-9]{32}$') 'heslo má 32 znakov z generátora a do správcu hesiel sa dostalo cez schránku'
Over ($vypis -like '*nezhoduje*') 'zle vložené heslo skript odmietne a opýta sa znova'
Over (Test-Path $subor) 'súbor kľúča vznikol'
Over ($global:Clovek.github.Count -eq 2) 'pre GitHub pripravil dve hodnoty'
$base64 = $global:Clovek.github[0]
Over ($global:Clovek.github[1] -ceq $heslo) 'druhá hodnota je heslo'
Over (-not $vypis.Contains($heslo)) 'heslo nie je vo výpise'
Over (-not $vypis.Contains($base64.Substring(0, 40))) 'kľúč nie je vo výpise'
Over ((Schranka) -eq '') 'schránka je na konci prázdna'
Over ((@('ExcludeClipboardContentFromMonitorProcessing', 'CanIncludeInClipboardHistory', 'CanUploadToCloudClipboard') | Where-Object { $global:Clovek.zakazy -contains $_ }).Count -eq 3) 'schránka má zákaz histórie a prenosu do iného počítača'
$odtlacok = ([IO.File]::ReadAllText((Join-Path $Pracovny 'poznamkovnik-odtlacok.txt'))).Trim()
Over ($odtlacok -cmatch '^[0-9a-f]{64}$' -and $vypis.Contains($odtlacok)) "odtlačok $odtlacok"

# ── druhé spustenie nič neprepíše ──
$pred = (Get-FileHash $subor).Hash
Over (Zlyha { & $skript -Priecinok $Pracovny }) 'existujúci kľúč neprepíše'
Over ((Get-FileHash $subor).Hash -eq $pred) 'súbor kľúča ostal rovnaký'

# ── skúška zálohy ──
$zaloha = Join-Path $Pracovny 'záloha na USB.p12'
Copy-Item $subor $zaloha
$vypis = (& $skript -Over $zaloha *>&1 | Out-String)
Over ($vypis -like '*V PORIADKU*' -and $vypis.Contains($odtlacok) -and -not $vypis.Contains($heslo)) 'záloha sa otvorí a ukáže rovnaký odtlačok'
$global:Clovek.zleHeslo = 1
Over (Zlyha { & $skript -Over $zaloha }) 'zlé heslo zálohu neotvorí'
$bajty = [IO.File]::ReadAllBytes($zaloha); $bajty[$bajty.Length / 2] = $bajty[$bajty.Length / 2] -bxor 255
[IO.File]::WriteAllBytes((Join-Path $Pracovny 'poskodena.p12'), $bajty)
Over (Zlyha { & $skript -Over (Join-Path $Pracovny 'poskodena.p12') }) 'poškodená záloha sa neotvorí'

# ── hodnoty z GitHubu podpíšu APK ──
$zGithubu = Join-Path $Pracovny 'z-githubu.p12'
[IO.File]::WriteAllBytes($zGithubu, [Convert]::FromBase64String($base64))
Over ((Get-FileHash $zGithubu).Hash -eq (Get-FileHash $subor).Hash) 'hodnota pre GitHub je presne súbor kľúča'
$nastroje = (Get-ChildItem (Join-Path $env:ANDROID_HOME 'build-tools') | Sort-Object { [version]($_.Name -replace '[^\d.].*$', '') } | Select-Object -Last 1).FullName
$jar = (Get-ChildItem (Join-Path $env:ANDROID_HOME 'platforms\*\android.jar') | Sort-Object FullName | Select-Object -Last 1).FullName
Write-Host "nástroje $nastroje, $jar"
$manifest = Join-Path $Pracovny 'AndroidManifest.xml'
[IO.File]::WriteAllText($manifest, '<manifest xmlns:android="http://schemas.android.com/apk/res/android" package="app.skuska"><uses-sdk android:minSdkVersion="26" android:targetSdkVersion="35"/><application android:label="skuska"/></manifest>')
$apk = Join-Path $Pracovny 'skuska.apk'
Spusti "$nastroje\aapt2.exe" @('link', '-o', "$Pracovny\surova.apk", '--manifest', $manifest, '-I', $jar) | Out-Null
Spusti "$nastroje\zipalign.exe" @('-P', '16', '4', "$Pracovny\surova.apk", $apk) | Out-Null
$env:HESLO = $heslo
try { Spusti "$nastroje\apksigner.bat" @('sign', '--v4-signing-enabled', 'false', '--ks', $zGithubu, '--ks-type', 'PKCS12', '--ks-pass', 'env:HESLO', $apk) | Out-Null
  # Tým istým kľúčom sa podpisuje aj nová verzia pre Windows.
  $koren = Split-Path (Split-Path $PSScriptRoot)
  Push-Location $koren
  # Vydanie sa podpisuje na Linuxe; OpenSSL so staršími šiframi je vo Windows len pri Gite.
  $env:Path = "$env:ProgramFiles\Git\mingw64\bin;$env:Path"
  try { Spusti 'node' @('scripts/vydanie-android.mjs', 'podpis-windows', $zGithubu, $apk, "$Pracovny\windows.json", '1.2.3') | Out-Null } finally { Pop-Location }
}
finally { Remove-Item Env:HESLO }
$podpis = (Spusti "$nastroje\apksigner.bat" @('verify', '--verbose', '--print-certs', $apk)) -join "`n"
Over ($podpis -match "certificate SHA-256 digest: $odtlacok") 'apksigner kľúčom podpísal APK a odtlačok sa zhoduje'
Over ($podpis -match 'key size \(bits\): 4096' -and $podpis -match 'v2 scheme \(APK Signature Scheme v2\): true') 'RSA 4096, podpis v2'
$windows = [IO.File]::ReadAllText("$Pracovny\windows.json") | ConvertFrom-Json
$certWindows = [Convert]::FromBase64String($windows.certifikat)
$odtlacokWindows = ([BitConverter]::ToString([System.Security.Cryptography.SHA256]::Create().ComputeHash($certWindows)) -replace '-', '').ToLowerInvariant()
Over ($odtlacokWindows -eq $odtlacok -and [Convert]::FromBase64String($windows.podpis).Length -eq 512) 'ten istý kľúč podpíše aj verziu pre Windows'
Write-Host $podpis

$cert = New-Object System.Security.Cryptography.X509Certificates.X509Certificate2 @($subor, $heslo)
Over (($cert.NotAfter - (Get-Date)).TotalDays -gt 18000) "platí do $($cert.NotAfter.ToString('yyyy'))"
$cert.Dispose()
Remove-Item -Recurse -Force $Pracovny
if ($global:Chyby) { Write-Host "$($global:Chyby) chýb"; exit 1 }
Write-Host 'Všetko prešlo'
