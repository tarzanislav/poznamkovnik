// SPDX-License-Identifier: MPL-2.0
// Skúška inštalátora a aplikácie na skutočnom Windows (0015). Na stránku sa pripája cez ladiace rozhranie WebView2, ktoré
// zapína premenná prostredia len pre túto skúšku.
//   node skuska_windows.mjs <inštalátor> <inštalátor novšej verzie> <priečinok na snímky> <bezny | prihlaseny>
// Beží dvakrát (skuska-windows.ps1): „bezny“ je nový účet bez práv správcu, „prihlaseny“ ten, ktorému patrí obrazovka stroja.
// Oznámenia Windows ukazuje len prihlásenému, preto sa pri bežnom účte len vypíšu.

import { execFileSync, spawn } from 'node:child_process'
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const [instalator, novsi, snimky, kto] = process.argv.slice(2)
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
const overOznamenie = (podmienka, text) => (kto === 'prihlaseny' ? over(podmienka, text) : info(`(${podmienka ? 'áno' : 'nie'}) ${text}`))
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
const USER32 = `Add-Type -Name U -Namespace W -MemberDefinition '
[DllImport("user32.dll")] public static extern void keybd_event(byte k, byte s, uint f, UIntPtr e);
[DllImport("user32.dll")] public static extern bool RegisterHotKey(IntPtr h, int id, uint m, uint k);
[DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
[DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr h, out uint p);';`
const beziace = () => Number(ps(`@(Get-Process poznamkovnik -ErrorAction SilentlyContinue).Count`))
/** Má aplikácia okno, ktoré vidno? */
const maOkno = () => ps(`(Get-Process poznamkovnik -ErrorAction SilentlyContinue).MainWindowHandle -join ''`).replace(/0/g, '') !== ''
const zavriOkno = () => ps(`(Get-Process poznamkovnik).CloseMainWindow()`)
const register = (cesta, meno) => ps(`(Get-ItemProperty -LiteralPath 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\${cesta}' -ErrorAction SilentlyContinue).'${meno}'`)
const verziaVoWindows = () => register('Uninstall\\Poznámkovník', 'DisplayVersion')
const stlac = (...klavesy) => ps(`${USER32} $k = ${klavesy.join(',')}; foreach ($x in $k) { [W.U]::keybd_event($x, 0, 0, [UIntPtr]::Zero); Start-Sleep -Milliseconds 40 }; [array]::Reverse($k); foreach ($x in $k) { [W.U]::keybd_event($x, 0, 2, [UIntPtr]::Zero) }`)
const vPopredi = () => ps(`${USER32} [uint32]$p = 0; [void][W.U]::GetWindowThreadProcessId([W.U]::GetForegroundWindow(), [ref]$p); (Get-Process -Id $p).ProcessName`)
const oznamenia = () => ps(`[void][Windows.UI.Notifications.ToastNotificationManager, Windows.UI.Notifications, ContentType = WindowsRuntime]
  [Windows.UI.Notifications.ToastNotificationManager]::History.GetHistory('app.poznamkovnik') | ForEach-Object { $_.Content.GetXml() }`)
/** Ťukne na svietiace oznámenie, alebo na tlačidlo v ňom, tak ako čítačka obrazovky. Vráti, či ho našlo. */
const tukniNaOznamenie = (tlacidlo) => ps(`Add-Type -AssemblyName UIAutomationClient, UIAutomationTypes
  $a = [Windows.Automation.AutomationElement]; $strom = [Windows.Automation.TreeScope]::Descendants
  $okno = $a::RootElement.FindFirst($strom, (New-Object Windows.Automation.PropertyCondition($a::AutomationIdProperty, 'NormalToastView')))
  $ciel = if ($okno -and '${tlacidlo ?? ''}') { $okno.FindFirst($strom, (New-Object Windows.Automation.PropertyCondition($a::NameProperty, '${tlacidlo ?? ''}'))) } else { $okno }
  if ($ciel) { $ciel.GetCurrentPattern([Windows.Automation.InvokePattern]::Pattern).Invoke(); 'ano' } else { 'nie' }`) === 'ano'
/** Pamäť aplikácie aj s procesmi prehliadača v nej, v MB. */
const pamat = () => Math.round(Number(ps(`(Get-Process poznamkovnik, msedgewebview2 -ErrorAction SilentlyContinue | Measure-Object PrivateMemorySize64 -Sum).Sum`)) / 1e6)
/** Celá obrazovka, teda aj panel úloh a oznámenia. */
function snimka(meno) {
  try {
    ps(`Add-Type -AssemblyName System.Windows.Forms, System.Drawing
      $o = [Windows.Forms.SystemInformation]::VirtualScreen; $b = New-Object Drawing.Bitmap $o.Width, $o.Height
      [Drawing.Graphics]::FromImage($b).CopyFromScreen($o.Location, [Drawing.Point]::Empty, $o.Size); $b.Save('${join(snimky, `${meno}.png`)}')`)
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

/** Pripojí sa na bežiacu stránku. */
async function pripoj() {
  const adresa = await skusaj(async () => {
    const strany = await (await fetch(`http://127.0.0.1:${ladenie()?.port ?? 1}/json`)).json()
    const strana = strany.find((s) => s.url.startsWith('https://tauri.localhost'))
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
  const ws = new WebSocket(adresa)
  await new Promise((h, z) => ((ws.onopen = h), (ws.onerror = z)))
  let cislo = 0
  const cakaju = new Map()
  const konzola = []
  ws.onmessage = ({ data }) => {
    const m = JSON.parse(data)
    if (m.id) cakaju.get(m.id)?.(m)
    if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error') konzola.push(m.params.entry.text)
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
  await skusaj(async () => { if (!(await vyhodnot(`document.readyState === 'complete' && document.querySelector('#app')?.childElementCount > 0`))) throw new Error('rozhranie sa nevykreslilo') })
  /** Vráti `{ ok }` alebo `{ kod }`. */
  const volaj = (prikaz, argumenty = {}) =>
    vyhodnot(`window.__TAURI_INTERNALS__.invoke(${JSON.stringify(prikaz)}, ${JSON.stringify(argumenty)}).then((ok) => ({ ok }), (e) => ({ kod: e?.code ?? String(e) }))`)
  /** Len obsah okna, ostrý aj pri inej mierke. */
  const obrazok = async (meno) => writeFileSync(join(snimky, `${meno}.png`), Buffer.from((await posli('Page.captureScreenshot')).result.data, 'base64'))
  return { vyhodnot, volaj, konzola, obrazok, zavri: () => ws.close() }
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

// ── inštalácia bez práv správcu ──
process.on('uncaughtException', (chyba) => {
  console.log(`CHYBA       skúška sa zastavila: ${chyba.stack}`)
  snimka('zastavene')
  // Druhý účet skúša v tej istej relácii Windows; bežiaca aplikácia by mu prekážala.
  try { ps('Stop-Process -Name poznamkovnik -Force -ErrorAction SilentlyContinue') } catch { /* už nebeží */ }
  process.exit(1)
})
const spravca = ps(`([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)`) === 'True'
over(kto === 'prihlaseny' || !spravca, `skúša to účet „${kto}“${spravca ? ', je správca' : ' bez práv správcu'}`)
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
await s.vyhodnot(`(document.querySelector('button.hlavne.velke').click(), true)`)
over(await maUcet(), 'nový účet vznikol')
// Server synchronizácie skúška nemá, nedostupná adresa preto nie je chyba obalu.
const chybyKonzoly = s.konzola.filter((r) => !/net::ERR_|WebSocket connection/.test(r))
over(chybyKonzoly.length === 0, `konzola bez chýb ${JSON.stringify(chybyKonzoly)}`)
await chod('nastavenia')
await klikni('^Slovenčina$')

// ── úschova ──
const kluc = readFileSync(KLUC)
const VZOR = Buffer.from('01000000d08c9ddf0115d1118c7a00c04fc297eb', 'hex')
over(kluc[0] === 1 && kluc.subarray(1, 21).equals(VZOR), `súbor s kľúčom je z DPAPI (${kluc.length} bajtov; ${readdirSync(join(DATA, 'uschova')).join(', ')})`)
over(!/[\x20-\x7e]{16}/.test(kluc.toString('latin1')), 'v súbore s kľúčom nie je čitateľný text')
over((await s.volaj('plugin:obal|uschova_uloz', { nazov: '../von', bajty: 'QQ==' })).kod === 'neplatne', 'cesta v názve sa odmietne')
for (const prikaz of ['plugin:app|app_hide', 'plugin:event|emit', 'plugin:window|close', 'plugin:webview|webview_close', 'plugin:obal|aktualizacia_zisti', 'plugin:obal|nic']) {
  over('kod' in (await s.volaj(prikaz)), `odmietnuté ${prikaz}`)
}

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
over(await nastane(async () => (await viditelna()) === 'hidden', 20) && !maOkno() && beziace() === 1, 'po zavretí okna aplikácia beží ďalej a stránka vie, že ju nevidno')
overOznamenie(await nastane(() => /Beží ďalej pri hodinách/.test(oznamenia()), 20), 'prvý raz to povie jednou vetou')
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
over(await nastane(async () => (await viditelna()) === 'visible' && (await s.vyhodnot(`document.activeElement?.tagName === 'TEXTAREA' && !!document.activeElement.closest('dialog[open]')`)), 20), 'Ctrl + Shift + Medzerník otvorí okno s rýchlym zápisom a kurzorom v poli')
over(vPopredi() === 'poznamkovnik', 'a okno je vpredu')
snimka('4-rychly-zapis')
await s.vyhodnot(`(document.querySelector('dialog[open]')?.dispatchEvent(new Event('cancel', { cancelable: true })), true)`)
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
overOznamenie((await s.volaj('plugin:obal|budiky_stav')).ok?.povolenie === 'povolene', 'oznámenia sú povolené')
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
  overOznamenie(zaznela && meska < 5000, `pri zavretom okne zaznela systémovým oznámením, najviac ${meska} ms po čase`)
}
await pripomienka('zobrať kostým', 'Zobrať kostým')
snimka('6-pripomienka')
info(oznamenia().split('\n').find((r) => /kostým/.test(r)) ?? '')
info(`pamäť so zavretým oknom ${pamat()} MB`)
await pockaj(5000)
overOznamenie((oznamenia().match(/Zobrať kostým/g) ?? []).length === 1, 'zaznela raz')
over((await s.volaj('plugin:obal|budiky_zaznelo')).ok?.udalosti.length === 0, 'aplikácia o tom vie')
if (kto === 'prihlaseny') {
  over(tukniNaOznamenie(), 'na oznámenie sa dá ťuknúť')
  over(await nastane(async () => (await viditelna()) === 'visible' && (await s.vyhodnot(`location.hash.startsWith('#/pripomienky/') && !!document.querySelector('dialog[open]')`)), 20), `ťuknutie otvorilo okno s pripomienkou (${await s.vyhodnot('location.hash')})`)
  over(vPopredi() === 'poznamkovnik', `okno je vpredu (${vPopredi()})`)
  snimka('6a-otvorena-pripomienka')
  await s.vyhodnot(`(document.querySelector('dialog[open]')?.dispatchEvent(new Event('cancel', { cancelable: true })), true)`)
  await pripomienka('zavolať babke', 'Zavolať babke')
  over(tukniNaOznamenie('Odložiť o hodinu'), 'oznámenie má tlačidlo „Odložiť o hodinu“')
  over(await nastane(() => s.vyhodnot(`document.querySelector('main').innerText.includes('Odložen')`), 20), 'a pripomienka je odložená')
  over((await viditelna()) === 'hidden', 'okno sa pri tom neotvorilo')
}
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

// ── kľúč, ktorý sa nedá prečítať ──
const poskodeny = Buffer.from(readFileSync(KLUC))
poskodeny[poskodeny.length - 20] ^= 1
const dobry = readFileSync(KLUC)
writeFileSync(KLUC, poskodeny)
spusti()
s = await pripoj()
over(await nastane(() => s.vyhodnot(`document.body.innerText.includes('Tvoje poznámky ostali v zariadení')`), 40), 'nečitateľný kľúč: aplikácia povie, že sa nespustila a poznámky ostali')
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

// ── ikona pri hodinách, len na pozretie ──
spusti(['--na-pozadi'])
s = await pripoj()
await maUcet()
try {
  stlac('0x5B', '0x42')
  await pockaj(500)
  stlac('0x0D')
  await pockaj(1500)
  snimka('10-pri-hodinach')
  stlac('0x1B')
} catch (chyba) {
  info(`ponuka pri hodinách sa neotvorila: ${chyba.message}`)
}
s.zavri()

// ── odinštalovanie ──
const ODINSTALUJ = join(PRIECINOK, 'uninstall.exe')
// Bez `_?=` by sa odinštalovanie skopírovalo inam a skončilo hneď; takto sa naň dá počkať.
const odinstaluj = (...prepinace) => {
  execFileSync(ODINSTALUJ, ['/S', ...prepinace, `_?=${PRIECINOK}`], { windowsVerbatimArguments: true })
}
odinstaluj()
over(!existsSync(EXE) && !existsSync(START) && beziace() === 0 && verziaVoWindows() === '', 'odinštalovaná aj s bežiacou aplikáciou a odkazom')
over(register('Run', 'Poznámkovník') === '', 'spúšťanie s Windows zmizlo')
over(existsSync(KLUC) && existsSync(join(DATA, 'EBWebView')), 'poznámky a kľúč po odinštalovaní ostali')
execFileSync(novsi, ['/S'])
spusti()
s = await pripoj()
over((await maUcet()) && (await precitajTelo()), 'po novej inštalácii je účet aj telo poznámky späť')
await ukonci()
odinstaluj('/DELETEAPPDATA')
over(await nastane(() => !existsSync(DATA), 20), 'keď si to človek zvolí, odinštalovanie zmaže aj poznámky a kľúč')

console.log(chyby ? `\n${chyby} chýb` : '\nVšetko prešlo')
process.exit(chyby ? 1 : 0)
