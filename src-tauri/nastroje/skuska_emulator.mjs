// SPDX-License-Identifier: MPL-2.0
// Skúška ladiacej APK v emulátore: cez ladiace rozhranie WebView volá priamo doplnok „obal“.
//   node skuska_emulator.mjs <táto verzia.apk> <priečinok na snímky> <nová.apk> <nová s cudzím podpisom.apk> [vydaná.apk]
// Nová je tá istá aplikácia s vyšším číslom. Vydaná je zostavená z kódu vydania, ktoré majú ľudia; na nej sa skúša skutočný prechod.

import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { RECEPT_NAHLAS, skuskaHlasu } from './skuska_hlasu.mjs'
import { skuskaOddychu } from './skuska_oddychu.mjs'
import { skuskaPripomienok, TAJNE_NAZVY } from './skuska_pripomienok.mjs'
import { cisloVerzie as cisloZVerzie } from '../../scripts/vydanie-android.mjs'

const [apk, snimky, novaApk, cudziaApk, vydanaApk] = process.argv.slice(2)
const ID = 'app.poznamkovnik.skuska'
const OKNO = `${ID}/app.poznamkovnik.MainActivity`
const STARA = String(cisloZVerzie(JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8')).version))
/** Rovnaká ako v kroku „Zostavenie“ v android.yml; vyššia než každá skutočná. */
const VERZIA_NOVEJ = '99.0.0'
const NOVA = String(cisloZVerzie(VERZIA_NOVEJ))
const adb = (...a) => execFileSync('adb', a, { encoding: 'utf8', maxBuffer: 64 << 20 })
const shell = (prikaz) => adb('shell', prikaz)
const pockaj = (ms) => new Promise((h) => setTimeout(h, ms))
mkdirSync(snimky, { recursive: true })

let chyby = 0
const over = (podmienka, text) => {
  console.log(`${podmienka ? 'v poriadku ' : 'CHYBA      '} ${text}`)
  if (!podmienka) chyby++
}
const snimka = (meno) =>
  writeFileSync(join(snimky, `${meno}.png`), execFileSync('adb', ['exec-out', 'screencap', '-p'], { maxBuffer: 64 << 20 }))

async function skusaj(praca, pokusov = 60) {
  for (let i = 0; ; i++) {
    try {
      return await praca()
    } catch (chyba) {
      if (i >= pokusov) throw chyba
      await pockaj(1000)
    }
  }
}

/** Pripojí sa na bežiacu stránku. */
async function pripoj() {
  const adresa = await skusaj(async () => {
    const pid = shell(`pidof ${ID}`).trim()
    adb('forward', 'tcp:9333', `localabstract:webview_devtools_remote_${pid}`)
    const strany = await (await fetch('http://127.0.0.1:9333/json')).json()
    const strana = strany.find((s) => s.url.includes('tauri.localhost'))
    if (!strana) throw new Error('stránka ešte nie je načítaná')
    return strana.webSocketDebuggerUrl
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
    // Pád obrazovky zachytí aplikácia sama a chybu len vypíše.
    if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') konzola.push(m.params.args.map((x) => x.description ?? String(x.value)).join(' '))
    if (m.method === 'Runtime.exceptionThrown') konzola.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text)
  }
  const posli = (method, params = {}) =>
    new Promise((h, z) => {
      if (ws.readyState !== WebSocket.OPEN) return z(new Error('stránka zanikla'))
      cakaju.set(++cislo, (m) => (m ? h(m) : z(new Error('stránka zanikla'))))
      ws.send(JSON.stringify({ id: cislo, method, params }))
    })
  // Keď aplikácia spadne, nesmie skúška ticho skončiť bez výsledku.
  ws.onclose = () => cakaju.forEach((h) => h())
  await posli('Runtime.enable')
  await posli('Log.enable')
  const vyhodnot = async (expression) => {
    const { result } = await posli('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true, userGesture: true })
    if (result.exceptionDetails) throw new Error(JSON.stringify(result.exceptionDetails.exception ?? result.exceptionDetails.text))
    return result.result.value
  }
  await skusaj(async () => {
    if (!(await vyhodnot(`document.readyState === 'complete' && document.querySelector('#app')?.childElementCount > 0`))) throw new Error('rozhranie sa nevykreslilo')
  }, 30)
  /** Vráti `{ ok }` alebo `{ kod }`. */
  const volaj = (prikaz, argumenty = {}) =>
    vyhodnot(`window.__TAURI_INTERNALS__.invoke(${JSON.stringify(prikaz)}, ${JSON.stringify(argumenty)})
      .then((ok) => ({ ok }), (e) => ({ kod: e?.code ?? String(e) }))`)
  return { vyhodnot, volaj, konzola, zavri: () => ws.close() }
}
const okno = () => shell('dumpsys window').match(/mCurrentFocus=.*/)?.[0] ?? ''
/** Pomalý emulátor vie ukázať „Aplikácia neodpovedá“ pri cudzej aplikácii (plocha); jej okno by zachytilo naše ťuknutia. */
function zavriCudzie() {
  const cudzia = okno().match(/Application Not Responding: ([\w.]+)/)?.[1]
  if (!cudzia || cudzia === ID) return
  console.log(`            neodpovedá ${cudzia}, zatváram ju`)
  shell(`am force-stop ${cudzia}`)
}

/**
 * Ťukne na tlačidlo v okne systému. Popis obrazovky sa pred každým čítaním zmaže: keď ho uiautomator
 * nestihne vytvoriť (obrazovka sa hýbe), ostal by popis predošlého okna a ťuklo by sa do prázdna.
 */
let bezPopisu = 0
async function tukni(texty) {
  await skusaj(async () => {
    zavriCudzie()
    shell('rm -f /data/local/tmp/okno.xml; uiautomator dump /data/local/tmp/okno.xml')
    const popis = shell('cat /data/local/tmp/okno.xml 2>/dev/null || true')
    if (!popis.includes('<hierarchy')) bezPopisu++
    const uzol = popis.match(new RegExp(`text="(?:${texty})"[^>]*bounds="\\[(\\d+),(\\d+)\\]\\[(\\d+),(\\d+)\\]"`, 'i'))
    if (!uzol) throw new Error(`v okne systému nie je ${texty}`)
    const [x1, y1, x2, y2] = uzol.slice(1).map(Number)
    shell(`input tap ${(x1 + x2) >> 1} ${(y1 + y2) >> 1}`)
  }, 40)
}
/** Ťukne na tlačidlo v aplikácii. */
const klikni = (text) => skusaj(() => s.vyhodnot(`(() => {
  const t = [...document.querySelectorAll('button')].find((b) => /${text}/.test(b.textContent.trim()) && b.checkVisibility())
  if (!t) throw new Error(${JSON.stringify(`na obrazovke nie je tlačidlo ${text}`)})
  t.click()
  return true
})()`), 30)
const spusti = (...navyse) => adb('shell', 'am', 'start', '-W', '-n', OKNO, ...navyse)

// ── prvé spustenie ──
// Skúška nesmie zakladať účty na ostrom serveri: miesto na ňom patrí ľuďom. Telefón preto žiadne meno na internete nenájde.
shell('settings put global private_dns_specifier nikde.invalid; settings put global private_dns_mode hostname')
await skusaj(async () => { if (!/unknown host/i.test(shell(`ping -c 1 -W 2 ${new URL(JSON.parse(readFileSync(new URL('../../adresy.json', import.meta.url), 'utf8')).sync).host} 2>&1 || true`))) throw new Error('ostrý server je z emulátora dostupný') }, 30)
adb('install', '-r', apk)
adb('logcat', '-c')
spusti()
let s = await pripoj()
await pockaj(3000)
snimka('1-svetly')
const zaklad = await s.vyhodnot(`(async () => ({
  povod: location.origin, bezpecny: isSecureContext, zamky: 'locks' in navigator,
  trvale: await navigator.storage.persist(), webview: navigator.userAgent.match(/Chrome\\/([\\d.]+)/)?.[1],
  wasm: await WebAssembly.compile(new Uint8Array([0,97,115,109,1,0,0,0])).then(() => true, () => false),
  sirka: innerWidth, vyska: innerHeight, text: document.body.innerText.slice(0, 300) }))()`)
console.log(zaklad)
over(zaklad.povod === 'https://tauri.localhost', `pôvod ${zaklad.povod}`)
over(zaklad.bezpecny && zaklad.zamky && zaklad.wasm, 'bezpečný kontext, navigator.locks, WebAssembly')
console.log(`            storage.persist() = ${zaklad.trvale}, WebView ${zaklad.webview}`)
// Server synchronizácie skúška nemá, nedostupná adresa preto nie je chyba obalu.
const chybyKonzoly = s.konzola.filter((r) => !/net::ERR_|WebSocket connection/.test(r))
over(chybyKonzoly.length === 0, `konzola bez chýb ${JSON.stringify(chybyKonzoly)}`)

// ── prvé spustenie: účet so skutočným jadrom a kľúčmi v Keystore ──
/** Hlavná obrazovka, teda otvorený účet. Prvé spustenie má namiesto nej uvítanie. */
const maUcet = () => skusaj(async () => { if (!(await s.vyhodnot(`!!document.querySelector('.appka')`))) throw new Error('účet sa neotvoril') }, 40).then(() => true, () => false)
over(await s.vyhodnot(`!document.querySelector('.appka') && !!document.querySelector('button.hlavne.velke')`), 'čistá inštalácia ukáže uvítanie')
await s.vyhodnot(`(document.querySelector('button.hlavne.velke').click(), true)`)
over(await maUcet(), 'nový účet vznikol')
const ulozene = shell(`run-as ${ID} ls no_backup/uschova`).split(/\s+/).filter(Boolean)
over(ulozene.includes('zariadenie.bin') && ulozene.includes('zachranny-kod.bin'), `kľúče účtu sú v úschove (${ulozene.join(', ')})`)
snimka('1a-ucet')
await skuskaOddychu({ over, snimka, len: ['prvapomoc', 'sudoku', 'akonato'] }, s)
await s.vyhodnot(`(location.hash = '#/poznamky', true)`)

// ── úschova ──
const TAJNE = 'VGFqbmUtdWRhamUtc2t1c2t5LTEyMzQ1Njc4OTA='
over((await s.volaj('plugin:obal|uschova_nacitaj', { nazov: 'skuska' })).ok?.bajty === undefined, 'neuložené tajomstvo je prázdne')
over('ok' in (await s.volaj('plugin:obal|uschova_uloz', { nazov: 'skuska', bajty: TAJNE })), 'úschova uložila')
over((await s.volaj('plugin:obal|uschova_uloz', { nazov: '../von', bajty: TAJNE })).kod === 'neplatne', 'cesta v názve sa odmietne')
over((await s.volaj('plugin:obal|uschova_uloz', { nazov: 'skuska', bajty: { zle: TAJNE } })).kod === 'neplatne', 'chybný argument sa odmietne bez výpisu')
await s.vyhodnot(`new Promise((h, z) => { const o = indexedDB.open('skuska-obalu', 1)
  o.onupgradeneeded = () => o.result.createObjectStore('x')
  o.onsuccess = () => { const t = o.result.transaction('x', 'readwrite'); t.objectStore('x').put('drzi', 1); t.oncomplete = () => h(true) }; o.onerror = z })`)

// ── povolené je len to, čo má byť ──
for (const prikaz of ['plugin:app|app_hide', 'plugin:event|emit', 'plugin:webview|webview_close', 'plugin:obal|nic', 'plugin:obal|request_permissions']) {
  over('kod' in (await s.volaj(prikaz)), `odmietnuté ${prikaz}`)
}
const info = (await s.volaj('plugin:obal|informacie')).ok
over(info?.zariadenie && info.verzia.endsWith('-skuska'), `informácie ${JSON.stringify(info)}`)
over(JSON.stringify((await s.volaj('plugin:obal|aktualizacia_zisti')).ok) === '{}', 'skúšobná zostava sa neaktualizuje')

// ── tlačidlo späť ──
// Čerstvo spustený emulátor vie ukázať cez aplikáciu vlastné okno („Systém neodpovedá“); čakáme na svoje.
const naseOkno = () => skusaj(async () => { zavriCudzie(); if (!okno().includes(ID)) throw new Error(`navrchu je ${okno()}`) }, 60)
await naseOkno()
// WebView preskakuje kroky histórie, ktoré vznikli bez dotyku človeka; vyhodnot() preto dotyk hlási.
await s.vyhodnot(`(history.pushState({ skuska: 1 }, ''), true)`)
await pockaj(500)
shell('input keyevent 4')
await pockaj(1500)
const popredie = () => shell('dumpsys activity activities').match(/ResumedActivity:? .*/)?.[0] ?? ''
const spat = { okno: okno(), stav: await s.vyhodnot('JSON.stringify(history.state)'), popredie: popredie() }
over(!spat.stav?.includes('skuska') && spat.popredie.includes(ID), `späť sa vráti v histórii a aplikáciu nezavrie ${JSON.stringify(spat)}`)

// ── odkaz vedie von z aplikácie ──
const klikniNaOdkaz = (adresa) =>
  s.vyhodnot(`(() => { const a = document.createElement('a'); a.href = ${JSON.stringify(adresa)}; if (a.protocol.startsWith('http')) a.target = '_blank'
    a.rel = 'noopener noreferrer'; document.body.append(a); a.click(); a.remove(); return true })()`)
for (const adresa of ['https://example.com/skuska', 'tel:0900123456']) {
  await klikniNaOdkaz(adresa)
  await skusaj(async () => { if (popredie().includes(ID)) throw new Error('ešte je navrchu aplikácia') }, 20).catch(() => {})
  over(!popredie().includes(ID) && (await s.vyhodnot('location.origin')) === 'https://tauri.localhost', `${adresa} otvorí iná aplikácia, naša ostane, kde bola (${popredie()})`)
  spusti()
  await naseOkno()
}
for (const adresa of ['intent://x#Intent;scheme=https;end', 'file:///sdcard/a.txt', 'market://details?id=x']) {
  await klikniNaOdkaz(adresa)
  await pockaj(1500)
  over(popredie().includes(ID) && (await s.vyhodnot('location.origin')) === 'https://tauri.localhost', `${adresa} neotvorí nič`)
}

// ── klávesnica nesmie zakryť písanie ──
shell('settings put secure show_ime_with_hard_keyboard 1')
const pred = await s.vyhodnot(`(() => { const p = document.createElement('input'); p.id = 'skuska-pole'
  p.style.cssText = 'position:fixed;top:0;left:0;width:100%;height:60%;z-index:2147483647'; document.body.append(p); return innerHeight })()`)
await pockaj(500)
await naseOkno()
const [sirka, vyska] = shell('wm size').match(/(\d+)x(\d+)/).slice(1).map(Number)
shell(`input tap ${sirka >> 1} ${Math.round(vyska * 0.3)}`)
// Na pomalom stroji klávesnica vychádza aj niekoľko sekúnd; čaká sa na výsledok, nie na čas.
let po
await skusaj(async () => {
  po = await s.vyhodnot(`({ vyska: innerHeight, pole: document.activeElement.id })`)
  if (po.vyska >= pred - 100) throw new Error('klávesnica ešte nie je celá')
}, 20).catch(() => {})
const klavesnica = shell('dumpsys input_method').match(/mInputShown=\w+/)?.[0]
over(po.vyska < pred - 100, `stránka sa zmenší nad klávesnicu (${pred} → ${po.vyska}, ${po.pole}, ${klavesnica})`)
snimka('1b-klavesnica')
shell('input keyevent 111')
await s.vyhodnot(`(document.getElementById('skuska-pole').remove(), true)`)
await pockaj(1500)

// ── fotoaparát na QR kód ──
shell(`pm grant ${ID} android.permission.CAMERA`)
const kamera = await s.vyhodnot(`navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' } } })
  .then((p) => { const n = p.getVideoTracks().length; p.getTracks().forEach((x) => x.stop()); return n }, (e) => e.name + ' ' + e.message)`)
over(kamera === 1, `fotoaparát sa otvorí (${kamera})`)
over(typeof (await s.vyhodnot(`navigator.mediaDevices.getUserMedia({ audio: true }).then(() => 1, (e) => e.name)`)) === 'string', 'mikrofón je odmietnutý')

// ── uloženie exportu cez výber súboru ──
const EXPORT = 'Skúšobný export ľščťž'
const ulozenie = s.volaj('plugin:obal|uloz_subor', { nazov: 'poznamkovnik-export.txt', typ: 'text/plain;charset=utf-8', bajty: Buffer.from(EXPORT).toString('base64') })
await pockaj(3000)
snimka('1c-ulozenie')
await tukni('Save')
over('ok' in (await ulozenie), 'export sa uložil cez výber súboru')
const ulozeny = shell(`find /sdcard/ -name 'poznamkovnik-export*' 2>/dev/null`).trim().split('\n')[0]
over(ulozeny && shell(`cat '${ulozeny}'`) === EXPORT, `súbor má správny obsah (${ulozeny})`)

// ── zdieľanie do bežiacej aplikácie ──
const ZDIELANE = 'Kúpiť-mlieko-zo-zdieľania'
/** Na pomalom emulátore to po otvorení iných obrazoviek trvá dlhšie, preto sa čaká na obrazovku, nie pevný čas. */
const prislo = () =>
  skusaj(async () => {
    if (!(await s.vyhodnot(`document.body.innerText.includes(${JSON.stringify(ZDIELANE)}) || [...document.querySelectorAll('input,textarea')].some((p) => p.value.includes(${JSON.stringify(ZDIELANE)}))`))) throw new Error('ešte nie')
  }, 30).then(() => true, () => false)
spusti('-a', 'android.intent.action.SEND', '-t', 'text/plain', '--es', 'android.intent.extra.TEXT', ZDIELANE)
over(await prislo(), 'zdieľaný text prišiel do bežiacej aplikácie')
snimka('2-zdielanie')
/** Čo ukazuje okno „Kam to dáme?“ (docs/rozhodnutia/0025); prázdne, keď otvorené nie je. */
const vOkne = () => s.vyhodnot(`document.querySelector('.kam .nahlad')?.innerText ?? ''`)
const ulozDoPoznamky = (text) =>
  skusaj(async () => {
    if (!(await vOkne()).includes(text)) throw new Error('okno ešte neukazuje, čo prišlo')
    await s.vyhodnot(`(() => { const d = document.querySelector('.kam [data-kam="poznamka"]'); if (!d || d.disabled) throw new Error('nie je dlaždica Poznámka'); d.click(); return true })()`)
  }, 30)
    .then(() => skusaj(async () => { if ((await vOkne()).includes(text)) throw new Error('okno sa nezavrelo') }, 30))
    .then(() => true, () => false)
over(await ulozDoPoznamky(ZDIELANE), 'dlaždica Poznámka ho uloží a okno sa zavrie')

// ── zdieľanie fotiek do bežiacej aplikácie ──
// Galériu zastupuje `am start` s povolením čítať práve túto fotku; povolenie na fotky v telefóne aplikácia nemá.
adb('push', join(snimky, '2-zdielanie.png'), '/sdcard/Pictures/skuska-zdielania.png')
const fotka = await skusaj(async () => {
  shell('content call --uri content://media --method scan_file --arg /sdcard/Pictures/skuska-zdielania.png || true')
  const id = shell(`content query --uri content://media/external/images/media --projection _id:_display_name`).match(/_id=(\d+), _display_name=skuska-zdielania\.png/)?.[1]
  if (!id) throw new Error('fotka nie je v galérii')
  return `content://media/external/images/media/${id}`
}, 20)
const PRI_FOTKE = 'Fotka-zo-zdieľania'
spusti('-a', 'android.intent.action.SEND', '-d', fotka, '-t', 'image/png', '--grant-read-uri-permission', '--eu', 'android.intent.extra.STREAM', fotka, '--es', 'android.intent.extra.TEXT', PRI_FOTKE)
over(await ulozDoPoznamky(PRI_FOTKE), 'zdieľaná fotka sa opýta, kam patrí')
await skusaj(() => s.vyhodnot(`(() => {
  if (!location.hash.startsWith('#/poznamky')) location.hash = '#/poznamky'
  const p = [...document.querySelectorAll('.zoznam .harok li')].find((x) => x.innerText.includes(${JSON.stringify(PRI_FOTKE)}))
  if (!p) throw new Error('poznámka nie je v zozname')
  ;(p.querySelector('a, button') ?? p).click()
  return true
})()`), 30).catch(() => {})
const vPoznamke = () => s.vyhodnot(`document.querySelector('.detail')?.innerText.includes(${JSON.stringify(PRI_FOTKE)}) && document.querySelectorAll('.detail .fotky li img').length`)
over(await skusaj(async () => { if ((await vPoznamke()) !== 1) throw new Error('nie je') }, 30).then(() => true, () => false), 'zdieľaná fotka má vlastnú poznámku aj s textom')
snimka('2b-zdielana-fotka')
over(shell(`dumpsys package ${ID}`).match(/READ_MEDIA|READ_EXTERNAL/) === null, 'a povolenie na fotky v telefóne aplikácia nemá')

// ── nočný režim ──
shell('cmd uimode night yes')
await pockaj(2500)
over(await s.vyhodnot(`matchMedia('(prefers-color-scheme: dark)').matches`), 'stránka vie o nočnom režime')
snimka('3-tmavy')
s.zavri()

// ── po reštarte ──
shell(`am force-stop ${ID}`)
spusti('-a', 'android.intent.action.SEND', '-t', 'text/plain', '--es', 'android.intent.extra.TEXT', ZDIELANE)
s = await pripoj()
over(await maUcet(), 'účet sa po reštarte otvoril z úschovy')
over(await prislo(), 'zdieľaný text prišiel pri studenom štarte')
over((await s.volaj('plugin:obal|uschova_nacitaj', { nazov: 'skuska' })).ok?.bajty === TAJNE, 'tajomstvo prežilo reštart')
over((await s.vyhodnot(`new Promise((h) => { const o = indexedDB.open('skuska-obalu', 1)
  o.onsuccess = () => { const p = o.result.transaction('x').objectStore('x').get(1); p.onsuccess = () => h(p.result) } })`)) === 'drzi', 'IndexedDB prežila reštart')

// ── zdieľanie do aplikácie, ktorú medzitým zavrel systém ──
// `am kill` ju zavrie tak ako systém, keď potrebuje pamäť: ostáva medzi poslednými aplikáciami a zámer príde inou cestou
// než po `am force-stop`. Text je iný než vyššie, lebo ten môže byť ešte rozpísaný.
const PO_ZAVRETI = 'Kúpiť-chlieb-po-zavretí'
s.zavri()
shell('input keyevent 3')
// Kým systém aplikáciu neodloží na pozadie, `am kill` neurobí nič; na pomalom emulátore to trvá aj dlhšie než tri sekundy.
over(await skusaj(async () => { await pockaj(2000); shell(`am kill ${ID}`); await pockaj(500); if (shell(`pidof ${ID} || true`).trim()) throw new Error('ešte beží') }, 15).then(() => true, () => false), 'systém zavrel aplikáciu na pozadí')
spusti('-a', 'android.intent.action.SEND', '-t', 'text/plain', '--es', 'android.intent.extra.TEXT', PO_ZAVRETI)
s = await pripoj()
over(await skusaj(async () => { if (!(await vOkne()).includes(PO_ZAVRETI)) throw new Error('nie je') }, 30).then(() => true, () => false), 'zdieľaný text prišiel aj do nej')
over((await vOkne()).split(PO_ZAVRETI).length === 2, 'a je v nej raz')
over(await ulozDoPoznamky(PO_ZAVRETI), 'a uloží sa, nič ďalšie nečaká')

// ── poškodená úschova nesmie vyzerať ako prázdna ──
const subor = 'no_backup/uschova/skuska.bin'
over(!adb('exec-out', 'run-as', ID, 'cat', subor).includes('Tajne-udaje'), 'súbor úschovy je zašifrovaný')
shell(`run-as ${ID} sh -c 'printf X >> ${subor}'`)
over((await s.volaj('plugin:obal|uschova_nacitaj', { nazov: 'skuska' })).kod === 'uschova_poskodena', 'poškodený súbor ohlási chybu')
over('ok' in (await s.volaj('plugin:obal|uschova_zmaz', { nazov: 'skuska' })), 'úschova zmazala')
over((await s.volaj('plugin:obal|uschova_nacitaj', { nazov: 'skuska' })).ok?.bajty === undefined, 'po zmazaní je prázdno')

// ── čítanie receptu nahlas ──
await skuskaHlasu({ shell, over, skusaj, pockaj, snimka, klikni, okno, naseOkno }, s)
s.zavri()

// ── pripomienky pri zavretej aplikácii ──
const pripomienky = await skuskaPripomienok({ adb, shell, over, skusaj, pockaj, pripoj: async () => (s = await pripoj()), spusti, tukni, snimka, maUcet, klikni, okno, naseOkno }, s)
s = pripomienky.s
s.zavri()

// ── aktualizácia ──
const cisloVerzie = () => shell(`dumpsys package ${ID}`).match(/versionCode=(\d+)/)?.[1]
/** Pripraví vydanie v priečinku ladiacej zostavy a aplikáciu spustí odznova. */
async function vydanie(cesta, zmena = {}) {
  const obsah = readFileSync(cesta)
  const android = { verzia: VERZIA_NOVEJ, cislo: Number(NOVA), velkost: obsah.length, sha256: createHash('sha256').update(obsah).digest('hex'), minSdk: 26, ...zmena }
  writeFileSync('/tmp/verzia.json', JSON.stringify({ android }))
  adb('push', cesta, '/data/local/tmp/nova.apk')
  adb('push', '/tmp/verzia.json', '/data/local/tmp/verzia.json')
  shell('chmod 644 /data/local/tmp/nova.apk /data/local/tmp/verzia.json')
  shell(`run-as ${ID} sh -c 'mkdir -p files/skusobne-vydanie && cat /data/local/tmp/nova.apk > files/skusobne-vydanie/Poznamkovnik-Android.apk && cat /data/local/tmp/verzia.json > files/skusobne-vydanie/verzia.json'`)
  shell(`am force-stop ${ID}`)
  spusti()
  return pripoj()
}
over(cisloVerzie() === STARA, `nainštalovaná verzia ${cisloVerzie()}`)

s = await vydanie(novaApk, { sha256: '0'.repeat(64) })
over((await s.volaj('plugin:obal|aktualizacia_zisti')).ok?.verzia === VERZIA_NOVEJ, 'nová verzia sa nájde')
over((await s.volaj('plugin:obal|aktualizacia_stiahni')).kod === 'nesedi_sucet', 'zlý kontrolný súčet sa odmietne')
s.zavri()

s = await vydanie(cudziaApk)
await s.volaj('plugin:obal|aktualizacia_zisti')
over((await s.volaj('plugin:obal|aktualizacia_stiahni')).kod === 'iny_podpis', 'APK s cudzím podpisom sa odmietne')
s.zavri()

s = await vydanie(novaApk, { cislo: Number(STARA) })
over(JSON.stringify((await s.volaj('plugin:obal|aktualizacia_zisti')).ok) === '{}', 'rovnaká verzia sa neponúkne')
s.zavri()

s = await vydanie(novaApk)
await s.volaj('plugin:obal|uschova_uloz', { nazov: 'skuska', bajty: TAJNE })
await s.volaj('plugin:obal|aktualizacia_zisti')
const stiahnute = await s.volaj('plugin:obal|aktualizacia_stiahni')
over(stiahnute.ok?.povolenie === false, `stiahnuté a overené, povolenie ešte chýba ${JSON.stringify(stiahnute)}`)
over((await s.volaj('plugin:obal|aktualizacia_nainstaluj')).kod === 'treba_povolenie', 'bez povolenia sa neinštaluje')
shell(`appops set ${ID} REQUEST_INSTALL_PACKAGES allow`)
await pockaj(1000)
if (!shell(`pidof ${ID} || true`).trim()) spusti()
s = await pripoj()
await s.volaj('plugin:obal|aktualizacia_zisti')
over((await s.volaj('plugin:obal|aktualizacia_stiahni')).ok?.povolenie === true, 'povolenie je udelené')
// Podľa týchto dvoch údajov sa rozhodne, či sa nová verzia stiahne potichu alebo až po súhlase.
const zistene = async () => (await s.volaj('plugin:obal|aktualizacia_zisti')).ok
const wifi = await zistene()
over(wifi?.stiahnute === true && typeof wifi.merane === 'boolean', `hotový súbor sa nesťahuje znova ${JSON.stringify(wifi)}`)
shell('svc wifi disable; svc data enable')
await pockaj(5000)
const data = await zistene()
over(data?.merane === true, `bez Wi-Fi je pripojenie merané ${JSON.stringify(data)}`)

// ── nová verzia tak, ako ju zažije človek: cez obrazovku a mobilné dáta ──
const obrazovka = () => s.vyhodnot(`({ zmrazena: document.getElementById('app').inert, percenta: document.querySelector('.toast .podiel')?.textContent,
  oznamy: [...document.querySelectorAll('.toast')].map((t) => t.innerText.replace(/\\s+/g, ' ').trim()) })`)
const oknoInstalacie = () => skusaj(async () => { zavriCudzie(); if (!/packageinstaller/i.test(okno())) throw new Error(`navrchu je ${okno()}`) }, 40).then(() => true, () => false)
/** Skúšobné vydanie sa bude „sťahovať“ asi `sekund`; 0 = hneď. Rozpísané sťahovanie sa zahodí. */
const rychlost = (sekund) => shell(`run-as ${ID} sh -c '${sekund ? `echo ${Math.ceil((sekund * 1000) / (data.velkost / 65536))} > files/skusobne-vydanie/pomaly` : 'rm -f files/skusobne-vydanie/pomaly'}'`)
rychlost(90)
shell(`run-as ${ID} rm -rf cache/aktualizacia`)
// Ponuku tejto verzie už skúšky vyššie minuli; človek ju vidí prvý raz.
await s.vyhodnot(`(['poznamkovnik-ponuka', 'poznamkovnik-stahovanie'].forEach((k) => localStorage.removeItem(k)), true)`)
// WebView zapisuje localStorage na disk až po niekoľkých sekundách; skoršie ukončenie by zmenu zahodilo.
await pockaj(8000)
s.zavri()
shell(`am force-stop ${ID}`)
spusti()
s = await pripoj()
await maUcet()
await klikni('^(Stiahnuť|Download)$')
await skusaj(async () => { if (!(await obrazovka()).percenta) throw new Error('priebeh ešte nevidno') }, 10).catch(() => {})
const pocasStahovania = await obrazovka()
over(pocasStahovania.percenta && !pocasStahovania.zmrazena, `sťahovanie vidno a aplikácia sa dá používať ${JSON.stringify(pocasStahovania)}`)
snimka('3a-stahovanie')
const pocas = await zistene()
over(pocas?.stiahnute === false && pocas.mame > 0, `na novú verziu sa dá spýtať aj počas sťahovania ${JSON.stringify(pocas)}`)
const druheUlozenie = s.volaj('plugin:obal|uloz_subor', { nazov: 'pocas-stahovania.txt', typ: 'text/plain', bajty: Buffer.from(EXPORT).toString('base64') })
await pockaj(2000)
await tukni('Save')
over('ok' in (await druheUlozenie) && (await obrazovka()).percenta, 'súbor sa uloží aj počas sťahovania')
await klikni('^(Zrušiť|Cancel)$')
await pockaj(1000)
const poZruseni = [await obrazovka(), await zistene()]
over(!poZruseni[0].percenta && !poZruseni[0].zmrazena && poZruseni[1].mame > 0 && !poZruseni[1].stiahnute, `sťahovanie sa dá zrušiť a stiahnutá časť ostane ${JSON.stringify(poZruseni)}`)

rychlost(0)
await s.vyhodnot(`(location.hash = '#/nastavenia', true)`)
await klikni('^(Skontrolovať novú verziu|Check for a new version)')
await klikni('^(Stiahnuť|Download)$')
over(await oknoInstalacie(), `po dosťahovaní sa otvorí okno systému (${okno()})`)
over(!(await obrazovka()).zmrazena, 'aplikácia na okno systému nečaká zmrazená')
// Človek odíde na plochu bez odpovede a vráti sa ikonou.
shell('input keyevent 3')
await pockaj(2000)
spusti()
await naseOkno()
shell(`input tap ${sirka >> 1} ${Math.round(vyska * 0.2)}`)
await pockaj(8000)
const poNavrate = await obrazovka()
over(!poNavrate.zmrazena, `po odchode z okna systému sa aplikácia dá ovládať ${JSON.stringify(poNavrate)}`)
snimka('3b-navrat-z-okna')
if (!poNavrate.oznamy.some((t) => /Použiť|Use it/.test(t))) {
  // Systém okno pri návrate zavrel a zrušenie ohlásil; ponuka sa nevnucuje, ale v Nastaveniach je.
  await s.vyhodnot(`(location.hash = '#/nastavenia', true)`)
  await klikni('^(Skontrolovať novú verziu|Check for a new version)')
}
await klikni('^(Použiť|Use it)$')
over(await oknoInstalacie(), `ďalšie ťuknutie okno otvorí znova (${okno()})`)
await tukni('Cancel')
await naseOkno()
over(cisloVerzie() === STARA && !(await obrazovka()).zmrazena, 'po zrušení beží stará verzia ďalej')
shell('svc wifi enable')

// Poznámka zapísaná tak, ako ju píše človek: tlačidlo Zapísať, text, do poznámok.
const POZNAMKA = 'Poznámka zo staršej verzie'
const TELO = 'telo poznámky musí po aktualizácii ostať celé'
/** Kód pre stránku: počká na prvok. */
const POCKAJ = `const pockaj = async (co) => { for (let i = 0; i < 50; i++) { const v = co(); if (v) return v; await new Promise((h) => setTimeout(h, 200)) } throw new Error(String(co)) }`
const napis = (pole, text) => `Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set.call(${pole}, ${JSON.stringify(text)}); ${pole}.dispatchEvent(new Event('input', { bubbles: true }))`
const zapisPoznamku = (nazov, telo) => s.vyhodnot(`(async () => {
  ${POCKAJ}
  document.querySelectorAll('dialog[open]').forEach((d) => d.dispatchEvent(new Event('cancel', { cancelable: true })))
  location.hash = '#/poznamky'
  ;(await pockaj(() => document.querySelector('button.zapisat'))).click()
  const pole = await pockaj(() => document.querySelector('dialog[open] textarea'))
  await new Promise((h) => setTimeout(h, 500))
  ${napis('pole', `${nazov}\n${telo}`)}
  ;(await pockaj(() => document.querySelector('dialog[open] .hlavne:not(:disabled)'))).click()
  await pockaj(() => !document.querySelector('dialog[open]') && document.body.innerText.includes(${JSON.stringify(nazov)}))
  return true
})()`).then(() => over(true, `poznámka „${nazov}“ je zapísaná`), (e) => over(false, `poznámka „${nazov}“ sa nezapísala ${e.message}`))
/**
 * Otvorí poznámku a vráti jej telo, riadok po riadku. Zoznam sa kreslí z odpisu v riadku dokumentu, takže názov by v ňom svietil,
 * aj keby sa obsah stratil.
 */
const teloPoznamky = (nazov) => s.vyhodnot(`(async () => {
  ${POCKAJ}
  location.hash = '#/poznamky'
  await pockaj(() => !document.querySelector('.telo-poznamky'))
  ;(await pockaj(() => [...document.querySelectorAll('.zoznam .harok li .nazov')].find((n) => n.innerText.includes(${JSON.stringify(nazov)})))).click()
  const telo = await pockaj(() => document.querySelector('.telo-poznamky'))
  await new Promise((h) => setTimeout(h, 1000))
  return [...telo.children].map((r) => r.textContent).join('\\n')
})()`).catch((e) => `telo poznámky nevidno: ${e.message}`)

over(await maUcet(), 'účet je pred aktualizáciou otvorený')
await zapisPoznamku(POZNAMKA, TELO)

over('ok' in (await s.volaj('plugin:obal|aktualizacia_nainstaluj')), 'systém ukázal okno')
const vysledok = s.volaj('plugin:obal|aktualizacia_vysledok')
await pockaj(3000)
snimka('4-okno-systemu')
await tukni('Cancel')
over((await vysledok).kod === 'zrusene' && cisloVerzie() === STARA, 'zrušenie v okne systému nič nezmení')

const potvrd = async () => {
  void s.volaj('plugin:obal|aktualizacia_nainstaluj').catch(() => {})
  await tukni('Update')
  await skusaj(async () => {
    if (cisloVerzie() !== NOVA) throw new Error('ešte nie')
  }, 40).catch(() => {
    snimka(`5-ostala-stara-${Date.now()}`)
    console.log(`            stará verzia ostala; ${okno()}`)
    console.log(shell('logcat -d -t 4000 | grep -iE "PackageInstaller|InstallStaging|installd|Aktualiz|INSTALL_FAILED" | tail -25 || true'))
  })
  return cisloVerzie()
}
over((await potvrd()) === NOVA, `po potvrdení je nainštalovaná verzia ${cisloVerzie()}`)
s.zavri()
// Aktualizácia budíky zruší; obnoviť sa majú samé, skôr než človek aplikáciu otvorí.
await pripomienky.jedenBudik(pripomienky.zaHodinu, 'po aktualizácii bez otvorenia aplikácie')
// Skutočná poznámka z predošlej verzie je v novej na svojom mieste.
spusti()
s = await pripoj()
over(await maUcet(), 'účet sa po aktualizácii otvoril')
over((await teloPoznamky(POZNAMKA)) === TELO, 'poznámka zo staršej verzie ostala celá')
over((await s.volaj('plugin:obal|uschova_nacitaj', { nazov: 'skuska' })).ok?.bajty === TAJNE, 'tajomstvo prežilo aktualizáciu')
over((await s.vyhodnot('location.origin')) === 'https://tauri.localhost' && (await s.vyhodnot(`indexedDB.databases().then((d) => d.some((x) => x.name === 'skuska-obalu'))`)), 'dáta prežili aktualizáciu')
s.zavri()

// Potvrdenie sa skúša viackrát. Raz z 14 behov kedysi ostala stará verzia: skúška vtedy čítala popis predošlého okna
// a ťukla skôr, než sa nové ukázalo. Po oprave prešlo 12 z 12, hoci sa popis dvakrát nevytvoril.
const OPAKOVANI = Number(process.env.OPAKOVANI ?? 3)
let uspesnych = 0
for (let i = 0; i < OPAKOVANI; i++) {
  adb('install', '-r', '-d', apk)
  s = await vydanie(novaApk)
  await s.volaj('plugin:obal|aktualizacia_zisti')
  await s.volaj('plugin:obal|aktualizacia_stiahni')
  if ((await potvrd()) === NOVA) uspesnych++
  s.zavri()
}
over(uspesnych === OPAKOVANI, `opakovaná aktualizácia prešla ${uspesnych} z ${OPAKOVANI}`)
console.log(`            popis obrazovky sa nevytvoril ${bezPopisu}-krát (kedysi sa vtedy ťuklo podľa predošlého okna)`)

// ── zmazanie plánu ── (že si ho jadro pri odhlásení a zmazaní všetkého vypýta, skúša R47)
spusti()
s = await pripoj()
await maUcet()
// Aplikácia po otvorení odovzdá vlastný plán; zmazať treba až ten.
await pockaj(8000)
await pripomienky.jedenBudik(undefined, 'pred zmazaním')
over('ok' in (await s.volaj('plugin:obal|budiky_zmaz')), 'plán sa zmazal')
await pripomienky.ziadnyBudik('po zmazaní niet budíka')
const zvysok = [JSON.stringify(pripomienky.oznamenia()), shell(`run-as ${ID} sh -c 'ls ${pripomienky.SUBOR} 2>/dev/null; true'`).trim()]
over(zvysok[0] === '[]' && zvysok[1] === '', `ani upozornenia, ani súboru ${zvysok}`)
s.zavri()

// ── skutočný prechod z vydanej verzie ──
// Vyššie je stará aj nová z toho istého kódu. Tu je stará tá, ktorú majú ľudia; prejde tlačidlom aplikácie a oknom systému.
if (vydanaApk) {
  adb('uninstall', ID)
  adb('install', vydanaApk)
  shell(`appops set ${ID} REQUEST_INSTALL_PACKAGES allow`)
  const vydana = cisloVerzie()
  over(Number(vydana) < Number(STARA) || vydana === STARA, `nainštalovaná je vydaná verzia ${vydana}, táto má ${STARA}`)
  spusti()
  s = await pripoj()
  await klikni('^Start writing$')
  over(await maUcet(), 'vo vydanej verzii vznikol účet')
  const DLHA = Array.from({ length: 120 }, (_, i) => `${i + 1}. odsek: ľúbezné ťavy žuvajú ďatelinu, ${i * i}`).join('\n')
  await zapisPoznamku('Dlhá z vydanej', DLHA)
  await zapisPoznamku(POZNAMKA, TELO)
  await s.vyhodnot(`(async () => {
    ${POCKAJ}
    location.hash = '#/nakupy'
    const pole = await pockaj(() => [...document.querySelectorAll('.pole-pridat textarea')].find((x) => x.checkVisibility()))
    ${napis('pole', 'milk 2 l, bread, soap')}
    await new Promise((h) => setTimeout(h, 300))
    ;(await pockaj(() => pole.parentElement.querySelector('.pridat:not(:disabled)'))).click()
    ;(await pockaj(() => document.querySelectorAll('.vec').length === 3 && document.querySelector('.vec [role=checkbox]'))).click()
    return true
  })()`).catch((e) => over(false, `nákup sa nezapísal: ${e.message}`))
  await pockaj(2000)
  /** Všetko, čo sa má zhodovať pred prechodom a po ňom. */
  const obsah = async () => ({
    poznamky: await skusaj(async () => { const n = await s.vyhodnot(`(location.hash = '#/poznamky', [...document.querySelectorAll('.zoznam .harok li .nazov')].map((x) => x.innerText))`); if (n.length !== 2) throw new Error(`v zozname je ${n}`); return n }, 20).catch((e) => e.message),
    dlha: await teloPoznamky('Dlhá z vydanej'), kratka: await teloPoznamky(POZNAMKA),
    nakup: await s.vyhodnot(`(async () => { ${POCKAJ}; location.hash = '#/nakupy'; await pockaj(() => document.querySelectorAll('.vec').length === 3); return [...document.querySelectorAll('.vec')].map((v) => [v.innerText.replace(/\\s+/g, ' ').trim(), v.querySelector('[role=checkbox]').getAttribute('aria-checked')]).sort() })()`).catch((e) => e.message),
    kod: await s.vyhodnot(`(async () => { ${POCKAJ}; location.hash = '#/rodina'; (await pockaj(() => [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Show code'))).click()
      const kod = (await pockaj(() => { const c = [...document.querySelectorAll('dialog[open] .kod .cisla')]; return c.length === 8 && c })).map((x) => x.innerText).join('-')
      document.querySelector('dialog[open]').dispatchEvent(new Event('cancel', { cancelable: true })); return kod })()`).catch((e) => e.message),
  })
  const pred = await obsah()
  over(Array.isArray(pred.poznamky) && pred.dlha === DLHA && pred.kratka === TELO && pred.nakup.length === 3 && /^\w{4}(-\w{4}){7}$/.test(pred.kod), `vo vydanej verzii sú dve poznámky, tri veci a záchranný kód ${JSON.stringify([pred.poznamky, pred.nakup])}`)
  snimka('6-vydana')
  s.zavri()
  s = await vydanie(novaApk)
  over((await s.volaj('plugin:obal|aktualizacia_zisti')).ok?.verzia === VERZIA_NOVEJ, 'vydaná verzia nájde novú')
  over((await s.volaj('plugin:obal|aktualizacia_stiahni')).ok?.povolenie === true, 'stiahne ju a overí podpis')
  over((await potvrd()) === NOVA, `po potvrdení je nainštalovaná verzia ${cisloVerzie()}`)
  s.zavri()
  for (const kedy of ['po prechode z vydanej verzie', 'aj po druhom otvorení']) {
    shell(`am force-stop ${ID}`)
    spusti()
    s = await pripoj()
    over(await maUcet(), `${kedy} sa účet otvoril`)
    const po = await obsah()
    for (const k of Object.keys(pred)) over(JSON.stringify(po[k]) === JSON.stringify(pred[k]), `${kedy} sedí ${k}${JSON.stringify(po[k]) === JSON.stringify(pred[k]) || k === 'kod' ? '' : `: ${JSON.stringify(po[k]).slice(0, 300)}`}`)
    if (kedy === 'po prechode z vydanej verzie') snimka('7-po-prechode')
    if (kedy !== 'aj po druhom otvorení') s.zavri()
  }
  over('ok' in (await s.volaj('plugin:obal|budiky_stav')), 'nová časť obalu po prechode odpovedá')
  s.zavri()
}

const zaznam = pripomienky.zaznam + adb('logcat', '-d')
writeFileSync(join(snimky, 'logcat.txt'), zaznam.split('\n').filter((r) => /poznamkovnik|Tauri|chromium|AndroidRuntime/i.test(r)).join('\n'))
over(!TAJNE_NAZVY.some((n) => zaznam.includes(n)), 'názov pripomienky nie je v záznamoch telefónu')
over(!zaznam.split('\n').some((r) => /poznamkovnik|Tauri|chromium/i.test(r) && RECEPT_NAHLAS.test(r)), 'text prečítaného receptu aplikácia do záznamov nepíše')
over(!zaznam.includes(TAJNE.slice(0, 20)) && !zaznam.includes('Tajne-udaje'), 'tajomstvo nie je v záznamoch telefónu')
// Emulátor občas zhodí vlastnú súčasť systému. Tú len vypíšeme, chybou je pád Poznámkovníka.
const pady = zaznam.split(/(?=^.*FATAL EXCEPTION)/m).slice(1).map((p) => p.split('\n').slice(0, 14).join('\n'))
const cudzie = pady.filter((p) => !p.includes(`Process: ${ID}`))
if (cudzie.length) console.log(`            pád inej aplikácie: ${cudzie.map((p) => p.match(/Process: (\S+)/)?.[1] ?? p).join(', ')}`)
// Keď sa aplikácia spustí presne vo chvíli, keď systém vymieňa jej balík, spadne samotný Android skôr, než sa dostane
// k nášmu kódu, a spustí ju znova (videné raz z 12 aktualizácií). Skúšky vyššie potvrdili, že potom beží.
const priVymene = (p) => /handleBindApplication/.test(p) && /Resources\.getConfiguration\(\)' on a null object/.test(p) && !/at app\.poznamkovnik\./.test(p)
const nase = pady.filter((p) => p.includes(`Process: ${ID}`) && !priVymene(p))
const vymen = pady.filter(priVymene).length
if (vymen) console.log(`            systém spadol pri spustení počas výmeny balíka: ${vymen}-krát`)
over(nase.length === 0 && !/Fatal signal .*kovnik\.skuska\)|>>> app\.poznamkovnik\.skuska <<</.test(zaznam), `bez pádu ${nase.join('\n')}`)

// ── celý Oddych naraz ──
// Štyridsaťsedem aktivít za sebou bez prestávky zhodí niekedy celý emulátor (kreslí bez grafickej karty). To nie je chyba
// aplikácie, preto je táto časť posledná a zastavený emulátor len vypíše; aktivitu, ktorá sa neotvorí, ráta ako chybu.
try {
  shell(`am force-stop ${ID}`)
  spusti()
  s = await pripoj()
  await maUcet()
  await skuskaOddychu({ over, snimka, priPade: (kde) => {
    const zije = (() => { try { return shell('getprop sys.boot_completed').trim() === '1' } catch { return false } })()
    if (zije) over(false, `aplikácia spadla pri aktivite ${kde}`)
    else console.log(`            emulátor sa zastavil pri aktivite ${kde}\n${readFileSync(join(process.env.RUNNER_TEMP ?? '.', 'emulator.txt'), 'utf8').trim().split('\n').slice(-15).join('\n')}`)
  } }, s)
} catch (chyba) {
  console.log(`            celý Oddych sa nedal prejsť: ${chyba.message.split('\n')[0]}`)
}

console.log(chyby ? `\n${chyby} chýb` : '\nVšetko prešlo')
process.exit(chyby ? 1 : 0)
