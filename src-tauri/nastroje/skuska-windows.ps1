# SPDX-License-Identifier: MPL-2.0
# Spusti skuska_windows.mjs na stroji GitHubu: raz pod prihlasenym uctom, raz pod novym beznym uctom bez prav spravcu.
# Texty su bez diakritiky, aby ich precital aj Windows PowerShell 5.1.
#   .\skuska-windows.ps1 -Instalator <exe> -Novsi <exe> -Snimky <priecinok> -Ucet bezny|prihlaseny
param(
  [Parameter(Mandatory)][string]$Instalator,
  [Parameter(Mandatory)][string]$Novsi,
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
  cmd /c "`"$node`" `"$PSScriptRoot\skuska_windows.mjs`" `"$Instalator`" `"$Novsi`" `"$Snimky`" $Ucet > `"$PSScriptRoot\vystup.txt`" 2>&1"
  exit $LASTEXITCODE
}

$kde = "C:\skuska-$Ucet"
New-Item -ItemType Directory -Force $kde, "$kde\snimky" | Out-Null
Copy-Item $PSScriptRoot\skuska-windows.ps1, $PSScriptRoot\skuska_windows.mjs $kde
Copy-Item $Instalator "$kde\stara.exe"
Copy-Item $Novsi "$kde\nova.exe"
Set-Content "$kde\node.txt" $node
Set-Content "$kde\vystup.txt" ''
$volby = @{ FilePath = 'powershell'; WorkingDirectory = $kde; PassThru = $true
  ArgumentList = "-NoProfile -ExecutionPolicy Bypass -File $kde\skuska-windows.ps1 -Instalator $kde\stara.exe -Novsi $kde\nova.exe -Snimky $kde\snimky -Ucet $Ucet -Vnutri" }
if ($Ucet -eq 'bezny') {
  # Heslo vznikne tu a nikam sa nezapise; ucet zanikne aj so strojom.
  $heslo = ConvertTo-SecureString ([guid]::NewGuid().ToString() + 'aB1!') -AsPlainText -Force
  New-LocalUser bezny -Password $heslo | Out-Null
  Add-LocalGroupMember -SID S-1-5-32-545 -Member bezny
  icacls $kde /grant 'bezny:(OI)(CI)F' /T /Q | Out-Null
  $volby.Credential = New-Object System.Management.Automation.PSCredential("$env:COMPUTERNAME\bezny", $heslo)
  $volby.LoadUserProfile = $true
}
[Console]::OutputEncoding = [Text.Encoding]::UTF8
$proces = Start-Process @volby
$null = $proces.Handle
$vypisane = 0
do {
  $koniec = $proces.WaitForExit(5000)
  $riadky = @(Get-Content "$kde\vystup.txt" -Encoding UTF8 -ErrorAction SilentlyContinue)
  if ($riadky.Count -gt $vypisane) { $riadky[$vypisane..($riadky.Count - 1)] | Write-Host; $vypisane = $riadky.Count }
} until ($koniec)
New-Item -ItemType Directory -Force $Snimky | Out-Null
Copy-Item "$kde\snimky\*" $Snimky
exit $proces.ExitCode
