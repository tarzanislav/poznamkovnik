// SPDX-License-Identifier: MPL-2.0
import { naHex } from '@poznamkovnik/protokol'
import { IDBFactory, IDBKeyRange } from 'fake-indexeddb'
// Časť, ktorú jadro načíta až neskôr: v testoch má byť v pamäti hneď, aby na jej súbory nečakal simulovaný čas.
import '../../src/cele'
import type { JadroImpl } from '../../src/jadro'
import { otvorSNapojenim } from '../../src/otvor'
import type { BudikyTelefonu, Jadro, Kniznica, MoznostiJadra, Parovanie, Platforma, StavZariadenia, UdalostJadra, Uschova, Zaciatok } from '../../src/rozhranie'
import { sha256 } from '../../src/sifrovanie/primitiva'
import type { Soket } from '../../src/siet/spojenie'
import { uschovaVPamati } from '../../src/ulozisko/uschova'
import { dobehni, jeSkutocnyCas, kym, pockaj, posun } from './cas'

// V prehliadači je rozsah kľúčov globálny.
globalThis.IDBKeyRange = IDBKeyRange

/** Sieť, cez ktorú zariadenia komunikujú: server v pamäti alebo skutočný Worker. */
export interface Siet {
  readonly url?: string
  soket(kto: string, url: string): Soket
  fetch(kto: string, url: string, m?: { method?: string; body?: Uint8Array<ArrayBuffer> }): Promise<Pick<Response, 'ok' | 'status' | 'arrayBuffer'>>
  /** Hodiny zariadení, ak majú byť iné než skutočné. */
  hodiny?(): number
  pretrhni(kto?: string): void
  vypni(kto: string): void
  zapni(kto: string): void
  /** Hlási prehliadač, že sieť je? Bez toho sa predpokladá, že áno. */
  jeSiet?(kto: string): boolean
}

/** Náhrada `navigator.locks` jedného prehliadača. */
class Zamky {
  readonly #drzane = new Set<string>()
  request = (async (meno: string, _moznosti: LockOptions, f: (z: Lock | null) => unknown): Promise<unknown> => {
    if (this.#drzane.has(meno)) return f(null)
    this.#drzane.add(meno)
    try {
      return await f({ name: meno, mode: 'exclusive' })
    } finally {
      this.#drzane.delete(meno)
    }
  }) as LockManager['request']
  uvolniVsetko(): void {
    this.#drzane.clear()
  }
}

const mrtvySoket = (): Soket => ({ binaryType: '', onopen: null, onmessage: null, onclose: null, onerror: null, send: () => {}, close: () => {} })

/** Jedno zariadenie: vlastná databáza, úschova a zámok, ktoré prežijú pád aj reštart jadra. */
export class Zariadenie {
  readonly idb = new IDBFactory()
  readonly uschova = uschovaVPamati()
  #zamky = new Zamky()
  #instancia = 0
  jadro!: JadroImpl
  readonly udalosti: UdalostJadra[] = []
  /** Kľúč autora z odkazy.json, s ktorým sa jadro najbližšie otvorí. */
  autor = ''
  /** Knižnica dokumentov, ktorá sa sťahuje zvlášť; bez nej je pripravená hneď. */
  kniznica: Kniznica | undefined
  /** Budíky telefónu s Androidom. */
  telefon: BudikyTelefonu | undefined

  constructor(
    readonly meno: string,
    readonly server: Siet,
    readonly platforma: Platforma = 'web',
  ) {}

  #moznosti(zije: () => boolean): MoznostiJadra {
    const { hodiny } = this.server
    // Zápis, o ktorý požiada už zabitá aplikácia, sa nikdy nestane.
    const mrtva = new Promise<never>(() => {})
    const uschova: Uschova = {
      nacitaj: (n) => this.uschova.nacitaj(n),
      uloz: (n, h) => (zije() ? this.uschova.uloz(n, h) : mrtva),
      zmaz: (n) => (zije() ? this.uschova.zmaz(n) : mrtva),
    }
    return {
      server: this.server.url ?? 'https://sync.test.invalid',
      platforma: this.platforma,
      verziaAplikacie: '1.0.0',
      nazovZariadenia: this.meno,
      uschova,
      autor: this.autor,
      ...(hodiny === undefined ? {} : { teraz: hodiny }),
      ...(this.kniznica === undefined ? {} : { kniznica: this.kniznica }),
      ...(this.telefon === undefined ? {} : { telefon: this.telefon }),
    }
  }

  otvor(): Promise<StavZariadenia> {
    const n = ++this.#instancia
    const zije = (): boolean => n === this.#instancia
    return otvorSNapojenim(
      this.#moznosti(zije),
      {
        idb: this.idb,
        zamky: this.#zamky,
        otvorSoket: (url) => (zije() ? this.server.soket(this.meno, url) : mrtvySoket()),
        fetch: (url, m) => (zije() ? this.server.fetch(this.meno, url, m) : Promise.reject(new Error('zariadenie nebeží'))),
        jeSiet: () => this.server.jeSiet?.(this.meno) ?? true,
      },
    )
  }

  /** Druhé okno nad tou istou databázou. */
  druheOkno(): Promise<StavZariadenia> {
    return otvorSNapojenim(
      this.#moznosti(() => true),
      { idb: this.idb, zamky: this.#zamky, otvorSoket: (url) => this.server.soket(this.meno, url), fetch: (url, m) => this.server.fetch(this.meno, url, m) },
    )
  }

  prevezmi(j: Jadro): JadroImpl {
    this.jadro = j as JadroImpl
    this.jadro.synchronizacia.udalosti((u) => this.udalosti.push(u))
    return this.jadro
  }

  async zaciatok(): Promise<Zaciatok> {
    const s = await pockaj(this.otvor())
    if (s.stav !== 'prazdne') throw new Error(`čakal som prázdne zariadenie, je ${s.stav}`)
    return s.zaciatok
  }
  async novyUcet(meno = ''): Promise<JadroImpl> {
    const j = this.prevezmi(await pockaj((await this.zaciatok()).novyUcet()))
    if (meno !== '') await pockaj(j.ucet.upravProfil({ meno }))
    return j
  }
  /** Nové otvorenie nad uloženým účtom. */
  async znova(): Promise<JadroImpl> {
    const s = await pockaj(this.otvor())
    if (s.stav !== 'pripravene') throw new Error(`čakal som účet, je ${s.stav}`)
    return this.prevezmi(s.jadro)
  }
  async restart(): Promise<JadroImpl> {
    await pockaj(this.jadro.zatvor())
    return this.znova()
  }

  /** Násilné ukončenie: nič sa nedokončí, spojenia zmiznú, zámok uvoľní prehliadač. */
  zabi(): void {
    this.#instancia++
    this.server.pretrhni(this.meno)
    // Bez jadra ide o zariadenie, ktoré ešte len vstupuje.
    const j = this.jadro as JadroImpl | undefined
    j?.spravca.db.prerus()
    // Mŕtva aplikácia nemá ani časovače.
    j?.odkazy.vypni()
    j?.upozornenia.zatvor()
    for (const z of [j?.zlozkaSukromneho, j?.zlozkaRodiny]) void z?.sync.vypni()
    this.#zamky.uvolniVsetko()
    this.#zamky = new Zamky()
  }

  vypniSiet(): void {
    this.server.vypni(this.meno)
  }
  zapniSiet(): void {
    this.server.zapni(this.meno)
    void posunPokus(this)
  }

  udalost<D extends UdalostJadra['druh']>(druh: D): Extract<UdalostJadra, { druh: D }>[] {
    return this.udalosti.filter((u): u is Extract<UdalostJadra, { druh: D }> => u.druh === druh)
  }
  get stavSync() {
    return this.jadro.synchronizacia.stav.hodnota()
  }
}

async function posunPokus(z: Zariadenie): Promise<void> {
  await Promise.resolve()
  z.jadro.synchronizacia.teraz()
}

/** Kanonický JSON všetkých dokumentov zariadenia (bez zmazaných natrvalo) a jeho odtlačok. */
export async function stav(z: Zariadenie, len?: { readonly priestor?: string; readonly okruh?: 0 | 1 }): Promise<{ readonly text: string; readonly odtlacok: string }> {
  const { spravca } = z.jadro
  await spravca.vyprazdni()
  const von: Record<string, unknown> = {}
  for (const [priestor, m] of spravca.riadky) {
    if (len?.priestor !== undefined && len.priestor !== priestor) continue
    for (const r of m.values()) {
      if (r.zmazaneTrvalo || r.druh === '' || (len?.okruh !== undefined && r.okruh !== len.okruh)) continue
      const cely = await spravca.pouzi({ priestor, dok: r.dok, okruh: r.okruh, druh: r.druh }, (d) => d.doc.toJSON() as Record<string, unknown>)
      // Koreň, na ktorý sa niekto len pozrel, má Loro v pamäti ako prázdny; obsahom nie je.
      const obsah = Object.fromEntries(Object.entries(cely).filter(([, h]) => Object.keys(h as object).length > 0))
      if (Object.keys(obsah).length === 0) continue
      von[`${priestor}|${r.okruh}|${r.dok}`] = obsah
    }
  }
  const text = JSON.stringify(von, (_, h: unknown) =>
    typeof h === 'object' && h !== null && !Array.isArray(h) ? Object.fromEntries(Object.entries(h).sort(([a], [b]) => (a < b ? -1 : 1))) : h,
  )
  const zoradene = JSON.stringify(Object.fromEntries(Object.entries(JSON.parse(text) as object).sort(([a], [b]) => (a < b ? -1 : 1))))
  return { text: zoradene, odtlacok: naHex(sha256(new TextEncoder().encode(zoradene))) }
}

/** Zariadenia, ktoré na okruh majú právo, prečítali jeho rad až po to isté miesto. */
function rovnakoPrecitane(z: readonly Zariadenie[]): boolean {
  const kurzory = new Map<string, Set<number>>()
  for (const x of z) {
    for (const c of [x.jadro.zlozkaSukromneho, x.jadro.zlozkaRodiny]) {
      if (c === undefined) continue
      const rola = c.stav === undefined ? 'hlavny' : c.stav.mojaRola()
      const okruhy = c.stav === undefined || rola === 'dieta' || rola === 'zariadenie' ? ([0] as const) : ([0, 1] as const)
      if (rola === undefined) continue
      for (const o of okruhy) {
        const kluc = `${c.priestor.kontext.id}|${o}`
        kurzory.set(kluc, (kurzory.get(kluc) ?? new Set()).add(c.prijimac.stavOkruhu(o).kurzor))
      }
    }
  }
  return [...kurzory.values()].every((s) => s.size === 1)
}

/** Čaká, kým sú všetky zariadenia zosynchronizované a nič nečaká. */
export function zosynchronizovane(...z: Zariadenie[]): Promise<void> {
  return kym(
    async () => {
      await dobehni()
      // Skutočný čas je drahý, zberné časy skúša simulovaný.
      if (jeSkutocnyCas()) for (const x of z) for (const c of [x.jadro.zlozkaSukromneho, x.jadro.zlozkaRodiny]) c?.sync.hned()
      return z.every((x) => x.stavSync.stav === 'synchronizovane' && x.stavSync.caka === 0) && rovnakoPrecitane(z)
    },
    () => `synchronizácia (${z.map((x) => `${x.meno}: ${JSON.stringify(x.stavSync)}`).join('; ')})`,
    180_000,
  )
}

type Krok = ReturnType<Parovanie['stav']['hodnota']>
export async function naKrok<K extends Krok['krok']>(p: Parovanie, krok: K): Promise<Extract<Krok, { krok: K }>> {
  await kym(() => p.stav.hodnota().krok === krok || p.stav.hodnota().krok === 'zlyhalo', `párovanie: ${krok}`, 20_000)
  const s = p.stav.hodnota()
  if (s.krok !== krok) throw new Error(`párovanie je v stave ${JSON.stringify(s)}, nie ${krok}`)
  return s as Extract<Krok, { krok: K }>
}

/** Spáruje čisté zariadenie s účtom staršieho; `snima` hovorí, ktorá strana číta QR kód. */
export async function sparuj(stare: Zariadenie, nove: Zariadenie, snima: 'nove' | 'stare' = 'nove'): Promise<void> {
  const z = await nove.zaciatok()
  const { odovzdava, prijima, dokoncene } = await spojQr(stare, z, 'zariadenie', { kto: 'moje' }, snima)
  await dokonciParovanie(odovzdava, prijima)
  nove.prevezmi(await pockaj(dokoncene))
}

export async function spojQr(
  stare: Zariadenie,
  z: Zaciatok,
  ucel: 'zariadenie' | 'clen',
  kto: Parameters<Zaciatok['ukazQr']>[0],
  snima: 'nove' | 'stare' = 'nove',
): Promise<{ odovzdava: Parovanie; prijima: Parovanie; dokoncene: Promise<Jadro> }> {
  if (snima === 'nove') {
    const odovzdava = await pockaj(stare.jadro.ucet.ukazQr(ucel))
    const { parovanie, dokoncene } = await pockaj(z.prijmiQr(odovzdava.qr!, ucel, kto))
    return { odovzdava, prijima: parovanie, dokoncene }
  }
  const { parovanie, dokoncene } = await pockaj(z.ukazQr(kto))
  return { odovzdava: await pockaj(stare.jadro.ucet.prijmiQr(parovanie.qr!, ucel)), prijima: parovanie, dokoncene }
}

/** Človek opíše číslice z prijímajúcej strany do odovzdávajúcej a potom druhé číslice naopak. */
export async function dokonciParovanie(odovzdava: Parovanie, prijima: Parovanie, volby: { rola?: 'hlavny' | 'dospely' | 'dieta' | 'zariadenie' } = {}): Promise<void> {
  const p = await naKrok(prijima, 'caka_na_potvrdenie')
  await naKrok(odovzdava, 'caka_na_potvrdenie')
  await pockaj(odovzdava.potvrd({ kod: p.kontrolnyKod!, ...volby }))
  const o = await naKrok(odovzdava, 'caka_na_opisanie')
  await pockaj(prijima.potvrd({ kod: o.kontrolnyKod }))
  await naKrok(prijima, 'hotovo')
  await naKrok(odovzdava, 'hotovo')
}

/** Pridá do rodiny nového člena na čistom zariadení. */
export async function pridajClena(hlavny: Zariadenie, nove: Zariadenie, meno: string, rola: 'dospely' | 'dieta' | 'zariadenie'): Promise<void> {
  const z = await nove.zaciatok()
  const { odovzdava, prijima, dokoncene } = await spojQr(hlavny, z, 'clen', rola === 'zariadenie' ? { kto: 'spolocne', nazov: meno } : { kto: 'clen', meno, rola })
  await dokonciParovanie(odovzdava, prijima)
  nove.prevezmi(await pockaj(dokoncene))
}

export { posun }
