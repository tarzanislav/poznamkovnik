// SPDX-License-Identifier: MPL-2.0
//
// Hľadanie v poznámkach, zoznamoch, položkách, pripomienkach a termínoch. Index je len v pamäti: text dokumentu sa načíta
// pri prvom hľadaní (alebo vopred, keď zariadenie nič nerobí) a po zmene dokumentu sa zahodí. Texty
// dokumentov, ktoré sa od minula nezmenili, sú uložené (ulozene-texty.ts). Nič z neho neopúšťa zariadenie.

import type { IdHex } from '@poznamkovnik/protokol'
import type { LoroDoc } from 'loro-crdt'
import { Chyba } from '../chyby'
import { objekt, text, zoznamTextov } from '../dokumenty/polia'
import { jeDokumentUloh } from '../dokumenty/projekcie'
import type { SpravcaDokumentov } from '../dokumenty/spravca'
import type { Verzia } from '../dokumenty/verzie'
import { holyText, koren, type Miesto, presnaZhoda, slovaTextu, uryvokOkolo, zhodaKorena } from '../hladany-text'
import type { DruhVysledku, FilterHladania, Hladanie, Id, Poznamka, PriebehHladania, VysledokHladania } from '../rozhranie'
import { blokyTela, textBlokov } from '../telo'
import type { RiadokDokumentu } from '../ulozisko/databaza'
import { type HolyObsah, UlozeneTexty } from './ulozene-texty'
import { textyUloh } from './ulohy'
import { polozkyDokumentu } from './zoznamy'

/** Text a jeho holý tvar; holý sa počíta raz, pri prvom použití. */
class HladanyText {
  #holy: string | undefined
  constructor(readonly text: string) {}
  get holy(): string {
    return (this.#holy ??= holyText(this.text))
  }
}
interface ObsahDokumentu {
  readonly telo: HladanyText
  readonly polozky: readonly { readonly id: Id; readonly nazov: string; readonly upravene?: number | undefined; readonly obsah: HladanyText }[]
}
const doHladania = (o: HolyObsah): ObsahDokumentu => ({
  telo: new HladanyText(o.text),
  polozky: o.polozky.map(({ text, ...p }) => ({ ...p, obsah: new HladanyText(text) })),
})
const naUlozenie = (o: ObsahDokumentu) => (): HolyObsah => ({ text: o.telo.text, polozky: o.polozky.map(({ obsah, ...p }) => ({ ...p, text: obsah.text })) })
interface Zaznam {
  readonly nacitanie: Promise<ObsahDokumentu>
  obsah?: ObsahDokumentu
  /** Verzia dokumentu, z ktorej text je a ktorá sa ešte neuložila; čaká, kým ju potvrdí server. */
  neulozene?: Verzia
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
/** Koľko uložených textov sa pripraví medzi dvoma otázkami, či človek nič nerobí. */
const HOLYCH_NARAZ = 25
/** Ako často sa pri čítaní ukážu priebežné výsledky. */
const UKAZ_PO = 250

const hladany = (t: string): HladanyText => new HladanyText(t)
const PRAZDNY = hladany('')

function textDokumentu(druh: string, doc: LoroDoc): HolyObsah {
  if (druh === 'poznamka') return { text: textBlokov(blokyTela(doc)), polozky: [] }
  if (jeDokumentUloh(druh)) return { text: '', polozky: textyUloh(druh, doc) }
  return { text: '', polozky: polozkyDokumentu(doc).map((p) => ({ id: p.id, nazov: p.nazov, text: p.poznamka === undefined ? p.nazov : `${p.nazov}\n${p.poznamka}` })) }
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
  readonly #ulozene: UlozeneTexty
  #nacitanieUlozenych: Promise<void> | undefined
  /** Názov a začiatok textu z výťahu dokumentu; pri zmene dokumentu vznikne nový výťah. */
  readonly #hlavy = new WeakMap<object, { readonly nazov: HladanyText; readonly uryvok: HladanyText }>()

  constructor(
    readonly spravca: SpravcaDokumentov,
    readonly poznamka: (priestor: IdHex, id: Id) => Poznamka | undefined,
    /**
     * Je priestor dokumentu otvorený a jeho okruh vidím? V zariadení sú aj riadky, ktoré človek vidieť nemá: odložený
     * účet, opustená rodina, okruh dospelých po zmene roly.
     */
    readonly vidim: (r: RiadokDokumentu) => boolean,
  ) {
    this.#ulozene = new UlozeneTexty(spravca, vidim)
  }

  /** Raz po otvorení vezme texty, ktoré sa od minula nezmenili. Keď sa nedajú prečítať, postavia sa z dokumentov. */
  #nacitajUlozene(): Promise<void> {
    return (this.#nacitanieUlozenych ??= this.#ulozene
      .nacitaj((r, o) => {
        const k = `${r.priestor}|${r.dok}`
        if (this.#obsah.has(k)) return
        const obsah = doHladania(o)
        this.#obsah.set(k, { nacitanie: Promise.resolve(obsah), obsah })
      })
      .catch(() => {}))
  }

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
        z.neulozene = d.verzia()
        z.obsah = doHladania(textDokumentu(r.druh, d.doc))
        this.#skusUlozit(r, z)
        return z.obsah
      }),
    }
    this.#obsah.set(k, z)
    z.nacitanie.catch(() => {
      if (this.#obsah.get(k) === z) this.#obsah.delete(k)
    })
    return z.nacitanie
  }

  /** Text sa uloží, až keď všetko v ňom potvrdil server; dovtedy sa to skúša pri každej príprave. */
  #skusUlozit(r: RiadokDokumentu, z: Zaznam): void {
    if (z.obsah !== undefined && z.neulozene !== undefined && this.#ulozene.odloz(r, z.neulozene, naUlozenie(z.obsah))) delete z.neulozene
  }

  #hlava(h: Record<string, unknown>): { readonly nazov: HladanyText; readonly uryvok: HladanyText } {
    let v = this.#hlavy.get(h)
    if (v === undefined) this.#hlavy.set(h, (v = { nazov: hladany(text(h['nazov'])), uryvok: hladany(text(h['uryvok'])) }))
    return v
  }

  /** Dokumenty, v ktorých sa smie hľadať. */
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
          ? [najdi({ ...dokument, druh: 'poznamka' }, slova, hlava.nazov, obsah?.telo ?? hlava.uryvok)]
          : jeDokumentUloh(r.druh)
            ? (obsah?.polozky ?? [])
                .filter((p) => filter.od === undefined || p.upravene! >= filter.od)
                .map((p) => najdi({ priestor: r.priestor, upravene: p.upravene!, druh: druhUlohy(r.druh), id: p.id, nazov: p.nazov }, slova, p.obsah, PRAZDNY))
            : [
                chcem('zoznam') ? najdi({ ...dokument, druh: 'zoznam' }, slova, hlava.nazov, PRAZDNY) : undefined,
                ...(chcem('polozka') ? (obsah?.polozky ?? []) : []).map((p) => najdi({ ...zaklad, druh: 'polozka', id: p.id, rodic: r.dok, nazov: p.nazov.split('\n')[0]! }, slova, p.obsah, PRAZDNY)),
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
    let chybaju: { readonly r: RiadokDokumentu; readonly h: Record<string, unknown> }[] = []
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
      await this.#nacitajUlozene()
      over()
      chybaju = chybaju.filter(({ r, h }) => {
        const obsah = this.#hotovy(r)
        if (obsah !== undefined) posud(r, h, obsah)
        return obsah === undefined
      })
      ostava = chybaju.length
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
      void this.#ulozene.uloz(true)
    }
    return vysledky()
  }

  async priprav(pokracuj: () => Promise<boolean>): Promise<void> {
    // Uložené texty sú jedno čítanie; prvé povolenie platí aj na prvý dokument za ním.
    let mam = this.#nacitanieUlozenych === undefined && (await pokracuj())
    if (this.#nacitanieUlozenych === undefined && !mam) return
    const smiem = (): boolean | Promise<boolean> => (mam ? !(mam = false) : pokracuj())
    await this.#nacitajUlozene()
    // Aj holý tvar uložených textov sa pripraví vopred, po kúskoch, aby ním človek nič nezdržal.
    let pripravene = 0
    for (const { r } of [...this.#zive()]) {
      const uz = this.#obsah.get(`${r.priestor}|${r.dok}`)
      const obsah = uz?.obsah
      if (obsah !== undefined) {
        this.#skusUlozit(r, uz!)
        if (++pripravene % HOLYCH_NARAZ === 0 && !(await smiem())) return
        void obsah.telo.holy
        for (const p of obsah.polozky) void p.obsah.holy
        continue
      }
      if (uz !== undefined) continue
      if (!(await smiem())) return
      // Jeden nečitateľný dokument nesmie zastaviť ostatné; pri hľadaní sa skúsi znova.
      await this.#daj(r).catch(() => {})
      await this.#ulozene.uloz(false)
    }
    await this.#ulozene.uloz(true)
  }

  async podobnePoznamky(vzor: string, najviac: number): Promise<readonly Poznamka[]> {
    const chcem = new Set(slovaTextu(vzor).filter((s) => s.length > 2).map(koren))
    const skore: { readonly p: Poznamka; readonly s: number }[] = []
    for (const { r, h } of [...this.#zive()]) {
      if (r.druh !== 'poznamka') continue
      const ma = new Set(slovaTextu(`${text(h['nazov'])} ${(await this.#daj(r)).telo.text}`).map(koren))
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
