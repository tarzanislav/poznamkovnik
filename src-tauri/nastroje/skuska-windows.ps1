# SPDX-License-Identifier: MPL-2.0
# Spusti skuska_windows.mjs na stroji GitHubu: pod novym beznym uctom bez prav spravcu, alebo pod prihlasenym, ktoremu patri
# obrazovka. Ten je vzdy spravca; premennu prostredia na ladenie mu WebView2 ignoruje, politiku stroja nie.
# Texty su bez diakritiky, aby ich precital aj Windows PowerShell 5.1.
#   .\skuska-windows.ps1 -Instalator <exe> -Skusobne <priecinok> -Snimky <priecinok> -Ucet bezny|prihlaseny
param(
  [Parameter(Mandatory)][string]$Instalator,
  [Parameter(Mandatory)][string]$Skusobne,
  [Parameter(Mandatory)][string]$Snimky,
  [Parameter(Mandatory)][ValidateSet('bezny', 'prihlaseny')][string]$Ucet,
  [switch]$Vnutri
)
$ErrorActionPreference = 'Stop'
$node = (Get-Command node -ErrorAction SilentlyContinue).Source

if ($Vnutri) {
  # Novy proces dostal prostredie toho, kto ho spustil; priecinky musia patrit tomuto uctu.
  $env:USERPROFILE = [Environment]::GetFolderPath('UserProfile')
  $env:LOCALAPPDATA = [Environment]::GetFolderPath('LocalApplicationData')
  $env:APPDATA = [Environment]::GetFolderPath('ApplicationData')
  $env:TEMP = $env:TMP = Join-Path $env:LOCALAPPDATA 'Temp'
  New-Item -ItemType Directory -Force $env:TEMP | Out-Null
  $node = Get-Content "$PSScriptRoot\node.txt"
  cmd /c "`"$node`" `"$PSScriptRoot\skuska_windows.mjs`" `"$Instalator`" `"$Skusobne`" `"$Snimky`" $Ucet > `"$PSScriptRoot\vystup.txt`" 2>&1"
  Set-Content "$PSScriptRoot\kod.txt" $LASTEXITCODE
  exit
}

# Skuska nesmie zakladat ucty na ostrom serveri: miesto na nom patri ludom. Jeho mena na stroji GitHubu nikam nevedu.
if ($env:GITHUB_ACTIONS) {
  $adresy = Get-Content "$PSScriptRoot\..\..\adresy.json" -Raw | ConvertFrom-Json
  $mena = @($adresy.sync, $adresy.syncSkuska) | ForEach-Object { ([Uri]$_).Host }
  Add-Content "$env:SystemRoot\System32\drivers\etc\hosts" (($mena | ForEach-Object { "`r`n0.0.0.0 $_" }) -join '')
  Clear-DnsClientCache
  foreach ($meno in $mena) {
    # Pre meno, ktore vedie na 0.0.0.0, hlasi system chybu "ziadny udaj"; aj to znamena, ze nikam nevedie. Preto rozhoduje
    # adresa, ak nejaka je, a pokus o spojenie. To iste si pred zalozenim uctu overi skuska priamo v aplikacii.
    $adresa = try { [Net.Dns]::GetHostAddresses($meno).IPAddressToString } catch [Net.Sockets.SocketException] { $null }
    $spojenie = New-Object Net.Sockets.TcpClient
    $ide = try { $spojenie.ConnectAsync($meno, 443).Wait(5000) } catch { $false } finally { $spojenie.Dispose() }
    if ($ide -or ($adresa | Where-Object { $_ -ne '0.0.0.0' })) { throw "Adresa $meno je z tohto stroja dostupna." }
    Write-Host "Adresa $meno z tohto stroja nikam nevedie."
  }
}

# Nech je na stroji den: v tichych hodinach (22:00 az 7:00) pripomienky spravne nezvonia a vecer sa neda odlozit o hodinu.
$hodina = [DateTime]::UtcNow.Hour
Set-TimeZone -Id $(if ($hodina -lt 7) { 'UTC+12' } elseif ($hodina -lt 18) { 'UTC' } else { 'UTC-08' })
$kde = "C:\skuska-$Ucet"
New-Item -ItemType Directory -Force $kde, "$kde\snimky" | Out-Null
Copy-Item $PSScriptRoot\skuska-windows.ps1, $PSScriptRoot\skuska_windows.mjs, $PSScriptRoot\skuska_oddychu.mjs $kde
Copy-Item $Instalator "$kde\instalator.exe"
Copy-Item $Skusobne "$kde\skusobne" -Recurse
Set-Content "$kde\node.txt" $node
Set-Content "$kde\vystup.txt" ''
$prepinace = "-NoProfile -ExecutionPolicy Bypass -File $kde\skuska-windows.ps1 -Instalator $kde\instalator.exe -Skusobne $kde\skusobne -Snimky $kde\snimky -Ucet $Ucet -Vnutri"
if ($Ucet -eq 'bezny') {
  # Heslo vznikne tu a nikam sa nezapise; ucet zanikne aj so strojom.
  $heslo = ConvertTo-SecureString ([guid]::NewGuid().ToString() + 'aB1!') -AsPlainText -Force
  New-LocalUser bezny -Password $heslo | Out-Null
  Add-LocalGroupMember -SID S-1-5-32-545 -Member bezny
  icacls $kde /grant 'bezny:(OI)(CI)F' /T /Q | Out-Null
  $prihlasenie = New-Object System.Management.Automation.PSCredential("$env:COMPUTERNAME\bezny", $heslo)
  # Okno ostane vidno: klavesy sa z bezneho uctu nedaju poslat, kym je vpredu okno spravcu.
  Start-Process powershell $prepinace -WorkingDirectory $kde -Credential $prihlasenie -LoadUserProfile
} else {
  $politika = 'HKLM:\SOFTWARE\Policies\Microsoft\Edge\WebView2\AdditionalBrowserArguments'
  New-Item $politika -Force | Out-Null
  Set-ItemProperty $politika 'poznamkovnik.exe' '--remote-debugging-port=0'
  Start-Process powershell $prepinace -WorkingDirectory $kde
}
[Console]::OutputEncoding = [Text.Encoding]::UTF8
$vypisane = 0
$najneskor = (Get-Date).AddMinutes(20)
do {
  Start-Sleep 5
  $koniec = (Test-Path "$kde\kod.txt") -or (Get-Date) -gt $najneskor
  $riadky = @(Get-Content "$kde\vystup.txt" -Encoding UTF8 -ErrorAction SilentlyContinue)
  if ($riadky.Count -gt $vypisane) { $riadky[$vypisane..($riadky.Count - 1)] | Write-Host; $vypisane = $riadky.Count }
} until ($koniec)
New-Item -ItemType Directory -Force $Snimky | Out-Null
Copy-Item "$kde\snimky\*" $Snimky
if (-not (Test-Path "$kde\kod.txt")) { Write-Host 'CHYBA       skuska neskoncila do 20 minut'; exit 1 }
exit [int](Get-Content "$kde\kod.txt")
