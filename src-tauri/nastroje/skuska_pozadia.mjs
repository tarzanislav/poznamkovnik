// SPDX-License-Identifier: MPL-2.0
// Skúška práce na pozadí v emulátore (0020): ladiaca APK s miestnym serverom (sync http://localhost:5400).
//   SKUSKY_PORT=5399 node skusky/sluzby.mjs <zostava> &   node skuska_pozadia.mjs <ladiaca.apk> <priečinok na snímky>
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const [apk, snimky] = process.argv.slice(2)
const ID = 'app.poznamkovnik.skuska'
const adb = (...a) => execFileSync('adb', a, { encoding: 'utf8', maxBuffer: 64 << 20 })
const shell = (p) => adb('shell', p)
const pockaj = (ms) => new Promise((h) => setTimeout(h, ms))
mkdirSync(snimky, { recursive: true })
let chyby = 0
const over = (ano, text) => { console.log(`${ano ? 'v poriadku ' : 'CHYBA      '} ${text}`); if (!ano) chyby++ }
const snimka = (meno) => writeFileSync(join(snimky, `${meno}.png`), execFileSync('adb', ['exec-out', 'screencap', '-p'], { maxBuffer: 64 << 20 }))
async function skusaj(praca, pokusov = 60, odstup = 1000) {
  for (let i = 0; ; i++) {
    try { return await praca() } catch (e) { if (i >= pokusov) throw e; await pockaj(odstup) }
  }
}
async function pripoj() {
  const adresa = await skusaj(async () => {
    const pid = shell(`pidof ${ID}`).trim()
    adb('forward', 'tcp:9333', `localabstract:webview_devtools_remote_${pid}`)
    const strana = (await (await fetch('http://127.0.0.1:9333/json')).json()).find((s) => s.url.includes('tauri.localhost') && !s.url.includes('/pozadie/'))
    if (!strana) throw new Error('stránka ešte nie je načítaná')
    return strana.webSocketDebuggerUrl
  })
  const ws = new WebSocket(adresa)
  await new Promise((h, z) => ((ws.onopen = h), (ws.onerror = z)))
  let cislo = 0
  const cakaju = new Map()
  ws.onmessage = ({ data }) => { const m = JSON.parse(data); if (m.id) cakaju.get(m.id)?.(m) }
  const vyhodnot = (expression) => new Promise((h, z) => {
    cakaju.set(++cislo, ({ result }) => (result.exceptionDetails ? z(new Error(JSON.stringify(result.exceptionDetails.exception ?? result.exceptionDetails.text))) : h(result.result.value)))
    ws.send(JSON.stringify({ id: cislo, method: 'Runtime.evaluate', params: { expression, awaitPromise: true, returnByValue: true, userGesture: true } }))
  })
  return { vyhodnot, zavri: () => ws.close() }
}
const spusti = () => adb('shell', 'am', 'start', '-W', '-n', `${ID}/app.poznamkovnik.MainActivity`)
const POCKAJ = `const pockaj = async (co) => { for (let i = 0; i < 100; i++) { const v = co(); if (v) return v; await new Promise((h) => setTimeout(h, 200)) } throw new Error(String(co)) }`
const zapisVeci = (s, text, kolko) => s.vyhodnot(`(async () => {
  ${POCKAJ}
  location.hash = '#/nakupy'
  const pole = await pockaj(() => [...document.querySelectorAll('.pole-pridat textarea')].find((x) => x.checkVisibility()))
  Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set.call(pole, ${JSON.stringify(text)})
  pole.dispatchEvent(new Event('input', { bubbles: true }))
  await new Promise((h) => setTimeout(h, 300))
  ;(await pockaj(() => pole.parentElement.querySelector('.pridat:not(:disabled)'))).click()
  await pockaj(() => document.querySelectorAll('.vec').length === ${kolko})
  return true })()`)
const beziaci = () => shell(`pidof ${ID} || true`).trim()
async function zabi() {
  shell('input keyevent 3')
  await pockaj(3000)
  shell(`am kill ${ID}`)
  await skusaj(async () => { if (beziaci()) throw new Error('ešte beží') }, 20)
}
const zaznamy = () => adb('logcat', '-d', '-s', 'Poznamkovnik:I').split('\n').filter((r) => / pozadie /.test(r))
/** Zobudí aplikáciu tak, ako to raz za hodinu robí systém, a vráti, čo o sebe povedala. */
async function zobud() {
  adb('logcat', '-c')
  console.log('            ', shell(`cmd jobscheduler run -f ${ID} 7`).trim())
  return skusaj(async () => { const [r] = zaznamy(); if (!r) throw new Error('zobudenie sa neskončilo'); return r.slice(r.indexOf('pozadie ')) }, 60)
}
/** Popis obrazovky; starý sa zmaže, lebo keď sa obrazovka hýbe, nový nevznikne. */
function okno() {
  shell('rm -f /data/local/tmp/okno.xml; uiautomator dump /data/local/tmp/okno.xml >/dev/null 2>&1 || true')
  const popis = shell('cat /data/local/tmp/okno.xml 2>/dev/null || true')
  if (!popis.includes('<hierarchy')) throw new Error('popis obrazovky nevznikol')
  return popis
}
const texty = () => [...okno().matchAll(/ text="([^"]+)"/g)].map((m) => m[1])
const kde = (text) => skusaj(async () => {
  const uzol = okno().match(new RegExp(`text="(?:${text})"[^>]*bounds="\\[(\\d+),(\\d+)\\]\\[(\\d+),(\\d+)\\]"`, 'i'))
  if (!uzol) throw new Error(`na obrazovke nie je ${text}: ${texty().join(' | ')}`)
  const [x1, y1, x2, y2] = uzol.slice(1).map(Number)
  return `${(x1 + x2) >> 1} ${(y1 + y2) >> 1}`
}, 25)
const tukni = async (text) => void shell(`input tap ${await kde(text)}`)
/** Plocha telefónu na strane, kde nákup je; systém ho mohol dať na druhú. */
async function domov() {
  shell('input keyevent 3')
  await pockaj(2500)
  if (await skusaj(async () => texty().includes('Shopping'), 5)) return
  shell('input swipe 950 1200 100 1200 150')
  await pockaj(1500)
}
/** Čo je napísané na ploche telefónu, kým to nesedí s očakávaním. */
const naPloche = (sedi, popis) => skusaj(async () => { const t = texty(); if (!sedi(t)) throw new Error(t.join(' | ')); return t }, 20)
  .then((t) => over(true, `${popis}: ${t.join(' | ')}`), (e) => over(false, `${popis}: ${e.message}`))
const ma = (...veci) => (t) => veci.every((v) => t.includes(v))
const uloha = () => /JOB #u0a\d+\/7:/.test(shell(`dumpsys jobscheduler ${ID}`))
const subory = () => shell(`run-as ${ID} ls no_backup/plocha 2>/dev/null || true`).trim()
/** Čaká v telefóne ťuknutie, ktoré jadro ešte neuložilo? */
const rad = () => subory().split(/\s+/).includes('rad.bin')
const cakaRad = (ma) => skusaj(async () => { if (rad() !== ma) throw new Error(ma ? 'ťuknutie sa neuložilo' : 'ťuknutie ostalo v rade') }, 100, 200)
const vec = (text) => skusaj(async () => { const o = okno(); return o.includes(`content-desc="Bought: ${text}`) ? 'preškrtnutá' : o.includes(`text="${text}"`) ? 'nepreškrtnutá' : 'preč' }, 10)
/** Prvá vec na ploche; pred ňou je nadpis a čas. */
const prva = () => skusaj(async () => { const t = texty(); const v = t[t.indexOf('Shopping') + 2]; if (!t.includes('Shopping') || !v) throw new Error(t.join(' | ')); return v }, 20)
/** Ako odškrtnutie vidí aplikácia, teda čo je naozaj v údajoch. */
const kupene = (s, text) => skusaj(() => s.vyhodnot(`(() => {
  location.hash = '#/nakupy'
  const vec = [...document.querySelectorAll('.vec')].find((v) => v.querySelector('.nazov').textContent === ${JSON.stringify(text)})
  if (!vec) throw new Error('vec v zozname ešte nie je')
  return vec.querySelector('[role=checkbox]').getAttribute('aria-checked') === 'true' })()`), 40, 500)

adb('reverse', 'tcp:5400', 'tcp:5400')
shell('settings put global private_dns_specifier nikde.invalid; settings put global private_dns_mode hostname')
adb('install', '-r', apk)
spusti()
let s = await pripoj()
await skusaj(() => s.vyhodnot(`(document.querySelector('button.hlavne.velke').click(), true)`), 30)
await skusaj(async () => { if (!(await s.vyhodnot(`!!document.querySelector('.appka')`))) throw new Error('účet nie je') }, 40)
await zapisVeci(s, 'milk 2 l, bread, soap', 3)
await pockaj(5000)
over(!uloha(), 'bez nákupu na ploche sa telefón nezobúdza')
await domov()
over(subory() === '', 'a nič sa preň neukladá')

// ── pridanie z aplikácie ──
spusti()
await skusaj(async () => { if (!(await s.vyhodnot(`document.visibilityState === 'visible'`))) throw new Error('aplikácia nie je vpredu') })
await s.vyhodnot(`(async () => {
  ${POCKAJ}
  await new Promise((h) => setTimeout(h, 1000))
  const tlacidla = () => [...document.querySelectorAll('button')].filter((b) => b.checkVisibility())
  ;(await pockaj(() => tlacidla().find((b) => b.getAttribute('aria-haspopup') === 'menu' && b.getAttribute('aria-label') === 'More options'))).click()
  ;(await pockaj(() => tlacidla().find((b) => /home screen/i.test(b.textContent)))).click()
  return true })()`)
await pockaj(2000)
snimka('1-telefon-sa-pyta')
await tukni('Add to home screen|Add automatically|Add')
await domov()
await naPloche(ma('Shopping', 'Milk', '2 l', 'Bread', 'Soap'), 'nákup je na ploche hneď po pridaní')
snimka('2-plocha')
over(uloha(), 'odteraz sa telefón raz za hodinu zobudí')
over(subory() !== '' && !/milk/i.test(shell(`run-as ${ID} cat no_backup/plocha/obsah.bin | strings`)), 'uložený zoznam je zašifrovaný')

// ── zmena v aplikácii je na ploche hneď po odchode ──
spusti()
await pockaj(1500)
await s.vyhodnot(`(async () => {
  ${POCKAJ}
  const vec = await pockaj(() => [...document.querySelectorAll('.vec')].find((v) => /Bread/.test(v.textContent)))
  ;(vec.querySelector('[role=checkbox], input[type=checkbox], button')).click()
  await new Promise((h) => setTimeout(h, 800))
  return true })()`)
await domov()
await naPloche((t) => ma('Milk', 'Soap')(t) && !t.includes('Bread'), 'odškrtnutá vec z plochy zmizla')

// ── zobudenie, kým aplikácia čaká na pozadí ──
const v0 = await zobud().catch((e) => e.message)
over(/aplikacia/.test(v0), `zobudenie pri aplikácii na pozadí: ${v0}`)

// ── zobudenie bez aplikácie ──
s.zavri()
for (let i = 0; i < 3; i++) {
  await zabi().catch(() => {})
  const v = await zobud().catch((e) => `${e.message}\n${adb('logcat', '-d', '-t', '120', '*:W')}`)
  over(/"stav":"hotovo"/.test(v) && /"aktualne":1/.test(v), v)
}
console.log(shell(`dumpsys meminfo ${ID}`).split('\n').filter((r) => /TOTAL PSS|TOTAL:|WebView/.test(r)).slice(0, 3).join('\n'))
await domov()
await naPloche(ma('Milk', 'Soap'), 'po zobudení je na ploche to isté')

// ── dlhý zoznam: čo sa nezmestí, je v počte ──
spusti()
s = await pripoj()
const este = ['apples', 'bananas', 'butter', 'cheese', 'coffee', 'eggs', 'flour', 'honey', 'juice', 'onions', 'oranges', 'pasta', 'potatoes', 'rice', 'salt', 'sugar', 'tea', 'tomatoes', 'very long name of something nobody can remember exactly 2 kg', 'yogurt']
await skusaj(() => zapisVeci(s, este.join('\n'), 23), 3)
s.zavri()
await domov()
await naPloche((t) => {
  const [od, po] = [t.indexOf('Shopping') + 2, t.findIndex((x) => /^\+ \d+$/.test(x))]
  if (po < 0) return false
  const riadkov = t.slice(od, po).filter((x) => !/^\d+( \w+|×)$/.test(x)).length
  return riadkov >= 5 && riadkov + Number(t[po].slice(2)) === 22
}, 'dlhý zoznam ukáže začiatok a počet ostatných')
snimka('3-dlhy')

// ── plán pripomienok sa obnoví aj bez otvorenia aplikácie ──
const budik = () => /tag=\*walarm\*:app\.poznamkovnik\.ZVONI/.test(shell('dumpsys alarm').split(/Past-due|Top Alarms/)[0])
shell(`pm grant ${ID} android.permission.POST_NOTIFICATIONS`)
spusti()
s = await pripoj()
await skusaj(() => s.vyhodnot(`(async () => {
  ${POCKAJ}
  location.hash = '#/pripomienky'
  const pole = await pockaj(() => [...document.querySelectorAll('.pripomienky form textarea')].find((x) => x.checkVisibility()))
  Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set.call(pole, 'tomorrow 12:00 dentist')
  pole.dispatchEvent(new Event('input', { bubbles: true }))
  await new Promise((h) => setTimeout(h, 500))
  ;(await pockaj(() => pole.form.querySelector('.pridat:not(:disabled)'))).click()
  await pockaj(() => /Dentist/.test(document.querySelector('.pripomienky').innerText))
  return true })()`), 2)
await skusaj(async () => { if (!budik()) throw new Error('budík nie je') }, 20).then(() => over(true, 'aplikácia naplánovala budík pripomienky'), (e) => over(false, e.message))
await s.vyhodnot(`window.__TAURI_INTERNALS__.invoke('plugin:obal|budiky_zmaz').then(() => true)`)
over(!budik(), 'budík zmazaný pre skúšku')
s.zavri()
await zabi().catch(() => {})
const v1 = await zobud().catch((e) => e.message)
over(/"upozorneni":1/.test(v1), v1)
await skusaj(async () => { if (!budik()) throw new Error('budík nie je') }, 10).then(() => over(true, 'zobudenie ho naplánovalo znova'), (e) => over(false, `zobudenie ho nenaplánovalo: ${e.message}`))

// ── novinky od rodiny ──
spusti()
s = await pripoj()
await skusaj(async () => { if (!(await s.vyhodnot(`!!document.querySelector('.appka')`))) throw new Error('aplikácia sa neotvorila') })
const ohlas = (kolko = 2) => s.vyhodnot(`window.__TAURI_INTERNALS__.invoke('plugin:obal|budiky_ohlas', { obsah: JSON.stringify({ kanal: 'News', hlasenia: [
  { kluc: 'nakup', nadpis: 'Nakupskusobny', text: 'Textskusobny', verejny: 'Verejneskusobne', kam: 'nakupy/skusobny' },
  { kluc: 'pridelene', nadpis: 'Pridelskusobne', text: 'x', verejny: 'y', kam: 'pripomienky/' }].slice(0, ${kolko}) }) }).then(() => true)`)
const oznamenia = () => shell('dumpsys notification --noredact').split('Notification List:')[1]?.split(/\n {2}\S/)[0] ?? ''
await ohlas()
await pockaj(1500)
over(!/skusobn/.test(oznamenia()), 'kým je aplikácia otvorená, telefón novinky nehlási')
await domov()
await ohlas()
await skusaj(async () => { if (!/Nakupskusobny/.test(oznamenia()) || !/Pridelskusobne/.test(oznamenia())) throw new Error(oznamenia().slice(0, 600)) }, 10)
  .then(() => over(/vis=PRIVATE/.test(oznamenia()) && /Verejneskusobne/.test(oznamenia()), 'novinky sú v lište a majú verejnú podobu'), (e) => over(false, `novinky v lište nie sú: ${e.message}`))
shell('cmd statusbar expand-notifications')
await pockaj(2000)
snimka('4-novinky')
// Dve naraz telefón zbalí do jedného a ťuknutie na ne len otvorí aplikáciu; preto sa skúša jedna.
shell('cmd statusbar collapse')
spusti()
await pockaj(2500)
await domov()
await ohlas(1)
await pockaj(1500)
shell('cmd statusbar expand-notifications')
await pockaj(2000)
await tukni('Nakupskusobny')
await skusaj(async () => { const h = await s.vyhodnot('location.hash'); if (!h.startsWith('#/nakupy')) throw new Error(h) }, 20, 500).then(() => over(true, 'ťuknutie otvorí nákup'), (e) => over(false, `ťuknutie: ${e.message}`))
await pockaj(1000)
over(!/skusobn/.test(oznamenia()), 'po otvorení aplikácie novinky z lišty zmiznú')
s.zavri()

// ── vzhľad v noci a s veľkým písmom ──
shell('cmd uimode night yes; settings put system font_scale 1.5')
await pockaj(4000)
await zobud().catch(() => {})
await domov()
snimka('6-noc-velke-pismo')
shell('cmd uimode night no; settings put system font_scale 1.0')
await pockaj(3000)

// ── ťuknutie mimo riadkov otvorí zoznam ──
await zabi().catch(() => {})
await domov()
await tukni('Shopping')
s = await pripoj()
over(await skusaj(async () => { const v = await s.vyhodnot(`location.hash + ' ' + document.querySelectorAll('.vec').length`); if (!/^#\/nakupy\/.+ \d+$/.test(v)) throw new Error(v); return true }, 40, 500).catch((e) => (console.log(e.message), false)), 'ťuknutie na plochu otvorí ten istý zoznam')
s.zavri()

// ── odškrtnutie z plochy: iná aplikácia nesmie ──
s = await pripoj()
await domov()
const CUDZIA = '00000000-0000-7000-8000-000000000001'
/** To isté ako `Plocha.odtlacok`. */
function odtlacok(id) {
  const b = createHash('md5').update(id).digest()
  b[6] = (b[6] & 0x0f) | 0x30
  b[8] = (b[8] & 0x3f) | 0x80
  return b.toString('hex').replace(/^(.{8})(.{4})(.{4})(.{4})/, '$1-$2-$3-$4-')
}
await s.vyhodnot(`window.__TAURI_INTERNALS__.invoke('plugin:obal|plocha_ukaz', { prevzate: [], obsah: JSON.stringify({ nadpis: 'Shopping', kedy: 'x',
  veci: [{ id: '${CUDZIA}', nazov: 'Skusobna', mnozstvo: '', podoba: 1, kupene: 'Bought: Skusobna' }], spolu: 1, veta: '', kam: 'nakupy/skusobny' }) }).then(() => true)`)
await naPloche(ma('Skusobna'), 'skúšobná vec je na ploche')
console.log('            ', shell(`am broadcast -n ${ID}/app.poznamkovnik.PlochaNakup -a app.poznamkovnik.ODSKRTNI -d plocha:${odtlacok(CUDZIA)} 2>&1 || true`).trim().split('\n').pop())
await pockaj(3000)
over(shell('id -u').trim() !== '0' && !rad() && (await vec('Skusobna')) === 'nepreškrtnutá', 'cudzia aplikácia na ploche nič neodškrtne')
await tukni('Skusobna')
await cakaRad(true).then(() => over(true, 'ťuknutie človeka áno'), (e) => over(false, e.message))
snimka('8-preskrtnute')
await cakaRad(false).then(() => over(true, 'vec, ktorá v údajoch nie je, z radu zmizne'), (e) => over(false, e.message))
over(!adb('logcat', '-d', '-s', 'Poznamkovnik:V', 'ActivityManager:V', 'BroadcastQueue:V').includes(CUDZIA), 'Id veci v záznamoch telefónu nie je')

// ── odškrtnutie z plochy: preklik, aplikácia na pozadí a zavretá aplikácia ──
await naPloche((t) => !t.includes('Skusobna'), 'na ploche je zase skutočný zoznam')
const preklik = await prva()
const miesto = await kde(preklik)
shell(`input tap ${miesto}`)
await cakaRad(true)
await pockaj(800)
shell(`input tap ${miesto}`)
await cakaRad(false).catch(() => {})
await pockaj(8000)
over(!rad() && (await vec(preklik)) === 'nepreškrtnutá', `druhé ťuknutie preklik vráti: ${preklik}`)
await tukni(preklik)
await cakaRad(true)
// Popis obrazovky trvá aj pár sekúnd; pomalý emulátor môže vidieť už len to, že vec zmizla.
const hned = await vec(preklik)
over(hned !== 'nepreškrtnutá', `hneď po ťuknutí je vec ${hned}`)
await naPloche((t) => !t.includes(preklik), 'aplikácia na pozadí ju odškrtne a z plochy zmizne')
over(!rad(), 'a telefón na ňu zabudne')
spusti()
over(await kupene(s, preklik).catch((e) => (console.log(e.message), false)), 'v údajoch je odškrtnutá')
s.zavri()
await zabi().catch(() => {})
await domov()
const druha = await prva()
adb('logcat', '-c')
await tukni(druha)
const v2 = await skusaj(async () => { const r = zaznamy().find((x) => /"odskrtnute":1/.test(x)); if (!r) throw new Error(`zobudenie po ťuknutí neprišlo: ${zaznamy().join(' ')}`); return r.slice(r.indexOf('pozadie ')) }, 60).catch((e) => e.message)
over(/"stav":"hotovo"/.test(v2), `zavretá aplikácia sa po ťuknutí zobudí: ${v2}`)
await naPloche((t) => !t.includes(druha), `z plochy zmizne ${druha}`)
spusti()
s = await pripoj()
over(!rad() && (await kupene(s, druha).catch((e) => (console.log(e.message), false))), 'a v údajoch je odškrtnutá')
s.zavri()

// ── aplikácia otvorená uprostred zobudenia ──
for (const odstup of [0, 300, 1000, 2000]) {
  await zabi().catch(() => {})
  adb('logcat', '-c')
  shell(`cmd jobscheduler run -f ${ID} 7`)
  await pockaj(odstup)
  const od = Date.now()
  spusti()
  s = await pripoj()
  const ako = await skusaj(async () => { const v = await s.vyhodnot(`(location.hash = '#/nakupy', document.querySelectorAll('.vec').length)`); if (v < 2) throw new Error(`vecí ${v}: ${await s.vyhodnot('document.body.innerText.slice(0, 200)')}`); return v }, 40, 500).catch((e) => e.message)
  over(ako >= 2, `otvorenie ${odstup} ms po začiatku zobudenia: ${ako >= 2 ? `zoznam celý do ${Date.now() - od} ms` : ako}`)
  s.zavri()
}

// ── odhlásené zariadenie ──
s = await pripoj()
await domov()
await tukni(await prva())
await cakaRad(true).catch(() => {})
await s.vyhodnot(`window.__TAURI_INTERNALS__.invoke('plugin:obal|uschova_zmaz', { nazov: 'zariadenie' }).then(() => true)`)
s.zavri()
await domov()
await naPloche((t) => t.some((x) => /Tap to open/.test(x)) && !t.includes('Milk'), 'po odhlásení na ploche nič neostalo')
over(subory() === '', 'ani v telefóne, aj s ťuknutím, ktoré ešte čakalo')
snimka('7-odhlasene')
console.log(chyby ? `\nChýb: ${chyby}` : '\nVšetko v poriadku')
process.exit(chyby ? 1 : 0)
