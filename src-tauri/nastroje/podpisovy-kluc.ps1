# SPDX-License-Identifier: MPL-2.0
#
# Dva podpisové kľúče Poznámkovníka. Prvý (RSA) podpisuje Android aj Windows, druhý (SLH-DSA, FIPS 205) len Windows.
# Sú od seba nezávislé, majú len spoločné heslo. Beží vo Windows (PowerShell 5.1), nič sa neinštaluje.
# Návod: docs/prevadzka/android-kluc.md
#
#   powershell -ExecutionPolicy Bypass -File podpisovy-kluc.ps1                      vytvorí oba kľúče
#   powershell -ExecutionPolicy Bypass -File podpisovy-kluc.ps1 -Over E:\             skúška zálohy (priečinok s oboma súbormi)
#   K obom sa dá pridať  -Papier : heslo bude len na papieri, bez správcu hesiel.
#
# Nič neposiela cez internet. Heslo ani kľúč nevypíše, len ich dá do schránky, keď je to potrebné, a potom schránku
# vymaže. Windows ich nesmie uložiť do histórie schránky ani poslať do iného počítača. Jediná výnimka je -Papier:
# heslo sa ukáže v okne na prepísanie a okno sa hneď potom vyčistí.
param(
  [string]$Over,
  [switch]$Papier,
  [string]$Priecinok = (Get-Location).Path
)
Set-StrictMode -Version 2
$ErrorActionPreference = 'Stop'
# PowerShell nerozlišuje veľké a malé písmená, preto sa mená nesmú zhodovať s premennými vo funkciách.
$MENO_KLUCA = 'poznamkovnik-podpis.p12'
$MENO_DRUHEHO = 'poznamkovnik-podpis2.enc'
$MENO_VEREJNYCH = 'poznamkovnik-verejne.txt'
# Súbor druhého kľúča je v tvare „openssl enc -aes-256-cbc -pbkdf2 -iter 100000 -md sha256“; otvára ho
# scripts/vydanie-android.mjs. Heslo má aspoň 160 bitov, na počte opakovaní preto nezáleží. Nemenná hodnota.
$OPAKOVANI = 100000

function Vytvor-Heslo {
  # 32 znakov z 57 je asi 186 bitov. Bez znakov, ktoré sa pletú (0 O 1 l I).
  $znaky = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789'
  # Na papier len veľké písmená a číslice, písané malé od veľkých nevidno. 32 znakov z 32 je 160 bitov.
  if ($Papier) { $znaky = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789' }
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

# Z tajných bajtov druhého kľúča sa dá verejná časť vypočítať; Windows ju sám vypočítať nevie. Je to koreň najvyššieho
# stromu SLH-DSA-SHA2-128s (FIPS 205, algoritmy 5, 6, 9 a 18): 512 listov, v každom 35 reťazí po 15 krokov.
$KOREN = @'
using System;
using System.Security.Cryptography;
public static class DruhyKluc {
  static byte[] Sucet(SHA256 sha, byte[] pkSeed, byte[] adresa, byte[] sprava) {
    byte[] vstup = new byte[86 + sprava.Length], von = new byte[16];
    Buffer.BlockCopy(pkSeed, 0, vstup, 0, 16);
    Buffer.BlockCopy(adresa, 0, vstup, 64, 22);
    Buffer.BlockCopy(sprava, 0, vstup, 86, sprava.Length);
    Buffer.BlockCopy(sha.ComputeHash(vstup), 0, von, 0, 16);
    return von;
  }
  static byte[] Adresa(int druh, int a, int b, int c) {
    byte[] von = new byte[22];
    von[0] = 6;
    von[9] = (byte)druh;
    int[] slova = { a, b, c };
    for (int i = 0; i < 12; i++) von[10 + i] = (byte)(slova[i / 4] >> (24 - 8 * (i % 4)));
    return von;
  }
  public static byte[] Koren(byte[] skSeed, byte[] pkSeed) {
    using (SHA256 sha = SHA256.Create()) {
      byte[][] uzly = new byte[512][];
      for (int list = 0; list < 512; list++) {
        byte[] konce = new byte[35 * 16];
        for (int retaz = 0; retaz < 35; retaz++) {
          byte[] x = Sucet(sha, pkSeed, Adresa(5, list, retaz, 0), skSeed);
          for (int krok = 0; krok < 15; krok++) x = Sucet(sha, pkSeed, Adresa(0, list, retaz, krok), x);
          Buffer.BlockCopy(x, 0, konce, retaz * 16, 16);
        }
        uzly[list] = Sucet(sha, pkSeed, Adresa(1, list, 0, 0), konce);
      }
      for (int vyska = 1; vyska <= 9; vyska++) {
        byte[][] vyssie = new byte[uzly.Length / 2][];
        for (int i = 0; i < vyssie.Length; i++) {
          byte[] dva = new byte[32];
          Buffer.BlockCopy(uzly[2 * i], 0, dva, 0, 16);
          Buffer.BlockCopy(uzly[2 * i + 1], 0, dva, 16, 16);
          vyssie[i] = Sucet(sha, pkSeed, Adresa(2, 0, vyska, i), dva);
        }
        uzly = vyssie;
      }
      return uzly[0];
    }
  }
}
'@

# 64 bajtov ako vo FIPS 205: SK.seed, SK.prf, PK.seed, PK.root. Prvých 48 je náhoda, posledných 32 je verejná časť.
function Vytvor-Druhy {
  if (-not ('DruhyKluc' -as [type])) { Add-Type -TypeDefinition $KOREN }
  $kluc = New-Object byte[] 48
  $nahoda = [System.Security.Cryptography.RandomNumberGenerator]::Create()
  $nahoda.GetBytes($kluc)
  $nahoda.Dispose()
  , [byte[]]($kluc + [DruhyKluc]::Koren($kluc[0..15], $kluc[32..47]))
}

function Sifra([string]$heslo, [byte[]]$sol) {
  $z = New-Object System.Security.Cryptography.Rfc2898DeriveBytes($heslo, $sol, $OPAKOVANI, [System.Security.Cryptography.HashAlgorithmName]::SHA256)
  $aes = [System.Security.Cryptography.Aes]::Create()
  $aes.Mode = [System.Security.Cryptography.CipherMode]::CBC
  $aes.Padding = [System.Security.Cryptography.PaddingMode]::PKCS7
  $aes.Key = $z.GetBytes(32)
  $aes.IV = $z.GetBytes(16)
  $z.Dispose()
  $aes
}

function Zasifruj-Druhy([byte[]]$kluc, [string]$heslo) {
  $sol = New-Object byte[] 8
  $nahoda = [System.Security.Cryptography.RandomNumberGenerator]::Create()
  $nahoda.GetBytes($sol)
  $nahoda.Dispose()
  $aes = Sifra $heslo $sol
  try { , [byte[]]([System.Text.Encoding]::ASCII.GetBytes('Salted__') + $sol + $aes.CreateEncryptor().TransformFinalBlock($kluc, 0, $kluc.Length)) }
  finally { $aes.Dispose() }
}

# Otvorí súbor druhého kľúča, prepočíta ho a vráti verejnú časť. Zlé heslo aj zmenený súbor sú chyba.
function Precitaj-Druhy([byte[]]$bajty, [string]$heslo) {
  if ($bajty.Length -ne 96 -or [System.Text.Encoding]::ASCII.GetString($bajty, 0, 8) -cne 'Salted__') { throw 'V súbore nie je druhý podpisový kľúč Poznámkovníka.' }
  if (-not ('DruhyKluc' -as [type])) { Add-Type -TypeDefinition $KOREN }
  $aes = Sifra $heslo ([byte[]]$bajty[8..15])
  try { $kluc = $aes.CreateDecryptor().TransformFinalBlock($bajty, 16, 80) } finally { $aes.Dispose() }
  if ($kluc.Length -ne 64 -or [BitConverter]::ToString([DruhyKluc]::Koren($kluc[0..15], $kluc[32..47])) -ne [BitConverter]::ToString($kluc, 48)) {
    throw 'Druhý kľúč v súbore nie je celý.'
  }
  ([BitConverter]::ToString($kluc, 32) -replace '-', '').ToLowerInvariant()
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

# Zmaže aj to, čo je v okne vyššie. Kde sa to nedá (beh bez okna), aspoň odsunie text.
function Vycisti-Okno {
  try { Write-Host "$([char]27)[3J" -NoNewline; Clear-Host } catch { Write-Host ("`n" * 60) }
}

function Ukaz-Na-Papier([string]$heslo) {
  Write-Host ''
  Write-Host 'HESLO. Prepíšte ho na papier veľkými tlačenými písmenami, po štvoriciach:'
  Write-Host ''
  for ($i = 0; $i -lt 8; $i++) { Write-Host "     $($i + 1).   $($heslo.Substring(4 * $i, 4))" }
  Write-Host ''
  Write-Host 'Nula, jednotka, I ani O v ňom nie sú. Okno nefoťte a nikomu neposielajte.'
  Pockaj-Na-Enter 'Keď je na papieri celé, stlačte Enter. Heslo z okna zmizne'
  Vycisti-Okno
}

# Na papieri sú medzery a v okne môže byť vypnutý Caps Lock; na ničom z toho nezáleží.
function Z-Papiera([string]$otazka) { ((Read-Host $otazka) -replace '[\s-]', '').ToUpperInvariant() }

# Skončí, až keď človek z papiera opíše presne to isté heslo. Povie, ktorá štvorica nesedí, nie čo v nej má byť.
function Over-Papier([string]$heslo) {
  while ($true) {
    $opisane = Z-Papiera 'Skúška: opíšte heslo z papiera a stlačte Enter (medzery a malé písmená nevadia)'
    Vycisti-Okno
    if ($opisane -ceq $heslo) { Write-Host 'Heslo na papieri je správne.'; return }
    if ($opisane -ceq 'UKAZ') { Ukaz-Na-Papier $heslo; continue }
    $zle = @(0..7 | Where-Object { $opisane.PadRight(32).Substring(4 * $_, 4) -cne $heslo.Substring(4 * $_, 4) } | ForEach-Object { "$($_ + 1)." })
    if ($opisane.Length -ne 32) { Write-Host "Heslo má 32 znakov, napísali ste ich $($opisane.Length)." }
    if ($zle.Count) { Write-Host "Nesedí štvorica: $($zle -join ' ')" }
    Write-Host 'Pozrite na papier a skúste to znova. Ak je chyba na papieri, napíšte slovo ukaz a heslo sa ukáže ešte raz.'
  }
}

function Priprav-Pre-Github([byte[]]$bajty, [byte[]]$druhy, [string]$heslo) {
  Write-Host ''
  Write-Host 'GITHUB: repozitár poznamkovnik > Settings > Environments > release-android > Add environment secret'
  Do-Schranky ([Convert]::ToBase64String($bajty))
  Write-Host '  1. Name:  ANDROID_KLUC_BASE64'
  Write-Host '     Value: kliknite do poľa a stlačte Ctrl+V (hodnota je dlhá, je to v poriadku)'
  Pockaj-Na-Enter '     Po uložení (Add secret) stlačte Enter'
  Do-Schranky ([Convert]::ToBase64String($druhy))
  Write-Host '  2. Name:  WINDOWS_KLUC_BASE64'
  Write-Host '     Value: kliknite do poľa a stlačte Ctrl+V'
  Pockaj-Na-Enter '     Po uložení (Add secret) stlačte Enter'
  Do-Schranky $heslo
  Write-Host '  3. Name:  ANDROID_KLUC_HESLO'
  Write-Host '     Value: kliknite do poľa a stlačte Ctrl+V'
  Pockaj-Na-Enter '     Po uložení (Add secret) stlačte Enter'
  Vymaz-Schranku
  Write-Host '  Schránka je vymazaná.'
}

function Ukaz-Verejne([string]$prvy, [string]$druhy) {
  Write-Host ''
  Write-Host 'Verejné časti kľúčov (nie sú tajné, pošlite pomocníkovi oba riadky):'
  Write-Host "  androidSha256 $prvy"
  Write-Host "  windowsSlhDsa $druhy"
}

function Over-Zalohu([string]$kde) {
  if (-not (Test-Path -LiteralPath $kde -PathType Container)) { throw "Za -Over patrí priečinok alebo písmeno USB kľúča, na ktorom sú $MENO_KLUCA a $MENO_DRUHEHO." }
  $kde = (Resolve-Path -LiteralPath $kde).ProviderPath
  foreach ($meno in $MENO_KLUCA, $MENO_DRUHEHO) {
    if (-not (Test-Path -LiteralPath (Join-Path $kde $meno))) { throw "Záloha nie je celá, chýba v nej súbor $meno." }
  }
  $bajty = [IO.File]::ReadAllBytes((Join-Path $kde $MENO_KLUCA))
  $druhy = [IO.File]::ReadAllBytes((Join-Path $kde $MENO_DRUHEHO))
  if ($Papier) {
    $heslo = Z-Papiera 'Opíšte heslo z papiera a stlačte Enter (medzery a malé písmená nevadia)'
    Vycisti-Okno
  } else { $heslo = Z-Tajneho (Read-Host 'Skopírujte heslo zo správcu hesiel a vložte ho sem (pravým tlačidlom myši), potom Enter. Nebude ho vidieť' -AsSecureString) }
  $meno = $MENO_KLUCA
  try {
    $odtlacok = Precitaj-Odtlacok $bajty $heslo
    $meno = $MENO_DRUHEHO
    $verejny = Precitaj-Druhy $druhy $heslo
  } catch { throw "Súbor $meno sa týmto heslom nedá otvoriť. Skúste to znova; ak to nepôjde, je zlá kópia súboru alebo heslo. ($($_.Exception.GetBaseException().Message))" }
  Write-Host 'V PORIADKU: záloha sa dá otvoriť a oba kľúče fungujú.'
  Ukaz-Verejne $odtlacok $verejny
  Write-Host 'Porovnajte ich s tými, ktoré ste dostali pri vytvorení. Musia byť rovnaké.'
  if ((Read-Host 'Treba znova vložiť hodnoty do GitHubu? Napíšte ano, inak len Enter') -eq 'ano') { Priprav-Pre-Github $bajty $druhy $heslo }
  else { Vymaz-Schranku }
}

function Uloz-Do-Spravcu([string]$heslo) {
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
  $vlozene
}

function Novy-Kluc([string]$kam) {
  $subor = Join-Path $kam $MENO_KLUCA
  $subor2 = Join-Path $kam $MENO_DRUHEHO
  # Prepísaný kľúč sa nedá vrátiť, preto sa existujúceho súboru skript nikdy nedotkne.
  foreach ($s in $subor, $subor2) {
    if (Test-Path -LiteralPath $s) { throw "Súbor $s už existuje. Skript ho neprepíše. Ak ho chcete len overiť, použite voľbu -Over." }
  }

  Write-Host 'Vytváram kľúče, chvíľu počkajte...'
  $heslo = Vytvor-Heslo
  $bajty = Vytvor-Kluc $heslo
  $druhy = Zasifruj-Druhy (Vytvor-Druhy) $heslo
  if ($Papier) {
    Ukaz-Na-Papier $heslo
    Over-Papier $heslo
    $vlozene = $heslo
  } else { $vlozene = Uloz-Do-Spravcu $heslo }

  foreach ($zapis in @(@{ kam = $subor; co = $bajty }, @{ kam = $subor2; co = $druhy })) {
    $von = [IO.File]::Open($zapis.kam, [IO.FileMode]::CreateNew)
    try { $von.Write($zapis.co, 0, $zapis.co.Length); $von.Flush($true) } finally { $von.Dispose() }
  }
  $bajty = [IO.File]::ReadAllBytes($subor)
  $druhy = [IO.File]::ReadAllBytes($subor2)
  $odtlacok = Precitaj-Odtlacok $bajty $vlozene
  $verejny = Precitaj-Druhy $druhy $vlozene
  [IO.File]::WriteAllText((Join-Path $kam $MENO_VEREJNYCH), "androidSha256 $odtlacok`r`nwindowsSlhDsa $verejny`r`n")
  Write-Host ''
  Write-Host "HOTOVO: $subor"
  Write-Host "        $subor2"
  Ukaz-Verejne $odtlacok $verejny
  Write-Host "  (sú aj v súbore $MENO_VEREJNYCH)"
  Priprav-Pre-Github $bajty $druhy $vlozene
  Write-Host ''
  Write-Host 'Teraz urobte DVE zálohy oboch súborov a jednu z nich vyskúšajte (návod, kroky 10 až 12).'
  Write-Host 'Bez týchto súborov alebo bez hesla sa aplikácia v telefónoch a počítačoch už nikdy nedá aktualizovať.'
}

# Skúška v GitHub Actions si funkcie načíta bodkou; vtedy sa nič nespustí.
if ($MyInvocation.InvocationName -ne '.') {
  if ($Over) { Over-Zalohu $Over } else { Novy-Kluc $Priecinok }
}
