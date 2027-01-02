# SPDX-License-Identifier: MPL-2.0
#
# Skúška skriptu podpisovy-kluc.ps1 vo Windows PowerShell 5.1 (workflow android.yml, úloha „kluc“).
# Prejde celý rozhovor ako vlastník, len klávesnicu nahradí funkcia Read-Host nižšie, a kľúčmi podpíše
# skutočnú APK nástrojom apksigner aj verziu pre Windows. Kľúče sú skúšobné a s behom zaniknú.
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
$subor2 = Join-Path $Pracovny 'poznamkovnik-podpis2.enc'

# ── vytvorenie ──
$global:Clovek.zleHeslo = 1
$vypis = (& $skript -Priecinok $Pracovny *>&1 | Out-String)
Write-Host $vypis
$heslo = $global:Clovek.spravca
Over ($heslo -cmatch '^[A-HJ-NP-Za-km-z2-9]{32}$') 'heslo má 32 znakov z generátora a do správcu hesiel sa dostalo cez schránku'
Over ($vypis -like '*nezhoduje*') 'zle vložené heslo skript odmietne a opýta sa znova'
Over ((Test-Path $subor) -and (Test-Path $subor2)) 'súbory oboch kľúčov vznikli'
Over ($global:Clovek.github.Count -eq 3) 'pre GitHub pripravil tri hodnoty'
$base64 = $global:Clovek.github[0]
$base642 = $global:Clovek.github[1]
Over ($global:Clovek.github[2] -ceq $heslo) 'tretia hodnota je heslo'
Over (-not $vypis.Contains($heslo)) 'heslo nie je vo výpise'
Over (-not $vypis.Contains($base64.Substring(0, 40)) -and -not $vypis.Contains($base642.Substring(0, 40))) 'kľúče nie sú vo výpise'
Over ((Schranka) -eq '') 'schránka je na konci prázdna'
Over ((@('ExcludeClipboardContentFromMonitorProcessing', 'CanIncludeInClipboardHistory', 'CanUploadToCloudClipboard') | Where-Object { $global:Clovek.zakazy -contains $_ }).Count -eq 3) 'schránka má zákaz histórie a prenosu do iného počítača'
$riadky = [IO.File]::ReadAllLines((Join-Path $Pracovny 'poznamkovnik-verejne.txt'))
$odtlacok = $riadky[0] -creplace '^androidSha256 ', ''
$verejny = $riadky[1] -creplace '^windowsSlhDsa ', ''
Over ($riadky.Count -eq 2 -and $odtlacok -cmatch '^[0-9a-f]{64}$' -and $vypis.Contains($riadky[0])) "odtlačok $odtlacok"
Over ($verejny -cmatch '^[0-9a-f]{64}$' -and $vypis.Contains($riadky[1])) "verejná časť druhého kľúča $verejny"

# ── druhé spustenie nič neprepíše ──
$pred = (Get-FileHash $subor, $subor2).Hash -join ' '
Over (Zlyha { & $skript -Priecinok $Pracovny }) 'existujúce kľúče neprepíše'
Over (((Get-FileHash $subor, $subor2).Hash -join ' ') -eq $pred) 'súbory kľúčov ostali rovnaké'
$lenDruhy = Join-Path $Pracovny 'len druhy'
New-Item -ItemType Directory $lenDruhy | Out-Null
Copy-Item $subor2 $lenDruhy
Over ((Zlyha { & $skript -Priecinok $lenDruhy }) -and @(Get-ChildItem $lenDruhy).Count -eq 1) 'neprepíše ani samotný druhý kľúč'

# ── skúška zálohy ──
$zaloha = Join-Path $Pracovny 'záloha na USB'
New-Item -ItemType Directory $zaloha | Out-Null
Copy-Item $subor, $subor2 $zaloha
$vypis = (& $skript -Over $zaloha *>&1 | Out-String)
Over ($vypis -like '*V PORIADKU*' -and $vypis.Contains($riadky[0]) -and $vypis.Contains($riadky[1]) -and -not $vypis.Contains($heslo)) 'záloha sa otvorí a ukáže rovnaké verejné časti'
$global:Clovek.zleHeslo = 1
Over (Zlyha { & $skript -Over $zaloha }) 'zlé heslo zálohu neotvorí'
Over (Zlyha { & $skript -Over $lenDruhy }) 'neúplná záloha neprejde'
foreach ($s in $subor, $subor2) {
  $kopia = Join-Path $zaloha (Split-Path -Leaf $s)
  $bajty = [IO.File]::ReadAllBytes($s); $stred = [int]($bajty.Length / 2); $bajty[$stred] = $bajty[$stred] -bxor 255
  [IO.File]::WriteAllBytes($kopia, $bajty)
  Over (Zlyha { & $skript -Over $zaloha }) "poškodená záloha sa neotvorí ($(Split-Path -Leaf $s))"
  Copy-Item $s $kopia -Force
}

# ── heslo len na papieri (-Papier) ──
# Človek vidí, čo je práve v okne; heslo si prepíše a potom ho opíše späť s malými písmenami a medzerami.
# Výpis, vyčistenie okna a klávesnicu nahradia na chvíľu funkcie nižšie, aby sa dalo overiť, že heslo v okne neostane.
$global:Okno = ''
$global:Papier = @{ heslo = ''; ukazane = 0; opisane = 0; github = New-Object System.Collections.ArrayList; schranka = ''; zostalo = $false; skryte = 0 }
$staryClovek = ${function:global:Read-Host}
function global:Write-Host {
  param([Parameter(Position = 0)]$Object = '', [switch]$NoNewline)
  $global:Okno += "$Object`n"
  Microsoft.PowerShell.Utility\Write-Host $Object -NoNewline:$NoNewline
}
function global:Clear-Host { $global:Okno = '' }
function global:Read-Host {
  param([Parameter(Position = 0)][string]$Prompt, [switch]$AsSecureString)
  $p = $global:Papier
  if ($AsSecureString) { $p.skryte++; return (ConvertTo-SecureString 'nic' -AsPlainText -Force) }
  if ($Prompt -like '*na papieri celé*') {
    $p.ukazane++
    $p.schranka += [System.Windows.Forms.Clipboard]::GetText()
    $p.heslo = -join ([regex]::Matches($global:Okno, '(?m)^ +\d\.   (\S{4})$') | ForEach-Object { $_.Groups[1].Value })
    return ''
  }
  if ($Prompt -like '*z papiera*') {
    if ($p.heslo -and $global:Okno.Contains($p.heslo.Substring(0, 4))) { $p.zostalo = $true }
    $p.opisane++
    if ($p.opisane -eq 1) { return $p.heslo.Substring(0, 8) + '2222' + $p.heslo.Substring(12) }
    if ($p.opisane -eq 2) { return 'ukaz' }
    if ($p.opisane -eq 3) { return $p.heslo.Substring(0, 31) }
    return (($p.heslo -replace '(.{4})', '$1 ').ToLowerInvariant())
  }
  if ($Prompt -like '*Add secret*') { [void]$p.github.Add([System.Windows.Forms.Clipboard]::GetText()) }
  ''
}
$naPapier = Join-Path $Pracovny 'na papier'
New-Item -ItemType Directory $naPapier | Out-Null
$vypis = (& $skript -Priecinok $naPapier -Papier *>&1 | Out-String)
$p = $global:Papier
Over ($p.heslo -cmatch '^[A-HJ-NP-Z2-9]{32}$' -and $p.heslo -cne $heslo) 'na papier ide 32 veľkých písmen a číslic po štvoriciach'
Over ($p.ukazane -eq 2 -and $p.opisane -eq 4) 'heslo sa ukáže znova len na slovo ukaz'
Over ($vypis -like '*Nesedí štvorica: 3.*' -and $vypis -like '*napísali ste ich 31*') 'povie, ktorá štvorica nesedí a že chýba znak'
Over (-not $p.zostalo -and -not $global:Okno.Contains(".   $($p.heslo.Substring(0, 4))") -and -not ($global:Okno -replace '\s', '').Contains($p.heslo)) 'po prepísaní heslo v okne neostane'
Over ($p.schranka -eq '' -and $p.skryte -eq 0) 'heslo pri tom nebolo v schránke a na správcu hesiel sa nepýta'
Over ($p.github.Count -eq 3 -and $p.github[2] -ceq $p.heslo) 'do GitHubu ide heslo z papiera'
Over ((Schranka) -eq '') 'schránka je na konci prázdna'
$riadkyP = [IO.File]::ReadAllLines((Join-Path $naPapier 'poznamkovnik-verejne.txt'))
$p.opisane = 3
$vypis = (& $skript -Over $naPapier -Papier *>&1 | Out-String)
Over ($vypis -like '*V PORIADKU*' -and $vypis.Contains($riadkyP[0]) -and $vypis.Contains($riadkyP[1]) -and $riadkyP[0] -ne $riadky[0]) 'zálohu otvorí heslo opísané z papiera'
$p.opisane = 0
Over (Zlyha { & $skript -Over $naPapier -Papier }) 'zle opísané heslo zálohu neotvorí'
Over ([Convert]::ToBase64String([IO.File]::ReadAllBytes((Join-Path $naPapier 'poznamkovnik-podpis.p12'))) -ceq $p.github[0]) 'do GitHubu ide presne súbor kľúča'
Remove-Item function:global:Write-Host, function:global:Clear-Host
Set-Item function:global:Read-Host $staryClovek

# ── hodnoty z GitHubu podpíšu APK ──
$zGithubu = Join-Path $Pracovny 'z-githubu.p12'
[IO.File]::WriteAllBytes($zGithubu, [Convert]::FromBase64String($base64))
$zGithubu2 = Join-Path $Pracovny 'z-githubu2.enc'
[IO.File]::WriteAllBytes($zGithubu2, [Convert]::FromBase64String($base642))
Over (((Get-FileHash $zGithubu, $zGithubu2).Hash -join ' ') -eq $pred) 'hodnoty pre GitHub sú presne súbory kľúčov'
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
  # Tým istým kľúčom a druhým, vlastným, sa podpisuje aj nová verzia pre Windows. Overuje sa verejnými časťami, ktoré ukázal skript.
  $koren = Split-Path (Split-Path $PSScriptRoot)
  Push-Location $koren
  # Vydanie sa podpisuje na Linuxe; OpenSSL so staršími šiframi je vo Windows len pri Gite.
  $env:Path = "$env:ProgramFiles\Git\usr\bin;$env:Path"
  $over = "import { overWindows } from './scripts/vydanie-android.mjs'; import { readFileSync } from 'node:fs'; const [, json, subor, prvy, druhy] = process.argv; overWindows(JSON.parse(readFileSync(json, 'utf8')), readFileSync(subor), '1.2.3', prvy, druhy)"
  try {
    Spusti 'node' @('scripts/vydanie-android.mjs', 'podpis-windows', $zGithubu, $zGithubu2, $apk, "$Pracovny\windows.json", '1.2.3') | Out-Null
    Over (-not (Zlyha { Spusti 'node' @('--input-type=module', '-e', $over, "$Pracovny\windows.json", $apk, $odtlacok, $verejny) })) 'oba podpisy verzie pre Windows platia'
    Over (Zlyha { Spusti 'node' @('--input-type=module', '-e', $over, "$Pracovny\windows.json", $apk, $odtlacok, $odtlacok) }) 's iným druhým kľúčom neplatia'
  } finally { Pop-Location }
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
