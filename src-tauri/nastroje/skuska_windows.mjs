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
import { skuskaOddychu } from './skuska_oddychu.mjs'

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
public struct POINT { public int X, Y; }
[DllImport("user32.dll")] public static extern IntPtr WindowFromPoint(POINT p);
[DllImport("user32.dll")] public static extern IntPtr GetAncestor(IntPtr h, uint f);
[DllImport("user32.dll")] public static extern IntPtr GetWindowLongPtrW(IntPtr h, int i);
[DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern int GetWindowText(IntPtr h, StringBuilder s, int n);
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
/** Prehliadač pamäť uvoľňuje nárazovo; ráta sa, na koľko klesne, keď sa nič nedeje. */
async function pamatVPokoji() {
  let najmenej = Infinity
  for (let i = 0; i < 4; i++) {
    await pockaj(4000)
    najmenej = Math.min(najmenej, pamat())
  }
  return najmenej
}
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
  const strana = await skusaj(async () => {
    const strana = (await strany()).find((s) => s.url.startsWith('https://tauri.localhost'))
    if (!strana) throw new Error('stránka ešte nie je načítaná')
    return pripojStranu(strana.webSocketDebuggerUrl)
  }, 120).catch((chyba) => {
    snimka('nepripojene')
    info(ps(`Get-CimInstance Win32_Process -Filter "Name='poznamkovnik.exe' OR Name='msedgewebview2.exe'" | ForEach-Object { "$($_.ProcessId) $($_.Name) $($_.CommandLine)" }
      Get-Process poznamkovnik -ErrorAction SilentlyContinue | ForEach-Object { "okno: $($_.MainWindowTitle), odpovedá: $($_.Responding)" }
      Get-WinEvent -FilterHashtable @{ LogName = 'Application'; Level = 1, 2; StartTime = (Get-Date).AddMinutes(-5) } -ErrorAction SilentlyContinue | ForEach-Object { $_.Message }`))
    for (const kde of [DATA, join(DATA, 'EBWebView')]) info(`${kde}: ${existsSync(kde) ? readdirSync(kde).join(', ') : 'nie je'}`)
    throw chyba
  })
  await skusaj(async () => { if (!(await strana.vyhodnot(`document.readyState === 'complete' && document.querySelector('#app')?.childElementCount > 0`))) throw new Error('rozhranie sa nevykreslilo') })
  return strana
}
async function pripojStranu(adresa) {
  const ws = new WebSocket(adresa)
  await new Promise((h, z) => ((ws.onopen = h), (ws.onerror = z)))
  let cislo = 0
  const cakaju = new Map()
  const konzola = []
  // Stránka, ktorá medzitým zanikla (zavretý lístok, nové načítanie), už neodpovie; skúška na ňu nesmie čakať donekonečna.
  ws.onclose = () => { for (const f of cakaju.values()) f() }
  ws.onmessage = ({ data }) => {
    const m = JSON.parse(data)
    if (m.id) (cakaju.get(m.id)?.(m), cakaju.delete(m.id))
    if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error') konzola.push(m.params.entry.text)
    // Pád obrazovky zachytí aplikácia sama a chybu len vypíše.
    if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') konzola.push(m.params.args.map((x) => x.description ?? String(x.value)).join(' '))
    if (m.method === 'Runtime.exceptionThrown') konzola.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text)
  }
  const posli = (method, params = {}, najviac = 60_000) =>
    new Promise((h, z) => {
      const koniec = setTimeout(() => z(new Error(`stránka neodpovedá na ${method}`)), najviac)
      cakaju.set(++cislo, (m) => (clearTimeout(koniec), m ? h(m) : z(new Error('stránka zanikla'))))
      if (ws.readyState !== WebSocket.OPEN) return cakaju.get(cislo)()
      ws.send(JSON.stringify({ id: cislo, method, params }))
    })
  await posli('Runtime.enable', {}, 5_000)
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
/** Rýchlym zápisom, tak ako človek. */
const zapisPoznamku = (nazov, telo) => s.vyhodnot(`(async () => {
  const pockaj = async (co) => { for (let i = 0; i < 50; i++) { const v = co(); if (v) return v; await new Promise((h) => setTimeout(h, 200)) } throw new Error(String(co)) }
  location.hash = '#/poznamky'
  document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'n', code: 'KeyN', altKey: true, bubbles: true }))
  const pole = await pockaj(() => document.querySelector('dialog[open] textarea'))
  await new Promise((h) => setTimeout(h, 500))
  Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set.call(pole, ${JSON.stringify(`${nazov}\n${telo}`)})
  pole.dispatchEvent(new Event('input', { bubbles: true }))
  ;(await pockaj(() => document.querySelector('dialog[open] .hlavne:not(:disabled)'))).click()
  await pockaj(() => !document.querySelector('dialog[open]') && document.body.innerText.includes(${JSON.stringify(nazov)}))
  return true
})()`)
async function napis(pole, text) {
  await s.vyhodnot(`(() => { const p = document.querySelector(${JSON.stringify(pole)}); p.focus()
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(p), 'value').set.call(p, ${JSON.stringify(text)}); p.dispatchEvent(new Event('input', { bubbles: true })); return true })()`)
}

// ── lístky na ploche (0023) ──
const okienka = async () => (await strany()).filter((x) => x.type === 'page' && x.url.startsWith('https://listok.localhost/'))
/** Pripojí sa na lístok, na ktorom je `text`. */
const listok = (text, pokusov = 60) =>
  skusaj(async () => {
    for (const { webSocketDebuggerUrl } of await okienka()) {
      const l = await pripojStranu(webSocketDebuggerUrl)
      if ((await l.vyhodnot(`document.body.innerText.replaceAll('\\u00a0', ' ')`)).includes(text)) return l
      l.zavri()
    }
    throw new Error(`na ploche nie je lístok „${text}“`)
  }, pokusov, 250)
/** Názov okna, ktoré je v strede lístka naozaj vidno, a či je držané navrchu. */
const vidnoTam = (miesto) => {
  const [x, y, w, h] = JSON.parse(miesto)
  return ps(`${USER32} $p = New-Object W.U+POINT; $p.X = ${Math.round(x + w / 2)}; $p.Y = ${Math.round(y + h / 2)}
    $o = [W.U]::GetAncestor([W.U]::WindowFromPoint($p), 2); $t = New-Object Text.StringBuilder 200; [void][W.U]::GetWindowText($o, $t, 200)
    "$t$(if ([int64][W.U]::GetWindowLongPtrW($o, -20) -band 8) { ' navrchu' })"`)
}
const kdeJe = async (l) => JSON.stringify(await l.vyhodnot('[screenX, screenY, outerWidth, outerHeight]'))
/** V ponuke troch bodiek na otvorenej obrazovke vyberie položku. */
const zMenu = (polozka) => skusaj(() => s.vyhodnot(`(async () => {
  const najdi = () => [...document.querySelectorAll('[role=menuitem]')].find((b) => b.textContent.replaceAll('\\u00a0', ' ').includes(${JSON.stringify(polozka)}))
  if (!najdi()) [...document.querySelectorAll('main [aria-haspopup=menu]')].filter((b) => b.checkVisibility()).at(-1).click()
  await new Promise((h) => setTimeout(h, 150))
  if (!najdi()) throw new Error(${JSON.stringify(`v ponuke nie je ${polozka}`)})
  najdi().click()
  return true
})()`), 20)
/** Píše do lístka tak ako klávesnica, na koniec textu. */
async function pisDoListka(l, text) {
  await l.vyhodnot(`(() => { const e = document.querySelector('.telo-poznamky'); e.focus(); getSelection().selectAllChildren(e); getSelection().collapseToEnd(); return true })()`)
  await l.posli('Input.insertText', { text })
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
await skuskaOddychu({ over, snimka }, s)
await chod('poznamky')
// Server synchronizácie skúška nemá, nedostupná adresa preto nie je chyba obalu.
const chybyKonzoly = s.konzola.filter((r) => !/net::ERR_|WebSocket connection/.test(r))
over(chybyKonzoly.length === 0, `konzola bez chýb ${JSON.stringify(chybyKonzoly)}`)
await chod('nastavenia')
await klikni('^Slovenčina$')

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

  // ── lístky na ploche: pamäť, zobrazenie plochy, ponuka pri hodinách, zmena rozlíšenia ──
  spusti()
  await nastane(async () => (await viditelna()) === 'visible', 20)
  const bezListkov = await pamatVPokoji()
  for (let i = 1; i <= 5; i++) {
    await chod('poznamky')
    await zapisPoznamku(`Lístok ${i}`, 'prvý riadok\ndruhý riadok')
    await skusaj(() => s.vyhodnot(`([...document.querySelectorAll('.zoznam li .nazov')].find((n) => n.innerText === 'Lístok ${i}').click(), true)`), 20)
    await nastane(() => s.vyhodnot(`document.querySelector('.telo-poznamky')?.innerText.includes('druhý')`), 20)
    await zMenu('Prilepiť na plochu')
    await nastane(async () => (await okienka()).length === i, 40, 100)
  }
  const posledny = await listok('Lístok 5')
  await nastane(async () => (await posledny.vyhodnot('document.body.innerText')).includes('druhý'), 40)
  const sListkami = await pamatVPokoji()
  info(`procesy v MB: ${ps(`(Get-Process poznamkovnik, msedgewebview2 -ErrorAction SilentlyContinue | Sort-Object PrivateMemorySize64 -Descending | ForEach-Object { [Math]::Round($_.PrivateMemorySize64 / 1e6) }) -join ' '`)}`)
  over((await okienka()).length === 5 && sListkami - bezListkov <= 400, `päť lístkov má navyše ${sListkami - bezListkov} MB pamäte (${bezListkov} → ${sListkami})`)
  snimka('5-pat-listkov')
  const ichMiesto = await kdeJe(posledny)
  spusti()
  over(await nastane(() => vidnoTam(ichMiesto) === 'Poznámkovník', 20), `hlavné okno lístky prekryje (${vidnoTam(ichMiesto)})`)
  const ponukaListkov = zPonuky('Ukázať lístky')
  over(/\| Ukázať lístky \|/.test(ponukaListkov) && (await nastane(() => vidnoTam(ichMiesto) === 'Lístok na ploche', 20)), `„Ukázať lístky“ ich dá pred okná, nie natrvalo (${vidnoTam(ichMiesto)})`)
  spusti()
  await nastane(() => vidnoTam(ichMiesto) === 'Poznámkovník', 20)
  stlac('0x5B', '0x44')
  over(await nastane(() => vidnoTam(ichMiesto) === 'Lístok na ploche navrchu', 20), `Windows + D: lístky na ploche ostanú (${vidnoTam(ichMiesto)})`)
  snimka('6-zobrazena-plocha')
  stlac('0x5B', '0x44')
  await pockaj(1500)
  over(await nastane(() => !vidnoTam(ichMiesto).includes('navrchu'), 20), `po návrate okien už navrchu nie sú (${vidnoTam(ichMiesto)})`)
  zavriOkno()
  await pockaj(500)
  ps('Set-DisplayResolution -Width 800 -Height 600 -Force')
  await pockaj(3000)
  const [mx, my, mw, mh] = JSON.parse(await kdeJe(posledny))
  over(mx >= 0 && my >= 0 && mx + mw <= 800 && my + mh <= 560, `na menšej obrazovke je lístok celý vidno (${[mx, my, mw, mh]}, bol ${ichMiesto})`)
  snimka('7-mala-obrazovka')
  ps('Set-DisplayResolution -Width 1024 -Height 768 -Force')
  over(await nastane(async () => (await kdeJe(posledny)) === ichMiesto, 20), `po návrate rozlíšenia je na svojom mieste (${await kdeJe(posledny)})`)
  posledny.zavri()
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
await zapisPoznamku(POZNAMKA, TELO).then(() => over(true, 'poznámka je zapísaná'), (e) => over(false, `poznámka sa nezapísala ${e.message}`))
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

// ── lístky na ploche ──
over(await precitajTelo(), 'poznámka na lístok je otvorená')
await zMenu('Prilepiť na plochu')
let l = await listok(TELO)
over(await nastane(() => l.vyhodnot(`document.hasFocus() && document.activeElement.matches('.telo-poznamky')`), 20), 'prilepená poznámka je na ploche a dá sa do nej hneď písať')
const zakazane = [['uschova_nacitaj', { nazov: 'zariadenie' }], ['uschova_uloz', { nazov: 'x', bajty: 'QQ==' }], ['informacie'], ['ukonci'], ['listok_zavri', { cislo: 1 }], ['listok_posli', { cislo: 1, text: '{}' }], ['subory_vyber', { cislo: 1 }], ['subor_otvor', { id: 'x' }], ['odkaz_otvor', { adresa: 'https://example.com/' }], ['pocuvaj', {}]].map(([p, u]) => [`plugin:obal|${p}`, u])
const preslo = []
for (const [prikaz, udaje] of [...zakazane, ['plugin:window|close'], ['plugin:event|emit', { event: 'x' }]]) if (!/not allowed/i.test((await l.volaj(prikaz, udaje)).kod ?? '')) preslo.push(prikaz)
over(preslo.length === 0, `lístok nezavolá úschovu ani iný príkaz hlavného okna${preslo.length ? `; prešlo ${preslo.join(', ')}` : ''}`)
const svet = await l.vyhodnot(`(async () => ({ povod: origin, databazy: (await indexedDB.databases()).length, okno: opener === null,
  hlavne: await fetch('https://tauri.localhost/').then(() => 'PREŠLO', () => 'nie'), internet: await fetch('https://github.com/', { mode: 'no-cors' }).then(() => 'PREŠLO', () => 'nie') }))()`)
over(svet.povod === 'https://listok.localhost' && svet.databazy === 0 && svet.okno && svet.hlavne === 'nie' && svet.internet === 'nie', `lístok je oddelený: ${JSON.stringify(svet)}`)
over((await s.volaj('plugin:listok|povedz', { text: '{}' })).kod !== undefined, 'a hlavné okno nemôže hovoriť za lístok')
// Odkaz so symbolom: napíše sa do poľa na lístku, uloží ho hlavné okno.
await l.vyhodnot(`(() => { const p = document.querySelector('form .pole'); p.value = 'www.skola.example/rozvrh'; p.dispatchEvent(new Event('input', { bubbles: true })); p.form.requestSubmit(); return true })()`)
const dlazdica = () => l.vyhodnot(`(() => { const d = document.querySelector('.dlazdica'); const o = d?.querySelector('img'); return d ? d.innerText.trim() + (o?.complete && o.naturalWidth > 0 ? ' +obrázok' : '') : '' })()`)
over(await nastane(async () => (await dlazdica()) === 'Skola\nskola.example +obrázok', 30), `odkaz je na lístku so symbolom (${JSON.stringify(await dlazdica())})`)
const zle = []
for (const [prikaz, udaje, kod] of [['subor_otvor', { id: 'x' }, 'niet'], ['odkaz_otvor', { adresa: 'file:///C:/Windows/System32/calc.exe' }, 'nejde'], ['odkaz_otvor', { adresa: 'ms-settings:' }, 'nejde'], ['odkaz_otvor', { adresa: 'calc.exe' }, 'neplatne']]) {
  const v = await s.volaj(`plugin:obal|${prikaz}`, udaje)
  if (v.kod !== kod) zle.push(`${prikaz} ${JSON.stringify(udaje)}: ${JSON.stringify(v)}`)
}
over(zle.length === 0, `obal neotvorí neznámy súbor ani adresu, ktorá by spustila program${zle.length ? `; ${zle.join(', ')}` : ''}`)
await l.vyhodnot(`(document.querySelector('.dlazdica .uprav').click(), true)`)
await nastane(() => l.vyhodnot(`document.querySelectorAll('form .tl').length > 1`), 20)
for (let i = 0; i < 2; i++) await l.vyhodnot(`([...document.querySelectorAll('form button.tl')].at(-1).click(), true)`), await pockaj(150)
over(await nastane(async () => (await dlazdica()) === '', 30), 'odstránený odkaz z lístka zmizol')
zavriOkno()
over((await nastane(async () => (await viditelna()) === 'hidden', 20)) && (await l.vyhodnot('document.visibilityState')) === 'visible' && !maOkno(), 'po zavretí hlavného okna lístok ostal')
// Čas od stlačenia klávesu na lístku po zmenu v editore skrytého hlavného okna; obe okná majú tie isté hodiny.
await s.vyhodnot(`(() => { const e = document.querySelector('.telo-poznamky'); const cas = () => performance.timeOrigin + performance.now()
  window.__zmenene = undefined; new MutationObserver(() => { if (e.innerText.includes('a z lístka')) window.__zmenene ??= cas() }).observe(e, { childList: true, characterData: true, subtree: true }); return true })()`)
await l.vyhodnot(`(document.addEventListener('beforeinput', () => { window.__stlacene = performance.timeOrigin + performance.now() }, { once: true, capture: true }), true)`)
await pisDoListka(l, ' a z lístka')
const VSETKO = `${TELO} a z lístka`
await nastane(async () => (await s.vyhodnot('window.__zmenene ?? 0')) > 0, 40, 50)
const trvalo = Math.round((await s.vyhodnot('window.__zmenene ?? Infinity')) - (await l.vyhodnot('window.__stlacene')))
over(trvalo < 100, `napísané na lístku je v skrytom hlavnom okne za ${trvalo} ms`)
await pockaj(1000)

// Nákup: odškrtnutie a pridanie, keď je hlavné okno zavreté.
spusti()
await nastane(async () => (await viditelna()) === 'visible', 20)
await chod('nakupy')
await skusaj(() => napis('main textarea', 'mlieko 2 l, chlieb'), 20)
await s.vyhodnot(`([...document.querySelectorAll('main textarea')].find((t) => t.value).form.requestSubmit(), true)`)
await nastane(() => s.vyhodnot(`document.querySelectorAll('.vec').length === 2`), 20)
await zMenu('Prilepiť na plochu')
const nakup = await listok('Mlieko')
zavriOkno()
await nastane(async () => (await viditelna()) === 'hidden', 20)
await nakup.vyhodnot(`([...document.querySelectorAll('[role=checkbox]')].find((x) => /Chlieb/.test(x.textContent)).click(), true)`)
await nakup.vyhodnot(`document.querySelector('form input').focus() ?? true`)
await nakup.posli('Input.insertText', { text: 'syr' })
await nakup.vyhodnot(`(document.querySelector('form').requestSubmit(), true)`)
const stavNakupu = (kde) => kde.vyhodnot(`[...document.querySelectorAll('.vec[role=checkbox]')].map((x) => x.querySelector('.nazov').textContent + (x.getAttribute('aria-checked') === 'true' ? '+' : '-')).sort().join(' ')`)
over(await nastane(async () => (await stavNakupu(nakup)) === 'Chlieb+ Mlieko- Syr-', 20), `na lístku sa dá odškrtnúť aj pridať (${await stavNakupu(nakup)})`)
await pockaj(500)
snimka('6-listky')

// Miesto: myšou za hlavičku a šípkami.
const [lx, ly] = JSON.parse(await kdeJe(l))
const hlavicka = await l.vyhodnot(`(() => { const r = document.querySelector('h1').getBoundingClientRect(); return [r.x + 40, r.y + r.height / 2].map((c) => c * devicePixelRatio) })()`)
ps(`${USER32} $x = ${Math.round(lx + hlavicka[0])}; $y = ${Math.round(ly + hlavicka[1])}
  [void][W.U]::SetCursorPos($x, $y); Start-Sleep -Milliseconds 200; [W.U]::mouse_event(2, 0, 0, 0, [UIntPtr]::Zero)
  for ($i = 1; $i -le 15; $i++) { Start-Sleep -Milliseconds 40; [void][W.U]::SetCursorPos($x - 20 * $i, $y + 10 * $i) }
  Start-Sleep -Milliseconds 200; [W.U]::mouse_event(4, 0, 0, 0, [UIntPtr]::Zero)`)
await pockaj(800)
const potiahnute = JSON.parse(await kdeJe(l))
over(potiahnute[0] < lx - 200 && potiahnute[1] > ly + 80, `myšou za hlavičku sa posunie (${lx}, ${ly} → ${potiahnute.slice(0, 2)})`)
await l.vyhodnot(`(() => { const u = document.querySelector('.uchyt'); u.focus(); for (const shiftKey of [false, true]) u.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', shiftKey, bubbles: true, cancelable: true })); return true })()`)
const posunute = await nastane(async () => (([, y, , v]) => y > potiahnute[1] && v > potiahnute[3])(JSON.parse(await kdeJe(l))), 10, 200)
const miesto = await kdeJe(l)
over(posunute, `šípky ho posunú a so Shiftom zväčšia (${potiahnute} → ${miesto})`)
await pockaj(1000)

// Násilné ukončenie a prihlásenie do Windows.
l.zavri()
nakup.zavri()
s.zavri()
ps('Stop-Process -Name poznamkovnik -Force')
await nastane(() => beziace() === 0, 20)
await pockaj(3000)
rmSync(PORT, { force: true })
const vpredu = vPopredi()
const prihlasenie = Date.now()
spusti(['--na-pozadi'])
s = await pripoj()
l = await listok(VSETKO, 100)
const naMieste = Date.now() - prihlasenie
over(naMieste < 8000, `po prihlásení je lístok aj s textom na ploche do ${naMieste} ms; násilné ukončenie nič nezobralo`)
over((await kdeJe(l)) === miesto, `na tom istom mieste a rovnako veľký (${await kdeJe(l)})`)
over(!maOkno(), 'hlavné okno sa neukázalo')
over(vPopredi() === vpredu, `klávesnica ostala tam, kde bola (${vpredu} → ${vPopredi()})`)
over((await nastane(async () => (await okienka()).length === 2, 40)) && (await stavNakupu(await listok('Mlieko'))) === 'Chlieb+ Mlieko- Syr-', 'nákup je tam tiež a je v ňom všetko')
info(`pamäť s dvomi lístkami a zavretým oknom ${pamat()} MB`)

// Stránka hlavného okna sa načíta znova: lístky s ňou skončia a otvoria sa raz.
l.zavri()
// Nákup ešte neodišiel na server, aplikácia by sa pri odchode spýtala a otázka by stránku zastavila.
// Poslucháč na okne to nestihne: na ňom bežia v poradí, v akom pribudli, a aplikácia bola prvá.
await s.vyhodnot(`(BeforeUnloadEvent.prototype.preventDefault = () => {}, setTimeout(() => location.reload(), 100), true)`)
await pockaj(2000)
s.zavri()
s = await pripoj()
await maUcet()
l = await listok(VSETKO, 100)
await pockaj(1500)
over((await okienka()).length === 2 && (await kdeJe(l)) === miesto, `po obnovení hlavnej stránky sú lístky dva a na mieste (${(await okienka()).length})`)

// Alt + F4 a krížik lístok zložia, poznámka ostane; z koša sa lístok vráti s poznámkou.
spusti()
await nastane(async () => (await viditelna()) === 'visible', 20)
await chod('poznamky')
await precitajTelo()
await zMenu('Zmazať')
over(await nastane(async () => (await okienka()).length === 1, 20), 'zmazaná poznámka na ploche nie je')
await klikni('^Vrátiť$')
l = await listok(VSETKO)
over((await kdeJe(l)) === miesto, 'po vrátení z koša je lístok späť na mieste')
const kliknutie = JSON.parse(miesto)
ps(`${USER32} [void][W.U]::SetCursorPos(${kliknutie[0]} + 80, ${kliknutie[1]} + ${kliknutie[3]} - 40); Start-Sleep -Milliseconds 200; [W.U]::mouse_event(2, 0, 0, 0, [UIntPtr]::Zero); [W.U]::mouse_event(4, 0, 0, 0, [UIntPtr]::Zero)`)
over(await nastane(() => l.vyhodnot('document.hasFocus()'), 20), 'kliknutím sa do lístka dá písať')
stlac('0x12', '0x73')
over((await nastane(async () => (await okienka()).length === 1, 20)) && beziace() === 1, 'Alt + F4 zloží lístok a aplikácia beží ďalej')
over((await precitajTelo()) && maOkno(), 'poznámka po zložení lístka ostala')
await (await listok('Mlieko')).vyhodnot(`(document.querySelectorAll('header .tl-ikona')[1].click(), true)`)
over(await nastane(async () => (await okienka()).length === 0, 20), 'krížik zloží aj nákup')
await zMenu('Prilepiť na plochu')
await listok(VSETKO)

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
vydanie.windows = { ...pravaPonuka, podpis2: `AAAA${pravaPonuka.podpis2.slice(4)}` }
const bezDruheho = await s.volaj('plugin:obal|aktualizacia_zisti')
over(bezDruheho.kod === 'iny_podpis' && vydanie.poziadavky.length === 0, `jeden dobrý podpis nestačí (${JSON.stringify(bezDruheho)})`)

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
// Stránka pri výmene zanikne skôr, než odpovie.
s.volaj('plugin:obal|aktualizacia_nainstaluj').catch(() => {})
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
