// SPDX-License-Identifier: MPL-2.0
// Skúška inštalátora a aplikácie na skutočnom Windows (0015). Na stránku sa pripája cez ladiace rozhranie WebView2, ktoré
// zapína premenná prostredia alebo politika stroja, nie zmena aplikácie.
//   node skuska_windows.mjs <inštalátor> <skúšobné zostavy> <priečinok na snímky> <bezny | prihlaseny>
// Skúšobné zostavy (windows.yml): stara.exe, nova.exe a windows.json. Poznajú skúšobný kľúč a vydania si berú z tohto stroja.
// Beží dvakrát (skuska-windows.ps1): „bezny“ je nový účet bez práv správcu a prejde všetko; „prihlaseny“ je ten, ktorému patrí
// obrazovka stroja, a skúša len to, na čo treba myš: ikonu pri hodinách a ťuknutie na oznámenie.

import { execFileSync, spawn } from 'node:child_process'
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { join } from 'node:path'

const [instalator, skusobne, snimky, kto] = process.argv.slice(2)
const novsi = join(skusobne, 'nova.exe')
const { LOCALAPPDATA, APPDATA } = process.env
/** Rovnaká ako v kroku „Zostavenie“ vo windows.yml; vyššia než každá skutočná. */
const VERZIA_NOVEJ = '99.0.0'
const PRIECINOK = join(LOCALAPPDATA, 'Poznámkovník')
const EXE = join(PRIECINOK, 'poznamkovnik.exe')
const DATA = join(LOCALAPPDATA, 'app.poznamkovnik')
const KLUC = join(DATA, 'uschova', 'zariadenie.bin')
const START = join(APPDATA, 'Microsoft', 'Windows', 'Start Menu', 'Programs', 'Poznámkovník.lnk')
const POZNAMKA = 'Poznámka zo skúšky'
const TELO = 'telo poznámky ľščťž musí ostať celé'
mkdirSync(snimky, { recursive: true })

const pockaj = (ms) => new Promise((h) => setTimeout(h, ms))
let chyby = 0
const over = (podmienka, text) => {
  console.log(`${podmienka ? 'v poriadku ' : 'CHYBA      '} ${text}`)
  if (!podmienka) chyby++
}
const info = (text) => console.log(`            ${text}`)
async function skusaj(praca, pokusov = 60, odstup = 500) {
  for (let i = 0; ; i++) {
    try {
      return await praca()
    } catch (chyba) {
      if (i >= pokusov) throw chyba
      await pockaj(odstup)
    }
  }
}
const nastane = (co, pokusov, odstup) => skusaj(async () => { if (!(await co())) throw new Error('ešte nie') }, pokusov, odstup).then(() => true, () => false)

// ── Windows ──
// Skript ide zakódovaný, aby v ňom prešla diakritika. „exit 0“: PowerShell by inak ohlásil chybu aj za posledný príkaz, ktorý len nič nenašiel.
const ps = (skript) => execFileSync('powershell', ['-NoProfile', '-NonInteractive', '-EncodedCommand', Buffer.from(`$ProgressPreference = 'SilentlyContinue'; [Console]::OutputEncoding = [Text.Encoding]::UTF8; ${skript}; exit 0`, 'utf16le').toString('base64')], { encoding: 'utf8', maxBuffer: 16 << 20 }).trim()
const USER32 = `Add-Type -Name U -Namespace W -UsingNamespace System.Text -MemberDefinition '
[DllImport("user32.dll")] public static extern void keybd_event(byte k, byte s, uint f, UIntPtr e);
[DllImport("user32.dll")] public static extern bool RegisterHotKey(IntPtr h, int id, uint m, uint k);
[DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
[DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr h, out uint p);
[DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern IntPtr FindWindow(string t, string m);
[DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr h);
[DllImport("user32.dll")] public static extern bool PostMessage(IntPtr h, uint m, IntPtr w, IntPtr l);
[DllImport("user32.dll")] public static extern bool SetCursorPos(int x, int y);
[DllImport("user32.dll")] public static extern void mouse_event(uint f, int x, int y, uint d, UIntPtr e);
public struct RECT { public int L, T, R, B; }
[DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr h, out RECT r);
[DllImport("user32.dll")] public static extern IntPtr SendMessage(IntPtr h, uint m, IntPtr w, IntPtr l);
[DllImport("user32.dll")] public static extern int GetMenuItemCount(IntPtr m);
[DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern int GetMenuString(IntPtr m, uint i, StringBuilder s, int n, uint f);'; $okno = [W.U]::FindWindow([NullString]::Value, 'Poznámkovník');`
const beziace = () => Number(ps(`@(Get-Process poznamkovnik -ErrorAction SilentlyContinue).Count`))
/** Vidno okno aplikácie? */
const maOkno = () => ps(`${USER32} [W.U]::IsWindowVisible($okno)`) === 'True'
/** To isté, čo krížik v rohu okna. */
const zavriOkno = () => ps(`${USER32} [void][W.U]::PostMessage($okno, 0x10, [IntPtr]::Zero, [IntPtr]::Zero)`)
const register = (cesta, meno) => ps(`(Get-ItemProperty -LiteralPath 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\${cesta}' -ErrorAction SilentlyContinue).'${meno}'`)
const verziaVoWindows = () => register('Uninstall\\Poznámkovník', 'DisplayVersion')
/** Stlačí klávesy naraz a pustí ich; `$k` je pole kódov. */
const KLAVES = `function Stlac($k) { foreach ($x in $k) { [W.U]::keybd_event($x, 0, 0, [UIntPtr]::Zero); Start-Sleep -Milliseconds 40 }
  $k = @($k); [array]::Reverse($k); foreach ($x in $k) { [W.U]::keybd_event($x, 0, 2, [UIntPtr]::Zero) } }`
const stlac = (...klavesy) => ps(`${USER32} ${KLAVES}; Stlac @(${klavesy.join(',')})`)
const vPopredi = () => ps(`${USER32} [uint32]$p = 0; [void][W.U]::GetWindowThreadProcessId([W.U]::GetForegroundWindow(), [ref]$p); (Get-Process -Id $p).ProcessName`)
const oznamenia = () => ps(`[void][Windows.UI.Notifications.ToastNotificationManager, Windows.UI.Notifications, ContentType = WindowsRuntime]
  [Windows.UI.Notifications.ToastNotificationManager]::History.GetHistory('app.poznamkovnik') | ForEach-Object { $_.Content.GetXml() }`).replaceAll('\u00a0', ' ')
/** Myš, klávesnica a to, čo je na paneli úloh a pod kurzorom klávesnice, tak ako to vidí čítačka obrazovky. */
const MYS = `${USER32} ${KLAVES}; Add-Type -AssemblyName UIAutomationClient, UIAutomationTypes, WindowsBase
  $a = [Windows.Automation.AutomationElement]
  function Meno($e) { $e.Current.Name -replace [char]0xA0, ' ' }
  function Tukni($x, $y, $dole = 2, $hore = 4) { [void][W.U]::SetCursorPos($x, $y); Start-Sleep -Milliseconds 200
    [W.U]::mouse_event($dole, 0, 0, 0, [UIntPtr]::Zero); [W.U]::mouse_event($hore, 0, 0, 0, [UIntPtr]::Zero); Start-Sleep -Milliseconds 1200 }
  function NaPaneli($text) { $p = New-Object Windows.Automation.PropertyCondition($a::ControlTypeProperty, [Windows.Automation.ControlType]::Button)
    $okna = $a::RootElement.FindAll('Children', [Windows.Automation.Condition]::TrueCondition) | Where-Object { $_.Current.ClassName -match 'Shell_TrayWnd|XamlIsland' }
    $okna | ForEach-Object { $_.FindAll('Descendants', $p) } | Where-Object { (Meno $_) -like "*$text*" } | Select-Object -First 1 | ForEach-Object { $_.Current.BoundingRectangle } }`
/** Otvorí ponuku ikony pri hodinách a vyberie z nej. Vráti, čo v ponuke bolo. */
const zPonuky = (polozka, foto) => ps(`${MYS}
  $r = NaPaneli 'Poznámkovník'
  if (-not $r) { $sipka = NaPaneli 'Hidden Icons'; Tukni ($sipka.X + $sipka.Width / 2) ($sipka.Y + $sipka.Height / 2); $r = NaPaneli 'Poznámkovník' }
  if (-not $r) { 'ikona nie je'; exit 0 }
  Tukni ($r.X + $r.Width / 2) ($r.Y + $r.Height / 2) 8 16
  ${foto ? fotka(foto) : ''}
  $m = [W.U]::FindWindow('#32768', [NullString]::Value); $h = [W.U]::SendMessage($m, 0x1E1, [IntPtr]::Zero, [IntPtr]::Zero); $k = [W.U]::GetMenuItemCount($h)
  $veci = @(for ($i = 0; $i -lt $k; $i++) { $s = New-Object Text.StringBuilder 200; [void][W.U]::GetMenuString($h, $i, $s, 200, 0x400); $s.ToString() })
  $veci -join ' | '
  $i = 0; while ($i -lt $k -and $veci[$i] -notlike '${polozka}*') { $i++ }
  if ($i -lt $k) { $o = New-Object W.U+RECT; [void][W.U]::GetWindowRect($m, [ref]$o); Tukni (($o.L + $o.R) / 2) ($o.T + ($o.B - $o.T) * ($i + 0.5) / $k) }`)
/**
 * Klávesnicou prejde na oznámenie alebo na tlačidlo v ňom a stlačí Enter: najprv na to, ktoré práve svieti (Windows + Shift +
 * V), potom v zozname oznámení (Windows + N). Okná oznámení v zozname okien nie sú, myš by ich hľadala naslepo.
 */
function naOznameni(text) {
  const skus = (...klavesy) => ps(`${MYS}
    Stlac @(${klavesy.join(',')}); Start-Sleep -Milliseconds 1500; $videne = @()
    for ($i = 0; $i -lt 12; $i++) {
      try { $m = Meno $a::FocusedElement } catch { $m = '' }
      $videne += $m
      if ($m -like '*${text}*') { Stlac @(0x0D); 'ano'; exit 0 }
      Stlac @(0x09); Start-Sleep -Milliseconds 300
    }
    $videne -join ' | '`)
  const svieti = skus('0x5B', '0x10', '0x56')
  if (svieti === 'ano') return svieti
  snimka(`zoznam-${text.split(' ')[0]}`)
  const zoznam = skus('0x5B', '0x4E')
  return zoznam === 'ano' ? zoznam : `${svieti} || v zozname ${zoznam}`
}
/** Pamäť aplikácie aj s procesmi prehliadača v nej, v MB. */
const pamat = () => Math.round(Number(ps(`(Get-Process poznamkovnik, msedgewebview2 -ErrorAction SilentlyContinue | Measure-Object PrivateMemorySize64 -Sum).Sum`)) / 1e6)
/** Celá obrazovka, teda aj panel úloh a oznámenia. */
const fotka = (meno) => `Add-Type -AssemblyName System.Windows.Forms, System.Drawing
  $v = [Windows.Forms.SystemInformation]::VirtualScreen; $b = New-Object Drawing.Bitmap $v.Width, $v.Height
  [Drawing.Graphics]::FromImage($b).CopyFromScreen($v.Location, [Drawing.Point]::Empty, $v.Size); $b.Save('${join(snimky, `${meno}.png`)}')`
function snimka(meno) {
  try {
    ps(fotka(meno))
  } catch (chyba) {
    info(`snímka ${meno} sa nepodarila: ${String(chyba.message).split('\n')[0]}`)
  }
}

// ── aplikácia ──
function spusti(prepinace = [], navyse = '') {
  const dieta = spawn(EXE, prepinace, { detached: true, stdio: 'ignore', env: { ...process.env, WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS: `--remote-debugging-port=0 ${navyse}`.trim() } })
  dieta.unref()
  return dieta
}
/** Port si vyberie prehliadač sám a zapíše ho do svojho priečinka; pevný by mohol byť na stroji obsadený. */
const PORT = join(DATA, 'EBWebView', 'DevToolsActivePort')
const ladenie = () => (existsSync(PORT) ? { port: readFileSync(PORT, 'utf8').split('\n')[0].trim() } : undefined)
async function ukonci() {
  s?.zavri()
  execFileSync(EXE, ['--ukonci'])
  // Prehliadač vnútri aplikácie končí o chvíľu neskôr; ďalšie pripojenie nesmie trafiť starú stránku.
  const { port } = ladenie() ?? {}
  if (port) await nastane(() => fetch(`http://127.0.0.1:${port}/json`).then(() => false, () => true), 40, 250)
  rmSync(PORT, { force: true })
}

const strany = async () => (await fetch(`http://127.0.0.1:${ladenie()?.port ?? 1}/json`)).json()
/** Pripojí sa na bežiacu stránku. */
async function pripoj() {
  const adresa = await skusaj(async () => {
    const strana = (await strany()).find((s) => s.url.startsWith('https://tauri.localhost'))
    if (!strana) throw new Error('stránka ešte nie je načítaná')
    return strana.webSocketDebuggerUrl
  }, 120).catch((chyba) => {
    snimka('nepripojene')
    info(ps(`Get-CimInstance Win32_Process -Filter "Name='poznamkovnik.exe' OR Name='msedgewebview2.exe'" | ForEach-Object { "$($_.ProcessId) $($_.Name) $($_.CommandLine)" }
      Get-Process poznamkovnik -ErrorAction SilentlyContinue | ForEach-Object { "okno: $($_.MainWindowTitle), odpovedá: $($_.Responding)" }
      Get-WinEvent -FilterHashtable @{ LogName = 'Application'; Level = 1, 2; StartTime = (Get-Date).AddMinutes(-5) } -ErrorAction SilentlyContinue | ForEach-Object { $_.Message }`))
    for (const kde of [DATA, join(DATA, 'EBWebView')]) info(`${kde}: ${existsSync(kde) ? readdirSync(kde).join(', ') : 'nie je'}`)
    throw chyba
  })
  const strana = await pripojStranu(adresa)
  await skusaj(async () => { if (!(await strana.vyhodnot(`document.readyState === 'complete' && document.querySelector('#app')?.childElementCount > 0`))) throw new Error('rozhranie sa nevykreslilo') })
  return strana
}
async function pripojStranu(adresa) {
  const ws = new WebSocket(adresa)
  await new Promise((h, z) => ((ws.onopen = h), (ws.onerror = z)))
  let cislo = 0
  const cakaju = new Map()
  const konzola = []
  ws.onmessage = ({ data }) => {
    const m = JSON.parse(data)
    if (m.id) cakaju.get(m.id)?.(m)
    if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error') konzola.push(m.params.entry.text)
    // Pád obrazovky zachytí aplikácia sama a chybu len vypíše.
    if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') konzola.push(m.params.args.map((x) => x.description ?? String(x.value)).join(' '))
    if (m.method === 'Runtime.exceptionThrown') konzola.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text)
  }
  const posli = (method, params = {}) => new Promise((h) => (cakaju.set(++cislo, h), ws.send(JSON.stringify({ id: cislo, method, params }))))
  await posli('Runtime.enable')
  await posli('Log.enable')
  const vyhodnot = async (expression) => {
    const { result } = await posli('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true, userGesture: true })
    if (result.exceptionDetails) throw new Error(JSON.stringify(result.exceptionDetails.exception ?? result.exceptionDetails.text))
    return result.result.value
  }
  /** Vráti `{ ok }` alebo `{ kod }`. */
  const volaj = (prikaz, argumenty = {}) =>
    vyhodnot(`window.__TAURI_INTERNALS__.invoke(${JSON.stringify(prikaz)}, ${JSON.stringify(argumenty)}).then((ok) => ({ ok }), (e) => ({ kod: e?.code ?? String(e) }))`)
  /** Len obsah okna, ostrý aj pri inej mierke. */
  const obrazok = async (meno) => writeFileSync(join(snimky, `${meno}.png`), Buffer.from((await posli('Page.captureScreenshot')).result.data, 'base64'))
  return { posli, vyhodnot, volaj, konzola, obrazok, zavri: () => ws.close() }
}
let s
const klikni = (text) => skusaj(() => s.vyhodnot(`(() => {
  const t = [...document.querySelectorAll('button, [role=radio], label')].find((b) => /${text}/.test(b.textContent.trim()) && b.checkVisibility())
  if (!t) throw new Error(${JSON.stringify(`na obrazovke nie je ${text}`)})
  t.click()
  return true
})()`), 40)
const chod = (kam) => s.vyhodnot(`(location.hash = '#/${kam}', true)`)
const maUcet = () => nastane(() => s.vyhodnot(`!!document.querySelector('.appka')`), 80)
const viditelna = () => s.vyhodnot('document.visibilityState')
/** Zoznam sa kreslí z odpisu, názov by v ňom svietil, aj keby sa obsah stratil; preto sa poznámka otvorí a číta sa jej telo. */
async function precitajTelo() {
  await chod('poznamky')
  return nastane(async () => (await s.vyhodnot(`(() => {
    const telo = document.querySelector('.telo-poznamky')
    if (telo) return telo.innerText
    ;[...document.querySelectorAll('.zoznam li .nazov')].find((n) => n.innerText.includes(${JSON.stringify(POZNAMKA)}))?.click()
    return ''
  })()`)).includes(TELO), 60)
}
async function napis(pole, text) {
  await s.vyhodnot(`(() => { const p = document.querySelector(${JSON.stringify(pole)}); p.focus()
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(p), 'value').set.call(p, ${JSON.stringify(text)}); p.dispatchEvent(new Event('input', { bubbles: true })); return true })()`)
}

const rychlyZapis = async () => (await viditelna()) === 'visible' && (await s.vyhodnot(`document.activeElement?.tagName === 'TEXTAREA' && !!document.activeElement.closest('dialog[open]')`))
const zavriDialog = () => s.vyhodnot(`(document.querySelector('dialog[open]')?.dispatchEvent(new Event('cancel', { cancelable: true })), true)`)
const POLE = 'main input:not([type=radio]):not([type=checkbox]), main textarea'
/** Zapíše pripomienku tak ako človek, zavrie okno a počká, kým zaznie. */
async function pripomienka(co, nadpis) {
  await chod('pripomienky')
  await skusaj(async () => { if (!(await s.vyhodnot(`!!document.querySelector(${JSON.stringify(POLE)})`))) throw new Error('pole nie je') })
  // Aspoň 50 sekúnd dopredu, na celú minútu.
  const kedy = new Date(Math.ceil((Date.now() + 50_000) / 60_000) * 60_000)
  await napis(POLE, `dnes ${kedy.getHours()}:${String(kedy.getMinutes()).padStart(2, '0')} ${co}`)
  await pockaj(500)
  await s.vyhodnot(`(document.querySelector(${JSON.stringify(POLE)}).form?.requestSubmit(), true)`)
  over(await nastane(() => s.vyhodnot(`document.querySelector('main').innerText.includes(${JSON.stringify(nadpis)})`), 20), `pripomienka „${nadpis}“ na ${kedy.toLocaleTimeString()} je zapísaná`)
  await pockaj(1500)
  zavriOkno()
  await nastane(async () => (await viditelna()) === 'hidden', 20)
  over(!oznamenia().includes(nadpis), 'pred časom nezaznela')
  await pockaj(kedy - Date.now() - 1500)
  const zaznela = await nastane(() => oznamenia().includes(nadpis), 60, 250)
  const meska = Date.now() - kedy
  over(zaznela && meska < 5000, `pri zavretom okne zaznela systémovým oznámením, najviac ${meska} ms po čase`)
}

// ── inštalácia bez práv správcu ──
process.on('uncaughtException', (chyba) => {
  console.log(`CHYBA       skúška sa zastavila: ${chyba.stack}`)
  snimka('zastavene')
  // Druhý účet skúša v tej istej relácii Windows; bežiaca aplikácia by mu prekážala.
  try { ps('Stop-Process -Name poznamkovnik -Force -ErrorAction SilentlyContinue') } catch { /* už nebeží */ }
  process.exit(1)
})
const spravca = ps(`([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)`) === 'True'
over(!spravca || kto === 'prihlaseny', `skúša to účet „${kto}“${spravca ? ' s právami správcu' : ' bez práv správcu'}`)
info(ps(`(Get-CimInstance Win32_OperatingSystem).Caption + ' ' + [Environment]::OSVersion.Version`))
execFileSync(instalator, ['/S'])
over(existsSync(EXE) && existsSync(START), `nainštalované potichu do ${PRIECINOK}, odkaz je v ponuke Štart`)
const STARA = verziaVoWindows()
over(/^\d+\.\d+\.\d+$/.test(STARA), `verzia medzi aplikáciami ${STARA}`)

// ── prvé spustenie ──
spusti()
s = await pripoj()
await pockaj(2500)
snimka('1-prve-spustenie')
const zaklad = await s.vyhodnot(`(async () => ({
  povod: location.origin, bezpecny: isSecureContext, zamky: 'locks' in navigator, trvale: await navigator.storage.persist(),
  webview: navigator.userAgent.match(/Edg\\/([\\d.]+)/)?.[1], zdielanie: typeof navigator.share, sirka: innerWidth, vyska: innerHeight, mierka: devicePixelRatio, jazyk: navigator.language }))()`)
info(JSON.stringify(zaklad))
over(zaklad.povod === 'https://tauri.localhost' && zaklad.bezpecny && zaklad.zamky, `pôvod ${zaklad.povod}, bezpečný kontext, zámky`)
over(!(await s.vyhodnot(`!!document.querySelector('.appka')`)), 'čistá inštalácia ukáže uvítanie')
// Účet na ostrom serveri zaberá miesto ľuďom. Skúška ho založí, len keď aplikácia na tomto stroji server nenájde (skuska-windows.ps1).
const server = await s.vyhodnot(`(async () => { const adresa = /https:\\/\\/sync[^ ;]*/.exec(document.querySelector('meta[http-equiv=Content-Security-Policy]').content)[0]
  return { adresa, ide: await fetch(adresa, { mode: 'no-cors' }).then(() => true, () => false) } })()`)
if (server.ide) throw new Error(`${server.adresa} je z tohto stroja dostupná, účet sa nezaloží`)
over(true, `${server.adresa} z aplikácie dostupná nie je`)
await s.vyhodnot(`(document.querySelector('button.hlavne.velke').click(), true)`)
over(await maUcet(), 'nový účet vznikol')
// Server synchronizácie skúška nemá, nedostupná adresa preto nie je chyba obalu.
const chybyKonzoly = s.konzola.filter((r) => !/net::ERR_|WebSocket connection/.test(r))
over(chybyKonzoly.length === 0, `konzola bez chýb ${JSON.stringify(chybyKonzoly)}`)
await chod('nastavenia')
await klikni('^Slovenčina$')

// ── DOČASNÉ: meranie prototypu lístkov (0015) ──
if (process.env.GITHUB_ACTIONS || process.env.PROTOTYP) await prototyp()
// ── myšou: ikona pri hodinách a oznámenie ──
const odinstaluj = (...prepinace) => {
  // Bez `_?=` by sa odinštalovanie skopírovalo inam a skončilo hneď; takto sa naň dá počkať.
  execFileSync(join(PRIECINOK, 'uninstall.exe'), ['/S', ...prepinace, `_?=${PRIECINOK}`], { windowsVerbatimArguments: true })
}
function koniec() {
  console.log(chyby ? `\n${chyby} chýb` : '\nVšetko prešlo')
  process.exit(chyby ? 1 : 0)
}
if (kto === 'prihlaseny') {
  zavriOkno()
  await nastane(async () => (await viditelna()) === 'hidden', 20)
  const ponuka = zPonuky('Zapísať', '1-ponuka-pri-hodinach')
  over(ponuka === 'Otvoriť | Zapísať | Ukončiť (pripomienky sa neozvú)', `ponuka pri hodinách: ${ponuka}`)
  over(await nastane(rychlyZapis, 20), '„Zapísať“ otvorí okno s rýchlym zápisom')
  await zavriDialog()

  // V režime Nerušiť oznámenie nesvieti, len čaká v zozname. Stroj ho niekedy má zapnutý, preto sa číta jeho stav.
  stlac('0x5B', '0x4E')
  const nerusit = ps(`Start-Sleep 2; ${MYS} $f = $a::FocusedElement; $m = Meno $f
    if ($m -notmatch 'disturb') { $m; exit 0 }
    $t = $f.GetCurrentPattern([Windows.Automation.TogglePattern]::Pattern); $bolo = $t.Current.ToggleState
    for ($i = 0; $i -lt 5 -and $t.Current.ToggleState -ne 'Off'; $i++) { $t.Toggle(); Start-Sleep 1 }
    "$m $bolo, teraz $($t.Current.ToggleState)"`)
  info(`zoznam oznámení otvorený: ${nerusit}`)
  stlac('0x1B')
  await pripomienka('zobrať kostým', 'Zobrať kostým')
  snimka('2-oznamenie')
  const tuknute = naOznameni('Zobrať kostým')
  over(tuknute === 'ano', `oznámenie sa dá otvoriť${tuknute === 'ano' ? '' : `; na obrazovke je ${tuknute}`}`)
  const vOkne = () => s.vyhodnot(`[...document.querySelectorAll('dialog[open] input, dialog[open] textarea')].some((p) => p.value === 'Zobrať kostým')`)
  over(await nastane(async () => (await viditelna()) === 'visible' && (await vOkne()), 20), 'otvorilo sa okno s tou pripomienkou')
  over(vPopredi() === 'poznamkovnik', `okno je vpredu (${vPopredi()})`)
  snimka('3-otvorena-pripomienka')
  await zavriDialog()

  await pripomienka('zavolať babke', 'Zavolať babke')
  snimka('4-oznamenie-s-tlacidlom')
  const odlozene = naOznameni('Odložiť o hodinu')
  over(odlozene === 'ano', `oznámenie má tlačidlo „Odložiť o hodinu“${odlozene === 'ano' ? '' : `; na obrazovke je ${odlozene}`}`)
  /** O koľko minút sa má babka ozvať podľa zoznamu. */
  const zaMinut = async () => {
    const [, h, m] = /(\d+):(\d+)/.exec(await s.vyhodnot(`[...document.querySelectorAll('.uloha')].find((u) => u.innerText.includes('Zavolať babke'))?.querySelector('.popis')?.innerText ?? ''`)) ?? []
    const d = new Date()
    return h === undefined ? NaN : Number(h) * 60 + Number(m) - d.getHours() * 60 - d.getMinutes()
  }
  over(await nastane(async () => (await zaMinut()) > 55, 20) && (await zaMinut()) <= 61, `a pripomienka sa ozve znova o ${await zaMinut()} minút`)
  over((await viditelna()) === 'hidden', 'okno sa pri tom neotvorilo')

  s.zavri()
  stlac('0x1B')
  zPonuky('Ukončiť')
  over(await nastane(() => beziace() === 0, 20), '„Ukončiť“ aplikáciu ukončí')
  odinstaluj('/DELETEAPPDATA')
  koniec()
}

// ── úschova ──
const kluc = readFileSync(KLUC)
const VZOR = Buffer.from('01000000d08c9ddf0115d1118c7a00c04fc297eb', 'hex')
over(kluc[0] === 1 && kluc.subarray(1, 21).equals(VZOR), `súbor s kľúčom je z DPAPI (${kluc.length} bajtov; ${readdirSync(join(DATA, 'uschova')).join(', ')})`)
over(!/[\x20-\x7e]{16}/.test(kluc.toString('latin1')), 'v súbore s kľúčom nie je čitateľný text')
over((await s.volaj('plugin:obal|uschova_uloz', { nazov: '../von', bajty: 'QQ==' })).kod === 'neplatne', 'cesta v názve sa odmietne')
for (const prikaz of ['plugin:app|app_hide', 'plugin:event|emit', 'plugin:window|close', 'plugin:webview|webview_close', 'plugin:obal|aktualizacia_povolenie', 'plugin:obal|nic']) {
  over('kod' in (await s.volaj(prikaz)), `odmietnuté ${prikaz}`)
}

const bezKluca = JSON.parse(readFileSync(join(skusobne, 'podpis.json'), 'utf8')).androidSha256 === ''
over((await s.volaj('plugin:obal|informacie')).ok?.aktualizuje_sa === !bezKluca, bezKluca ? 'bez podpisového kľúča sa aplikácia sama neaktualizuje' : 'aplikácia sa vie aktualizovať')

// ── poznámka, tak ako ju píše človek ──
await s.vyhodnot(`(async () => {
  const pockaj = async (co) => { for (let i = 0; i < 50; i++) { const v = co(); if (v) return v; await new Promise((h) => setTimeout(h, 200)) } throw new Error(String(co)) }
  location.hash = '#/poznamky'
  document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'n', code: 'KeyN', altKey: true, bubbles: true }))
  const pole = await pockaj(() => document.querySelector('dialog[open] textarea'))
  await new Promise((h) => setTimeout(h, 500))
  Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set.call(pole, ${JSON.stringify(`${POZNAMKA}\n${TELO}`)})
  pole.dispatchEvent(new Event('input', { bubbles: true }))
  ;(await pockaj(() => document.querySelector('dialog[open] .hlavne:not(:disabled)'))).click()
  await pockaj(() => !document.querySelector('dialog[open]') && document.body.innerText.includes(${JSON.stringify(POZNAMKA)}))
  return true
})()`).then(() => over(true, 'poznámka je zapísaná'), (e) => over(false, `poznámka sa nezapísala ${e.message}`))
over(await precitajTelo(), 'telo poznámky vidno')
snimka('2-poznamka')

// ── druhé spustenie ukáže prvé ──
const druhe = spusti()
over(await nastane(() => druhe.exitCode === 0, 20) && beziace() === 1, 'druhé spustenie sa hneď skončí, aplikácia beží raz')

// ── zavretie okna ──
zavriOkno()
over(await nastane(async () => (await viditelna()) === 'hidden', 20), 'po zavretí okna stránka vie, že ju nevidno')
over(!maOkno() && beziace() === 1, 'okno zmizlo a aplikácia beží ďalej')
over(await nastane(() => /Beží ďalej pri hodinách/.test(oznamenia()), 20), 'prvý raz to povie jednou vetou')
await pockaj(1000)
snimka('3-zavrete-okno')
spusti()
over(await nastane(async () => (await viditelna()) === 'visible' && maOkno(), 20), 'nové spustenie okno znova ukáže')
over(await nastane(() => vPopredi() === 'poznamkovnik', 10), `okno je vpredu (${vPopredi()})`)
zavriOkno()
await nastane(async () => (await viditelna()) === 'hidden', 20)
await pockaj(1500)
over((oznamenia().match(/Beží ďalej/g) ?? []).length <= 1, 'druhý raz už nič nehovorí')

// ── skratka na klávesnici ──
stlac('0x11', '0x10', '0x20')
over(await nastane(rychlyZapis, 20), 'Ctrl + Shift + Medzerník otvorí okno s rýchlym zápisom a kurzorom v poli')
over(vPopredi() === 'poznamkovnik', 'a okno je vpredu')
snimka('4-rychly-zapis')
await zavriDialog()
const cudzi = spawn('powershell', ['-NoProfile', '-Command', `${USER32} [W.U]::RegisterHotKey([IntPtr]::Zero, 1, 6, 0x4B); Start-Sleep 60`], { stdio: ['ignore', 'pipe', 'ignore'] })
await new Promise((h) => cudzi.stdout.once('data', h))
const skratka = (kod) => s.volaj('plugin:obal|skratka', { skratka: { ctrl: true, alt: false, shift: true, kod } })
over((await skratka(0x4b)).kod === 'obsadena', 'skratka, ktorú drží iný program, sa ohlási ako obsadená')
over((await skratka(0x43)).ok === null, 'voľná skratka sa nastaví')
over((await s.volaj('plugin:obal|skratka', { skratka: { ctrl: true, alt: false, shift: false, kod: 0x43 } })).kod === 'neplatne', 'Ctrl + C sa ako skratka odmietne')
cudzi.kill()
await skratka(0x20)

// ── nastavenia a pripomienka so zavretým oknom ──
await chod('nastavenia')
await skusaj(() => s.vyhodnot(`document.querySelector('section[aria-label="Na tomto počítači"]').scrollIntoView({ block: 'center' }) ?? true`))
await pockaj(500)
snimka('5-nastavenia')
over((await s.volaj('plugin:obal|budiky_stav')).ok?.povolenie === 'povolene', 'oznámenia sú povolené')
await pripomienka('zobrať kostým', 'Zobrať kostým')
snimka('6-pripomienka')
info(oznamenia().split('\n').find((r) => /kostým/.test(r)) ?? '')
info(`pamäť so zavretým oknom ${pamat()} MB`)
await pockaj(5000)
over((oznamenia().match(/Zobrať kostým/g) ?? []).length === 1, 'zaznela raz')
over((await s.volaj('plugin:obal|budiky_zaznelo')).ok?.udalosti.length === 0, 'aplikácia o tom vie')
spusti()
await nastane(async () => (await viditelna()) === 'visible', 20)

// ── ukončenie a nové spustenie ──
const pred = Date.now()
await ukonci()
over(beziace() === 0, `na požiadanie sa ukončila za ${Date.now() - pred} ms`)
over(oznamenia() === '', 'po ukončení neostalo oznámenie, na ktoré by nemal kto odpovedať')
spusti()
s = await pripoj()
over(await maUcet(), 'účet sa po novom spustení otvoril z úschovy')
over(await precitajTelo(), 'telo poznámky ostalo celé')

// ── spúšťanie s Windows ──
over((await s.volaj('plugin:obal|spustanie')).ok === false && register('Run', 'Poznámkovník') === '', 's Windows sa predvolene nespúšťa')
over((await s.volaj('plugin:obal|spustanie', { zapnut: true })).ok === true && register('Run', 'Poznámkovník') === `"${EXE}" --na-pozadi`, `po zapnutí áno (${register('Run', 'Poznámkovník')})`)
await ukonci()
spusti(['--na-pozadi'])
s = await pripoj()
over((await maUcet()) && (await viditelna()) === 'hidden' && !maOkno(), 'po prihlásení beží pri hodinách bez okna')
spusti()
over(await nastane(async () => (await viditelna()) === 'visible' && maOkno(), 20), 'okno potom ukáže obyčajné spustenie')

// ── novšia verzia cez bežiacu staršiu ──
s.zavri()
execFileSync(novsi, ['/S'])
over(verziaVoWindows() === VERZIA_NOVEJ && beziace() === 0, `novšia verzia ${verziaVoWindows()} sa nainštalovala cez bežiacu`)
over(register('Run', 'Poznámkovník') !== '', 'spúšťanie s Windows ostalo zapnuté')
spusti()
s = await pripoj()
over((await maUcet()) && (await s.volaj('plugin:obal|informacie')).ok?.verzia === VERZIA_NOVEJ, 'účet sa v nej otvoril')
over(await precitajTelo(), 'telo poznámky zo staršej verzie ostalo celé')
snimka('7-novsia-verzia')
await ukonci()
let kod = 0
try { execFileSync(instalator, ['/S'], { stdio: 'ignore' }) } catch (e) { kod = e.status }
over(verziaVoWindows() === VERZIA_NOVEJ, `staršia verzia sa cez novšiu nenainštaluje (kód ${kod})`)

// ── tichá výmena, ktorá sa nepodarí ──
const potichu = (subor) => {
  try { execFileSync(subor, ['/S', '/UPDATE', '/R', '/ARGS', '--na-pozadi'], { stdio: 'ignore' }) } catch (e) { return e.status }
  return 0
}
const proces = () => ps('(Get-Process poznamkovnik -ErrorAction SilentlyContinue).Id -join ","')
spusti(['--na-pozadi'])
s = await pripoj()
await maUcet()
s.zavri()
const bezal = proces()
kod = potichu(instalator)
over(kod === 2 && proces() === bezal, `staršia verzia bežiacu aplikáciu ani neukončí (kód ${kod}, ${bezal} → ${proces()})`)
// Táto zostava skončí chybou vo chvíli, keď už aplikáciu ukončila (windows.yml).
kod = potichu(join(skusobne, 'zlyha.exe'))
over(kod === 2 && (await nastane(() => beziace() === 1, 20)) && proces() !== bezal, `po nepodarenej výmene sa spustí tá, ktorá tam je (kód ${kod}, ${bezal} → ${proces()})`)
await pockaj(3000)
over(!maOkno(), 'a ostane pri hodinách, bez okna')
await ukonci()

// ── kľúč, ktorý sa nedá prečítať ──
const poskodeny = Buffer.from(readFileSync(KLUC))
poskodeny[poskodeny.length - 20] ^= 1
const dobry = readFileSync(KLUC)
writeFileSync(KLUC, poskodeny)
spusti()
s = await pripoj()
over(await nastane(() => s.vyhodnot(`document.body.innerText.replaceAll('\\u00a0', ' ').includes('Tvoje poznámky ostali v zariadení')`), 40), 'nečitateľný kľúč: aplikácia povie, že sa nespustila a poznámky ostali')
over(!(await s.vyhodnot(`!!document.querySelector('.appka') || !!document.querySelector('button.hlavne.velke')`)) && readFileSync(KLUC).equals(poskodeny), 'nový účet neponúka a súbor sa nezmenil')
await s.obrazok('8-necitatelny-kluc')
s.zavri()
zavriOkno()
over(await nastane(() => beziace() === 0, 20), 'bez otvoreného účtu zavretie okna aplikáciu ukončí')
writeFileSync(KLUC, dobry)

// ── mierka 150 a 200 % ──
for (const mierka of [1.5, 2]) {
  spusti([], `--force-device-scale-factor=${mierka}`)
  s = await pripoj()
  over((await maUcet()) && (await s.vyhodnot('devicePixelRatio')) === mierka, `mierka ${mierka * 100} %: účet sa otvoril aj po oprave súboru`)
  await chod('nastavenia')
  await skusaj(() => s.vyhodnot(`document.querySelector('section[aria-label="Na tomto počítači"]').scrollIntoView({ block: 'center' }) ?? true`))
  over((await s.vyhodnot('document.documentElement.scrollWidth - innerWidth')) <= 0, `mierka ${mierka * 100} %: nič nepreteká (${await s.vyhodnot('`${innerWidth} × ${innerHeight}`')})`)
  await pockaj(500)
  await s.obrazok(`9-mierka-${mierka * 100}`)
  await ukonci()
}

// ── odinštalovanie ──
// Aj keď aplikácia práve beží.
spusti(['--na-pozadi'])
s = await pripoj()
await maUcet()
s.zavri()
odinstaluj()
over(!existsSync(EXE) && !existsSync(START) && beziace() === 0 && verziaVoWindows() === '', 'odinštalovaná aj s bežiacou aplikáciou a odkazom')
over(register('Run', 'Poznámkovník') === '', 'spúšťanie s Windows zmizlo')
over(existsSync(KLUC) && existsSync(join(DATA, 'EBWebView')), 'poznámky a kľúč po odinštalovaní ostali')

// ── aplikácia sa aktualizuje sama ──
const pravaPonuka = JSON.parse(readFileSync(join(skusobne, 'windows.json'), 'utf8'))
const subor = readFileSync(novsi)
const vydanie = { windows: { ...pravaPonuka, verzia: '100.0.0' }, prerus: 0, pusti: undefined, poziadavky: [] }
createServer((p, o) => {
  if (p.url === '/verzia.json') return o.end(JSON.stringify({ android: { verzia: '1.0.0' }, windows: vydanie.windows }))
  if (p.url !== '/Poznamkovnik-Windows.exe') return o.writeHead(404).end()
  const od = Number(/^bytes=(\d+)-$/.exec(p.headers.range ?? '')?.[1] ?? 0)
  vydanie.poziadavky.push(od)
  o.writeHead(od ? 206 : 200, { 'content-length': subor.length - od, ...(od ? { 'content-range': `bytes ${od}-${subor.length - 1}/${subor.length}` } : {}) })
  const kolko = vydanie.prerus
  vydanie.prerus = 0
  if (kolko) return o.write(subor.subarray(od, od + kolko), () => setTimeout(() => o.destroy(), 500))
  // Zvyšok pošle, až keď mu to skúška povie.
  o.write(subor.subarray(od, od + 1_000_000))
  void Promise.resolve(vydanie.pusti).then(() => o.end(subor.subarray(od + 1_000_000)))
}).listen(47611, '127.0.0.1')
const naObrazovke = (text) => s.vyhodnot(`document.body.innerText.replaceAll('\\u00a0', ' ').includes(${JSON.stringify(text)})`)
const aktualizovana = () => nastane(() => verziaVoWindows() === VERZIA_NOVEJ && beziace() === 1, 120)

execFileSync(join(skusobne, 'stara.exe'), ['/S'])
spusti()
s = await pripoj()
over((await maUcet()) && (await precitajTelo()), 'po novej inštalácii je účet aj telo poznámky späť')
over((await s.volaj('plugin:obal|informacie')).ok?.aktualizuje_sa === true, 'zostava s podpisovým kľúčom sa vie aktualizovať')
await pockaj(6000)
const podvrhnuta = await s.volaj('plugin:obal|aktualizacia_zisti')
over(podvrhnuta.kod === 'iny_podpis' && vydanie.poziadavky.length === 0 && !(await naObrazovke('Je tu nová verzia')), `verziu, ktorá nesedí s podpisom, neponúkne ani nestiahne (${JSON.stringify(podvrhnuta)})`)

vydanie.windows = pravaPonuka
vydanie.prerus = 1_000_000
await chod('nastavenia')
await klikni('^Skontrolovať novú verziu')
over(await nastane(() => naObrazovke('Je tu nová verzia, stiahne sa'), 40), 'na požiadanie novú verziu nájde')
await s.obrazok('10-nova-verzia')
await klikni('^Stiahnuť$')
over(await nastane(() => naObrazovke('Sťahovanie sa prerušilo'), 60), 'keď vypadne internet, povie to')
await klikni('^Pokračovať$')
over(await aktualizovana(), `stiahne zvyšok, nainštaluje sa a znova sa spustí (${verziaVoWindows()}, beží ${beziace()})`)
over(vydanie.poziadavky.length === 2 && vydanie.poziadavky[1] > 0, `pokračovala tam, kde skončila (${vydanie.poziadavky.join(', ')} z ${subor.length})`)
over(await nastane(maOkno, 20), 'okno je späť')
snimka('11-po-aktualizacii')
await ukonci()
spusti()
s = await pripoj()
over((await maUcet()) && (await precitajTelo()), 'účet aj telo poznámky po aktualizácii ostali')
over(await nastane(() => !existsSync(join(DATA, 'aktualizacia')), 40), 'stiahnutý inštalátor po sebe uprace')

// Skryté okno: potichu a nová verzia ostane pri hodinách. Kedy sa to smie stať samo, skúša lib/aktualizacia.test.ts.
await ukonci()
odinstaluj()
execFileSync(join(skusobne, 'stara.exe'), ['/S'])
spusti()
s = await pripoj()
await maUcet()
let pusti
vydanie.pusti = new Promise((h) => { pusti = h })
vydanie.poziadavky.length = 0
await chod('nastavenia')
await klikni('^Skontrolovať novú verziu')
await nastane(() => naObrazovke('Je tu nová verzia, stiahne sa'), 40)
await klikni('^Stiahnuť$')
over(await nastane(() => vydanie.poziadavky.length === 1, 20), 'sťahuje sa')
zavriOkno()
over(await nastane(async () => (await viditelna()) === 'hidden' && !maOkno(), 20), 'okno sa počas sťahovania zavrelo')
pusti()
over(await nastane(async () => (await s.volaj('plugin:obal|aktualizacia_zisti')).ok?.stiahnute === true, 40), 'dosťahuje sa aj tak')
over(verziaVoWindows() !== VERZIA_NOVEJ && beziace() === 1, 'hneď po zavretí okna sa nevymení, najprv štvrť hodiny počká')
void s.volaj('plugin:obal|aktualizacia_nainstaluj')
over(await aktualizovana(), `aj so zavretým oknom sa vymení a beží ďalej (${verziaVoWindows()}, beží ${beziace()})`)
await pockaj(3000)
over(!maOkno(), 'okno pri tom nevyskočilo')
await ukonci()
spusti()
s = await pripoj()
over((await maUcet()) && (await precitajTelo()), 'účet aj telo poznámky ostali aj po tichej aktualizácii')
await ukonci()
odinstaluj('/DELETEAPPDATA')
over(await nastane(() => !existsSync(DATA), 20), 'keď si to človek zvolí, odinštalovanie zmaže aj poznámky a kľúč')

koniec()

// ── DOČASNÉ: prototyp lístkov ──
async function prototyp() {
  const spravuj = (co) => co.catch((e) => over(false, String(e.stack ?? e).slice(0, 600)))
  const listky = async () => (await strany()).filter((x) => x.type === 'page' && x.url.startsWith('about:blank'))
  const median = (v) => [...v].sort((a, b) => a - b)[v.length >> 1]
  /** Okná aplikácie tak, ako ich vidí Windows: trieda, viditeľnosť, štýl, miesto a poradie zhora. */
  const okna = (kto = 'poznamkovnik') => ps(`${USER32}
    Add-Type -Name V -Namespace W -MemberDefinition '
    [DllImport("user32.dll")] public static extern IntPtr GetTopWindow(IntPtr h);
    [DllImport("user32.dll")] public static extern IntPtr GetWindow(IntPtr h, uint c);
    [DllImport("user32.dll")] public static extern bool IsIconic(IntPtr h);
    [DllImport("user32.dll")] public static extern IntPtr GetWindowLongPtrW(IntPtr h, int i);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern int GetClassName(IntPtr h, System.Text.StringBuilder s, int n);
    [DllImport("dwmapi.dll")] public static extern int DwmGetWindowAttribute(IntPtr h, int a, out int v, int n);'
    $h = [W.V]::GetTopWindow([IntPtr]::Zero); $i = 0
    while ($h -ne [IntPtr]::Zero) {
      if ([W.U]::IsWindowVisible($h)) {
        $s = New-Object Text.StringBuilder 100; [void][W.V]::GetClassName($h, $s, 100); [uint32]$p = 0; [void][W.U]::GetWindowThreadProcessId($h, [ref]$p)
        $m = (Get-Process -Id $p -ErrorAction SilentlyContinue).ProcessName; $o = New-Object W.U+RECT; [void][W.U]::GetWindowRect($h, [ref]$o); $c = 0; [void][W.V]::DwmGetWindowAttribute($h, 14, [ref]$c, 4)
        if ($c -eq 0 -and ($o.R - $o.L) -gt 40) { "$i $m $s $($o.L),$($o.T) $($o.R - $o.L)x$($o.B - $o.T)$(if ([W.V]::IsIconic($h)) { ' MIN' })$(if ([int64][W.V]::GetWindowLongPtrW($h, -20) -band 8) { ' NAVRCHU' })" }
        $i++
      }
      $h = [W.V]::GetWindow($h, 2)
    }`)
  const zapisPoznamku = (nazov) => s.vyhodnot(`(async () => {
    const pockaj = async (co) => { for (let i = 0; i < 50; i++) { const v = co(); if (v) return v; await new Promise((h) => setTimeout(h, 100)) } throw new Error(String(co)) }
    location.hash = '#/poznamky'
    await new Promise((h) => setTimeout(h, 200))
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'n', code: 'KeyN', altKey: true, bubbles: true }))
    const pole = await pockaj(() => document.querySelector('dialog[open] textarea'))
    await new Promise((h) => setTimeout(h, 200))
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set.call(pole, ${JSON.stringify(nazov)} + '\\nprvý riadok\\ndruhý riadok')
    pole.dispatchEvent(new Event('input', { bubbles: true }))
    ;(await pockaj(() => document.querySelector('dialog[open] .hlavne:not(:disabled)'))).click()
    await pockaj(() => !document.querySelector('dialog[open]'))
    ;(await pockaj(() => [...document.querySelectorAll('.zoznam li .nazov')].find((n) => n.innerText.includes(${JSON.stringify(nazov)})))).click()
    await pockaj(() => document.querySelector('.telo-poznamky')?.innerText.includes('druhý'))
    ;[...document.querySelectorAll('.detail [aria-haspopup=menu]')].at(-1).click()
    const polozka = await pockaj(() => [...document.querySelectorAll('[role=menuitem]')].find((b) => /Prilepiť na plochu/.test(b.textContent)))
    polozka.click()
    return true
  })()`)

  await pockaj(3000)
  info(`PROTOTYP pamäť pred lístkami, okno otvorené: ${pamat()} MB`)
  const casy = []
  for (let i = 1; i <= 10; i++) {
    const t = Date.now()
    await spravuj(zapisPoznamku(`Lístok ${i}`))
    if (!(await nastane(async () => (await listky()).length === i, 40, 100))) { over(false, `lístok ${i} sa neotvoril; okien ${(await listky()).length}`); break }
    casy.push(Date.now() - t)
    if (i === 1 || i === 5) { await pockaj(2500); info(`PROTOTYP pamäť s ${i} lístkami: ${pamat()} MB`) }
  }
  info(`PROTOTYP od zápisu po otvorené okno: ${casy.join(', ')} ms`)
  await pockaj(4000)
  info(`PROTOTYP pamäť s ${(await listky()).length} lístkami, hlavné okno otvorené: ${pamat()} MB`)
  info(`PROTOTYP procesov prehliadača ${ps("@(Get-Process msedgewebview2).Count")}, z toho kreslia ${ps("@(Get-CimInstance Win32_Process -Filter \"Name='msedgewebview2.exe'\" | Where-Object { $_.CommandLine -match '--type=renderer' }).Count")}`)
  snimka('p1-desat-listkov')
  info(`PROTOTYP okná:\n${okna()}`)
  zavriOkno()
  await nastane(async () => (await viditelna()) === 'hidden', 20)
  await pockaj(5000)
  info(`PROTOTYP pamäť s 10 lístkami, hlavné okno zavreté: ${pamat()} MB`)
  snimka('p2-zavrete-hlavne')

  // Písanie do lístka pri zavretom hlavnom okne.
  const l = await pripojStranu((await listky()).at(-1).webSocketDebuggerUrl)
  info(`PROTOTYP lístok: ${await l.vyhodnot(`JSON.stringify({ text: document.body.innerText, mierka: devicePixelRatio, sirka: innerWidth, vidno: document.visibilityState, povod: origin })`)}`)
  info(`PROTOTYP príkaz z lístka: ${JSON.stringify(await l.volaj('plugin:obal|uschova_nacitaj', { nazov: 'zariadenie' }).catch((e) => e.message)).slice(0, 200)}`)
  info(`PROTOTYP časovač v skrytom hlavnom okne: ${await s.vyhodnot(`(async () => { const v = []; for (let i = 0; i < 8; i++) { const t = performance.now(); await new Promise((h) => setTimeout(h, 0)); v.push(Math.round(performance.now() - t)) } return v.join(', ') })()`)} ms`)
  await l.vyhodnot(`(() => { const e = document.querySelector('.telo-poznamky'); e.focus(); getSelection().selectAllChildren(e); getSelection().collapseToEnd(); return true })()`)
  const meraj = async (znak) => {
    await l.vyhodnot(`(() => { window.__t = undefined; const e = opener.document.querySelector('.telo-poznamky'); const pred = e.innerText.length
      document.querySelector('.telo-poznamky').addEventListener('beforeinput', () => { window.__z = performance.now(); const m = setInterval(() => { if (e.innerText.length !== pred) { window.__t = performance.now() - window.__z; clearInterval(m) } }, 1) }, { once: true }); return true })()`)
    await l.posli('Input.insertText', { text: znak })
    await nastane(async () => (await l.vyhodnot('window.__t')) !== undefined, 40, 50)
    return Math.round(await l.vyhodnot('window.__t ?? -1'))
  }
  const v = []
  for (const znak of 'abcdefghij') v.push(await meraj(znak))
  info(`PROTOTYP úprava lístka v editore skrytého hlavného okna: ${v.join(', ')} ms`)
  info(`PROTOTYP v hlavnom: ${JSON.stringify(await s.vyhodnot(`document.querySelector('.telo-poznamky').innerText`))}`)

  // Skutočná myš: ťahanie za hlavičku.
  const kde = await l.vyhodnot('JSON.stringify([screenX, screenY, outerWidth, outerHeight])')
  const [x, y] = JSON.parse(kde)
  ps(`${USER32} [void][W.U]::SetCursorPos(${x + 120}, ${y + 24}); Start-Sleep -Milliseconds 200; [W.U]::mouse_event(2, 0, 0, 0, [UIntPtr]::Zero)
    for ($i = 1; $i -le 12; $i++) { Start-Sleep -Milliseconds 40; [void][W.U]::SetCursorPos(${x + 120} - 20 * $i, ${y + 24} + 10 * $i) }
    Start-Sleep -Milliseconds 200; [W.U]::mouse_event(4, 0, 0, 0, [UIntPtr]::Zero)`)
  await pockaj(1000)
  info(`PROTOTYP ťahanie: ${kde} → ${await l.vyhodnot('JSON.stringify([screenX, screenY, outerWidth, outerHeight])')}`)
  snimka('p3-po-tahani')

  // Zobrazenie plochy.
  for (const krok of ['zobrazená plocha', 'späť']) {
    stlac('0x5B', '0x44')
    await pockaj(2500)
    info(`PROTOTYP Win + D, ${krok}; vpredu ${vPopredi()}:\n${okna()}`)
    snimka(`p4-win-d-${krok === 'späť' ? 2 : 1}`)
  }
  l.zavri()

  // Zmena rozlíšenia zastupuje odpojený monitor: lístok, ktorý by bol mimo, sa má posunúť a potom vrátiť.
  try {
    info(`PROTOTYP rozlíšenie: ${ps('(Get-DisplayResolution) -join " "')}\n${okna().split('\n').filter((r) => /poznamkovnik/.test(r)).slice(0, 4).join('\n')}`)
    const povodne = /(\d+)x(\d+)/.exec(ps('(Get-DisplayResolution) -join " "'))
    ps('Set-DisplayResolution -Width 800 -Height 600 -Force')
    await pockaj(3000)
    info(`PROTOTYP po zmenšení na ${ps('(Get-DisplayResolution) -join " "')}:\n${okna()}`)
    snimka('p6-male-rozlisenie')
    if (povodne) ps(`Set-DisplayResolution -Width ${povodne[1]} -Height ${povodne[2]} -Force`)
    await pockaj(3000)
    info(`PROTOTYP po vrátení na ${ps('(Get-DisplayResolution) -join " "')}:\n${okna()}`)
  } catch (e) { info(`PROTOTYP rozlíšenie sa nedá zmeniť: ${String(e.message).slice(0, 400)}`) }

  // Po prihlásení.
  for (const volba of ['', '--disable-background-timer-throttling']) {
    await ukonci()
    const t = Date.now()
    spusti(['--na-pozadi'], volba)
    s = await pripoj()
    const pripojene = Date.now() - t
    const vsetky = await nastane(async () => (await listky()).length >= 10, 80, 100)
    info(`PROTOTYP po prihlásení ${volba}: stránka ${pripojene} ms, ${(await listky()).length} lístkov ${Date.now() - t} ms (${vsetky})`)
    const jeden = await pripojStranu((await listky()).at(0).webSocketDebuggerUrl)
    await nastane(() => jeden.vyhodnot(`document.querySelector('.telo-poznamky')?.innerText.includes('druhý')`), 80, 100)
    info(`PROTOTYP text v lístku ${Date.now() - t} ms; vidno ${await jeden.vyhodnot('document.visibilityState')}; vpredu ${vPopredi()}`)
    info(`PROTOTYP časovač v skrytom okne ${volba}: ${await s.vyhodnot(`(async () => { const v = []; for (let i = 0; i < 8; i++) { const t = performance.now(); await new Promise((h) => setTimeout(h, 0)); v.push(Math.round(performance.now() - t)) } return v.join(', ') })()`)} ms`)
    await pockaj(4000)
    info(`PROTOTYP pamäť po prihlásení s lístkami: ${pamat()} MB\n${okna()}`)
    jeden.zavri()
  }
  snimka('p5-po-prihlaseni')

  // Druhá možnosť: každý lístok je samostatná stránka s vlastným editorom a knižnicou.
  for (const volba of ['', '--process-per-site']) {
    await s.vyhodnot(`(async () => { const i = __TAURI_INTERNALS__; await i.invoke('plugin:obal|odpoj').catch(() => {}); return true })()`)
    await ukonci()
    rmSync(PORT, { force: true })
    spusti([], volba)
    s = await pripoj()
    await maUcet()
    await nastane(async () => (await listky()).length >= 10, 80, 100)
    // Lístky prvej možnosti preč, aby sa merali len samostatné okná.
    await s.vyhodnot(`(async () => { for (let c = 1; c <= 10; c++) await __TAURI_INTERNALS__.invoke('plugin:obal|listok_zavri', { cislo: c }).catch(() => {}); return true })()`)
    zavriOkno()
    await pockaj(6000)
    const zaklad = pamat()
    const samostatne = async () => (await strany()).filter((x) => x.url.includes('prototyp.html'))
    for (let i = 1; i <= 10; i++) { const r = await s.volaj('plugin:obal|prototyp_okno', { cislo: i }); if ('kod' in r) info(`PROTOTYP samostatné okno ${i}: ${r.kod}`) }
    await nastane(async () => (await samostatne()).filter((x) => x.title === 'hotovo').length === 10, 80, 250)
    await pockaj(4000)
    info(`PROTOTYP samostatné okná ${volba}: základ ${zaklad} MB, s ${(await samostatne()).length} oknami ${pamat()} MB, kreslí procesov ${ps("@(Get-CimInstance Win32_Process -Filter \"Name='msedgewebview2.exe'\" | Where-Object { $_.CommandLine -match '--type=renderer' }).Count")}`)
    const a = await pripojStranu((await samostatne())[0].webSocketDebuggerUrl)
    const meno = await a.vyhodnot(`__TAURI_INTERNALS__.metadata.currentWindow.label`)
    const pocuvaj = (strana, telo) => strana.vyhodnot(`(async () => { const i = __TAURI_INTERNALS__; const id = i.transformCallback(({ message }) => { ${telo} }); await i.invoke('plugin:obal|prototyp_pocuvaj', { kanal: '__CHANNEL__:' + id }); return true })()`)
    await pocuvaj(s, `if (message) i.invoke('plugin:obal|prototyp_posli', { komu: message, text: 'späť' })`)
    await pocuvaj(a, `window.__spat?.()`)
    info(`PROTOTYP cez Rust do skrytého okna a späť ${volba}: ${await a.vyhodnot(`(async () => { const v = []; for (let k = 0; k < 20; k++) { const t = performance.now(); await new Promise((h) => { window.__spat = h; __TAURI_INTERNALS__.invoke('plugin:obal|prototyp_posli', { komu: 'main', text: ${JSON.stringify(meno)} }) }); v.push(+(performance.now() - t).toFixed(1)) } return v.join(', ') })()`)} ms`)
    a.zavri()
  }
  koniec()
}
