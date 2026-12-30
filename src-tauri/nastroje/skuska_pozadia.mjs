// SPDX-License-Identifier: MPL-2.0
// Skúška práce na pozadí v emulátore (0020): ladiaca APK s miestnym serverom (sync http://localhost:5400).
//   SKUSKY_PORT=5399 node skusky/sluzby.mjs <zostava> &   node skuska_pozadia.mjs <ladiaca.apk> <priečinok na snímky>
import { execFileSync } from 'node:child_process'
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

adb('reverse', 'tcp:5400', 'tcp:5400')
shell('settings put global private_dns_specifier nikde.invalid; settings put global private_dns_mode hostname')
adb('install', '-r', apk)
spusti()
let s = await pripoj()
await skusaj(() => s.vyhodnot(`(document.querySelector('button.hlavne.velke').click(), true)`), 30)
await skusaj(async () => { if (!(await s.vyhodnot(`!!document.querySelector('.appka')`))) throw new Error('účet nie je') }, 40)
await zapisVeci(s, 'milk 2 l, bread, soap', 3)
await pockaj(5000)
over(/JOB.*\/7|#u0a\d+\/7/.test(shell(`dumpsys jobscheduler ${ID}`)), 'hodinové zobudenie je naplánované')
snimka('1-nakup')
s.zavri()

// ── zobudenie bez aplikácie ──
await zabi()
for (let i = 0; i < 3; i++) {
  const v = await zobud().catch((e) => `${e.message}\n${adb('logcat', '-d', '-t', '120', '*:W')}`)
  over(/"stav":"hotovo"/.test(v) && /"veci":3/.test(v) && /"aktualne":\[true\]/.test(v), v)
}
console.log(shell(`dumpsys meminfo ${ID}`).split('\n').filter((r) => /TOTAL PSS|TOTAL:|WebView/.test(r)).slice(0, 3).join('\n'))
over(!shell('dumpsys activity activities').match(/ResumedActivity:? .*/)?.[0]?.includes(ID), 'na obrazovke sa nič neukázalo')

// ── aplikácia otvorená uprostred zobudenia ──
for (const odstup of [0, 300, 1000, 2000]) {
  await zabi().catch(() => {})
  adb('logcat', '-c')
  shell(`cmd jobscheduler run -f ${ID} 7`)
  await pockaj(odstup)
  const od = Date.now()
  spusti()
  s = await pripoj()
  const ako = await skusaj(async () => { const v = await s.vyhodnot(`(location.hash = '#/nakupy', document.querySelectorAll('.vec').length)`); if (v !== 3) throw new Error(`vecí ${v}: ${await s.vyhodnot('document.body.innerText.slice(0, 200)')}`); return v }, 40, 500).catch((e) => e.message)
  over(ako === 3, `otvorenie ${odstup} ms po začiatku zobudenia: ${ako === 3 ? `zoznam celý do ${Date.now() - od} ms` : ako}`)
  s.zavri()
}
snimka('2-po-zobudeni')
console.log(chyby ? `\nChýb: ${chyby}` : '\nVšetko v poriadku')
process.exit(chyby ? 1 : 0)
