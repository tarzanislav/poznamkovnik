// SPDX-License-Identifier: MPL-2.0
// Pomocný skript v náhrade prehliadača: sťahovanie novej verzie s výpadkom v každom kroku, prevzatie a návrat.
import { createHash } from 'node:crypto'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { runInNewContext } from 'node:vm'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { oznacStranku, pomocnySkript } from '../../app/zostavenie/zasuvka'

const ZDROJ = readFileSync(new URL('../../app/zostavenie/sw.js', import.meta.url), 'utf8')
const sucet = (t: string) => createHash('sha256').update(t).digest('hex')
const POVOD = 'https://app.example'

type Subory = Record<string, string>
type Kluc = string | { url: string }
const cestaZ = (k: Kluc) => new URL(typeof k === 'string' ? k : k.url, POVOD).pathname

/** Cache Storage: poradie zásobární podľa vzniku, zápis buď prejde celý, alebo vôbec. */
class Zasobarne {
  readonly mapa = new Map<string, Map<string, { telo: string; hlavicky: Headers }>>()
  plne = Infinity
  async open(m: string) {
    if (!this.mapa.has(m)) this.mapa.set(m, new Map())
    const z = this.mapa.get(m)!
    const daj = (k: Kluc) => {
      const v = z.get(cestaZ(k))
      return v && new Response(v.telo, { headers: v.hlavicky })
    }
    return {
      match: async (k: Kluc) => daj(k),
      put: async (k: Kluc, o: Response) => {
        const telo = await o.text()
        if (--this.plne < 0) throw new DOMException('plné', 'QuotaExceededError')
        z.set(cestaZ(k), { telo, hlavicky: o.headers })
      },
      delete: async (k: Kluc) => z.delete(cestaZ(k)),
      keys: async () => [...z.keys()].map((c) => ({ url: new URL(c, POVOD).href })),
    }
  }
  async match(k: Kluc) {
    for (const m of this.mapa.keys()) {
      const o = await (await this.open(m)).match(k)
      if (o) return o
    }
  }
  has = async (m: string) => this.mapa.has(m)
  keys = async () => [...this.mapa.keys()]
  delete = async (m: string) => this.mapa.delete(m)
  obsah = (m: string) => Object.fromEntries([...(this.mapa.get(m) ?? [])].map(([k, v]) => [k, v.telo]))
}

interface Server {
  subory: Subory
  /** Pokazí odpoveď na danú cestu. */
  pokaz?: (cesta: string) => Response | 'vypadok' | undefined
  pytane: string[]
}

/** Jedna verzia aplikácie: súbory, ktoré server podáva, a skript, ktorý k nim patrí. */
function verzia(meno: string, subory: Subory, naVyziadanie: Subory = {}) {
  const v = { '/': `<script src="/assets/app-${meno}.js"></script></html>`, [`/assets/app-${meno}.js`]: `kód ${meno}`, '/vzhlad.js': `vzhľad ${meno}`, '/assets/pismo-x.woff2': 'písmo', ...subory }
  const zoznam = Object.fromEntries(Object.entries(v).map(([c, t]) => [c, c === '/' ? [`/assets/app-${meno}.js`, '</html>'] : sucet(t)]))
  const skript = ZDROJ.replace('__VERZIA_SW__', meno)
    .replace('__SUBORY_SW__', JSON.stringify(zoznam))
    .replace('__NA_VYZIADANIE_SW__', JSON.stringify(Object.fromEntries(Object.entries(naVyziadanie).map(([c, t]) => [c, sucet(t)]))))
  return { meno, subory: { ...v, ...naVyziadanie }, skript }
}

function spusti(skript: string, caches: Zasobarne, server: Server) {
  const posluchaci: Record<string, (u: unknown) => void> = {}
  const stav = { preskocene: false, cakalo: 0 }
  /** Čo systém ukazuje podľa značky a čo sa stalo s oknami. */
  const upozornenia: { title: string; tag?: string; silent?: boolean; body?: string; data: Record<string, unknown> }[] = []
  const okna: { visibilityState: string; spravy: unknown[]; zamerane: number; postMessage(x: unknown): void; focus(): Promise<void> }[] = []
  const otvorene: string[] = []
  const self = {
    addEventListener: (druh: string, f: (u: unknown) => void) => (posluchaci[druh] = f),
    skipWaiting: async () => void (stav.preskocene = true),
    clients: { claim: async () => {}, matchAll: async () => okna, openWindow: async (a: string) => void otvorene.push(a) },
    registration: { showNotification: async (title: string, m: object) => void upozornenia.push({ title, ...(m as { data: Record<string, unknown> }) }) },
    location: { origin: POVOD },
  }
  class Poziadavka {
    readonly url: string
    constructor(u: string, readonly nastavenie: RequestInit = {}) {
      this.url = new URL(u, POVOD).href
    }
  }
  const fetch = async (r: { url: string }) => {
    const cesta = cestaZ(r)
    server.pytane.push(cesta)
    const zle = server.pokaz?.(cesta)
    if (zle === 'vypadok') throw new TypeError('Failed to fetch')
    if (zle) return zle
    const telo = server.subory[cesta]
    return telo === undefined ? new Response('nie je', { status: 404 }) : new Response(telo, { headers: { 'x-cesta': encodeURI(cesta) } })
  }
  const setTimeout = (f: () => void, ms: number) => {
    // Kým skript čaká, prevzatie sa ešte nezačalo.
    if (!stav.preskocene) stav.cakalo += ms
    queueMicrotask(f)
  }
  // Uzol presmerovanie bez celej adresy odmietne, prehliadač ju doplní.
  const Odpoved = Object.assign(Response, { redirect: (kam: string, status: number) => new Response(null, { status, headers: { location: kam } }) })
  runInNewContext(skript, { self, caches, fetch, Request: Poziadavka, Response: Odpoved, File, Date, URL, crypto: globalThis.crypto, Uint8Array, setTimeout })
  const udalost = async (druh: string, navyse: object = {}) => {
    const praca: Promise<unknown>[] = []
    let odpoved: Promise<Response> | undefined
    posluchaci[druh]!({ waitUntil: (p: Promise<unknown>) => praca.push(p), respondWith: (p: Promise<Response>) => (odpoved = p), ports: [], ...navyse })
    await Promise.all(praca)
    return odpoved
  }
  return {
    stav, upozornenia, okna, otvorene,
    noveOkno: (visibilityState = 'visible') => {
      const o = { visibilityState, spravy: [] as unknown[], zamerane: 0, postMessage: (x: unknown) => void o.spravy.push(x), focus: async () => void o.zamerane++ }
      okna.push(o)
      return o
    },
    push: (obsah: unknown, akoIphone = false) =>
      udalost('push', akoIphone ? { notification: (obsah as { notification: unknown }).notification, data: null } : { data: { json: () => JSON.parse(typeof obsah === 'string' ? obsah : JSON.stringify(obsah)) } }),
    ukon: (druh: 'notificationclick' | 'notificationclose', i = -1) => udalost(druh, { notification: { ...upozornenia.at(i)!, close: () => {} } }),
    vymenaOdberu: () => udalost('pushsubscriptionchange'),
    nainstaluj: () => udalost('install'),
    aktivuj: () => udalost('activate'),
    sprava: async (data: unknown) => {
      let v: unknown
      await udalost('message', { data, ports: [{ postMessage: (x: unknown) => (v = x) }] })
      return v
    },
    /** „Zdieľať → Poznámkovník“: systém pošle formulár. */
    zdielaj: async (formular: FormData) => (await udalost('fetch', { request: { method: 'POST', url: `${POVOD}/zdielat`, formData: async () => formular } })),
    otvor: async (cesta: string, mode = 'cors') => {
      const o = await udalost('fetch', { request: { method: 'GET', url: POVOD + cesta, mode } })
      return o && (await o).text()
    },
  }
}

const A = verzia('A', {}, { '/assets/azbuka-1.woff2': 'азбука', '/assets/kresba-1.webp': 'kresba' })
const B = verzia('B', { '/novy.txt': 'pribudol' }, { '/assets/azbuka-1.woff2': 'азбука', '/assets/kresba-1.webp': 'kresba' })
const C = verzia('C', {})

async function sVerziouA() {
  const caches = new Zasobarne()
  const server: Server = { subory: A.subory, pytane: [] }
  const a = spusti(A.skript, caches, server)
  await a.nainstaluj()
  await a.aktivuj()
  server.pytane = []
  return { caches, server, a }
}

describe('pomocný skript', () => {
  it('nová verzia sa stiahne vedľa starej, nezmenené súbory nesťahuje a bez pokynu neprevezme nič', async () => {
    const { caches, server, a } = await sVerziouA()
    server.subory = B.subory
    const b = spusti(B.skript, caches, server)
    await b.nainstaluj()
    expect(b.stav.preskocene).toBe(false)
    expect(server.pytane.sort()).toEqual(['/', '/assets/app-B.js', '/novy.txt', '/vzhlad.js'])
    expect(await a.otvor('/', 'navigate')).toContain('app-A.js')
    expect(await a.otvor('/assets/app-A.js')).toBe('kód A')
    await b.sprava('prevezmi')
    expect(b.stav.preskocene).toBe(true)
  })

  it('A10 (časť) pred prevzatím chvíľu počká, aby naň požiadavka stránky nedala Chromu zabudnúť', async () => {
    const { caches, server } = await sVerziouA()
    server.subory = B.subory
    const b = spusti(B.skript, caches, server)
    await b.nainstaluj()
    await b.sprava('prevezmi')
    expect(b.stav).toEqual({ preskocene: true, cakalo: 500 })
  })

  const SUBORY_B = Object.keys(B.subory).filter((c) => !c.includes('kresba') && !c.includes('azbuka'))
  const PORUCHY: Record<string, (cesta: string) => Response | 'vypadok'> = {
    'výpadok spojenia': () => 'vypadok',
    'chyba servera': () => new Response('chyba', { status: 500 }),
    'skrátený súbor': (c) => new Response(B.subory[c]!.slice(0, -1)),
    'súbor inej verzie': (c) => new Response(A.subory[c] ?? 'iné'),
  }
  it.each(Object.keys(PORUCHY).flatMap((p) => SUBORY_B.filter((c) => c !== '/assets/pismo-x.woff2').map((c) => [p, c] as const)))(
    '%s pri %s: bežiaca verzia ostane celá a ďalší pokus stiahne len to, čo chýba',
    async (porucha, cesta) => {
      const { caches, server, a } = await sVerziouA()
      const pred = caches.obsah('poznamkovnik-A')
      server.subory = B.subory
      server.pokaz = (c) => (c === cesta ? PORUCHY[porucha]!(c) : undefined)
      await expect(spusti(B.skript, caches, server).nainstaluj()).rejects.toThrow()
      expect(caches.obsah('poznamkovnik-A')).toEqual(pred)
      expect(await a.otvor('/', 'navigate')).toContain('app-A.js')
      expect(Object.values(caches.obsah('poznamkovnik-B')).every((t) => Object.values(B.subory).includes(t))).toBe(true)

      const mame = Object.keys(caches.obsah('poznamkovnik-B'))
      server.pokaz = undefined
      server.pytane = []
      await spusti(B.skript, caches, server).nainstaluj()
      expect(server.pytane.filter((c) => mame.includes(c))).toEqual([])
      expect(Object.keys(caches.obsah('poznamkovnik-B')).sort()).toEqual([...SUBORY_B].sort())
    },
  )

  it('plné miesto pri sťahovaní: v každom kroku ostane stará verzia celá', async () => {
    for (let n = 0; n < SUBORY_B.length; n++) {
      const { caches, server, a } = await sVerziouA()
      const pred = caches.obsah('poznamkovnik-A')
      server.subory = B.subory
      caches.plne = n
      await expect(spusti(B.skript, caches, server).nainstaluj(), String(n)).rejects.toThrow()
      expect(caches.obsah('poznamkovnik-A')).toEqual(pred)
      expect(await a.otvor('/vzhlad.js')).toBe('vzhľad A')
    }
  })

  it('po prevzatí má staré okno svoje súbory; ostáva práve jedna predošlá verzia', async () => {
    const { caches, server } = await sVerziouA()
    server.subory = B.subory
    const b = spusti(B.skript, caches, server)
    await b.nainstaluj()
    await b.aktivuj()
    expect(await b.otvor('/', 'navigate')).toContain('app-B.js')
    server.pytane = []
    expect(await b.otvor('/assets/app-A.js')).toBe('kód A')
    expect(server.pytane).toEqual([])

    server.subory = C.subory
    const c = spusti(C.skript, caches, server)
    await c.nainstaluj()
    await c.aktivuj()
    expect((await caches.keys()).sort()).toEqual(['poznamkovnik-B', 'poznamkovnik-C', 'poznamkovnik-stav'])
  })

  it('stiahnutá, ale nikdy neprevzatá verzia nie je predošlou', async () => {
    const { caches, server } = await sVerziouA()
    server.subory = B.subory
    await spusti(B.skript, caches, server).nainstaluj()
    server.subory = C.subory
    const c = spusti(C.skript, caches, server)
    await c.nainstaluj()
    await c.aktivuj()
    expect(await c.sprava('vrat')).toBe(true)
    expect(await c.otvor('/', 'navigate')).toContain('app-A.js')
  })

  it('návrat na predošlú verziu platí aj po reštarte a zruší ho ďalšia verzia alebo pokyn človeka', async () => {
    const { caches, server } = await sVerziouA()
    server.subory = B.subory
    let b = spusti(B.skript, caches, server)
    await b.nainstaluj()
    await b.aktivuj()
    expect(await b.sprava('stav')).toEqual({ predosla: true, vratena: false })
    expect(await b.sprava('vrat')).toBe(true)
    b = spusti(B.skript, caches, server)
    expect(await b.sprava('stav')).toEqual({ predosla: true, vratena: true })
    expect(await b.otvor('/', 'navigate')).toContain('app-A.js')
    expect(await b.otvor('/vzhlad.js')).toBe('vzhľad A')
    await b.sprava('prevezmi')
    expect(await b.otvor('/', 'navigate')).toContain('app-B.js')

    await b.sprava('vrat')
    server.subory = C.subory
    const c = spusti(C.skript, caches, server)
    await c.nainstaluj()
    await c.aktivuj()
    expect(await c.otvor('/', 'navigate')).toContain('app-C.js')
  })

  // Druhá spoločná kontrola, U7: predošlou sa stávala zlá B a dobrá A sa zmazala.
  it.each([['pri štarte alebo po ťuknutí', true], ['po zatvorení všetkých okien', false]])('dve zlé vydania po sebe, prevzatie %s: kto sa z B vrátil na A, má po C ako predošlú stále dobrú A', async (_, pokyn) => {
    const { caches, server } = await sVerziouA()
    server.subory = B.subory
    const b = spusti(B.skript, caches, server)
    await b.nainstaluj()
    await b.aktivuj()
    await b.sprava('vrat')

    for (const X of [C, verzia('D', {})]) {
      server.subory = X.subory
      const x = spusti(X.skript, caches, server)
      await x.nainstaluj()
      if (pokyn) await x.sprava('prevezmi')
      expect(x.stav.preskocene).toBe(pokyn)
      await x.aktivuj()
      expect((await caches.keys()).sort()).toEqual(['poznamkovnik-A', `poznamkovnik-${X.meno}`, 'poznamkovnik-stav'])
      expect(await x.otvor('/', 'navigate')).toContain(`app-${X.meno}.js`)
      // Aj táto je zlá.
      expect(await x.sprava('vrat')).toBe(true)
      expect(await x.otvor('/', 'navigate')).toContain('app-A.js')
    }
  })

  it('kto sa vrátil na A a vydanie sa vráti na A tiež (Rollback), beží A a nič nestratí', async () => {
    const { caches, server } = await sVerziouA()
    server.subory = B.subory
    const b = spusti(B.skript, caches, server)
    await b.nainstaluj()
    await b.aktivuj()
    await b.sprava('vrat')
    server.subory = A.subory
    const a = spusti(A.skript, caches, server)
    await a.nainstaluj()
    await a.sprava('prevezmi')
    await a.aktivuj()
    expect(await a.sprava('stav')).toEqual({ predosla: true, vratena: false })
    expect(await a.otvor('/', 'navigate')).toContain('app-A.js')
  })

  // U11b: stránka sa neporovnávala odtlačkom, len podľa mien súborov.
  it('starú stránku, ktorá sa od novej líši len hlavičkou, neuloží', async () => {
    const kde = mkdtempSync(join(tmpdir(), 'sw-'))
    try {
      const zostav = (hlavicka: string) => {
        writeFileSync(join(kde, 'index.html'), `<!doctype html><html><head><meta charset="utf-8" />${hlavicka}</head><script src="/assets/app-1.js"></script></html>`)
        oznacStranku(join(kde, 'index.html'))
        return { skript: pomocnySkript(kde), html: readFileSync(join(kde, 'index.html'), 'utf8') }
      }
      const stara = zostav('<meta http-equiv="Content-Security-Policy" content="staré" />')
      const nova = zostav('<meta http-equiv="Content-Security-Policy" content="nové" />')
      const caches = new Zasobarne()
      const server: Server = { subory: { '/': stara.html }, pytane: [] }
      await expect(spusti(nova.skript, caches, server).nainstaluj()).rejects.toThrow('Súbor / nie je celý')
      server.subory['/'] = nova.html
      await spusti(nova.skript, caches, server).nainstaluj()
      expect(Object.values(Object.fromEntries((await caches.keys()).map((k) => [k, caches.obsah(k)['/']])))).toEqual([nova.html])
      // Rovnaká stránka má rovnakú značku, takže sa bez zmeny nič nevydá znova.
      expect(zostav('<meta http-equiv="Content-Security-Policy" content="nové" />')).toEqual(nova)
    } finally {
      rmSync(kde, { recursive: true })
    }
  })

  it('prvá verzia nemá na čo sa vrátiť a tvári sa pravdivo', async () => {
    const { a } = await sVerziouA()
    expect(await a.sprava('stav')).toEqual({ predosla: false, vratena: false })
    expect(await a.sprava('vrat')).toBe(false)
    expect(await a.otvor('/', 'navigate')).toContain('app-A.js')
  })

  it('súbory na vyžiadanie si nová verzia prenesie, len ak ich človek používal', async () => {
    const { caches, server, a } = await sVerziouA()
    expect(caches.obsah('poznamkovnik-A')).not.toHaveProperty('/assets/azbuka-1.woff2')
    await a.sprava({ doplnit: '/assets/azbuka-1.woff2' })
    await a.sprava({ doplnit: '/cudzie' })
    server.subory = B.subory
    server.pytane = []
    const b = spusti(B.skript, caches, server)
    await b.nainstaluj()
    expect(caches.obsah('poznamkovnik-B')).toHaveProperty('/assets/azbuka-1.woff2')
    expect(caches.obsah('poznamkovnik-B')).not.toHaveProperty('/assets/kresba-1.webp')
    expect(server.pytane).not.toContain('/assets/azbuka-1.woff2')
  })

  it('hra, ktorú človek hrával, príde s novou verziou celá, hoci sa jej súbor volá inak; ostatné hry nie', async () => {
    const X = verzia('X', {}, { '/assets/hry-had-Stary123.js': 'had 1', '/assets/hry-sudoku-Stary123.js': 'sudoku 1' })
    const Y = verzia('Y', {}, { '/assets/hry-had-Novy_-45.js': 'had 2', '/assets/hry-sudoku-Novy_-45.js': 'sudoku 2' })
    const caches = new Zasobarne()
    const server: Server = { subory: X.subory, pytane: [] }
    const x = spusti(X.skript, caches, server)
    await x.nainstaluj()
    await x.aktivuj()
    await x.sprava({ doplnit: '/assets/hry-had-Stary123.js' })
    server.subory = Y.subory
    await spusti(Y.skript, caches, server).nainstaluj()
    expect(caches.obsah('poznamkovnik-Y')).toHaveProperty('/assets/hry-had-Novy_-45.js', 'had 2')
    expect(caches.obsah('poznamkovnik-Y')).not.toHaveProperty('/assets/hry-sudoku-Novy_-45.js')
  })

  it('nikdy nesiaha na úložisko poznámok a nezmaže cudziu zásobáreň', async () => {
    expect(ZDROJ).not.toMatch(/indexedDB|localStorage/)
    const { caches, server } = await sVerziouA()
    await caches.open('ina-aplikacia')
    server.subory = B.subory
    const b = spusti(B.skript, caches, server)
    await b.nainstaluj()
    await b.aktivuj()
    expect(await caches.has('ina-aplikacia')).toBe(true)
  })

  it('synchronizáciu, sw.js a verzia.json necháva na sieť', async () => {
    const { a } = await sVerziouA()
    expect(await a.otvor('/sw.js')).toBeUndefined()
    expect(await a.otvor('/verzia.json')).toBeUndefined()
  })
})

describe('upozornenia do zavretej aplikácie', () => {
  const balik = (kluc: string, kedy: number, navyse: object = {}) => ({
    web_push: 8030, mutable: true,
    notification: { title: 'Zobrať lieky', body: 'Dnes 7:00', lang: 'sk', tag: kluc, navigate: `${POVOD}/#/pripomienky/abc`, data: { kluc, kedy, zmeskane: 'Zmeškané' }, ...navyse },
  })

  it('R43 každý prijatý balík sa ukáže; opakovaný pod tou istou značkou a bez zvuku, neskorý ako zmeškaný', async () => {
    const { a } = await sVerziouA()
    const teraz = Date.now()
    await a.push(balik('k1', teraz))
    await a.push(balik('k1', teraz))
    await a.push(balik('k2', teraz - 2 * 3_600_000))
    await a.push(balik('k3', teraz), true)
    expect(a.upozornenia.map((n) => [n.title, n.tag, n.silent, n.body])).toEqual([
      ['Zobrať lieky', 'k1', false, 'Dnes 7:00'], ['Zobrať lieky', 'k1', true, 'Dnes 7:00'], ['Zmeškané: Zobrať lieky', 'k2', false, 'Dnes 7:00'], ['Zobrať lieky', 'k3', false, 'Dnes 7:00'],
    ])
    // Nečitateľná správa nesmie prejsť mlčky: prehliadač by odber zrušil.
    await a.sprava({ vyzva: { nadpis: 'Poznámkovník', text: 'Otvor ho' } })
    await a.push('nie je to JSON')
    expect(a.upozornenia.at(-1)).toMatchObject({ title: 'Poznámkovník', body: 'Otvor ho', tag: 'vyzva' })
  })

  it.each([
    ['prázdny objekt', {}], ['nič', null], ['bez údajov', { notification: { title: 'x', body: 'y' } }], ['bez nadpisu', { notification: { data: { kluc: 'k', kedy: 1 } } }],
    ['iný tvar', { notification: 'text' }], ['pole', [1, 2]],
  ])('R43 (časť) balík nečakaného tvaru (%s) ukáže aspoň výzvu', async (_, obsah) => {
    const { a } = await sVerziouA()
    await a.sprava({ vyzva: { nadpis: 'Poznámkovník', text: 'Otvor ho' } })
    await a.push(obsah)
    expect(a.upozornenia).toMatchObject([{ title: 'Poznámkovník', body: 'Otvor ho', tag: 'vyzva' }])
    await a.ukon('notificationclick')
    expect(a.otvorene).toEqual([`${POVOD}/`])
  })

  it('R43 (časť) čo zaznelo, sa aplikácii ohlási raz; neskoršia odozva ešte raz a prežije to reštart skriptu aj aktualizáciu', async () => {
    const { a, caches } = await sVerziouA()
    const teraz = Date.now()
    await Promise.all([a.push(balik('k1', teraz)), a.push(balik('k2', teraz)), a.push(balik('k3', teraz))])
    await a.ukon('notificationclose', 0)
    const znova = spusti(A.skript, caches, { subory: A.subory, pytane: [] })
    const prve = (await znova.sprava('ukazane')) as { kluc: string }[]
    expect(prve.sort((x, y) => (x.kluc < y.kluc ? -1 : 1))).toEqual([{ kluc: 'k1', kedy: teraz, odozva: true }, { kluc: 'k2', kedy: teraz, odozva: false }, { kluc: 'k3', kedy: teraz, odozva: false }])
    expect(await znova.sprava('ukazane')).toEqual([])
    znova.upozornenia.push(...a.upozornenia)
    await znova.ukon('notificationclose', 1)
    expect(await znova.sprava('ukazane')).toEqual([{ kluc: 'k2', kedy: teraz, odozva: true }])
    const b = spusti(B.skript, caches, { subory: B.subory, pytane: [] })
    await b.push(balik('k4', teraz))
    await b.nainstaluj()
    await b.aktivuj()
    expect(await b.sprava('ukazane')).toEqual([{ kluc: 'k4', kedy: teraz, odozva: false }])
  })

  it('R43 (časť) ťuknutie otvorí pripomienku v okne, ktoré už beží, inak nové; cudzia adresa sa neotvorí', async () => {
    const { a } = await sVerziouA()
    await a.push(balik('k1', Date.now()))
    await a.ukon('notificationclick')
    expect(a.otvorene).toEqual([`${POVOD}/#/pripomienky/abc`])
    // Kto ťukol, reagoval; ďalšie opakovanie tej istej pripomienky už netreba.
    expect(await a.sprava('ukazane')).toEqual([{ kluc: 'k1', kedy: expect.any(Number), odozva: true }])
    const [skryte, vidno] = [a.noveOkno('hidden'), a.noveOkno()]
    await a.push(balik('k2', Date.now()))
    expect([skryte.spravy, vidno.spravy]).toEqual([['ukazane'], ['ukazane']])
    await a.ukon('notificationclick')
    expect(vidno.spravy.at(-1)).toEqual({ otvor: '#/pripomienky/abc' })
    expect([skryte.zamerane, vidno.zamerane, a.otvorene.length]).toEqual([0, 1, 1])
    await a.push(balik('k3', Date.now(), { navigate: 'https://zly.example/#/pripomienky/abc' }))
    a.okna.splice(0)
    await a.ukon('notificationclick')
    expect(a.otvorene).toHaveLength(1)
  })

  it('R43 (časť) výmena odberu v prehliadači vyzve človeka, aby aplikáciu otvoril', async () => {
    const { a } = await sVerziouA()
    await a.sprava({ vyzva: { nadpis: 'Poznámkovník', text: 'Otvor ho, aby pripomienky chodili ďalej' } })
    await a.vymenaOdberu()
    expect(a.upozornenia).toMatchObject([{ title: 'Poznámkovník', body: 'Otvor ho, aby pripomienky chodili ďalej', data: { navigate: '/' } }])
    await a.ukon('notificationclick')
    expect(a.otvorene).toEqual([`${POVOD}/`])
    expect(await a.sprava('ukazane')).toEqual([])
  })
})

describe('zdieľanie z inej aplikácie (0025)', () => {
  const formular = (texty: Record<string, string>, fotky: readonly File[] = []) => {
    const f = new FormData()
    for (const [k, h] of Object.entries(texty)) f.append(k, h)
    for (const x of fotky) f.append('fotky', x)
    return f
  }
  const fotka = (obsah: string, type = 'image/png') => new File([obsah], 'Screenshot.png', { type })
  const vZariadeni = (caches: Zasobarne) => Object.keys(caches.obsah('poznamkovnik-stav')).filter((k) => k.includes('zdielane'))
  const novy = () => {
    const [caches, server] = [new Zasobarne(), { subory: A.subory, pytane: [] as string[] }]
    return { caches, server, a: spusti(A.skript, caches, server) }
  }
  afterEach(() => vi.restoreAllMocks())

  it('text aj fotky vydá raz a nič po nich neostane ani neodíde na server', async () => {
    const { a, caches, server } = novy()
    const o = await a.zdielaj(formular({ title: 'Lístok', text: '', url: 'https://skola.example' }, [fotka('prvá'), fotka('druhá', 'image/jpeg')]))
    expect([o?.status, o?.headers.get('location')]).toEqual([303, '/?zdielane'])
    expect(JSON.parse((await a.sprava('zdielane')) as string)).toMatchObject({ nazov: 'Lístok', text: 'https://skola.example', fotiek: 2 })
    const fotky = (await a.sprava('zdielane-fotky')) as File[]
    expect(await Promise.all(fotky.map(async (f) => [f.type, await f.text()]))).toEqual([['image/png', 'prvá'], ['image/jpeg', 'druhá']])
    expect([await a.sprava('zdielane'), await a.sprava('zdielane-fotky')]).toEqual([undefined, []])
    expect(vZariadeni(caches)).toEqual([])
    expect(server.pytane).toEqual([])
  })
  it('text bez fotiek má ten istý tvar ako doteraz', async () => {
    const { a } = novy()
    await a.zdielaj(formular({ title: 'Názov', text: 'text', url: '' }))
    expect(JSON.parse((await a.sprava('zdielane')) as string)).toEqual({ kedy: expect.any(Number), nazov: 'Názov', text: 'text', fotiek: 0 })
  })
  it('po desiatich minútach neplatí a fotky sa zahodia; zahodia sa aj tie, ktoré si nikto nevzal', async () => {
    const { a, caches } = novy()
    await a.zdielaj(formular({}, [fotka('stará')]))
    const teraz = Date.now()
    vi.spyOn(Date, 'now').mockReturnValue(teraz + 11 * 60_000)
    expect(await a.sprava('zdielane')).toBeUndefined()
    expect(vZariadeni(caches)).toEqual([])
    vi.restoreAllMocks()
    await a.zdielaj(formular({}, [fotka('jedna'), fotka('dva')]))
    await a.zdielaj(formular({}, [fotka('nová')]))
    await a.sprava('zdielane')
    expect(((await a.sprava('zdielane-fotky')) as File[]).length).toBe(1)
  })
  it('má strop: najviac šesť fotiek, priveľká je prázdna a iné súbory sa neprijmú', async () => {
    const { a } = novy()
    const velka = fotka('x')
    Object.defineProperty(velka, 'size', { value: 20_000_001 })
    const f = formular({ text: 'x'.repeat(30_000) })
    f.getAll = ((meno: string) => (meno === 'fotky' ? ['text namiesto súboru', new File(['a'], 'a.html', { type: 'text/html' }), velka, ...Array.from({ length: 9 }, (_, i) => fotka(`f${i}`))] : [])) as FormData['getAll']
    await a.zdielaj(f)
    const z = JSON.parse((await a.sprava('zdielane')) as string)
    expect([z.fotiek, z.text.length]).toEqual([6, 20_000])
    const fotky = (await a.sprava('zdielane-fotky')) as File[]
    expect(await Promise.all(fotky.map((x) => x.text()))).toEqual(['', 'f0', 'f1', 'f2', 'f3', 'f4'])
  })
})
