// SPDX-License-Identifier: MPL-2.0
//
// Upozornenia do zavretej aplikácie v telefóne s Androidom (0009 B3). Telefón má celý plán uložený u seba a zvoní podľa
// neho aj bez internetu a bez tohto jadra. Po každej zmene dostane nový celý plán; čo zatiaľ zaznelo alebo odložil, povie
// pri otvorení aplikácie. Windows používa to isté, len plán drží v pamäti a zvoní, kým aplikácia beží (0015).

import type {
  BudikTelefonu, BudikyTelefonu, Cas, Dorucenie, Dorucovanie, Id, IdClena, NastaveniaUctu, ObalUpozorneni, PlanTelefonu, Sledovane,
  StavDorucovania, StavTelefonu, TextUpozornenia, TextyUpozorneni, Upozornenie, Zaznelo, ZaznamyPlanu,
} from '../rozhranie'
import { datumVRoku } from '../dni/dni'
import { Hodnota } from '../sledovane'
import { Rad } from '../zamok'
import { DEN, naMiestny, pasmoZariadenia, zMiestneho } from './cas'
import { VYZVA } from './obsah'
import { casTerminu } from './opakovanie'
import { jePreMna, jeTiche, kamVedie, menoVyskytu, planUpozorneni, zrusiOdozva } from './plan'
import { koniecTichychHodin, oknaTicha } from './ticho'
import { ozvuSaPo } from './vyber'

/** Na koľko dní dopredu a koľko upozornení telefón dostane. Potom príde výzva „Otvor Poznámkovník“. */
const DOPREDU = 30 * DEN
const NAJVIAC = 150
/** Zmeny, ktoré prišli naraz, sa odovzdajú raz. */
const ODSTUP = 200
/** Dlhší názov by sa v upozornení aj tak neukázal celý. */
const [NADPIS, TEXT] = [120, 240]

export interface VstupTelefonu {
  readonly teraz: Cas
  readonly ja: IdClena
  readonly pasmo: string
  readonly nastavenia: Pick<NastaveniaUctu, 'tiche_hodiny' | 'skryt_text_upozorneni'>
  readonly zaznelo: ReadonlyMap<string, Zaznelo>
  /** Má byť v pláne aj súhrn zmeškaných, s časom „teraz“? */
  readonly zmeskane?: boolean
}

/** Čo odovzdať telefónu a ktoré veci sa ozvú, až keď sa plán predĺži. Čistá funkcia. */
export function planDoTelefonu(zaznamy: ZaznamyPlanu, v: VstupTelefonu, texty: TextyUpozorneni): { readonly plan: PlanTelefonu; readonly naplanovane: ReadonlySet<Id>; readonly neskor: ReadonlySet<Id> } {
  const { teraz, ja, pasmo, zaznelo, zmeskane = false } = v
  const { tiche_hodiny, skryt_text_upozorneni: skryty } = v.nastavenia
  const vsetky = planUpozorneni(teraz, zaznamy, { ja, pasmo, tiche_hodiny, zaznelo, dopredu: DOPREDU, lenBuduce: !zmeskane })
  const vybrane = vsetky.slice(0, NAJVIAC)
  const veci = (u: readonly Upozornenie[]): readonly Id[] => u.flatMap((x) => x.polozky.map((p) => p.zaznam.id))
  const neskor = new Set([...veci(vsetky.slice(NAJVIAC)), ...ozvuSaPo(zaznamy, ja, teraz + DOPREDU)])

  const budiky = vybrane.map((u): BudikTelefonu => {
    const suhrn = u.druh === 'zmeskane'
    const { nadpis, text } = suhrn ? textZmeskanych(u, texty, { pasmo, skryty }) : texty.upozornenie(u, { pasmo, skryty })
    const [p] = u.polozky
    const jedna = u.polozky.length === 1 && !suhrn
    return { kluc: u.kluc, kedy: u.kedy, nadpis: nadpis.slice(0, NADPIS), text: text.slice(0, TEXT), zaznam: cielTelefonu(u), kluce: u.kluce, rusi: zrusiOdozva(u), odlozit: jedna && p!.co === 'pripomienka', ...(jeTiche(u) ? { ticho: true } : {}) }
  })
  if (neskor.size > 0) {
    // Ráno posledného dňa, aby sa plán nemenil s každou minútou, ale raz za deň.
    const rano = zMiestneho(pasmo, naMiestny(pasmo, teraz + DOPREDU).den - 1, 10 * 60)
    const kedy = Math.min(vsetky[NAJVIAC]?.kedy ?? Infinity, koniecTichychHodin(rano, tiche_hodiny, pasmo) ?? rano)
    const { nadpis, text } = texty.vyzva
    budiky.push({ kluc: VYZVA, kedy, nadpis, text, zaznam: '', kluce: [VYZVA], rusi: [], odlozit: false })
  }
  const ticho = oknaTicha(tiche_hodiny, pasmo, teraz, DOPREDU / DEN + 1).filter((o) => o.do > teraz)
  const { kanal, odlozit, zmeskaneNadpis, zmeskaneText } = texty.telefon
  const plan = { zapnute: true, budiky, ticho, slova: { kanal, odlozit, zmeskane: texty.zmeskane, zmeskaneNadpis, zmeskaneText: skryty ? zmeskaneText : '' } }
  // O zmeškanej veci sa nesľubuje, že sa ozve.
  return { plan, naplanovane: new Set(veci(vybrane.filter((u) => u.druh !== 'zmeskane'))), neskor }
}

/** Rovnaké slová, aké si v telefóne skladá Android (Rozvrh.kt). */
function textZmeskanych(u: Upozornenie, texty: TextyUpozorneni, kde: Parameters<TextyUpozorneni['upozornenie']>[1]): TextUpozornenia {
  const { nadpis, text } = texty.upozornenie(u, kde)
  if (u.polozky.length === 1) return { nadpis: `${texty.zmeskane}: ${nadpis}`, text }
  return { nadpis: texty.telefon.zmeskaneNadpis, text: kde.skryty ? texty.telefon.zmeskaneText : text }
}

/** Telefón si pamätá jeden text: Id pripomienky, alebo celú cestu, keď upozornenie nie je pripomienka. */
function cielTelefonu(u: Upozornenie): string {
  const casti = kamVedie(u)
  return casti[0] === 'pripomienky' ? (casti[1] ?? '') : casti.join('/')
}

/** Ukázané upozornenie, ktoré už neplatí: vec je vybavená, odložená alebo zmazaná, a súhrn či výzvu nahradila otvorená aplikácia. */
export function neplati(kluc: string, { pripomienky, terminy, dni, platby, napady }: ZaznamyPlanu, ja: IdClena, teraz: Cas): boolean {
  const [id, vyskyt = ''] = kluc.split('|')
  const p = pripomienky.find((x) => x.id === id)
  if (p !== undefined) return !jePreMna(p, ja) || p.stav === 'hotova' || p.stav === 'zrusena' || (p.odlozene_do ?? 0) > teraz || (menoVyskytu(p.termin) !== vyskyt && casTerminu(p.termin) > teraz)
  const d = dni?.find((x) => x.id === id)
  if (d !== undefined) return datumVRoku(d.den, Number(vyskyt.slice(0, 4))) !== vyskyt
  const platba = platby?.find((x) => x.id === id)
  if (platba !== undefined) return vyskyt < platba.dalsia
  const n = napady?.find((x) => x.id === id)
  if (n !== undefined) return String(n.kedy) !== vyskyt
  const t = terminy.find((x) => x.id === id)
  return t === undefined || !jePreMna(t, ja) || t.hotovo_kedy !== undefined || t.do !== vyskyt
}

/** Upozornenie na viac vecí naraz alebo výzva; nepatrí k jednému záznamu. */
const jeSuhrn = (kluc: string): boolean => /^(zmeskane|ticho|vyzva)(\||$)/.test(kluc)

export interface OkolieTelefonu {
  readonly telefon: BudikyTelefonu
  /** Aj telefón chystá balíky pre ostatné moje zariadenia. */
  readonly server: Pick<Dorucovanie, 'pripoj'>
  readonly spolocne: boolean
  teraz(): Cas
  ja(): IdClena
  nastavenia(): NastaveniaUctu
  zaznelo(kluce: readonly string[], kedy: Cas): Promise<void>
  odozva(kluce: readonly string[], kedy: Cas): Promise<void>
  odloz(id: Id, dokedy: Cas): Promise<void>
  /** Vypol človek upozornenia v aplikácii? Platí pre toto zariadenie. */
  nacitajVypnute(): Promise<boolean>
  ulozVypnute(vypnute: boolean): Promise<void>
}

export class DorucovanieTelefonu implements Dorucovanie {
  readonly stav = new Hodnota<StavDorucovania>({ stav: 'vypnute', preco: 'nezapnute' }, false)
  readonly #vece = new Map<Id, Hodnota<Dorucenie | undefined>>()
  readonly #rad = new Rad()
  #obal: ObalUpozorneni | undefined
  #vstup: { readonly zaznamy: ZaznamyPlanu; readonly zaznelo: ReadonlyMap<string, Zaznelo> } | undefined
  #vypnute: Promise<boolean> | undefined
  /** Upozornenia, ktoré v telefóne visia. */
  #ukazane: readonly string[] = []
  #potvrdene = 0
  /** Posledný odovzdaný plán; ten istý sa druhý raz neposiela. */
  #odovzdane = ''
  #casovac: ReturnType<typeof setTimeout> | undefined
  #koniec = false

  constructor(readonly o: OkolieTelefonu) {}

  pripoj(obal: ObalUpozorneni): void {
    this.#obal = obal
    this.o.server.pripoj(obal)
    this.prehodnot()
  }

  zmenaZaznamov(zaznamy: ZaznamyPlanu, zaznelo: ReadonlyMap<string, Zaznelo>): void {
    this.#vstup = { zaznamy, zaznelo }
    this.prehodnot()
  }

  prehodnot(): void {
    clearTimeout(this.#casovac)
    if (!this.#koniec) this.#casovac = setTimeout(() => void this.#hned().catch(() => {}), ODSTUP)
  }

  #hned(): Promise<void> {
    clearTimeout(this.#casovac)
    return this.#rad.spusti(() => this.#odovzdaj())
  }

  /** Človek odchádza z aplikácie; od tejto chvíle upozorňuje telefón, a to podľa posledného plánu. */
  predPozadim(): Promise<void> {
    return this.#hned().catch(() => {})
  }

  zatvor(): void {
    this.#koniec = true
    clearTimeout(this.#casovac)
  }

  /** Účet z tohto zariadenia odchádza: plán aj ukázané upozornenia z telefónu zmiznú. */
  async odhlas(): Promise<void> {
    this.zatvor()
    await this.#rad.spusti(() => this.o.telefon.zmaz()).catch(() => {})
  }

  async zapni(): Promise<StavDorucovania> {
    if ((await this.o.telefon.stav()).povolenie === 'mozno') await this.o.telefon.opytajSa()
    await this.#prepni(false)
    return this.stav.nahliadni()
  }
  vypni(): Promise<void> {
    return this.#prepni(true)
  }
  async #prepni(vypnute: boolean): Promise<void> {
    await this.o.ulozVypnute(vypnute)
    this.#vypnute = Promise.resolve(vypnute)
    await this.#hned()
  }

  /** Čo zaznelo alebo odložil človek bez aplikácie; pýta sa telefónu, `co` nepotrebuje. */
  async ukazane(): Promise<void> {
    await this.#rad.spusti(async () => {
      const { udalosti, ukazane } = await this.o.telefon.zaznelo().catch((e: unknown) => {
        // Telefón svoj plán nevie prečítať. Dostane ho znova celý, aj keď sa nezmenil, a udalosti bude číslovať od začiatku.
        this.#odovzdane = ''
        this.#potvrdene = 0
        this.prehodnot()
        throw e
      })
      this.#ukazane = ukazane
      for (const u of udalosti) {
        if (u.cislo <= this.#potvrdene) continue
        const kluce = u.kluce.filter((k) => k !== VYZVA)
        await (u.druh === 'zaznelo' ? this.o.zaznelo(kluce, u.kedy) : this.o.odozva(kluce, u.kedy))
        // Vec medzitým mohol niekto vybaviť alebo zmazať; vtedy odložiť niet čo.
        if (u.druh === 'odlozene' && u.dokedy > this.o.teraz()) await this.o.odloz(u.zaznam, u.dokedy).catch(() => {})
        this.#potvrdene = u.cislo
      }
    })
    this.prehodnot()
  }

  pre(id: Id): Sledovane<Dorucenie | undefined> {
    let v = this.#vece.get(id)
    if (v === undefined) {
      this.#vece.set(id, (v = new Hodnota<Dorucenie | undefined>(undefined, false)))
      this.prehodnot()
    }
    return v
  }

  async #odovzdaj(): Promise<void> {
    if (this.#koniec || this.#obal === undefined || this.#vstup === undefined) return
    const { zaznamy, zaznelo } = this.#vstup
    const [telefon, vypnute, texty] = await Promise.all([this.o.telefon.stav(), (this.#vypnute ??= this.o.nacitajVypnute()), this.#obal.texty(this.#obal.jazyk())])
    const stav = zistiStav(telefon, vypnute, this.o.spolocne)
    const [teraz, ja] = [this.o.teraz(), this.o.ja()]
    const zmeskane = this.o.telefon.zmeskane?.() ?? false
    const { plan, naplanovane, neskor } = planDoTelefonu(zaznamy, { teraz, ja, pasmo: pasmoZariadenia(), nastavenia: this.o.nastavenia(), zaznelo, zmeskane }, texty)
    // Aj telefón, ktorý má aplikáciu na pozadí obmedzenú, plán dostane; budík možno pustí, len to nesľubujeme.
    const smie = stav.stav === 'zapnute' || stav.preco === 'telefon_obmedzene'
    const poslat = smie ? plan : { ...plan, zapnute: false, budiky: [] }
    // Súhrn nahradí až otvorené okno; kým ho nikto nevidí, má ostať.
    const zhasni = this.#ukazane.filter((k) => !(zmeskane && jeSuhrn(k)) && neplati(k, zaznamy, ja, teraz))
    const odovzdane = JSON.stringify([poslat, zhasni, this.#potvrdene])
    if (odovzdane !== this.#odovzdane) {
      await this.o.telefon.naplanuj(poslat, this.#potvrdene, zhasni)
      this.#odovzdane = odovzdane
      this.#ukazane = this.#ukazane.filter((k) => !zhasni.includes(k))
    }
    nastavZmenene(this.stav, stav)
    for (const [id, h] of this.#vece) {
      const dorucenie: Dorucenie | undefined = !naplanovane.has(id) && !neskor.has(id) ? undefined : stav.stav === 'vypnute' ? { stav: 'len_otvorena', preco: stav.preco } : naplanovane.has(id) ? { stav: 'v_telefone', presne: telefon.presne } : { stav: 'neskor' }
      nastavZmenene(h, dorucenie)
    }
  }
}

function zistiStav({ povolenie, obmedzene }: StavTelefonu, vypnute: boolean, spolocne: boolean): StavDorucovania {
  if (spolocne) return { stav: 'vypnute', preco: 'spolocne' }
  if (vypnute || povolenie === 'mozno') return { stav: 'vypnute', preco: 'nezapnute' }
  if (povolenie === 'odmietnute') return { stav: 'vypnute', preco: 'telefon_odmietnute' }
  return obmedzene ? { stav: 'vypnute', preco: 'telefon_obmedzene' } : { stav: 'zapnute' }
}

function nastavZmenene<T>(h: Hodnota<T>, nove: T): void {
  if (!h.nacitane() || JSON.stringify(nove) !== JSON.stringify(h.nahliadni())) h.nastav(nove)
}
