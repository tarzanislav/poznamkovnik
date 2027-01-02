// SPDX-License-Identifier: MPL-2.0
// Zákazník pri pulte: čo je ešte na páse, čo má pokladník v ruke alebo na váhe a čo už je v taške. Pult nič nepočíta a neradí;
// len púšťa veci cez čítačku a počúva, čo pokladnica prijala.
import { type Hotovost, hodnotaHotovosti, type PlatbaZakaznika, type Povel, type Rec, type VecNaPase, type Zakaznik } from '@poznamkovnik/predajna'
import type { Stanica } from './stanica.svelte'
import { ptxt } from './texty.svelte'

export type Kde = 'pas' | 'ruka' | 'vaha' | 'taska' | 'bokom'
export interface Vec extends VecNaPase {
  readonly cislo: number
  kde: Kde
  /** Koľko kusov ešte čaká na páse; pri váženom tovare 1. */
  ostava: number
}

export class Pult {
  veci = $state<Vec[]>([])
  /** Ktorú platbu zákazník práve podáva. */
  #platba = $state(0)
  preukaz = $state(false)
  /** Zákazník si odišiel po niečo, čo zabudol; vráti sa, keď pokladník nákup odloží. */
  odisiel = $state(false)
  #odlozil = $state(false)
  /** Ktorý riadok dokladu patrí ktorej veci, aby sa po storne vrátila tá pravá. */
  #riadky = new Map<number, number>()
  #stornovane = 0

  constructor(
    readonly z: Zakaznik,
    private readonly s: Stanica,
  ) {
    this.veci = z.pas.map((v, cislo) => ({ ...v, cislo, kde: 'pas', ostava: v.ako === 'etiketa' || v.ako === 'vazit' ? 1 : v.mnozstvo }))
  }

  vRuke = $derived(this.veci.find((v) => v.kde === 'ruka' || v.kde === 'vaha'))
  /** Všetko z pásu je vybavené. */
  prazdny = $derived(this.veci.every((v) => v.kde === 'taska' || v.kde === 'bokom'))
  /** Čo zákazník práve povedal; posledné platí. */
  povie = $derived.by((): Rec | undefined => {
    const veta = (kedy: Zakaznik['povie'][number]['kedy']): Rec | undefined => this.z.povie.findLast((x) => x.kedy === kedy && x.co !== 'karta_nejde')?.co
    const { stav, nakup } = this.s.p
    if (stav === 'vek' && this.preukaz) return veta('vek') ?? 'dobry_den'
    if (stav === 'vydavok' || stav === 'hotovo') return undefined
    if (stav === 'medzisucet') return nakup.zamietnute > 0 && nakup.platby.length === 0 ? 'karta_nejde' : (veta('platba') ?? 'dobry_den')
    if (this.rozmyslel) return 'toto_nechcem'
    if (this.cakaOdlozenie) return 'este_nieco_mi_chyba'
    return veta('prichod') ?? 'dobry_den'
  })
  /** Vec, ktorú zákazník nakoniec nechce a na doklade ešte je. */
  rozmyslel = $derived(this.veci.find((v) => v.rozmysli && v.kde === 'taska' && this.s.p.nakup.polozky.some((x) => x.tovar === v.tovar && !x.storno)))
  cakaOdlozenie = $derived.by(() => this.z.odlozi && !this.#odlozil && this.prazdny && this.s.p.stav === 'nakup')

  /** Ďalšia platba, ktorú zákazník podá. */
  podava = $derived.by((): PlatbaZakaznika | undefined => this.z.platby[this.#platba])
  podaneBankovky = $derived<Hotovost | undefined>(this.podava?.sposob === 'hotovost' ? this.podava.podane : undefined)

  /** Ťuknutie na vec na páse: pokladník ju vezme a skúsi nasnímať. */
  vezmi(v: Vec): void {
    const { s } = this
    if (s.p.stav !== 'nakup') return s.ohlas(s.p.stav === 'vek' ? 'najprv_vek' : 'po_medzisucte')
    if (this.vRuke && this.vRuke.cislo !== v.cislo) this.#poloz(this.vRuke)
    const ja = this.veci[v.cislo]!
    if (v.ako === 'vazit') {
      ja.kde = 'vaha'
      s.vaha = v.mnozstvo
      return
    }
    ja.kde = 'ruka'
    if (v.ako === 'necitatelny') return s.ohlasVetu(ptxt().pult.necitatelny)
    if (v.ako === 'vyber' || v.kod === null) return
    s.kod(v.kod)
  }
  /** Vec, ktorá sa nepredá alebo ju zákazník nechce, ide nabok. */
  odloz(v: Vec): void {
    this.veci[v.cislo]!.kde = 'bokom'
    if (v.ako === 'vazit') this.s.vaha = 0
  }
  #poloz(v: Vec): void {
    this.veci[v.cislo]!.kde = 'pas'
    if (v.ako === 'vazit') this.s.vaha = 0
  }

  /** Pokladnica prijala povel; podľa neho sa pohne aj pult. */
  prijate(povel: Povel): void {
    const v = this.vRuke
    this.#poStorne()
    if (povel.co === 'odloz') {
      this.#odlozil = true
      this.odisiel = true
    } else if (povel.co === 'vyvolaj') this.odisiel = false
    else if (povel.co === 'storno_nakupu') {
      for (const x of this.veci) Object.assign(x, { kde: 'pas', ostava: x.ako === 'etiketa' || x.ako === 'vazit' ? 1 : x.mnozstvo })
      this.#riadky.clear()
      this.#stornovane = 0
    }
    else if (povel.co === 'vek') {
      this.preukaz = false
      if (v) this.#posun(v, povel.ano ? 'taska' : 'bokom', this.#kusov)
    } else if (v && (povel.co === 'kod' || povel.co === 'tovar' || povel.co === 'plu')) {
      const ks = 'ks' in povel ? povel.ks : 'mnozstvo' in povel && v.ako !== 'vazit' ? povel.mnozstvo : 1
      // Tovar od určitého veku čaká v ruke, kým sa nerozhodne.
      if (this.s.p.stav === 'vek') this.#kusov = ks ?? 1
      else this.#posun(v, 'taska', ks ?? 1)
    } else if (povel.co === 'hotovost' || povel.co === 'karta' || povel.co === 'qr' || povel.co === 'poukaz') this.#platba++
    else if (povel.co === 'zrus_platby') this.#platba = 0
  }
  #kusov = 1
  #posun(v: Vec, kam: Kde, ks: number): void {
    const ja = this.veci[v.cislo]!
    const riadok = this.s.p.nakup.polozky.at(-1)?.riadok
    if (kam === 'taska' && riadok !== undefined) this.#riadky.set(riadok, v.cislo)
    ja.ostava = Math.max(0, ja.ostava - ks)
    // Ďalší kus toho istého ostáva na páse, kým sa nenasníma aj on.
    ja.kde = ja.ostava === 0 || kam === 'bokom' ? kam : 'pas'
  }

  /** Stornovaná vec sa vráti na pás; tá, ktorú zákazník nechce, ide nabok. */
  #poStorne(): void {
    const { polozky } = this.s.p.nakup
    const storno = polozky.filter((x) => x.storno)
    for (const x of storno.slice(this.#stornovane)) {
      const cislo = this.#riadky.get(x.riadok) ?? this.veci.findLast((y) => y.kde === 'taska' && y.tovar === x.tovar)?.cislo
      if (cislo === undefined) continue
      const ja = this.veci[cislo]!
      ja.ostava += x.vaha ? 1 : x.mnozstvo
      ja.kde = ja.rozmysli ? 'bokom' : 'pas'
    }
    this.#stornovane = storno.length
  }

  /** Suma, ktorú pokladník napísal, musí sedieť s tým, čo na pulte naozaj leží. */
  sediPodane = (centy: number): boolean => this.podaneBankovky !== undefined && hodnotaHotovosti(this.podaneBankovky) === centy
}
