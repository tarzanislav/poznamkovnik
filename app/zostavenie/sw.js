// SPDX-License-Identifier: MPL-2.0
//
// Pomocný skript webovej aplikácie: aplikácia funguje bez internetu a vie bezpečne prejsť na novú verziu.
//  - Nová verzia sa stiahne celá do vlastnej zásobárne, každý súbor sa porovná s odtlačkom zo zostavenia
//    a potom ČAKÁ. Prevezme to až po správe „prevezmi“. Sama stránku nikdy neobnoví.
//  - Nedokončené alebo poškodené stiahnutie skončí chybou inštalácie; bežiaca verzia sa tým nezmení.
//  - Predošlá verzia ostáva uložená: pre okná, ktoré ešte bežia, a ako záchrana, keby sa nová nespustila („vrat“).
//  - Drží len súbory aplikácie. Poznámky a kľúče sú v inom úložisku a tento skript sa ich nedotýka.
//  - Ukáže upozornenie, ktoré príde do zavretej aplikácie, a zapamätá si, čo zaznelo (docs/rozhodnutia/0009 B1).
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

const bezOdtlacku = (cesta) => cesta.replace(/-[\w-]{8}(\.\w+)$/, '$1')
/** Mená všetkých súborov, ktoré v zariadení už sú, bez odtlačkov. */
async function vypytane() {
  const mena = new Set()
  for (const m of await caches.keys()) {
    if (m.startsWith(PREDPONA) && m !== STAV) for (const r of await (await caches.open(m)).keys()) mena.add(bezOdtlacku(new URL(r.url).pathname))
  }
  return mena
}

self.addEventListener('install', (udalost) => {
  udalost.waitUntil(
    (async () => {
      const z = await caches.open(ZASOBAREN)
      // Po štyroch, aby slabé pripojenie nezahltili desiatky požiadaviek naraz.
      const rad = Object.entries(SUBORY)
      // Čo si vypýtala stará verzia, prenesie sa aj do novej, inak by ruština po aktualizácii bez internetu nemala písmo.
      // Porovnáva sa meno bez odtlačku: hra, ktorú človek hrával, má v novej verzii iný súbor.
      const mal = await vypytane()
      for (const [s, odtlacok] of Object.entries(NA_VYZIADANIE)) if (mal.has(bezOdtlacku(s))) rad.push([s, odtlacok])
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
  if (sprava === 'ukazane') odpovedz(ohlasUkazane())
  if (sprava === 'zdielane') odpovedz(vydajZdielane())
  if (sprava === 'zdielane-fotky') odpovedz(vydajFotky())
  if (data?.vyzva) udalost.waitUntil(zapisStav('vyzva', JSON.stringify(data.vyzva)))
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

/**
 * „Zdieľať → Poznámkovník“ z inej aplikácie: systém pošle text a obrázky ako formulár. Preberie ho tento skript, na server nejde;
 * aplikácia si ho hneď po otvorení vypýta správou „zdielane“ a tým sa zmaže; starý text už nevydá (docs/rozhodnutia/0025).
 * Obrázky si potom vypýta správou „zdielane-fotky“. Čo si nevypýta, zahodí sa s ďalším otvorením.
 */
/** O jeden viac, než sa dá pridať naraz, aby sa človek dozvedel, že zvyšok sa nepridal. Rovnako ako ZdielaneFotky.kt. */
const NAJVIAC_FOTIEK = 6
const NAJVIAC_BAJTOV = 20_000_000
const cestaFotky = (i) => `/zdielane-fotka-${i}`

async function prijmiZdielane(request) {
  try {
    const f = await request.formData()
    const pole = (meno) => {
      const v = f.get(meno)
      return typeof v === 'string' ? v.slice(0, 20_000) : ''
    }
    const fotky = f.getAll('fotky').filter((s) => typeof s !== 'string' && s.type.startsWith('image/')).slice(0, NAJVIAC_FOTIEK)
    // Čo ostalo po zdieľaní, ktoré si nikto nevzal, sa s novým nesmie pomiešať.
    await vydajFotky()
    const z = await caches.open(STAV)
    // Priveľký obrázok sa odloží prázdny; aplikácia potom povie, že sa neotvoril, a nemlčí.
    for (const [i, s] of fotky.entries()) await z.put(cestaFotky(i), new Response(s.size > NAJVIAC_BAJTOV ? '' : s, { headers: { 'Content-Type': s.type } }))
    await zapisStav('zdielane', JSON.stringify({ kedy: Date.now(), nazov: pole('title'), text: [pole('text'), pole('url')].filter(Boolean).join('\n'), fotiek: fotky.length }))
  } catch {
    // Aj bez textu sa má aplikácia otvoriť.
  }
  return Response.redirect('/?zdielane', 303)
}

async function vydajZdielane() {
  const z = await citajStav('zdielane')
  await zapisStav('zdielane')
  if (z && Date.now() - JSON.parse(z).kedy < 10 * 60_000) return z
  await vydajFotky()
}

/** Obrázky, ktoré čakajú; vydajú sa raz a v zariadení po nich nič neostane. */
async function vydajFotky() {
  const z = await caches.open(STAV)
  const fotky = []
  for (let i = 0; i < NAJVIAC_FOTIEK; i++) {
    const o = await z.match(cestaFotky(i))
    if (!o) continue
    const typ = o.headers.get('Content-Type')
    fotky.push(new File([await o.blob()], 'fotka', { type: typ }))
    await z.delete(cestaFotky(i))
  }
  return fotky
}

self.addEventListener('fetch', (udalost) => {
  const { request } = udalost
  const adresa = new URL(request.url)
  if (request.method === 'POST' && adresa.origin === self.location.origin && adresa.pathname === '/zdielat') return udalost.respondWith(prijmiZdielane(request))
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

// ── Upozornenia ──

/** Po takom čase je upozornenie zmeškané; prišlo neskoro, lebo zariadenie bolo vypnuté alebo bez internetu. */
const NESKORO = 60 * 60_000
/** Dlhšie si netreba pamätať, čo zaznelo: server ani služba nič staršie neposielajú. */
const PAMATAJ = 3 * 24 * 60 * 60_000

/** Zmeny zoznamu idú po jednej, aby sa z dvoch upozornení naraz jedno nestratilo. */
let rad = Promise.resolve()
function zmenUkazane(zmen) {
  const beh = rad.then(async () => {
    const zoznam = JSON.parse((await citajStav('ukazane')) ?? '[]')
    const { nove, vysledok } = zmen(zoznam.filter((x) => x.kedy > Date.now() - PAMATAJ))
    await zapisStav('ukazane', JSON.stringify(nove))
    return vysledok
  })
  rad = beh.catch(() => {})
  return beh
}
/** Zapíše, že upozornenie zaznelo alebo že naň človek zareagoval. Vráti, či už raz zaznelo. */
const zapamataj = ({ kluc, kedy }, odozva) =>
  zmenUkazane((zoznam) => {
    const je = zoznam.find((x) => x.kluc === kluc && x.kedy === kedy)
    const ostatne = zoznam.filter((x) => x !== je)
    return { nove: [...ostatne, { kluc, kedy, odozva: odozva || (je?.odozva ?? false), ohlasene: false }], vysledok: je !== undefined }
  })
/** Čo zaznelo a aplikácia o tom ešte nevie. */
const ohlasUkazane = () =>
  zmenUkazane((zoznam) => ({ nove: zoznam.map((x) => ({ ...x, ohlasene: true })), vysledok: zoznam.filter((x) => !x.ohlasene).map(({ kluc, kedy, odozva }) => ({ kluc, kedy, odozva })) }))

const okna = () => self.clients.matchAll({ type: 'window', includeUncontrolled: true })

async function ukaz(nadpis, moznosti) {
  await self.registration.showNotification(nadpis, { icon: '/ikony/ikona-192.png', badge: '/ikony/znacka-96.png', ...moznosti })
}
/** Slová tejto výzvy sem aplikácia uloží, keď sa upozornenia zapnú. */
async function vyzvi() {
  const { nadpis, text } = JSON.parse((await citajStav('vyzva')) ?? '{}')
  await ukaz(nadpis ?? 'Poznámkovník', { body: text ?? '', tag: 'vyzva', data: { navigate: '/' } })
}

self.addEventListener('push', (udalost) => {
  udalost.waitUntil(
    (async () => {
      try {
        // iPhone rozobral správu sám (deklaratívne upozornenie), ostatné prehliadače ju dajú celú.
        const { title, body, lang, tag, navigate, data, silent } = udalost.notification ?? udalost.data.json().notification
        if (!title || !data) throw new Error('iný tvar')
        // Zvonček nákupu (0019) a pridelenej pripomienky (0022): ten istý balík príde viackrát a zakaždým má zaznieť. Zmeškaný ani druhý raz nikdy nie je.
        if (['nakup', 'pridelene'].includes(data.kluc)) {
          await ukaz(title, { body, lang, tag, renotify: true, timestamp: Date.now(), data: { ...data, navigate } })
          // Koľko vecí pribudlo, sa tu nevie; číslo doplní aplikácia, keď sa otvorí.
          await self.navigator.setAppBadge?.().catch(() => {})
          // Aplikácia sa dozvie, že odber naozaj funguje; stačí posledné.
          return void (await zmenUkazane((zoznam) => ({ nove: [...zoznam.filter((x) => x.kluc !== data.kluc), { kluc: data.kluc, kedy: Date.now(), odozva: false, ohlasene: false }] })).catch(() => {}))
        }
        const uzZaznelo = await zapamataj(data, false).catch(() => false)
        // Pamätný deň je bez zvuku a nikdy nie je „zmeškaný“.
        const ticho = silent === true
        await ukaz(!ticho && Date.now() - data.kedy > NESKORO ? `${data.zmeskane}: ${title}` : title, { body, lang, tag, timestamp: data.kedy, silent: ticho || uzZaznelo, data: { ...data, navigate } })
      } catch {
        // Nečitateľná správa alebo tvar z inej verzie: aj tá musí niečo ukázať, inak prehliadač upozornenia zakáže.
        return vyzvi()
      }
      for (const okno of await okna()) okno.postMessage('ukazane')
    })(),
  )
})

self.addEventListener('notificationclick', (udalost) => {
  const { notification: n } = udalost
  n.close()
  udalost.waitUntil(
    (async () => {
      if (n.data.kedy) await zapamataj(n.data, true).catch(() => {})
      const kam = new URL(n.data.navigate, self.location.origin)
      if (kam.origin !== self.location.origin) return
      const otvorene = await okna()
      const okno = otvorene.find((o) => o.visibilityState === 'visible') ?? otvorene[0]
      if (!okno) return self.clients.openWindow(kam.href)
      okno.postMessage({ otvor: kam.hash })
      await okno.focus()
    })(),
  )
})

self.addEventListener('notificationclose', (udalost) => {
  const { data } = udalost.notification
  if (data?.kedy) udalost.waitUntil(zapamataj(data, true))
})

// Prehliadač odber vymenil alebo zrušil. Nový vie založiť len aplikácia, preto sa to človek dozvie hneď, a nie až tým, že
// pripomienky prestanú chodiť.
self.addEventListener('pushsubscriptionchange', (udalost) => udalost.waitUntil(vyzvi()))
