# SPDX-License-Identifier: MPL-2.0
#
# Podpisový kľúč Poznámkovníka pre Android. Beží vo Windows (PowerShell 5.1), Javu netreba.
# Návod: docs/prevadzka/android-kluc.md
#
#   powershell -ExecutionPolicy Bypass -File podpisovy-kluc.ps1                      vytvorí nový kľúč
#   powershell -ExecutionPolicy Bypass -File podpisovy-kluc.ps1 -Over E:\kópia.p12    skúška zálohy
#
# Nič neposiela cez internet. Heslo ani kľúč nikdy nevypíše, len ich dá do schránky, keď je to potrebné,
# a potom schránku vymaže. Windows ich nesmie uložiť do histórie schránky ani poslať do iného počítača.
param(
  [string]$Over,
  [string]$Priecinok = (Get-Location).Path
)
Set-StrictMode -Version 2
$ErrorActionPreference = 'Stop'
# PowerShell nerozlišuje veľké a malé písmená, preto sa mená nesmú zhodovať s premennými vo funkciách.
$MENO_KLUCA = 'poznamkovnik-podpis.p12'
$MENO_ODTLACKU = 'poznamkovnik-odtlacok.txt'

function Vytvor-Heslo {
  # 32 znakov z 57 je asi 186 bitov. Bez znakov, ktoré sa pletú (0 O 1 l I).
  $znaky = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789'
  $najviac = 256 - (256 % $znaky.Length)
  $nahoda = [System.Security.Cryptography.RandomNumberGenerator]::Create()
  $bajt = New-Object byte[] 1
  $heslo = New-Object System.Text.StringBuilder
  while ($heslo.Length -lt 32) {
    $nahoda.GetBytes($bajt)
    # Zvyšok by zvýhodnil prvé znaky zoznamu.
    if ($bajt[0] -lt $najviac) { [void]$heslo.Append($znaky[$bajt[0] % $znaky.Length]) }
  }
  $nahoda.Dispose()
  $heslo.ToString()
}

function Vytvor-Kluc([string]$heslo) {
  if (-not ('System.Security.Cryptography.X509Certificates.CertificateRequest' -as [type])) {
    throw 'Tento Windows je príliš starý (treba .NET Framework 4.7.2). Spustite aktualizáciu Windows a skúste to znova.'
  }
  $rsa = New-Object System.Security.Cryptography.RSACng 4096
  $meno = New-Object System.Security.Cryptography.X509Certificates.X500DistinguishedName 'CN=Poznamkovnik'
  $ziadost = New-Object System.Security.Cryptography.X509Certificates.CertificateRequest(
    $meno, $rsa, [System.Security.Cryptography.HashAlgorithmName]::SHA256, [System.Security.Cryptography.RSASignaturePadding]::Pkcs1)
  $od = [DateTimeOffset]::UtcNow.AddDays(-1)
  $cert = $ziadost.CreateSelfSigned($od, $od.AddYears(50))
  try { , $cert.Export([System.Security.Cryptography.X509Certificates.X509ContentType]::Pfx, $heslo) }
  finally { $cert.Dispose(); $rsa.Dispose() }
}

# Otvorí súbor heslom, skúsi ním niečo podpísať a vráti odtlačok certifikátu. Zlé heslo je chyba.
function Precitaj-Odtlacok([byte[]]$bajty, [string]$heslo) {
  $cert = New-Object System.Security.Cryptography.X509Certificates.X509Certificate2(
    $bajty, $heslo, [System.Security.Cryptography.X509Certificates.X509KeyStorageFlags]::EphemeralKeySet)
  $kluc = [System.Security.Cryptography.X509Certificates.RSACertificateExtensions]::GetRSAPrivateKey($cert)
  $verejny = [System.Security.Cryptography.X509Certificates.RSACertificateExtensions]::GetRSAPublicKey($cert)
  try {
    if ($null -eq $kluc -or $kluc.KeySize -ne 4096) { throw 'V súbore nie je podpisový kľúč Poznámkovníka.' }
    $vzorka = [System.Text.Encoding]::UTF8.GetBytes('skuska')
    $sha = [System.Security.Cryptography.HashAlgorithmName]::SHA256
    $vypln = [System.Security.Cryptography.RSASignaturePadding]::Pkcs1
    if (-not $verejny.VerifyData($vzorka, $kluc.SignData($vzorka, $sha, $vypln), $sha, $vypln)) { throw 'Kľúč v súbore nefunguje.' }
    $odtlacok = [System.Security.Cryptography.SHA256]::Create().ComputeHash($cert.RawData)
    ([BitConverter]::ToString($odtlacok) -replace '-', '').ToLowerInvariant()
  } finally {
    if ($null -ne $kluc) { $kluc.Dispose() }
    $verejny.Dispose(); $cert.Dispose()
  }
}

function Do-Schranky([string]$text) {
  Add-Type -AssemblyName System.Windows.Forms
  $obsah = New-Object System.Windows.Forms.DataObject
  $obsah.SetText($text)
  foreach ($zakaz in 'ExcludeClipboardContentFromMonitorProcessing', 'CanIncludeInClipboardHistory', 'CanUploadToCloudClipboard') {
    $obsah.SetData($zakaz, (New-Object System.IO.MemoryStream (, [BitConverter]::GetBytes([int]0))))
  }
  [System.Windows.Forms.Clipboard]::SetDataObject($obsah, $true, 10, 200)
}

function Vymaz-Schranku {
  Add-Type -AssemblyName System.Windows.Forms
  [System.Windows.Forms.Clipboard]::Clear()
}

function Z-Tajneho($tajne) {
  $adresa = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($tajne)
  try { ([Runtime.InteropServices.Marshal]::PtrToStringBSTR($adresa)).Trim() }
  finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($adresa) }
}

function Pockaj-Na-Enter([string]$text) { [void](Read-Host $text) }

function Priprav-Pre-Github([byte[]]$bajty, [string]$heslo) {
  Write-Host ''
  Write-Host 'GITHUB: repozitár poznamkovnik > Settings > Environments > release-android > Add environment secret'
  Do-Schranky ([Convert]::ToBase64String($bajty))
  Write-Host '  1. Name:  ANDROID_KLUC_BASE64'
  Write-Host '     Value: kliknite do poľa a stlačte Ctrl+V (hodnota je dlhá, je to v poriadku)'
  Pockaj-Na-Enter '     Po uložení (Add secret) stlačte Enter'
  Do-Schranky $heslo
  Write-Host '  2. Name:  ANDROID_KLUC_HESLO'
  Write-Host '     Value: kliknite do poľa a stlačte Ctrl+V'
  Pockaj-Na-Enter '     Po uložení (Add secret) stlačte Enter'
  Vymaz-Schranku
  Write-Host '  Schránka je vymazaná.'
}

function Ukaz-Odtlacok([string]$odtlacok) {
  Write-Host ''
  Write-Host 'Odtlačok kľúča (nie je tajný, pošlite ho pomocníkovi):'
  Write-Host "  $odtlacok"
}

function Over-Zalohu([string]$cesta) {
  $bajty = [IO.File]::ReadAllBytes((Resolve-Path -LiteralPath $cesta).ProviderPath)
  $heslo = Z-Tajneho (Read-Host 'Skopírujte heslo zo správcu hesiel a vložte ho sem (pravým tlačidlom myši), potom Enter. Nebude ho vidieť' -AsSecureString)
  try { $odtlacok = Precitaj-Odtlacok $bajty $heslo }
  catch { throw "Súbor sa týmto heslom nedá otvoriť. Skúste to znova; ak to nepôjde, je zlá kópia súboru alebo heslo. ($($_.Exception.GetBaseException().Message))" }
  Write-Host 'V PORIADKU: záloha sa dá otvoriť a kľúč funguje.'
  Ukaz-Odtlacok $odtlacok
  Write-Host 'Porovnajte ho s odtlačkom, ktorý ste dostali pri vytvorení. Musí byť rovnaký.'
  if ((Read-Host 'Treba znova vložiť hodnoty do GitHubu? Napíšte ano, inak len Enter') -eq 'ano') { Priprav-Pre-Github $bajty $heslo }
  else { Vymaz-Schranku }
}

function Novy-Kluc([string]$kam) {
  $subor = Join-Path $kam $MENO_KLUCA
  # Prepísaný kľúč sa nedá vrátiť, preto sa existujúceho súboru skript nikdy nedotkne.
  if (Test-Path -LiteralPath $subor) { throw "Súbor $subor už existuje. Skript ho neprepíše. Ak ho chcete len overiť, použite voľbu -Over." }

  Write-Host 'Vytváram kľúč, chvíľu počkajte...'
  $heslo = Vytvor-Heslo
  $bajty = Vytvor-Kluc $heslo
  Do-Schranky $heslo
  Write-Host ''
  Write-Host 'HESLO je v schránke. Otvorte správcu hesiel, založte záznam „Poznámkovník podpis“,'
  Write-Host 'do hesla stlačte Ctrl+V a záznam uložte.'
  Pockaj-Na-Enter 'Až keď je uložené, stlačte Enter'
  # Schránka je odteraz prázdna, takže ďalší krok prejde len s heslom, ktoré je naozaj v správcovi hesiel.
  Vymaz-Schranku
  $uspech = $false
  for ($i = 0; $i -lt 3 -and -not $uspech; $i++) {
    $vlozene = Z-Tajneho (Read-Host 'Skúška: heslo skopírujte zo správcu hesiel a vložte sem (pravým tlačidlom myši), potom Enter. Nebude ho vidieť' -AsSecureString)
    $uspech = $vlozene -ceq $heslo
    if (-not $uspech) { Write-Host 'Heslo sa nezhoduje, skúste to ešte raz.' }
  }
  if (-not $uspech) { Vymaz-Schranku; throw 'Heslo nie je uložené správne. Nič sa nevytvorilo, spustite skript znova.' }

  $von = [IO.File]::Open($subor, [IO.FileMode]::CreateNew)
  try { $von.Write($bajty, 0, $bajty.Length); $von.Flush($true) } finally { $von.Dispose() }
  $bajty = [IO.File]::ReadAllBytes($subor)
  $odtlacok = Precitaj-Odtlacok $bajty $vlozene
  [IO.File]::WriteAllText((Join-Path $kam $MENO_ODTLACKU), "$odtlacok`r`n")
  Write-Host ''
  Write-Host "HOTOVO: $subor"
  Ukaz-Odtlacok $odtlacok
  Write-Host "  (je aj v súbore $MENO_ODTLACKU)"
  Priprav-Pre-Github $bajty $vlozene
  Write-Host ''
  Write-Host 'Teraz urobte DVE zálohy súboru a jednu z nich vyskúšajte (návod, kroky 9 až 11).'
  Write-Host 'Bez tohto súboru alebo bez hesla sa aplikácia v telefónoch už nikdy nedá aktualizovať.'
}

# Skúška v GitHub Actions si funkcie načíta bodkou; vtedy sa nič nespustí.
if ($MyInvocation.InvocationName -ne '.') {
  if ($Over) { Over-Zalohu $Over } else { Novy-Kluc $Priecinok }
}
