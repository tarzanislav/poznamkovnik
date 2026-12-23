// SPDX-License-Identifier: MPL-2.0
//
// Hľadanie v poznámkach, zoznamoch, položkách, pripomienkach a termínoch. Index je len v pamäti: text dokumentu sa načíta
// pri prvom hľadaní (alebo vopred, keď zariadenie nič nerobí) a po zmene dokumentu sa zahodí.
// Nič z neho neopúšťa zariadenie.

import type { IdHex } from '@poznamkovnik/protokol'
import type { LoroDoc } from 'loro-crdt'
import { Chyba } from '../chyby'
import { objekt, text, zoznamTextov } from '../dokumenty/polia'
import { jeDokumentUloh } from '../dokumenty/projekcie'
import type { SpravcaDokumentov } from '../dokumenty/spravca'
import { holyText, koren, type Miesto, presnaZhoda, slovaTextu, uryvokOkolo, zhodaKorena } from '../hladany-text'
import type { DruhVysledku, FilterHladania, Hladanie, Id, Poznamka, PriebehHladania, VysledokHladania } from '../rozhranie'
import { blokyTela, textBlokov } from '../telo'
import type { RiadokDokumentu } from '../ulozisko/databaza'
import { textyUloh } from './ulohy'
import { polozkyDokumentu } from './zoznamy'

/** Text a jeho holý tvar; holý sa počíta raz, nie pri každom hľadaní. */
interface HladanyText {
  readonly text: string
  readonly holy: string
}
interface ObsahDokumentu extends HladanyText {
  readonly polozky: readonly (HladanyText & { readonly id: Id; readonly nazov: string; readonly upravene?: number })[]
}
interface Zaznam {
  readonly nacitanie: Promise<ObsahDokumentu>
  obsah?: ObsahDokumentu
}
type Zaklad = Omit<VysledokHladania, 'uryvok' | 'zhody'>
interface Najdene {
  readonly zaklad: Zaklad
  readonly cely: string
  readonly miesta: readonly Miesto[]
  readonly vNazve: boolean
}

/** Koľko dokumentov sa číta naraz: viac už nezrýchli, len by brzdilo písanie. */
const NARAZ = 6
/** Ako často sa pri čítaní ukážu priebežné výsledky. */
const UKAZ_PO = 250

const hladany = (t: string): HladanyText => ({ text: t, holy: holyText(t) })
const PRAZDNY = hladany('')

function obsahDokumentu(druh: string, doc: LoroDoc): ObsahDokumentu {
  if (druh === 'poznamka') return { ...hladany(textBlokov(blokyTela(doc))), polozky: [] }
  if (jeDokumentUloh(druh)) return { ...PRAZDNY, polozky: textyUloh(druh, doc).map((x) => ({ ...x, ...hladany(x.text) })) }
  return { ...PRAZDNY, polozky: polozkyDokumentu(doc).map((p) => ({ id: p.id, nazov: p.nazov, ...hladany(p.poznamka === undefined ? p.nazov : `${p.nazov}\n${p.poznamka}`) })) }
}

const druhUlohy = (druh: string): DruhVysledku => (druh === 'terminy' ? 'termin' : 'pripomienka')

function najdi(zaklad: Zaklad, slova: readonly string[], nazov: HladanyText, obsah: HladanyText): Najdene | undefined {
  // Medzi názvom a textom je v spojenom texte jeden znak navyše (nový riadok).
  const posun = nazov.text === '' || obsah.text === '' ? nazov.holy.length : nazov.holy.length + 1
  const miesta: Miesto[] = []
  for (const s of slova) {
    const vObsahu = (f: (holy: string, slovo: string) => Miesto | undefined): Miesto | undefined => {
      const z = f(obsah.holy, s)
      return z === undefined ? undefined : [z[0] + posun, z[1]]
    }
    const z = presnaZhoda(nazov.holy, s) ?? vObsahu(presnaZhoda) ?? zhodaKorena(nazov.holy, s) ?? vObsahu(zhodaKorena)
    if (z === undefined) return undefined
    miesta.push(z)
  }
  const cely = nazov.text === '' || obsah.text === '' ? nazov.text + obsah.text : `${nazov.text}\n${obsah.text}`
  return { zaklad, cely, miesta, vNazve: miesta.every(([i]) => i < nazov.holy.length) }
}

export class HladanieJadra implements Hladanie {
  readonly #obsah = new Map<string, Zaznam>()
  /** Názov a začiatok textu z výťahu dokumentu; pri zmene dokumentu vznikne nový výťah. */
  readonly #hlavy = new WeakMap<object, { readonly nazov: HladanyText; readonly uryvok: HladanyText }>()

  constructor(
    readonly spravca: SpravcaDokumentov,
    readonly poznamka: (priestor: IdHex, id: Id) => Poznamka | undefined,
    /** Čo človek nevidí na obrazovkách (napríklad po zmene roly), nesmie ani nájsť. */
    readonly vidim: (r: RiadokDokumentu) => boolean,
  ) {}

  zmena(priestor: IdHex, dok: IdHex): void {
    this.#obsah.delete(`${priestor}|${dok}`)
  }

  #hotovy(r: RiadokDokumentu): ObsahDokumentu | undefined {
    return this.#obsah.get(`${r.priestor}|${r.dok}`)?.obsah
  }

  #daj(r: RiadokDokumentu): Promise<ObsahDokumentu> {
    const k = `${r.priestor}|${r.dok}`
    const uz = this.#obsah.get(k)
    if (uz !== undefined) return uz.nacitanie
    const z: Zaznam = {
      nacitanie: this.spravca.pouzi({ priestor: r.priestor, dok: r.dok, okruh: r.okruh, druh: r.druh }, (d) => {
        const v = obsahDokumentu(r.druh, d.doc)
        z.obsah = v
        return v
      }),
    }
    this.#obsah.set(k, z)
    z.nacitanie.catch(() => {
      if (this.#obsah.get(k) === z) this.#obsah.delete(k)
    })
    return z.nacitanie
  }

  #hlava(h: Record<string, unknown>): { readonly nazov: HladanyText; readonly uryvok: HladanyText } {
    let v = this.#hlavy.get(h)
    if (v === undefined) this.#hlavy.set(h, (v = { nazov: hladany(text(h['nazov'])), uryvok: hladany(text(h['uryvok'])) }))
    return v
  }

  *#zive(priestor?: IdHex): Iterable<{ readonly r: RiadokDokumentu; readonly h: Record<string, unknown> }> {
    for (const [p, m] of this.spravca.riadky) {
      if (priestor !== undefined && p !== priestor) continue
      for (const r of m.values()) {
        const h = objekt(r.hlavicka)
        if (r.zmazaneTrvalo || !this.vidim(r)) continue
        if (jeDokumentUloh(r.druh) || ((r.druh === 'poznamka' || r.druh === 'zoznam') && r.hlavicka !== undefined && h['zmazane'] === undefined)) yield { r, h }
      }
    }
  }

  async hladaj(dotaz: string, filter: FilterHladania = {}, priebeh: PriebehHladania = {}): Promise<readonly VysledokHladania[]> {
    const slova = slovaTextu(dotaz)
    if (slova.length === 0) return []
    const over = (): void => {
      if (priebeh.signal?.aborted) throw new Chyba('zrusene', 'Hľadanie už netreba')
    }
    over()
    const chcem = (d: DruhVysledku): boolean => filter.druhy === undefined || filter.druhy.includes(d)
    const najdene = new Map<RiadokDokumentu, readonly Najdene[]>()

    /** Výsledky z dokumentu; kým nie je prečítaný (`obsah` chýba), len z názvu a zo začiatku textu. */
    const posud = (r: RiadokDokumentu, h: Record<string, unknown>, obsah: ObsahDokumentu | undefined): void => {
      const hlava = this.#hlava(h)
      const zaklad = { priestor: r.priestor, upravene: Number(h['upravene'] ?? 0) }
      const dokument = { ...zaklad, id: r.dok, nazov: hlava.nazov.text }
      const v =
        r.druh === 'poznamka'
          ? [najdi({ ...dokument, druh: 'poznamka' }, slova, hlava.nazov, obsah ?? hlava.uryvok)]
          : jeDokumentUloh(r.druh)
            ? (obsah?.polozky ?? [])
                .filter((p) => filter.od === undefined || p.upravene! >= filter.od)
                .map((p) => najdi({ priestor: r.priestor, upravene: p.upravene!, druh: druhUlohy(r.druh), id: p.id, nazov: p.nazov }, slova, p, PRAZDNY))
            : [
                chcem('zoznam') ? najdi({ ...dokument, druh: 'zoznam' }, slova, hlava.nazov, PRAZDNY) : undefined,
                ...(chcem('polozka') ? (obsah?.polozky ?? []) : []).map((p) => najdi({ ...zaklad, druh: 'polozka', id: p.id, rodic: r.dok, nazov: p.nazov.split('\n')[0]! }, slova, p, PRAZDNY)),
              ]
      const zhodne = v.filter((x) => x !== undefined)
      if (zhodne.length > 0) najdene.set(r, zhodne)
      else najdene.delete(r)
    }
    const vysledky = (): readonly VysledokHladania[] =>
      [...najdene.values()]
        .flat()
        .sort((a, b) => Number(b.vNazve) - Number(a.vNazve) || b.zaklad.upravene - a.zaklad.upravene || (a.zaklad.id < b.zaklad.id ? 1 : -1))
        .slice(0, filter.najviac ?? 50)
        .map((x) => ({ ...x.zaklad, ...uryvokOkolo(x.cely, x.miesta) }))

    // Názvy a začiatky textov sú stále v pamäti, preto idú prvé; celé texty sa dočítajú potom.
    const chybaju: { readonly r: RiadokDokumentu; readonly h: Record<string, unknown> }[] = []
    let spolu = 0
    for (const { r, h } of this.#zive(filter.priestor)) {
      const ulohy = jeDokumentUloh(r.druh)
      if (!ulohy && filter.od !== undefined && Number(h['upravene'] ?? 0) < filter.od) continue
      if (r.druh === 'poznamka') {
        if (!chcem('poznamka')) continue
        if (filter.zosit !== undefined && h['zosit'] !== filter.zosit) continue
        if (filter.stitok !== undefined && !zoznamTextov(h['stitky']).includes(filter.stitok)) continue
        if (filter.maPrilohu === true && zoznamTextov(h['prilohy']).length === 0) continue
      } else if (filter.zosit !== undefined || filter.stitok !== undefined || filter.maPrilohu === true || !(ulohy ? chcem(druhUlohy(r.druh)) : chcem('zoznam') || chcem('polozka'))) continue
      spolu++
      const obsah = this.#hotovy(r)
      posud(r, h, obsah)
      if (obsah === undefined && (r.druh === 'poznamka' || ulohy || chcem('polozka'))) chybaju.push({ r, h })
    }
    if (chybaju.length > 0) {
      const ukaz = (): void => priebeh.priebezne?.({ vysledky: vysledky(), hotove: spolu - ostava, spolu })
      let ostava = chybaju.length
      let ukazane = Date.now()
      ukaz()
      await poCastiach(chybaju, async ({ r, h }) => {
        over()
        const obsah = await this.#daj(r)
        over()
        posud(r, h, obsah)
        ostava--
        if (priebeh.priebezne !== undefined && ostava > 0 && Date.now() - ukazane >= UKAZ_PO) {
          ukaz()
          ukazane = Date.now()
        }
      })
    }
    return vysledky()
  }

  async priprav(pokracuj: () => Promise<boolean>): Promise<void> {
    for (const { r } of [...this.#zive()]) {
      if (this.#obsah.has(`${r.priestor}|${r.dok}`)) continue
      if (!(await pokracuj())) return
      // Jeden nečitateľný dokument nesmie zastaviť ostatné; pri hľadaní sa skúsi znova.
      await this.#daj(r).catch(() => {})
    }
  }

  async podobnePoznamky(vzor: string, najviac: number): Promise<readonly Poznamka[]> {
    const chcem = new Set(slovaTextu(vzor).filter((s) => s.length > 2).map(koren))
    const skore: { readonly p: Poznamka; readonly s: number }[] = []
    for (const { r, h } of [...this.#zive()]) {
      if (r.druh !== 'poznamka') continue
      const ma = new Set(slovaTextu(`${text(h['nazov'])} ${(await this.#daj(r)).text}`).map(koren))
      let s = 0
      for (const k of chcem) if (ma.has(k)) s++
      const p = s === 0 ? undefined : this.poznamka(r.priestor, r.dok)
      if (p !== undefined) skore.push({ p, s: s / Math.sqrt(ma.size) })
    }
    return skore.sort((a, b) => b.s - a.s).slice(0, najviac).map((x) => x.p)
  }
}

/** Urobí úlohu pre všetky prvky, najviac `NARAZ` súčasne. Prvá chyba skončí všetko. */
async function poCastiach<T>(prvky: readonly T[], uloha: (x: T) => Promise<void>): Promise<void> {
  let i = 0
  const robotnik = async (): Promise<void> => {
    try {
      while (i < prvky.length) await uloha(prvky[i++]!)
    } finally {
      i = prvky.length
    }
  }
  await Promise.all(Array.from({ length: Math.min(NARAZ, prvky.length) }, robotnik))
}
