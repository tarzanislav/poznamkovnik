// SPDX-License-Identifier: MPL-2.0
// Časť skúšky v emulátore: pripomienky pri zavretej aplikácii (0009 B3). Volá ju skuska_emulator.mjs s účtom otvoreným
// v čistej inštalácii. Aplikácia je v emulátore po anglicky. Čas emulátora sa nastaví na poludnie, aby skúšku neposunuli
// tiché hodiny, a po skúške už ostane posunutý.

const ID = 'app.poznamkovnik.skuska'
const POVOLENIE = 'android.permission.POST_NOTIFICATIONS'
const SUBOR = 'no_backup/budiky/plan.bin'
const MINUTA = 60_000

/** Názvy pripomienok, ktoré sa nesmú objaviť nikde mimo samotného upozornenia. */
export const TAJNE_NAZVY = ['Pilulkatajna', 'Zubartajny', 'Kostymtajny', 'Ruratajna', 'Vlaktajny', 'Skolatajna', 'Bankatajna']

export async function skuskaPripomienok({ adb, shell, over, skusaj, pockaj, pripoj, spusti, tukni, snimka, maUcet, klikni, okno, naseOkno }, s) {
  const [pilulka, zubar, kostym, rura, vlak, skola, banka] = TAJNE_NAZVY
  const teraz = () => Number(shell('date +%s')) * 1000
  /** Posun hodín, aký urobí človek v nastaveniach: systém ho ohlási aplikáciám. */
  async function nastavCas(cas) {
    shell(`cmd alarm set-time ${cas} || true`)
    if (Math.abs(teraz() - cas) > 5000) shell(`su 0 date @${Math.round(cas / 1000)}`)
    over(Math.abs(teraz() - cas) < 10_000, `hodiny emulátora ukazujú ${shell('date').trim()}`)
    await pockaj(2000)
  }
  /** Budíky pripomienok, ktoré systém práve drží. */
  const budiky = () =>
    [...shell('dumpsys alarm').matchAll(/Alarm\{\S+ [^}]*app\.poznamkovnik\.skuska\}\s*\n\s*tag=\*walarm\*:app\.poznamkovnik\.ZVONI([\s\S]{0,300})/g)]
      .map(([cely, telo]) => ({ kedy: Number(cely.match(/origWhen (\d+)/)?.[1]), presny: /window=0\b/.test(telo), telo: telo.replace(/\s+/g, ' ').slice(0, 200) }))
  const jedenBudik = (kedy, popis) => skusaj(async () => {
    const b = budiky()
    if (b.length !== 1 || (kedy !== undefined && Math.abs(b[0].kedy - kedy) > 1000)) throw new Error(`${JSON.stringify(b)}, čakalo sa ${kedy}`)
    return b[0]
  }, 20).then((b) => (over(b.presny, `${popis}: jeden presný budík na ${new Date(b.kedy).toISOString()}`), b), (e) => over(false, `${popis}: ${e.message}`))
  const ziadnyBudik = (popis) => skusaj(async () => { if (budiky().length) throw new Error(JSON.stringify(budiky())) }, 20).then(() => over(true, popis), (e) => over(false, `${popis}: ${e.message}`))
  /** Upozornenia Poznámkovníka, ktoré človek v telefóne vidí. */
  const oznamenia = () => {
    const zoznam = shell('dumpsys notification --noredact').split('Notification List:')[1]?.split(/\n {2}\S/)[0] ?? ''
    return zoznam.split('NotificationRecord(').slice(1).filter((z) => z.includes(`pkg=${ID}`)).map((z) => ({
      nadpis: z.match(/android\.title=String \((.*)\)/)?.[1], text: z.match(/android\.text=String \((.*)\)/)?.[1] ?? '',
      verejne: z.match(/publicNotification[\s\S]*?android\.title=String \((.*)\)/)?.[1], viditelnost: z.match(/vis=(\w+)/)?.[1], akcie: [...z.matchAll(/\[\d+\] "([^"]*)"/g)].map((m) => m[1]),
      // Viac upozornení jednej aplikácie zbalí systém pod vlastné, prázdne.
    })).filter((o) => o.nadpis)
  }
  const prideOznamenie = (podmienka, sekund) => skusaj(async () => {
    const o = oznamenia()
    if (!o.some(podmienka)) throw new Error(`v telefóne je ${JSON.stringify(o)}`)
    return o
  }, sekund)
  /** Začiatok minúty, ktorá príde najskôr o `odstup`; aplikácia zapisuje čas po minútach. */
  const minuta = (odstup) => Math.ceil((teraz() + odstup) / MINUTA) * MINUTA
  /** Zapíše pripomienku tak ako človek, jedným riadkom. */
  async function zapis(nazov, kedy, stranka = s) {
    const cas = shell(`date -d @${kedy / 1000} +%H:%M`).trim()
    await stranka.vyhodnot(`(async () => {
      const pockaj = async (co) => { for (let i = 0; i < 100; i++) { const v = co(); if (v) return v; await new Promise((h) => setTimeout(h, 200)) } throw new Error(String(co)) }
      document.querySelectorAll('dialog[open]').forEach((d) => d.dispatchEvent(new Event('cancel', { cancelable: true })))
      location.hash = '#/pripomienky'
      const pole = await pockaj(() => [...document.querySelectorAll('.pripomienky form textarea')].find((x) => x.checkVisibility()))
      Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set.call(pole, ${JSON.stringify(`today ${cas} ${nazov}`)})
      pole.dispatchEvent(new Event('input', { bubbles: true }))
      await new Promise((h) => setTimeout(h, 500))
      ;(await pockaj(() => pole.form.querySelector('.pridat:not(:disabled)'))).click()
      await pockaj(() => [...document.querySelectorAll('.pripomienky li')].some((r) => r.innerText.includes(${JSON.stringify(nazov)})))
      return true
    })()`).then(() => over(true, `zapísaná pripomienka na ${cas}`), async (e) => {
      over(false, `pripomienka sa nezapísala: ${e.message}`)
      // Bez toho sa nedá zistiť, na čom aplikácia stála.
      console.log(await stranka.vyhodnot(`JSON.stringify([location.hash, document.visibilityState, document.querySelectorAll('dialog[open]').length, document.body.innerText.slice(0, 400)])`).catch(String), stranka.konzola.filter((r) => !/WebSocket connection/.test(r)).slice(-5))
      snimka('p-nezapisana')
    })
  }
  const naPlochu = async () => {
    shell('input keyevent 3')
    await pockaj(3000)
  }
  /** Tak zavrie aplikáciu systém, keď potrebuje pamäť. Budíky ostávajú, na rozdiel od `am force-stop`. */
  async function zavri() {
    s.zavri()
    await naPlochu()
    shell(`am kill ${ID}`)
    await skusaj(async () => { if (shell(`pidof ${ID} || true`).trim()) throw new Error('aplikácia ešte beží') }, 15).then(() => over(true, 'aplikácia nebeží'), () => over(false, 'aplikácia sa nezavrela'))
  }
  async function otvor() {
    spusti()
    s = await pripoj()
    await maUcet()
    await pockaj(3000)
  }
  const stav = async () => (await s.volaj('plugin:obal|budiky_stav')).ok
  const roletou = async (text) => {
    shell('cmd statusbar expand-notifications')
    await pockaj(1500)
    await tukni(text)
  }
  const vidno = (vzor) => skusaj(async () => { if (!new RegExp(vzor).test((await s.vyhodnot('document.body.innerText')).replaceAll('\u00a0', ' '))) throw new Error(vzor) }, 15).then(() => true, () => false)

  // ── povolenie ──
  shell('settings put global auto_time 0; settings put global auto_time_zone 0')
  const poludnie = new Date(`${new Date(teraz()).toISOString().slice(0, 10)}T12:00:10Z`).getTime() + 24 * 60 * MINUTA
  shell('cmd alarm set-timezone UTC || true')
  await nastavCas(poludnie)
  s.zavri()
  await otvor()
  over((await stav())?.povolenie === 'mozno' && !/permissioncontroller/i.test(okno()), `na povolenie sa aplikácia sama neopýtala ${JSON.stringify(await stav())}`)
  let kedy = minuta(75_000)
  await zapis(pilulka, kedy)
  await pockaj(2000)
  over(!/permissioncontroller/i.test(okno()) && budiky().length === 0, 'ani po zápise prvej pripomienky; bez povolenia budík nie je')
  await klikni('^Turn on alerts$')
  await pockaj(1500)
  snimka('p1-povolenie')
  await tukni('Allow')
  await naseOkno()
  await jedenBudik(kedy, 'po povolení')
  snimka('p2-naplanovane')

  // ── zazvoní so zavretou aplikáciou ──
  await zavri()
  await jedenBudik(kedy, 'po zavretí aplikácie')
  over(!shell('dumpsys alarm').includes(pilulka), 'v budíkoch systému názov nie je')
  const prve = await prideOznamenie((o) => o.nadpis === pilulka, 120).catch((e) => (over(false, `upozornenie neprišlo: ${e.message}`), []))
  const meskanie = (teraz() - kedy) / 1000
  over(prve.length === 1 && meskanie < 20, `upozornenie prišlo so zavretou aplikáciou, do ${meskanie} s ${JSON.stringify(prve)}`)
  over(prve[0]?.viditelnost === 'PRIVATE' && prve[0]?.verejne === 'Reminders', 'na uzamknutej obrazovke, ktorá skrýva citlivé, bude len „Reminders“')
  over(!shell('dumpsys notification').includes(pilulka), 'bežný výpis upozornení názov neprezradí')
  // Databáza aplikácie (app_webview) má zápisky vždy čitateľné, chráni ju telefón (0002 §4.4). Mimo nej názov byť nesmie.
  const subory = shell(`run-as ${ID} sh -c 'grep -rlE "${TAJNE_NAZVY.join('|')}" . 2>/dev/null; true'`).split('\n').filter((x) => x && !x.startsWith('./app_webview/'))
  over(subory.length === 0, `plán pre telefón nikde neuložil názov pripomienky nezašifrovaný ${subory}`)
  over(shell(`run-as ${ID} ls ${SUBOR}`).includes('plan.bin'), 'plán je v úschove')

  // ── ťuknutie ──
  await roletou(pilulka)
  await naseOkno()
  s = await pripoj()
  over(await skusaj(async () => { if (!(await s.vyhodnot(`[...document.querySelectorAll('dialog[open] input')].some((p) => p.value === ${JSON.stringify(pilulka)})`))) throw new Error('nie je') }, 30).then(() => true, () => false), 'ťuknutie otvorí zavretú aplikáciu priamo na pripomienke')
  await pockaj(3000)
  over(oznamenia().length === 0 && !(await s.vyhodnot(`!!document.querySelector('.pruh')`)), 'upozornenie zmizlo a aplikácia ho neopakuje')
  snimka('p3-tuknutie')
  await ziadnyBudik('po poslednej pripomienke budík nie je')

  // ── odloženie priamo z upozornenia ──
  kedy = minuta(60_000)
  await zapis(zubar, kedy)
  await jedenBudik(kedy, 'druhá pripomienka')
  over(await s.vyhodnot(`(async () => { [...document.querySelectorAll('.pripomienky li .otvor')].find((x) => x.innerText.includes(${JSON.stringify(zubar)})).click()
    for (let i = 0; i < 50; i++) { const d = document.querySelector('[data-dorucenie]'); if (d) return d.dataset.dorucenie + ': ' + d.innerText; await new Promise((h) => setTimeout(h, 200)) } return '' })()`)
    .then((v) => (console.log(`            ${v}`), v.startsWith('v_telefone: Your phone will alert you'))), 'pri pripomienke je veta o telefóne')
  await zavri()
  const druhe = await prideOznamenie((o) => o.nadpis === zubar, 120).catch(() => [])
  over(druhe[0]?.akcie.includes('Remind me in an hour'), `upozornenie sa dá odložiť ${JSON.stringify(druhe)}`)
  await roletou('Remind me in an hour')
  const odlozene = await jedenBudik(undefined, 'odložená o hodinu')
  over(odlozene && Math.abs(odlozene.kedy - teraz() - 60 * MINUTA) < 2 * MINUTA && oznamenia().length === 0, 'upozornenie zmizlo a príde o hodinu')
  shell('cmd statusbar collapse')
  await otvor()
  await jedenBudik(odlozene?.kedy, 'po otvorení aplikácie platí to isté odloženie')
  over(((await s.volaj('plugin:obal|budiky_zaznelo')).ok?.udalosti ?? [1]).length === 0, 'jadro odloženie prevzalo')

  // ── DOČASNE: hľadá sa pád obrazovky po reštarte ──
  for (let kolo = 0; kolo < 6; kolo++) {
    const kedyZvoni = minuta(5 * MINUTA)
    await zapis(kostym, kedyZvoni)
    await zavri()
    adb('reboot')
    await pockaj(5000)
    adb('wait-for-device')
    await skusaj(async () => { if (shell('getprop sys.boot_completed').trim() !== '1') throw new Error('emulátor ešte štartuje') }, 240)
    shell('input keyevent 82; settings put global hide_error_dialogs 1')
    await skusaj(async () => { if (budiky().length !== 1) throw new Error('budík ešte nie je') }, 120).catch(() => {})
    await nastavCas(kedyZvoni - 40_000)
    await prideOznamenie((o) => o.nadpis === kostym, 90).catch((e) => console.log(e.message))
    for (let i = 0; i < 5; i++) {
      spusti()
      s = await pripoj()
      await maUcet()
      if (i % 2 === 0) await pockaj(3000)
      await s.vyhodnot(`(location.hash = '#/pripomienky', true)`)
      await pockaj(9000)
      const text = await s.vyhodnot('document.body.innerText')
      const pad = text.includes('Something went wrong')
      console.log(`KOLO ${kolo}.${i} ${pad ? 'PAD' : 'dobre'}`, JSON.stringify(text.slice(0, 160)), s.konzola.filter((r) => !/WebSocket/.test(r)).slice(-6))
      await zavri()
    }
    await otvor()
  }
  throw new Error('koniec hľadania')

  // ── reštart telefónu ──
  const poRestarte = minuta(25 * MINUTA)
  await zapis(kostym, poRestarte)
  await jedenBudik(poRestarte, 'pred reštartom')
  await zavri()
  // Reštart záznamy telefónu zmaže, na konci skúšky by v nich toto už nebolo.
  const zaznam = adb('logcat', '-d')
  adb('reboot')
  await pockaj(5000)
  adb('wait-for-device')
  await skusaj(async () => { if (shell('getprop sys.boot_completed').trim() !== '1') throw new Error('emulátor ešte štartuje') }, 240)
  shell('input keyevent 82; settings put global hide_error_dialogs 1')
  over(await skusaj(async () => { if (budiky().length !== 1) throw new Error('budík ešte nie je') }, 120).then(() => true, () => false), `po reštarte telefónu sa budík obnovil bez otvorenia aplikácie ${JSON.stringify(budiky())}`)
  over(!shell(`dumpsys activity activities`).includes(`ResumedActivity: ActivityRecord{.*${ID}`), 'aplikáciu nikto neotvoril')
  await nastavCas(poRestarte - 40_000)
  await jedenBudik(poRestarte, 'po reštarte a zmene hodín')
  over(await prideOznamenie((o) => o.nadpis === kostym, 90).then(() => true, (e) => (console.log(e.message), false)), 'a zazvoní')
  snimka('p4-po-restarte')

  // ── zmeškané: hodiny preskočia cez dve pripomienky (to isté ako vypnutý telefón) ──
  await otvor()
  const a = minuta(60 * MINUTA)
  await zapis(rura, a)
  await zapis(vlak, a + 5 * MINUTA)
  await zavri()
  await nastavCas(a + 60 * MINUTA)
  const suhrn = await prideOznamenie((o) => o.nadpis === 'Missed reminders', 60).catch((e) => (console.log(e.message), []))
  const jeho = suhrn.find((o) => o.nadpis === 'Missed reminders')
  over(suhrn.filter((o) => o.nadpis !== kostym).length === 1 && jeho?.text === [zubar, rura, vlak].join(', '), `zmeškané prišli v jednom súhrne ${JSON.stringify(suhrn)}`)
  await otvor()
  over(oznamenia().every((o) => o.nadpis !== 'Missed reminders'), 'po otvorení aplikácie súhrn zmizne')

  // ── odmietnuté povolenie ──
  shell(`pm revoke ${ID} ${POVOLENIE}`)
  await pockaj(2000)
  await otvor()
  const zaHodinu = minuta(60 * MINUTA)
  await zapis(skola, zaHodinu)
  over((await stav())?.povolenie === 'mozno', `povolenie je odobraté ${JSON.stringify(await stav())}`)
  await ziadnyBudik('bez povolenia sa budík nenaplánuje')
  await klikni('^Turn on alerts$')
  await tukni('Don.t allow')
  await naseOkno()
  over(await vidno('Alerts from Poznámkovník are turned off on this phone'), 'po odmietnutí jedna veta, čo to znamená a kde sa to zmení')
  over((await stav())?.povolenie === 'odmietnute', 'druhý raz sa nepýta')
  snimka('p5-odmietnute')
  await klikni('^Open phone settings$')
  over(await skusaj(async () => { if (!/settings/i.test(okno())) throw new Error(okno()) }, 20).then(() => true, () => false), `tlačidlo otvorí nastavenia telefónu (${okno()})`)
  shell(`pm grant ${ID} ${POVOLENIE}`)
  spusti()
  await naseOkno()
  await jedenBudik(zaHodinu, 'povolené v nastaveniach telefónu, po návrate')

  // ── skrytý text ──
  await s.vyhodnot(`(location.hash = '#/nastavenia', true)`)
  await skusaj(() => s.vyhodnot(`(() => { const p = [...document.querySelectorAll('button[role=switch]')].find((x) => x.innerText.includes('Don’t show what it’s about')); if (!p) throw new Error('prepínač nie je'); p.click(); return true })()`), 20)
  await pockaj(1000)
  snimka('p6-nastavenia')
  over(await vidno('once you open Poznámkovník on it') && await vidno('the alert may still come'), 'v Nastaveniach je veta o pripomienkach zapísaných aj vybavených inde')
  kedy = minuta(60_000)
  await zapis(banka, kedy)
  await jedenBudik(kedy, 'so skrytým textom')
  await zavri()
  const skryte = await prideOznamenie((o) => o.nadpis === 'You have a reminder', 120).catch((e) => (console.log(e.message), []))
  over(skryte.length > 0 && !shell('dumpsys notification --noredact').split('Notification List:')[1].split(/\n {2}\S/)[0].includes(banka), `skrytý text neprezradí ani samotné upozornenie ${JSON.stringify(skryte)}`)

  // ── plán, ktorý sa nedá prečítať ──
  const VYZVA = 'Open Poznámkovník to keep your reminders coming.'
  shell(`run-as ${ID} sh -c 'echo pokazene > ${SUBOR}'`)
  // Systém o zmene hodín povie aplikácii a tá chce z plánu určiť ďalší budík. Posun do sekundy systém neohlási.
  await nastavCas(teraz() + 4000)
  const vyzvy = await prideOznamenie((o) => o.text === VYZVA, 60).catch((e) => (console.log(e.message), []))
  over(vyzvy.some((o) => o.text === VYZVA && o.nadpis === 'Poznámkovník'), `keď sa plán nedá prečítať, telefón vyzve otvoriť aplikáciu ${JSON.stringify(vyzvy)}`)
  snimka('p7-necitatelny-plan')
  await roletou(VYZVA)
  await naseOkno()
  s = await pripoj()
  await maUcet()
  await pockaj(3000)
  over(oznamenia().length === 0, `po otvorení výzva zmizne ${JSON.stringify(oznamenia())}`)
  await zavri()
  await jedenBudik(zaHodinu, 'a telefón má nový plán')

  // ── vynútené zastavenie ruší budíky podľa pravidiel Androidu; aplikácia ich vráti, keď ju človek otvorí ──
  await jedenBudik(zaHodinu, 'ďalší v poradí')
  shell(`am force-stop ${ID}`)
  await ziadnyBudik('po vynútenom zastavení Android budíky zruší')
  await otvor()
  await jedenBudik(zaHodinu, 'po otvorení sú späť')
  return { s, zaznam, zaHodinu, jedenBudik, ziadnyBudik, oznamenia, SUBOR }
}
