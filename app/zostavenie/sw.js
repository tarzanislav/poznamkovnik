// SPDX-License-Identifier: MPL-2.0
//
// Pomocný skript webovej aplikácie: aplikácia funguje bez internetu a vie bezpečne prejsť na novú verziu.
//  - Nová verzia sa stiahne celá do vlastnej zásobárne, každý súbor sa porovná s odtlačkom zo zostavenia
//    a potom ČAKÁ. Prevezme to až po správe „prevezmi“. Sama stránku nikdy neobnoví.
//  - Nedokončené alebo poškodené stiahnutie skončí chybou inštalácie; bežiaca verzia sa tým nezmení.
//  - Predošlá verzia ostáva uložená: pre okná, ktoré ešte bežia, a ako záchrana, keby sa nová nespustila („vrat“).
//  - Drží len súbory aplikácie. Poznámky a kľúče sú v inom úložisku a tento skript sa ich nedotýka.
// Zoznam súborov a VERZIA sa dopĺňajú pri zostavení (zostavenie/zasuvka.ts).

const VERZIA = '__VERZIA_SW__'
/** Cesta → SHA-256. Pri „/“ je zoznam textov, ktoré musí obsahovať (značka zostavy, súbory svojej verzie a koniec stránky): server by HTML mohol nepatrne upraviť. */
const SUBORY = __SUBORY_SW__
/** Písmo azbuky a obrázky vzhľadov potrebuje len niekto. Uložia sa, až keď si ich aplikácia vypýta správou „doplnit“. */
const NA_VYZIADANIE = __NA_VYZIADANIE_SW__
const PREDPONA = 'poznamkovnik-'
const ZASOBAREN = PREDPONA + VERZIA
/** Meno prevzatej (aktivna) a predošlej verzie (predosla); `pouzi` = človek sa vrátil na predošlú. */
const STAV = PREDPONA + 'stav'
/** Súbory s odtlačkom v názve sa nikdy nemenia; čo už zariadenie má, sa nesťahuje druhý raz. */
const JE_NEMENNY = /^\/assets\//

const citajStav = async (kluc) => (await (await caches.open(STAV)).match(`/${kluc}`))?.text()
const zapisStav = async (kluc, hodnota) => {
  zapamatane = undefined
  const z = await caches.open(STAV)
  await (hodnota ? z.put(`/${kluc}`, new Response(hodnota)) : z.delete(`/${kluc}`))
}

async function sedi(odpoved, ocakavane) {
  if (!odpoved?.ok) return false
  if (Array.isArray(ocakavane)) {
    const text = await odpoved.clone().text()
    return ocakavane.every((s) => text.includes(s))
  }
  const sucet = await crypto.subtle.digest('SHA-256', await odpoved.clone().arrayBuffer())
  return Array.from(new Uint8Array(sucet), (b) => b.toString(16).padStart(2, '0')).join('') === ocakavane
}

/** Uloží jeden overený súbor. Čo ostalo z prerušeného pokusu alebo z inej verzie, použije znova. */
async function dopln(z, cesta, ocakavane) {
  const nemenny = JE_NEMENNY.test(cesta)
  const zdroje = [
    () => z.match(cesta),
    ...(nemenny ? [() => caches.match(cesta), () => fetch(new Request(cesta))] : []),
    () => fetch(new Request(cesta, { cache: 'reload' })),
  ]
  for (const zdroj of zdroje) {
    const odpoved = await zdroj()
    if (!(await sedi(odpoved, ocakavane))) continue
    // Nová odpoveď zahodí príznak presmerovania, ktorý by prehliadač pri otváraní stránky odmietol.
    return z.put(cesta, new Response(odpoved.body, { status: 200, headers: odpoved.headers }))
  }
  throw new Error(`Súbor ${cesta} nie je celý`)
}

self.addEventListener('install', (udalost) => {
  udalost.waitUntil(
    (async () => {
      const z = await caches.open(ZASOBAREN)
      // Po štyroch, aby slabé pripojenie nezahltili desiatky požiadaviek naraz.
      const rad = Object.entries(SUBORY)
      // Čo si vypýtala stará verzia, prenesie sa aj do novej, inak by ruština po aktualizácii bez internetu nemala písmo.
      for (const [s, odtlacok] of Object.entries(NA_VYZIADANIE)) if (await caches.match(s)) rad.push([s, odtlacok])
      const robotnik = async () => {
        for (let s = rad.shift(); s; s = rad.shift()) await dopln(z, ...s)
      }
      await Promise.all([robotnik(), robotnik(), robotnik(), robotnik()])
    })(),
  )
})

self.addEventListener('activate', (udalost) => {
  udalost.waitUntil(
    (async () => {
      const aktivna = await citajStav('aktivna')
      if (aktivna !== ZASOBAREN) {
        // Kto sa zo zlej verzie vrátil, tomu ostáva tá, ktorá mu fungovala. Inak by po druhej zlej nemal kam ísť.
        const pouzita = await citajStav('pouzi')
        const fungovala = pouzita && pouzita !== ZASOBAREN && (await caches.has(pouzita)) ? pouzita : aktivna
        if (fungovala) await zapisStav('predosla', fungovala)
        await zapisStav('aktivna', ZASOBAREN)
      }
      await zapisStav('pouzi')
      const nechat = [ZASOBAREN, STAV, await citajStav('predosla')]
      for (const m of await caches.keys()) if (m.startsWith(PREDPONA) && !nechat.includes(m)) await caches.delete(m)
      await self.clients.claim()
    })(),
  )
})

/** Zásobáreň, z ktorej sa podáva; zvyčajne vlastná. Pamätá sa, aby sa stav nečítal pri každom súbore. */
let zapamatane
const pouzivana = () =>
  (zapamatane ??= citajStav('pouzi').then(async (m) => (m && (await caches.has(m)) ? m : ZASOBAREN)))
async function predosla() {
  const m = await citajStav('predosla')
  return m && m !== ZASOBAREN && (await caches.has(m)) ? m : undefined
}

/**
 * Medzi správou „prevezmi“ a prevzatím. Chrome pri ňom starý skript ukončí, len čo ten nemá čo robiť. Keby v tej istej
 * chvíli prišla požiadavka stránky (ikona, písmo), spustil by ho znova a na prevzatie by na pol minúty zabudol; ďalšia
 * správa „prevezmi“ s tým nepohne. Kým stránka len čaká, za túto chvíľu utíchne.
 */
const UTICHNUTIE = 500

self.addEventListener('message', (udalost) => {
  const { data, ports } = udalost
  const sprava = typeof data === 'string' ? data : ''
  const odpovedz = (praca) => udalost.waitUntil(praca.then((v) => ports[0]?.postMessage(v), () => ports[0]?.postMessage(undefined)))
  // Návrat na predošlú zruší hneď len verzia, ktorá už beží; čakajúca ho ešte potrebuje pri prevzatí („activate“).
  if (sprava === 'prevezmi') odpovedz(citajStav('aktivna').then((a) => a === ZASOBAREN && zapisStav('pouzi')).then(() => new Promise((h) => setTimeout(h, UTICHNUTIE))).then(() => self.skipWaiting()))
  // Človek sa môže vrátiť na predošlú verziu a ďalšia vydaná verzia to sama zruší.
  if (sprava === 'vrat') odpovedz(predosla().then(async (m) => (await zapisStav('pouzi', m), !!m)))
  if (sprava === 'stav') odpovedz(Promise.all([predosla(), pouzivana()]).then(([p, u]) => ({ predosla: !!p, vratena: u !== ZASOBAREN })))
  const subor = data?.doplnit
  if (Object.hasOwn(NA_VYZIADANIE, subor ?? '')) {
    udalost.waitUntil(
      caches
        .open(ZASOBAREN)
        .then(async (z) => (await z.match(subor)) ?? dopln(z, subor, NA_VYZIADANIE[subor]))
        .catch(() => {}),
    )
  }
})

self.addEventListener('fetch', (udalost) => {
  const { request } = udalost
  const adresa = new URL(request.url)
  // Synchronizácia a všetko cudzie ide mimo tohto skriptu.
  if (request.method !== 'GET' || adresa.origin !== self.location.origin || ['/sw.js', '/verzia.json'].includes(adresa.pathname)) return
  udalost.respondWith(
    (async () => {
      const kluc = request.mode === 'navigate' ? '/' : request
      const z = await caches.open(await pouzivana())
      const ulozene = await z.match(kluc, { ignoreSearch: true })
      if (ulozene) return ulozene
      // Okno, ktoré ešte beží v predošlej verzii, si môže pýtať jej súbor; na serveri už byť nemusí.
      const stare = JE_NEMENNY.test(adresa.pathname) ? await caches.match(request, { ignoreSearch: true }) : undefined
      return stare ?? fetch(request)
    })(),
  )
})
