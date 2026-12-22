// SPDX-License-Identifier: MPL-2.0
//
// Pomocný skript webovej aplikácie: aplikácia funguje bez internetu a nová verzia sa len ponúkne.
//  - Nová verzia sa stiahne celá do vlastnej zásobárne a ČAKÁ. Prevezme to až po správe „prevezmi“,
//    ktorú pošle aplikácia po uložení rozpísaného. Sama stránku nikdy neobnoví.
//  - Drží len súbory aplikácie. Poznámky a kľúče sú v inom úložisku a tento skript sa ich nedotýka.
// Zoznam súborov a VERZIA sa dopĺňajú pri zostavení (zostavenie/zasuvka.ts).

const VERZIA = '__VERZIA_SW__'
const SUBORY = __SUBORY_SW__
const PREDPONA = 'poznamkovnik-'
const ZASOBAREN = PREDPONA + VERZIA
/** Súbory s odtlačkom v názve sa nikdy nemenia; čo už prehliadač stiahol, sa nesťahuje druhý raz. */
const JE_NEMENNY = /^\/assets\//

self.addEventListener('install', (udalost) => {
  udalost.waitUntil(
    caches.open(ZASOBAREN).then((z) => z.addAll(SUBORY.map((s) => new Request(s, { cache: JE_NEMENNY.test(s) ? 'default' : 'reload' })))),
  )
})

self.addEventListener('activate', (udalost) => {
  udalost.waitUntil(
    (async () => {
      const mena = await caches.keys()
      await Promise.all(mena.filter((m) => m.startsWith(PREDPONA) && m !== ZASOBAREN).map((m) => caches.delete(m)))
      await self.clients.claim()
    })(),
  )
})

self.addEventListener('message', (udalost) => {
  if (udalost.data === 'prevezmi') self.skipWaiting()
})

self.addEventListener('fetch', (udalost) => {
  const { request } = udalost
  const adresa = new URL(request.url)
  // Synchronizácia a všetko cudzie ide mimo tohto skriptu.
  if (request.method !== 'GET' || adresa.origin !== self.location.origin || adresa.pathname === '/sw.js') return
  udalost.respondWith(
    (async () => {
      const z = await caches.open(ZASOBAREN)
      const ulozene = await z.match(request.mode === 'navigate' ? '/' : request, { ignoreSearch: true })
      return ulozene ?? fetch(request)
    })(),
  )
})
