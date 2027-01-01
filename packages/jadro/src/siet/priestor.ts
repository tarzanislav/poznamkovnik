// SPDX-License-Identifier: MPL-2.0
//
// Synchronizácia jedného priestoru (0002 §4, §5, §11; 0003 §7).
//
// Správy servera sa spracúvajú po jednej v poradí, v akom prišli. Po každej z nich `#krok()`
// zistí zo stavu, čo treba urobiť ďalej; žiadny iný plán ani fronta neexistujú. Preto po páde,
// výpadku alebo zdvojenej správe stačí začať odznova.

import {
  type Bajty,
  type Caka,
  CASY,
  type CisloOkruhu,
  dekodujZaznam,
  dlzkaVSprave,
  type HlavickaObalky,
  type IdHex,
  type KodChybyServera,
  LIMITY,
  naHex,
  NULOVA_HLAVA,
  type Ochrana,
  type PredzvestServera,
  type SpravaBudiky,
  type SpravaKlienta,
  type SpravaServera,
  type SpravyServera,
  type TypSpravyKlienta,
  textAhoj,
  textZaloz,
  VERZIA_OCHRANY2,
  VERZIA_PROTOKOLU,
  type VysledokObalky,
} from '@poznamkovnik/protokol'
import { Chyba } from '../chyby'
import { jeFotka, velkostFotky, volneNaServeri } from '../dokumenty/fotky'
import { platneZmazania, zmazaneOd } from '../dokumenty/projekcie'
import type { SpravcaDokumentov } from '../dokumenty/spravca'
import { nahrobokNesedi } from '../dokumenty/spravca'
import { exportPoCastiach, pokryva, type RozsahZmeny, rozsahZmeny, zBajtov } from '../dokumenty/verzie'
import type { SpravaZvonceka } from '../pripomienky/zvoncek-servera'
import type { KlucOkruhu } from '../sifrovanie/balik'
import type { Podpisany } from '../sifrovanie/karta'
import type { KluceUctu, KluceZariadenia } from '../sifrovanie/kluce'
import { kodujNahrobok, NAJDLHSI_TEXT, zabal } from '../sifrovanie/obalky'
import { nahodne, podpis, sha256 } from '../sifrovanie/primitiva'
import { overZablokovanie, overZmazaniePriestoru } from '../sifrovanie/vyroky'
import type { Ochrana2 } from '../ucet/ochrana'
import type { PrijateZaznamy, StavRodiny } from '../ucet/stav-rodiny'
import type { RiadokDokumentu, RiadokPriestoru } from '../ulozisko/databaza'
import { Rad } from '../zamok'
import { BEZNE_PO, KOD, type Neodoslane, Ohlasovanie, VELKA_DAVKA } from './ohlasovanie'
import { Planovac, type Trieda } from './planovac'
import { novyNahrobok, type Prijimac } from './prijimac'
import type { OtvorSoket } from './soket'
import { BAJTOV_ZA_MS, Spojenie, VACSIA_DAVKA } from './spojenie'

export type StavPriestoru = 'offline' | 'synchronizuje' | 'synchronizovane' | 'pozastavene' | 'stara_verzia' | 'chyba'

export interface OkolieSynchronizacie {
  readonly server: string
  readonly aplikacia: string
  readonly otvorSoket: OtvorSoket
  readonly spravca: SpravcaDokumentov
  readonly ucet: KluceUctu
  readonly zariadenie: KluceZariadenia
  readonly karta: Bajty
  readonly osvedcenie: Bajty
  readonly ochrana2: Ochrana2
  /** Ochrana môjho účtu: podľa nej, nie podľa priestoru, sa posudzujú výroky o mojich zariadeniach (0026 §4.1). */
  ochranaUctu(): Ochrana
  /** Server potvrdil, že môj súkromný priestor má ochranu 2. */
  zmenaOchrany(): void
  teraz(): number
  /** Smie sa otvoriť ďalšie spojenie? Vráti čas, odkedy áno (0002 §9). */
  smieSpojenie(): number | undefined
  /** Server na spojení odpovedal, do stropu sa počíta. Pokus zo slabého signálu, ktorý nedošiel, nie. */
  spojenieDoslo(): void
  /** `false`: prehliadač hlási, že zariadenie sieť nemá. */
  jeSiet(): boolean
  /** Denný limit služby: žiadny priestor sa do `cas` nepripája, ani po reštarte (0002 §5). */
  odlozSpojenia(cas: number): void
  zmenaStavu(): void
  /** Koľko dokumentov okruhu má zmeny, ktoré sa v zariadení nepodarilo uložiť. */
  neulozenych(okruh: CisloOkruhu): number
  /** Upozornenia, ktoré má server doručiť mojim zariadeniam (0009), a prečo ich zmenu neprijal. */
  /** Zvonček nákupu (0019) a pridelených pripomienok (0022); len v rodine. */
  zvoncekMam(druh: DruhZvonceka, m: SpravyServera['zvoncek_mam']): void
  chybaZvonceka(druh: DruhZvonceka, kod: KodChybyServera, skusPo: number | undefined): void
  budikyMam(m: SpravyServera['budiky_mam']): void
  chybaBudikov(kod: KodChybyServera, skusPo: number | undefined): void
  /** Čo server hovorí o neodoslaných zmenách iných zariadení (0008); časy sú v hodinách tohto zariadenia. */
  predzvesti(p: readonly PredzvestServera[]): void
  podozrenie(dovod: string): void
  /** Kľúče rodiny sa zmenili a treba ich trvalo uložiť do kľúčenky. */
  ulozKluce(r: StavRodiny): Promise<void>
  /** Reťaz sa predĺžila. */
  zmenaClenstva(r: StavRodiny, nove: PrijateZaznamy['nove']): void
  /** Server ohlásil zariadenia môjho účtu. */
  zariadenia(z: SpravyServera['vitaj']['zariadenia']): void
  noveZariadenie(id: IdHex): void
  /** Overený výrok: toto zariadenie je zablokované. */
  zablokovane(): Promise<void>
  /** Overený výrok: priestor zmazal jeho vlastník. */
  priestorZmazany(): void
}

type DruhZvonceka = 'nakup' | 'pripomienky'
/** Ktorému zvončeku patrí odpoveď servera na správu. */
const ZVONCEKY: Partial<Record<TypSpravyKlienta, DruhZvonceka>> = {
  zvoncek: 'nakup', zazvon: 'nakup', videne: 'nakup', zvoncek_pripomienky: 'pripomienky', pridelene: 'pripomienky', pridelene_videne: 'pripomienky',
}

/** Pokusy o spojenie po neúspechu (0002 §5). */
const ODSTUPY = [1, 2, 5, 15, 30, 60, 120, 300, 900].map((s) => s * 1000)
/** Kým sa človek na aplikáciu pozerá a niečo čaká, pokusy bez odpovede servera nie sú od seba ďalej. */
const NAJVIAC_KED_CAKA = 30_000
/** Najpomalšia sieť, s ktorou sa počíta: 250 bajtov za sekundu. */
const NAJPOMALSIA = 0.25
/** Po takom čase sa predpokladá, že je človek inde a sieť iná. */
const POMALE_NAJVIAC = 10 * 60_000
/** Dávka, ktorá trvá dlhšie a nesie menej než 20 kB za sekundu, znamená pomalú sieť. */
const POMALA_ODPOVED = 2000
const NAJMENSI_ODSTUP_RUCNE = 10_000
/** Fotka, ktorá na pomalej sieti neprešla, to skúsi znova najskôr po tomto čase; text a nákupy idú medzitým bez nej. */
const FOTKA_ZNOVA_PO = 15 * 60_000
/** Najviac toľko čaká úkon, ktorý potrebuje server, na spojenie. */
const CAKAJ_NA_SPOJENIE = 8000
/** Najskôr po akom čase sa server znova opýta, či už dokument z koša zmazal natrvalo. */
const OVER_ZMAZANIE_PO = 86_400_000
/** Ako často sa na tichom otvorenom spojení overí, či sa cestou nestratilo posledné oznámenie. */
const OVER_RAD_PO = 900_000
/**
 * Kedy sa člen bez kľúča znova opýta servera. Hneď, ako kľúč príde, to server ohlási; toto je poistka,
 * preto odstup rastie a server zbytočne nebudí.
 */
const PRIPOMEN_KLUC = [1, 2, 5, 15, 60].map((min) => min * 60_000)

interface PolozkaOdoslania {
  readonly dok: IdHex
  readonly rozsah?: RozsahZmeny
  readonly nahrobok?: 3 | 4
  /** Čas zmazania v náhrobku druhu 3. */
  readonly zmazane?: number
  readonly bajty: Bajty
}

interface VLete {
  readonly cislo: number
  readonly okruh: CisloOkruhu
  readonly polozky: readonly PolozkaOdoslania[]
  /** Server má nechať predzvesť okruhu: ďalšie zmeny ešte čakajú. */
  readonly zostava: boolean
  readonly odoslana: number
}

interface CakajuciZaznam {
  readonly n: number
  readonly zaznam: Bajty
  readonly splnene: (v: 'prijaty' | 'iny') => void
  readonly zlyhalo: (e: unknown) => void
}

export class SynchronizaciaPriestoru {
  readonly #rad = new Rad()
  #spojenie: Spojenie | undefined
  #zapnuta = false
  #casovac: ReturnType<typeof setTimeout> | undefined
  #pokus = 0
  #poslednyPokus = 0
  #nepripajatDo = 0
  #stav: StavPriestoru = 'offline'
  #naposledy: number | undefined
  /** Dôvod, prečo sa do konca tohto spojenia nič neposiela. */
  #chyba = false
  #plne = false

  // ── Stav aktuálneho spojenia ──
  /** Čím som sa na ňom preukázal. */
  #protokol: Ochrana = 1
  #skusenaVyzva = false
  #vitaj = false
  #posunHodin = 0
  #serverN: number | null = null
  readonly #serverEpocha = new Map<CisloOkruhu, number | null>()
  readonly #docitane = new Set<CisloOkruhu>()
  /** Odoslané `daj` bez odpovede a hodnota `#otazka`, pri ktorej odišlo. */
  readonly #dajVLete = new Map<CisloOkruhu, number>()
  #dajOdoslane = 0
  readonly #kluceVLete = new Set<CisloOkruhu>()
  readonly #kluceZiadane = new Map<CisloOkruhu, { readonly pokus: number; readonly dalsia: number }>()
  #clenstvoVLete = false
  #riadenieVLete: { readonly okruh: CisloOkruhu; readonly epocha?: number } | undefined
  #trebaOdovzdat: { readonly clen: IdHex; readonly okruh: CisloOkruhu }[] = []
  #vLete: VLete | undefined
  #cislo = 0
  #posielatOd = 0
  /** Odkedy (čas servera) smie hlavný účet znova spravovať rodinu; server jeho správu odmietol. */
  #riadenieOd = 0
  /** Dokumenty, ktoré sa na tomto spojení zatiaľ neposielajú; ostatné idú ďalej. */
  readonly #blokovane = new Set<IdHex>()
  /** Z nich tie, ktoré server odmieta a dôkaz o tom nedal: nie je všetko odoslané a človek to má vedieť. */
  readonly #odmietnute = new Set<IdHex>()
  readonly #hlasenaEpocha = new Set<CisloOkruhu>()
  readonly #hovoriZmazane = new Set<IdHex>()
  /** Dokumenty, ktorým lehota v koši uplynula: opakovaný náhrobok zistí, či ich server zmazal natrvalo. */
  readonly #overitZmazanie = new Set<IdHex>()
  readonly #overeneZmazanie = new Map<IdHex, number>()

  /** Čo tu nie je, ide hneď. */
  readonly #planovac: Planovac
  readonly #ohlasovanie = new Ohlasovanie()
  /** Účet má aj iné zariadenie, ktorému sa oplatí niečo hovoriť. */
  #mojeIne = false
  /** Dávky idú celé sekundy: posielajú a pýtajú sa po menších a ostatní sa o zmenách dozvedia skôr než obsah. */
  #pomale = false
  /**
   * S akou rýchlosťou (bajty za ms) sa počíta pri čakaní na dávku. Klesá, len keď sa naozaj niečo prenášalo a ani
   * menšia dávka nestihla prejsť; pri mŕtvom spojení nie, lebo to treba spoznať rýchlo.
   */
  #rychlost = BAJTOV_ZA_MS
  #rychlych = 0
  #pomaleOd = 0
  /** Koľko obálok okruhu server má; odpoveď na `daj` môže byť veľká, len keď ich je viac než mám. */
  readonly #naServeri = new Map<CisloOkruhu, number>()
  /** Fotky, na ktoré na serveri nie je miesto; ostávajú v zariadení. */
  readonly #bezMiesta = new Set<IdHex>()
  /** Dokedy sa fotky neposielajú, lebo posledná na pomalej sieti neprešla. */
  #fotkyOd = 0
  /** Dokument sa do dávky nezmestil celý. */
  #neuplna = false
  #zaznam: CakajuciZaznam | undefined
  #vyrok: { readonly typ: 'zablokuj' | 'zmaz_priestor' | 'povys'; readonly vyrok: Bajty; readonly splnene: () => void; readonly zlyhalo: (e: unknown) => void; poslany: boolean } | undefined
  readonly #cakajuNaPokoj = new Set<() => void>()

  constructor(
    readonly o: OkolieSynchronizacie,
    readonly riadok: RiadokPriestoru,
    readonly prijimac: Prijimac,
    readonly rodina: StavRodiny | undefined,
  ) {
    this.#planovac = new Planovac(riadok.druh)
  }

  get id(): IdHex {
    return this.riadok.priestor
  }
  /** Najvyššia ochrana, o ktorej mám istotu; nižšiu už neprijmem. */
  get ochrana(): Ochrana {
    // Rodina si ju pamätá aj mimo reťaze: tá sa po poškodení číta znova od začiatku.
    return this.riadok.ochrana ?? this.rodina?.retaz.stav.ochrana ?? 1
  }
  get stav(): StavPriestoru {
    return this.#stav
  }
  get naposledy(): number | undefined {
    return this.#naposledy
  }
  get plne(): boolean {
    return this.#plne
  }
  bezMiesta(dok: IdHex): boolean {
    return this.#bezMiesta.has(dok)
  }
  get pripojena(): boolean {
    return this.#vitaj
  }
  /** O koľko ms sú hodiny servera pred hodinami zariadenia. */
  get posunHodin(): number {
    return this.#posunHodin
  }
  /** Zmena zoznamu upozornení (0009). Odosielanie zmien na ňu nečaká; keď sa stratí, zistí sa to po ďalšom spojení. */
  posliBudiky(s: SpravaBudiky): boolean {
    if (!this.#vitaj || this.#spojenie === undefined) return false
    this.#spojenie.posli({ typ: 'budiky', ...s }, false)
    return true
  }
  /** Správa zvončeka (0019, 0022); ani na ňu odosielanie zmien nečaká. */
  posliZvoncek(s: SpravaZvonceka): boolean {
    if (!this.#vitaj || this.#spojenie === undefined) return false
    this.#spojenie.posli(s, false)
    return true
  }
  /** Pripojenie je, ale dávky idú celé sekundy. */
  get pomala(): boolean {
    return this.#vitaj && this.#pomale
  }

  /** Priestor sa už nikdy synchronizovať nebude: vlastník ho zmazal, alebo v rodine podľa reťaze nie som. */
  get ukoncena(): boolean {
    if (this.riadok.zmazany !== undefined) return true
    const r = this.rodina
    return r !== undefined && r.uplna && r.retaz.n >= 0 && r.mojaRola() === undefined
  }

  /** Niektorému okruhu, na ktorý mám právo, chýba platný kľúč. */
  get cakaNaKluc(): boolean {
    return this.#mojeOkruhy().some((o) => !['v_poriadku', 'vymenim'].includes(this.#stavKluca(o))) || this.prijimac.odlozenych('kluc') > 0
  }

  // ───────── Zapnutie, vypnutie, plánovanie ─────────

  zapni(): void {
    if (this.#zapnuta || this.riadok.zmazany !== undefined) return
    this.#zapnuta = true
    this.#pripoj()
  }

  async vypni(): Promise<void> {
    this.#zapnuta = false
    clearTimeout(this.#casovac)
    this.#spojenie?.zavri()
    this.#zrusCakajuce(new Chyba('zrusene'))
    await this.#rad.pokoj()
    await this.prijimac.rad.pokoj()
  }

  /** Používateľ alebo systém chce synchronizovať hneď (návrat do popredia, udalosť `online`). */
  teraz(): void {
    this.#planovac.uvolni()
    this.#viditelna = true
    const spala = this.#spi
    this.#spi = false
    if (this.#spojenie !== undefined) {
      // Po prebudení telefónu môže byť spojenie mŕtve bez toho, aby to niekto oznámil. Otázka na nové
      // zmeny to do 10 s ukáže a zároveň doplní oznámenie, ktoré sa cestou stratilo.
      if (this.#vitaj && this.o.teraz() - this.#overene >= NAJMENSI_ODSTUP_RUCNE) this.#overRad()
      this.#naplanujKrok()
      return
    }
    if (!this.#zapnuta) return
    this.#pokus = 0
    // Spojenie zavrel odchod do pozadia, nie porucha; po návrate sa nečaká.
    if (spala) return this.#pripoj()
    // Žiadosť sa nestratí: keď je od posledného pokusu primálo času, spojenie sa otvorí hneď, ako ubehne.
    const skor = this.#poslednyPokus + NAJMENSI_ODSTUP_RUCNE - this.o.teraz()
    if (skor <= 0) this.#pripoj()
    else if (this.#dalsiPokus === undefined || this.#dalsiPokus > this.o.teraz() + skor) this.#pripojO(skor)
  }

  readonly #cakajuNaSpojenie = new Set<() => void>()

  /**
   * Úkon, na ktorý človek čaká a ktorý potrebuje server (pridanie člena, zmena roly, zmazanie), si spojenie
   * vyžiada: zobudí ho po odchode do pozadia, zruší čakanie na ďalší pokus a počká na prihlásenie a na
   * najnovšie záznamy členstva, lebo od nich závisí, čo sa smie. Keď zariadenie nemá sieť, skončí chybou
   * `offline` hneď, inak najneskôr po `CAKAJ_NA_SPOJENIE`.
   * Po čakaní treba znova overiť všetko, od čoho úkon závisí; medzitým sa to mohlo zmeniť.
   */
  async spojenie(): Promise<void> {
    if (!this.o.jeSiet() || !this.#zapnuta) throw new Chyba('offline')
    if (this.#spojenie !== undefined && this.#vitaj && this.#retazMam()) return
    this.#spi = false
    this.#viditelna = true
    this.#pokus = 0
    this.#pripoj()
    await new Promise<void>((splnene, zlyhalo) => {
      const hotovo = (): void => {
        clearTimeout(casovac)
        this.#cakajuNaSpojenie.delete(hotovo)
        splnene()
      }
      const casovac = setTimeout(() => {
        this.#cakajuNaSpojenie.delete(hotovo)
        zlyhalo(new Chyba('offline'))
      }, CAKAJ_NA_SPOJENIE)
      this.#cakajuNaSpojenie.add(hotovo)
    })
  }

  /** Poznám celú reťaz členstva, ktorú má server? */
  #retazMam(): boolean {
    return this.rodina === undefined || this.#chyba || (this.#serverN ?? -1) <= this.rodina.retaz.n
  }

  /** Pozerá sa človek na aplikáciu? */
  #viditelna = true
  /** Aplikácia je v pozadí a spojenie je zámerne zavreté. */
  #spi = false

  odisielDoPozadia(): void {
    this.#viditelna = false
  }

  /**
   * Zavrie spojenie, kým sa človek nevráti (`teraz`) alebo kým nepribudne zmena. Prítomnosť na serveri potom
   * znamená, že sa niekto naozaj pozerá, a po návrate sa nečaká na odpoveď mŕtveho spojenia.
   */
  uspi(): void {
    if (this.#spi) return
    this.#spi = true
    clearTimeout(this.#casovac)
    this.#dalsiPokus = undefined
    this.#spojenie?.zavri()
  }

  /** Kedy bol rad naposledy overene celý prečítaný; `aktualne`: platí to aj teraz. */
  get cerstvost(): { readonly aktualne: boolean; readonly k: number | undefined } {
    const aktualne = this.#vitaj && !this.#citanieCaka() && this.#mojeOkruhy().every((o) => this.#docitane.has(o))
    return { aktualne, k: aktualne ? this.o.teraz() : this.riadok.docitaneK }
  }

  /** Zapíše čas do riadku priestoru, aby sa po štarte bez signálu dalo povedať, z kedy zoznam je. */
  async #zapisCerstvost(hned: boolean): Promise<void> {
    const cas = this.o.teraz()
    if (!hned && cas - (this.riadok.docitaneK ?? 0) < 60_000) return
    this.riadok.docitaneK = cas
    await this.#ulozRiadok().catch(() => {})
  }

  /** Okruhy, ktoré sa od spustenia už raz čítali od začiatku; čo server neposlal vtedy, nepošle ani druhý raz. */
  readonly #citaneZnova = new Map<CisloOkruhu, 'zacina' | 'cita' | 'precitane'>()
  /** V zariadení chýba obsah dokumentu, ktorý tu už bol; server ho pošle znova. Bez spojenia sa počká. */
  precitajZnova(okruh: CisloOkruhu): void {
    if (this.#citaneZnova.has(okruh)) return
    this.#citaneZnova.set(okruh, 'zacina')
    const zacni = (): void => {
      this.#docitane.delete(okruh)
      this.#prepocitajStav()
      this.#naplanujKrok()
    }
    zacni()
    this.prijimac.odZaciatku(okruh).then(
      () => {
        this.#citaneZnova.set(okruh, 'cita')
        zacni()
      },
      () => this.#citaneZnova.delete(okruh),
    )
  }
  /** Rad okruhu sa po strate obsahu prečítal znova celý; čo v ňom nebolo, server nemá. */
  precitaneZnova(okruh: CisloOkruhu): boolean {
    return this.#citaneZnova.get(okruh) === 'precitane'
  }

  /** Kedy sa na otvorenom spojení naposledy výslovne pýtalo na nové zmeny. */
  #overene = 0
  #overovac: ReturnType<typeof setTimeout> | undefined
  /** Zvýši sa pri každom overení. Odpoveď na staršiu otázku nehovorí nič o tom, čo sa stalo po nej. */
  #otazka = 0

  /** Kým server neodpovie na novú otázku, rad sa nepovažuje za dočítaný. */
  #overRad(): void {
    this.#overene = this.o.teraz()
    this.#otazka++
    this.#docitane.clear()
    // Server si to mohol rozmyslieť (obnova zo zálohy, uvoľnená kvóta). Stav sa zmení, až keď dokument prijme.
    for (const dok of this.#odmietnute) this.#blokovane.delete(dok)
    this.#naplanujOverenie()
  }

  /** Medzeru ukáže až ďalšia správa; ak sa stratila posledná a nič nové neprichádza, treba sa opýtať. */
  #naplanujOverenie(): void {
    clearTimeout(this.#overovac)
    this.#overovac = setTimeout(() => {
      if (!this.#vitaj) return
      this.#overRad()
      this.#naplanujKrok()
    }, OVER_RAD_PO)
  }
  /** Kedy sa otvorí ďalšie spojenie; `undefined`, ak nie je naplánované. */
  #dalsiPokus: number | undefined
  #pripojO(ms: number): void {
    clearTimeout(this.#casovac)
    this.#dalsiPokus = this.o.teraz() + ms
    this.#casovac = setTimeout(() => this.#pripoj(), ms)
  }

  /** V dokumente pribudla miestna zmena. */
  spinavy(dok: IdHex, t: Trieda): void {
    this.#planovac.zmena(dok, t, this.o.teraz())
    const okruh = this.o.spravca.riadok(this.id, dok)?.okruh
    if (okruh !== undefined) {
      this.#ohlasovanie.zmena(okruh, this.o.teraz())
      if (t === 'pokojne' && this.#vitaj && !this.#ohlasovanie.ohlasene(okruh)) this.#krokNeskor(BEZNE_PO)
    }
    this.#prepocitajStav()
    if (this.#vitaj) this.#budik()
    else if (this.#spi) {
      this.#spi = false
      if (this.#zapnuta) this.#pripoj()
    }
  }

  /**
   * Podľa dávky, ktorá práve prešla, zistí, aká rýchla je sieť. Malá odpoveď o priepustnosti nehovorí nič, preto
   * až niekoľko rýchlych za sebou znamená, že je sieť znova v poriadku.
   */
  #zmeraj(bajtov: number, ms: number): void {
    if (ms > POMALA_ODPOVED && bajtov / ms < BAJTOV_ZA_MS) {
      this.#pomale = true
      this.#pomaleOd = this.o.teraz()
      this.#rychlych = 0
      return
    }
    if (!this.#pomale) return
    this.#rychlych += bajtov > 5000 ? 3 : 1
    if (this.#rychlych < 3) return
    this.#sietJeDobra()
  }
  #sietJeDobra(): void {
    this.#pomale = false
    this.#fotkyOd = 0
    this.#rychlych = 0
    this.#rychlost = BAJTOV_ZA_MS
    if (this.#spojenie !== undefined) this.#spojenie.rychlost = BAJTOV_ZA_MS
  }

  /** Čaká sa na odpoveď, ktorá nesie veľa bajtov jedným alebo druhým smerom? */
  #prenasaSa(): boolean {
    if (this.#vLete !== undefined) return this.#vLete.polozky.reduce((n, p) => n + p.bajty.length, 0) >= VACSIA_DAVKA
    return [...this.#dajVLete.keys()].some((o) => this.#maCoStiahnut(o))
  }
  #maCoStiahnut(okruh: CisloOkruhu): boolean {
    return (this.#naServeri.get(okruh) ?? 0) > this.prijimac.stavOkruhu(okruh).kurzor
  }

  /**
   * Odpoveď na dávku nestihla prísť. Najprv sa skúsi menšia dávka v tom istom čase, a až keď neprejde ani tá, čaká
   * sa dlhšie.
   */
  #nestihloSa(): void {
    if (this.#pomale) this.#rychlost = Math.max(NAJPOMALSIA, this.#rychlost / 4)
    this.#pomale = true
    this.#pomaleOd = this.o.teraz()
    this.#rychlych = 0
  }

  /** Zmenilo sa niečo, o čom majú vedieť ostatní (zmena sa v zariadení nepodarila uložiť). */
  prehodnot(): void {
    this.#naplanujKrok()
  }

  /** Dokument sa má odoslať bez čakania (zatvorenie poznámky, odchod do pozadia). */
  hned(dok?: IdHex): void {
    this.#planovac.uvolni(dok)
    if (this.#vitaj) this.#naplanujKrok()
  }

  #zberny: ReturnType<typeof setTimeout> | undefined
  #budik(): void {
    const kedy = this.#planovac.kedy()
    clearTimeout(this.#zberny)
    if (kedy !== undefined) this.#zberny = setTimeout(() => this.#naplanujKrok(), Math.max(0, kedy - this.o.teraz()))
  }

  /** Splní sa, keď je všetko odoslané a prečítané, alebo keď sa to teraz nedá. */
  pokoj(): Promise<void> {
    return new Promise((s) => {
      this.#cakajuNaPokoj.add(s)
      this.#naplanujKrok()
    })
  }
  #jePokoj(): void {
    for (const s of this.#cakajuNaPokoj) s()
    this.#cakajuNaPokoj.clear()
  }

  // ───────── Spojenie ─────────

  #pripoj(): void {
    clearTimeout(this.#casovac)
    this.#dalsiPokus = undefined
    if (!this.#zapnuta || this.#spojenie !== undefined) return
    const cas = this.o.teraz()
    const skorNie = Math.max(this.#nepripajatDo, this.o.smieSpojenie() ?? 0)
    if (skorNie > cas) {
      this.#pripojO(Math.min(skorNie - cas, 2_000_000_000))
      return
    }
    this.#poslednyPokus = cas
    const url = `${this.o.server.replace(/^http/u, 'ws').replace(/\/$/u, '')}/s/${this.id}`
    let s: Spojenie
    try {
      s = new Spojenie(this.o.otvorSoket, url, {
        sprava: (m) => {
          if (this.#spojenie === s) void this.#rad.spusti(() => (this.#spojenie === s ? this.#sprava(s, m) : undefined)).catch((e: unknown) => this.#zlyhalo(s, e))
        },
        // Server pred zatvorením posiela dôvod alebo potvrdenie (napr. záznam o odchode z rodiny);
        // koniec preto čaká, kým sa spracuje všetko, čo prišlo pred ním.
        koniec: (miestne) => (miestne ? this.#koniec(s) : void this.#rad.spusti(() => this.#koniec(s))),
      })
    } catch {
      this.#naplanujPokus()
      return
    }
    if (this.#pomale && cas - this.#pomaleOd > POMALE_NAJVIAC) this.#sietJeDobra()
    s.rychlost = this.#rychlost
    this.#spojenie = s
    this.#odpovedal = false
    // Úloha predošlého spojenia môže ešte čakať na úložisko a až potom zapísať, že rad dočítala. Stav sa
    // preto nuluje v rade: za všetkým, čo robí staré spojenie, a pred prvou správou nového.
    void this.#rad.spusti(() => (this.#spojenie === s ? this.#vynulujSpojenie() : undefined))
    this.#nastavStav('synchronizuje')
  }

  #vynulujSpojenie(): void {
    this.#vitaj = false
    this.#ohlasovanie.koniecSpojenia()
    this.#chyba = false
    this.#plne = false
    this.#serverN = null
    this.#serverEpocha.clear()
    this.#naServeri.clear()
    this.#docitane.clear()
    this.#dajVLete.clear()
    this.#kluceVLete.clear()
    this.#kluceZiadane.clear()
    this.#clenstvoVLete = false
    this.#riadenieVLete = undefined
    this.#trebaOdovzdat = []
    this.#vLete = undefined
    this.#posielatOd = 0
    this.#riadenieOd = 0
    clearTimeout(this.#krokNeskorCasovac)
    this.#krokNeskorO = undefined
    this.#blokovane.clear()
    this.#bezMiesta.clear()
    this.#odmietnute.clear()
    this.#citatOd.clear()
    this.#clenstvoOd = 0
    this.#hlasenaEpocha.clear()
    this.#zaciatokEpochy.clear()
    this.#hovoriZmazane.clear()
    this.#overitZmazanie.clear()
    if (this.#vyrok !== undefined) this.#vyrok.poslany = false
  }

  /** Neočakávaná chyba pri spracovaní (napr. plné úložisko): nič sa nepotvrdilo, skúsi sa znova. */
  #zlyhalo(s: Spojenie, e: unknown): void {
    if (e instanceof Chyba && e.kod === 'plne') this.#plne = true
    s.zavri()
  }

  #koniec(s: Spojenie): void {
    if (this.#spojenie !== s) return
    this.#spojenie = undefined
    if (s.vyprsalo && this.#vitaj && this.#prenasaSa()) {
      this.#nestihloSa()
      if (this.#vLete?.polozky.some((p) => this.#jeFotka(p.dok))) this.#fotkyOd = this.o.teraz() + FOTKA_ZNOVA_PO
    }
    if (this.cerstvost.aktualne) void this.#zapisCerstvost(true)
    this.#vitaj = false
    this.#planovac.pritomni = undefined
    clearTimeout(this.#zberny)
    clearTimeout(this.#overovac)
    this.#zrusCakajuce(new Chyba('offline'))
    this.#jePokoj()
    if (this.#stav === 'synchronizuje' || this.#stav === 'synchronizovane') this.#nastavStav(this.#chyba ? 'chyba' : 'offline')
    this.#naplanujPokus()
  }

  #zrusCakajuce(e: Chyba): void {
    this.#zaznam?.zlyhalo(e)
    this.#zaznam = undefined
    this.#vyrok?.zlyhalo(e)
    this.#vyrok = undefined
  }

  /** Odpovedal server na poslednom spojení? */
  #odpovedal = false

  #naplanujPokus(): void {
    if (!this.#zapnuta || this.#spi) return
    const odstupy = ODSTUPY[Math.min(this.#pokus++, ODSTUPY.length - 1)]!
    // Pokus, ktorý na server nedošiel, nič nestojí; v obchode so slabým signálom sa preto skúša častejšie.
    const zaklad = this.#viditelna && !this.#odpovedal && !this.#planovac.prazdny ? Math.min(odstupy, NAJVIAC_KED_CAKA) : odstupy
    const odstup = zaklad * (0.8 + 0.4 * nahodnyZlomok())
    this.#pripojO(odstup)
  }

  #nastavStav(s: StavPriestoru): void {
    if (this.#stav === s) return
    this.#stav = s
    this.o.zmenaStavu()
  }

  /** Do stavu sa premietne, či ešte niečo čaká; volá sa po každom kroku. */
  #prepocitajStav(): void {
    if (!this.#vitaj) return
    if (this.#chyba || this.#epochaPozadu() || this.#odmietnute.size > 0) this.#nastavStav('chyba')
    else if (this.#posielatOd > this.#casServera() && this.#stav === 'pozastavene') return
    else if (!this.#niecoVLete() && this.#citanieCaka()) this.#nastavStav('pozastavene')
    else this.#nastavStav(this.#niecoVLete() || !this.#planovac.prazdny || this.#docitane.size < this.#mojeOkruhy().length ? 'synchronizuje' : 'synchronizovane')
  }

  #niecoVLete(): boolean {
    return (
      this.#vLete !== undefined ||
      this.#dajVLete.size > 0 ||
      this.#kluceVLete.size > 0 ||
      this.#clenstvoVLete ||
      this.#riadenieVLete !== undefined ||
      this.#zaznam !== undefined ||
      this.#vyrok?.poslany === true
    )
  }

  #casServera(): number {
    return this.o.teraz() + this.#posunHodin
  }

  // ───────── Správy servera ─────────

  async #sprava(s: Spojenie, m: SpravaServera): Promise<void> {
    switch (m.typ) {
      case 'vyzva':
        this.#odpovedal = true
        this.o.spojenieDoslo()
        this.#posunHodin = m.cas_servera - this.o.teraz()
        if (m.protokol_min > VERZIA_OCHRANY2 || VERZIA_PROTOKOLU > m.protokol_max) {
          this.#staraVerzia(s)
          return
        }
        this.#prihlas(s, m)
        return
      case 'vitaj':
        await this.#prihlasene(s, m)
        break
      case 'zmeny': {
        const otazka = this.#dajVLete.get(m.okruh)
        this.#dajVLete.delete(m.okruh)
        if (otazka !== undefined) this.#zmeraj(m.obalky.reduce((n, b) => n + b.length, 0), this.o.teraz() - this.#dajOdoslane)
        await this.#zmeny(m, otazka)
        break
      }
      case 'nove':
        await this.#nove(m)
        break
      case 'prijate':
        await this.#prijate(m)
        break
      case 'zaznamy':
        await this.#zaznamy(m)
        break
      case 'nova_epocha':
        this.#serverEpocha.set(m.okruh, m.epocha)
        this.#kluceZiadane.delete(m.okruh)
        // Čo príde do prečítaného radu po tomto ohlásení, musí mať aspoň túto epochu.
        if (this.#docitane.has(m.okruh)) this.#zaciatokEpochy.set(m.okruh, { epocha: m.epocha, od: this.prijimac.stavOkruhu(m.okruh).kurzor })
        // Môže to byť potvrdenie mojej epochy aj oznam, že ma predbehol iný hlavný účet. Nerozhodujem to:
        // platný kľúč je ten, ktorého balík server prijal, a ten si vyžiadam ako každý iný člen.
        if (this.#riadenieVLete?.epocha !== undefined && this.#riadenieVLete.okruh === m.okruh) this.#riadenieVLete = undefined
        await this.#uplatniEpochy()
        break
      case 'kluce':
        await this.#kluce(m)
        break
      case 'pritomni':
        this.#planovac.pritomni = { moje: m.moje, ini: m.ini }
        break
      case 'predzvesti': {
        const ja = this.o.zariadenie.id
        this.#ohlasovanie.pozna(m.zoznam.filter((p) => p.zariadenie === ja).map((p) => p.okruh), this.o.teraz())
        this.o.predzvesti(m.zoznam.filter((p) => p.zariadenie !== ja).map((p) => ({ ...p, od: Math.min(p.od - this.#posunHodin, this.o.teraz()), do: p.do - this.#posunHodin })))
        break
      }
      case 'budiky_mam':
        this.o.budikyMam(m)
        break
      case 'zvoncek_mam':
        this.o.zvoncekMam('nakup', m)
        break
      case 'zvoncek_pripomienky_mam':
        this.o.zvoncekMam('pripomienky', m)
        break
      case 'nove_zariadenie':
        this.#mojeIne = true
        this.o.noveZariadenie(m.zariadenie)
        break
      case 'hotovo':
        if (m.na === 'odovzdaj_okruh') {
          this.#riadenieVLete = undefined
          this.#trebaOdovzdat.shift()
        } else if (m.na === 'povys') {
          await this.maOchranu2()
          const cakal = this.#vyrok?.typ === 'povys' ? this.#vyrok : undefined
          if (cakal !== undefined) this.#vyrok = undefined
          cakal?.splnene()
        } else if (this.#vyrok?.typ === 'zablokuj') {
          this.#vyrok.splnene()
          this.#vyrok = undefined
        }
        break
      case 'chyba':
        if (!(await this.#chybaServera(s, m))) return
        break
    }
    if (!this.#niecoVLete() && this.#vitaj) s.odpovedala()
    await this.#krok(s)
  }

  /**
   * Môj súkromný priestor ma nemôže nepoznať, jeho Id je odvodené z mojej identity. Ak ma nepozná, niekto ho
   * obsadil skôr, než som ho stihol založiť; server dá prednosť vlastníkovi, keď ho o to požiada. Skúsi sa raz.
   */
  #zalozenie: 'netreba' | 'skusit' | 'skusene' = 'netreba'

  #prihlas(s: Spojenie, m: SpravyServera['vyzva']): void {
    const preukaz = (ochrana: Ochrana) => {
      this.#protokol = ochrana
      const spolocne = { protokol: ochrana, aplikacia: this.o.aplikacia }
      return ochrana === 2
        ? { spolocne: { ...spolocne, osvedcenie: this.o.ochrana2.osvedcenie }, podpis: (text: Uint8Array) => this.o.ochrana2.podpis(text) }
        : { spolocne: { ...spolocne, osvedcenie: this.o.osvedcenie }, podpis: (text: Uint8Array) => podpis(this.o.zariadenie.podpis.tajny, text) }
    }
    if (m.generacia !== null && this.#zalozenie !== 'skusit') {
      const ochrana = m.protokol_max >= 2 ? 2 : 1
      // Ten istý priestor nemohol ochranu stratiť. Iný môže: server prišiel o údaje a založilo ho staré zariadenie.
      if (ochrana < this.ochrana && m.generacia === this.riadok.generacia) {
        this.#bezDokazu(s, 'priestor na serveri stratil ochranu 2')
        return
      }
      const p = preukaz(ochrana)
      s.posli({ typ: 'ahoj', ...p.spolocne, podpis: p.podpis(textAhoj(this.id, m.nonce, ochrana)) })
      return
    }
    if (this.#zalozenie === 'skusit') this.#zalozenie = 'skusene'
    // Priestor na serveri nie je: prvé založenie alebo obnova po strate servera (0002 §11).
    const rola = this.rodina?.mojaRola()
    const uplna = this.rodina === undefined || (this.rodina.uplna && this.rodina.retaz.n >= 0)
    if (this.rodina !== undefined && (!uplna || (rola !== 'hlavny' && rola !== 'dospely'))) {
      s.zavri()
      return
    }
    // Server z vydania pred ochranou 2: počká sa na nový, založiť priestor so slabšou by bol krok späť.
    if (m.generacia === null && this.ochrana > m.protokol_max) {
      this.#staraVerzia(s)
      return
    }
    const p = preukaz(this.ochrana)
    const karta = this.rodina?.kluce.kartaZakladatela ?? (this.ochrana === 2 ? this.o.ochrana2.karta.bajty : this.o.karta)
    const hlava = this.rodina?.retaz.hlava ?? NULOVA_HLAVA
    const druh = this.riadok.druh
    s.posli({
      typ: 'zaloz',
      ...p.spolocne,
      druh,
      karta,
      podpis: p.podpis(textZaloz(this.id, m.nonce, druh, karta, hlava, this.ochrana)),
      zaznamy: this.rodina?.retaz.zaznamy ?? [],
    })
  }

  async #prihlasene(s: Spojenie, m: SpravyServera['vitaj']): Promise<void> {
    if (this.#protokol === 2 && this.rodina === undefined) await this.maOchranu2()
    if (this.#protokol < this.ochrana) {
      // Obnovený priestor ešte ochranu 2 nemá. Kým ju nedostane, nič sa neposiela ani nečíta a generácia sa nezapíše;
      // server po prechode spojenie zavrie a ďalšie už bude po novom.
      if (this.rodina === undefined) s.posli({ typ: 'povys', zaznam: this.o.ochrana2.karta.bajty })
      else for (let n = (m.clenstvo_n ?? -1) + 1; n <= this.rodina.retaz.n; n++) s.posli({ typ: 'clenstvo', n, zaznam: this.rodina.retaz.zaznamy[n]! })
      return
    }
    if (this.riadok.generacia !== null && this.riadok.generacia !== m.generacia) await this.#obnovaZdola()
    if (this.riadok.generacia !== m.generacia) {
      this.riadok.generacia = m.generacia
      await this.#ulozRiadok()
    }
    // Spojenie sa počas zápisu mohlo skončiť; prihlásené potom nie je nič.
    if (this.#spojenie !== s) return
    this.#vitaj = true
    this.#mojeIne = m.zariadenia.some((z) => z.zariadenie !== this.o.zariadenie.id && z.zablokovane === undefined)
    this.#naplanujOverenie()
    // Zápis pri minulom spojení mohol zlyhať (plné úložisko); server kľúč, ktorý už mám, znova neponúkne.
    if (this.#nedokonceneKluce !== undefined && this.rodina !== undefined) await this.#noveKluce(this.rodina)
    this.riadok.kvota = { zmeny: m.kvoty.zmeny, zmeny_max: m.kvoty.zmeny_max }
    this.#serverN = m.clenstvo_n
    for (const x of m.okruhy) {
      this.#serverEpocha.set(x.okruh, x.epocha)
      this.#naServeri.set(x.okruh, x.por_max)
    }
    this.#trebaOdovzdat = (m.chybaju_kluce ?? []).map((x) => ({ clen: x.clen, okruh: x.okruh }))
    // Do súkromného priestoru sa šifruje jediným kľúčom; inú epochu server nemá odkiaľ mať.
    if (this.rodina === undefined && (m.okruhy[0]?.epocha ?? 0) !== 0) this.#podozrivy('iná epocha súkromného priestoru')
    this.o.zariadenia(m.zariadenia)
  }

  /**
   * Server prišiel o dáta alebo je vrátený v čase (0002 §11): všetko, čo mám, sa pošle znova
   * a rady sa prečítajú od začiatku. Miestne sa nič nemaže.
   */
  async #obnovaZdola(): Promise<void> {
    await this.prijimac.novaGeneracia()
    const riadky = [...(this.o.spravca.riadky.get(this.id)?.values() ?? [])]
    for (const r of riadky) {
      if (r.zmazaneTrvalo || r.vKosiOd !== undefined) continue
      delete r.odoslane
      delete r.nahrobok
      delete r.vyprazdnene
      r.spinavy = r.hlavicka !== undefined || r.druh !== ''
      if (nahrobokNesedi(r)) r.overNahrobok = true
    }
    await this.o.spravca.db.zapis(['dokumenty', 'priestory'], (t) => {
      for (const r of riadky) t.uloz('dokumenty', r)
      t.uloz('priestory', this.riadok)
    })
    this.#docitane.clear()
    this.#planovac.uvolni()
  }

  #ulozRiadok(): Promise<void> {
    return this.o.spravca.db.zapis(['priestory'], (t) => t.uloz('priestory', this.riadok))
  }

  /** Vráti `false`, ak spojenie končí a nemá sa pokračovať. */
  async #chybaServera(s: Spojenie, m: SpravyServera['chyba']): Promise<boolean> {
    if (m.na === 'posli') this.#vLete = undefined
    if (m.na === 'daj' && m.okruh !== undefined) this.#dajVLete.delete(m.okruh)
    const riadenie = m.na === 'epocha' || m.na === 'odovzdaj_okruh'
    // Oneskorené odmietnutie epochy nesmie ukončiť čakanie na inú úlohu, ktorá medzitým odišla.
    if (riadenie && (m.na === 'epocha') === (this.#riadenieVLete?.epocha !== undefined)) this.#riadenieVLete = undefined
    if (m.na === 'clenstvo' || m.na === 'daj_clenstvo') {
      this.#clenstvoVLete = false
      // Vrátenie záznamov, ktoré server stratil, sa nepodarilo.
      if (this.#zaznam === undefined && kodJeOdmietnutie(m.kod)) this.#oznacChybu()
    }
    if (m.na === 'daj_kluce') this.#kluceVLete.clear()
    // Predzvesť je len informácia; čo na ňu server povie, nesmie zastaviť odosielanie.
    if (m.na === 'caka') return true
    if (m.na === 'budiky') {
      this.o.chybaBudikov(m.kod, m.skus_po)
      return true
    }
    const zvoncek = m.na && ZVONCEKY[m.na]
    if (zvoncek) {
      this.o.chybaZvonceka(zvoncek, m.kod, m.skus_po)
      return true
    }
    const kod: KodChybyServera = m.kod
    switch (kod) {
      case 'zablokovane':
        if (this.#mojeZablokovanie(m.vyrok)) {
          this.#zapnuta = false
          s.zavri()
          // Mimo radu správ: mazanie čaká, kým sa synchronizácia celá zastaví.
          // Keď sa jadro medzitým zatvorilo, niet čo hlásiť: kľúče už nie sú, alebo výrok príde znova.
          setTimeout(() => void this.o.zablokovane().catch(() => {}), 0)
          return false
        }
        return this.#bezDokazu(s, 'zablokovanie bez platného výroku')
      case 'zmazany_priestor':
        return this.#zmazanyPriestor(s, m.vyrok)
      case 'neznamy_clen':
        // Ak som bol naozaj odobratý, dôkazom je záznam reťaze, ktorý prišiel pred touto správou.
        if (this.ukoncena) {
          this.#zapnuta = false
          s.zavri()
          this.#nastavStav('offline')
          this.o.zmenaStavu()
          return false
        }
        if (this.rodina === undefined && m.na === 'ahoj' && this.#zalozenie === 'netreba') {
          this.#zalozenie = 'skusit'
          s.zavri()
          return false
        }
        return this.#bezDokazu(s, 'server ma nepozná')
      case 'stary_protokol':
        // Priestor mohol prejsť medzi výzvou a prihlásením; novou výzvou sa to vysvetlí.
        if (this.#protokol === 1 && !this.#skusenaVyzva) {
          this.#skusenaVyzva = true
          s.zavri()
          return false
        }
        this.#staraVerzia(s)
        return false
      case 'stara_aplikacia':
        this.#staraVerzia(s)
        return false
      case 'preplnene':
        // Správa rodiny narazila na denný strop priestoru: počká, ale čítanie a spojenie ostávajú.
        if (riadenie || (m.na === 'clenstvo' && this.#zaznam !== undefined)) {
          this.#zlyhalZaznam(new Chyba('offline'))
          this.#riadenieOd = m.skus_po ?? this.#casServera() + 3_600_000
          return true
        }
        if (m.na === 'daj' || m.na === 'daj_clenstvo' || m.na === 'daj_kluce') {
          this.#odlozCitanie(m.na, m.okruh, m.skus_po)
          return true
        }
        this.#pozastav(s, m.skus_po, m.na !== 'posli')
        return m.na === 'posli'
      case 'pomalsie':
        if (m.na === 'posli') {
          this.#posielatOd = m.skus_po ?? this.#casServera() + 60_000
          this.#krokNeskor(this.#posielatOd - this.#casServera())
          return true
        }
        this.#nepripajatDo = Math.max(this.#nepripajatDo, (m.skus_po ?? this.#casServera() + 60_000) - this.#posunHodin)
        s.zavri()
        return false
      case 'generacia':
        await this.#obnovaZdola()
        return true
      case 'epocha':
        if (m.okruh !== undefined && m.aktualna !== undefined) this.#serverEpocha.set(m.okruh, m.aktualna)
        if (m.okruh !== undefined) this.#kluceZiadane.delete(m.okruh)
        this.#posielatOd = 0
        return true
      case 'clenstvo':
        this.#serverN = m.n ?? this.#serverN
        if (m.na === 'clenstvo') {
          this.#zaznam?.splnene('iny')
          this.#zaznam = undefined
        }
        return true
      case 'plny':
        this.#plne = true
        if (riadenie) this.#riadenieOd = this.#casServera() + 3_600_000
        if (m.na === 'clenstvo') this.#zlyhalZaznam(new Chyba('plne'))
        if (m.na === 'zaloz') s.zavri()
        this.o.zmenaStavu()
        return m.na !== 'zaloz'
      case 'bez_prava':
        if (m.na === 'clenstvo') this.#zlyhalZaznam(new Chyba('bez_prava'))
        else if (m.na === 'zablokuj' || m.na === 'zmaz_priestor' || m.na === 'povys') {
          this.#vyrok?.zlyhalo(new Chyba('bez_prava'))
          this.#vyrok = undefined
        } else if (m.na === 'zaloz') return this.#bezDokazu(s, 'server odmietol moje právo')
        else if (riadenie) {
          this.#trebaOdovzdat = []
          this.#riadenieOd = this.#casServera() + 60_000
        } else this.#oznacChybu()
        return true
      case 'existuje':
        s.zavri()
        return false
      case 'nespravne':
        if (m.na === 'clenstvo') this.#zlyhalZaznam(new Chyba('ine'))
        this.#oznacChybu()
        return true
    }
  }

  /** Kto o ochrane 2 svojho účtu vie, výrok podpísaný po starom neprijme z nijakého priestoru. Kto nevie, prijme oba. */
  #mojeZablokovanie(vyrok: Uint8Array | undefined): boolean {
    const { id } = this.o.zariadenie
    if (this.o.ochranaUctu() === 1 && overZablokovanie(vyrok, this.o.ucet.identita.verejny, id) !== undefined) return true
    return vyrok !== undefined && overZablokovanie(vyrok, this.o.ochrana2.karta, id) !== undefined
  }

  /**
   * Server ma prihlásil po novom, prechod potvrdil, alebo to o účte povedalo iné moje zariadenie. Odvtedy sa po starom
   * do súkromného priestoru neprihlásim.
   */
  async maOchranu2(): Promise<void> {
    if (this.rodina !== undefined || this.riadok.ochrana === 2) return
    this.riadok.ochrana = 2
    await this.#ulozRiadok()
    this.o.zmenaOchrany()
  }

  /** Tvrdenie servera, ktoré sa nedá overiť: nič sa nemaže, zariadenie sa správa ako offline (B3). */
  #bezDokazu(s: Spojenie, dovod: string): false {
    this.#podozrivy(dovod)
    s.zavri()
    this.#nastavStav('chyba')
    return false
  }

  #podozrivy(dovod: string): void {
    this.#oznacChybu()
    this.o.podozrenie(dovod)
  }

  /** Do konca spojenia sa nič neposiela; po čase sa skúsi nové, chyba mohla byť dočasná. */
  #oznacChybu(): void {
    if (this.#chyba) return
    this.#chyba = true
    const s = this.#spojenie
    clearTimeout(this.#krokNeskorCasovac)
    this.#krokNeskorO = 0
    this.#krokNeskorCasovac = setTimeout(() => s?.zavri(), ODSTUPY.at(-1)!)
  }

  /** Server hlási nižšiu epochu, než ktorú mám overenú (P1). */
  #epochaPozadu(): boolean {
    return this.#mojeOkruhy().some((o) => this.#stavKluca(o) === 'server_pozadu' && (this.#serverEpocha.get(o) ?? null) !== null)
  }

  #staraVerzia(s: Spojenie): void {
    this.#nepripajatDo = this.o.teraz() + 6 * 3_600_000
    this.#stav = 'stara_verzia'
    s.zavri()
    this.o.zmenaStavu()
  }

  /** Odkedy (čas servera) sa smie znova čítať rad okruhu; priestor dnes minul podiel čítania (0002 §9). */
  readonly #citatOd = new Map<CisloOkruhu, number>()
  /** To isté pre reťaz členstva; bez nej sa v rodine nedá ani posielať. */
  #clenstvoOd = 0

  #citanieCaka(): boolean {
    const cas = this.#casServera()
    return this.#clenstvoOd > cas || this.#mojeOkruhy().some((o) => !this.#docitane.has(o) && (this.#citatOd.get(o) ?? 0) > cas)
  }

  /**
   * Podiel čítania má každý priestor svoj: iné priestory, odosielanie ani nové oznámenia sa tým nezastavia.
   */
  #odlozCitanie(na: 'daj' | 'daj_clenstvo' | 'daj_kluce', okruh: CisloOkruhu | undefined, skusPo: number | undefined): void {
    const od = Math.ceil((skusPo ?? this.#casServera() + 3_600_000) + nahodnyZlomok() * 1_800_000)
    const okruhy = okruh === undefined ? this.#mojeOkruhy() : [okruh]
    if (na === 'daj_clenstvo') this.#clenstvoOd = od
    else if (na === 'daj') for (const o of okruhy) this.#citatOd.set(o, od)
    else for (const o of okruhy) this.#kluceZiadane.set(o, { pokus: this.#kluceZiadane.get(o)?.pokus ?? 0, dalsia: od - this.#posunHodin })
    this.#krokNeskor(od - this.#casServera() + 1)
  }

  /** Denný limit služby: do `skus_po` sa nič neposiela (0002 §5). */
  #pozastav(s: Spojenie, skusPo: number | undefined, zavri: boolean): void {
    // Náhodný odklad, aby sa po polnoci neozvali všetci naraz.
    const do_ = Math.ceil((skusPo ?? this.#casServera() + 3_600_000) + nahodnyZlomok() * 1_800_000)
    this.#posielatOd = do_
    this.#nastavStav('pozastavene')
    if (zavri) {
      this.o.odlozSpojenia(do_ - this.#posunHodin)
      s.zavri()
    } else {
      this.#krokNeskor(do_ - this.#casServera())
    }
  }

  async #zmazanyPriestor(s: Spojenie, vyrok: Uint8Array | undefined): Promise<false> {
    // Kto o ochrane 2 ešte nevie, lebo bol pri prechode preč, prijme vlastný výrok podpísaný po starom aj po novom.
    let vlastnik: readonly Podpisany[] = this.ochrana === 2 ? [this.o.ochrana2.karta] : [this.o.ucet.identita.verejny, this.o.ochrana2.karta]
    if (this.rodina !== undefined) {
      const clenovia = [...this.rodina.retaz.stav.clenovia]
      const [id, clen] = clenovia[0] ?? []
      if (id === undefined || clen === undefined || clenovia.length > 1) vlastnik = []
      else if (id !== this.o.ucet.idClena) vlastnik = [this.rodina.retaz.karta2(id) ?? clen.identitaPk]
    }
    const dokaz = vlastnik.map((v) => overZmazaniePriestoru(vyrok, this.id, v)).find((d) => d !== undefined)
    if (dokaz === undefined) return this.#bezDokazu(s, 'zmazanie priestoru bez platného výroku')
    // Odteraz je jasné, ako to dopadlo; zatvorenie spojenia už žiadosť nesmie vyhlásiť za neúspešnú.
    const vlastny = this.#vyrok?.typ === 'zmaz_priestor' ? this.#vyrok : undefined
    this.#vyrok = undefined
    this.#zapnuta = false
    this.riadok.zmazany = dokaz.cas
    // Ak sa zápis nepodarí, server dôkaz pošle pri ďalšom spojení znova; vlastné mazanie pokračuje tak či tak.
    await this.#ulozRiadok().catch(() => {})
    s.zavri()
    this.o.zmenaStavu()
    if (vlastny !== undefined) vlastny.splnene()
    else this.o.priestorZmazany()
    return false
  }

  // ───────── Reťaz členstva a kľúče ─────────

  async #zaznamy(m: SpravyServera['zaznamy']): Promise<void> {
    this.#clenstvoVLete = false
    const r = this.rodina
    if (r === undefined) return
    const v = await r.prijmiZaznamy(m.od, m.zaznamy, this.o.teraz())
    this.#serverN = Math.max(this.#serverN ?? -1, m.od + m.zaznamy.length - 1)
    if (v.rozpor !== undefined) this.#podozrivy(v.rozpor)
    const z = this.#zaznam
    if (z !== undefined && r.retaz.n >= z.n) {
      this.#zaznam = undefined
      z.splnene(r.retaz.zhodujeSa(z.n, z.zaznam) ? 'prijaty' : 'iny')
    }
    if (r.retaz.stav.ochrana === 2 && this.riadok.ochrana !== 2) {
      this.riadok.ochrana = 2
      await this.#ulozRiadok()
    }
    if (v.nove.length === 0) return
    // Nové odobratie môže ukázať, že niektorý kľúč, ktorý už mám, bol podstrčený.
    const vyhodene = r.uprac()
    if (vyhodene.length > 0) await this.#noveKluce(r, vyhodene)
    for (const { zaznam, pred } of v.nove) {
      for (const okruh of [0, 1] as const) {
        // Hneď po pridaní alebo povýšení dostane člen kľúče všetkých epoch (P7, B10).
        if (zaznam.ukon !== 'odober') this.#trebaOdovzdat.push({ clen: zaznam.clen, okruh })
        // Balíky od toho, kto prestal byť hlavným účtom, už klient neprijme (`balikPlati`); treba ich nahradiť.
        if (pred === 'hlavny') for (const clen of r.prijemcovia(okruh)) this.#trebaOdovzdat.push({ clen, okruh })
      }
    }
    this.o.zmenaClenstva(r, v.nove)
  }

  async #kluce(m: SpravyServera['kluce']): Promise<void> {
    this.#kluceVLete.delete(m.okruh)
    this.#serverEpocha.set(m.okruh, m.epocha)
    const r = this.rodina
    if (r === undefined) return
    const { zmena, nahradene, trebaRetaz, zle } = r.prijmiBaliky(m.okruh, m.baliky)
    if (trebaRetaz && (this.#serverN ?? -1) > r.retaz.n) this.#kluceZiadane.delete(m.okruh)
    if (zle > 0 && this.#stavKluca(m.okruh) === 'chyba_kluc') this.o.podozrenie('neplatný balík kľúča')
    if (zmena) await this.#noveKluce(r, nahradene ? [m.okruh] : [])
    await this.#uplatniEpochy()
  }

  readonly #zaciatokEpochy = new Map<CisloOkruhu, { readonly epocha: number; readonly od: number }>()
  /** Hranica epochy začne platiť, až keď mám jej overený kľúč; samotné tvrdenie servera nestačí. */
  async #uplatniEpochy(): Promise<void> {
    for (const [okruh, z] of [...this.#zaciatokEpochy]) {
      if (this.rodina?.kluc(okruh, z.epocha) === undefined) continue
      this.#zaciatokEpochy.delete(okruh)
      await this.prijimac.zacniEpochu(okruh, z.epocha, z.od)
    }
  }

  /** Kľúče v pamäti sa zmenili, ale čo z toho vyplýva, ešte nie je celé uložené. */
  #nedokonceneKluce: Set<CisloOkruhu> | undefined

  async #noveKluce(r: StavRodiny, nahradene: readonly CisloOkruhu[] = []): Promise<void> {
    const okruhy = (this.#nedokonceneKluce = new Set([...(this.#nedokonceneKluce ?? []), ...nahradene]))
    // Najprv značky na odoslanie a na čítanie, až potom kľúč: po páde medzi tým sa kľúč nahradí ešte raz.
    for (const okruh of okruhy) await this.#posliZnova(okruh)
    await this.prijimac.zosuladEpochy([...okruhy])
    await this.o.ulozKluce(r)
    await this.prijimac.skusOdlozene('kluc')
    this.#nedokonceneKluce = undefined
  }

  /** Kľúčenka sa zmenila z iného zariadenia účtu, alebo z nej po štarte niečo vypadlo. */
  async kluceZmenene(nahradene: readonly CisloOkruhu[]): Promise<void> {
    if (this.rodina !== undefined) await this.#noveKluce(this.rodina, nahradene)
    this.#naplanujKrok()
  }

  /**
   * Kľúč, ktorým som v okruhu možno šifroval, neplatí: podstrčil mi ho niekto, kto už odišiel.
   * Čo som ním poslal, ostatní neotvoria, preto to pôjde znova správnym kľúčom.
   */
  async #posliZnova(okruh: CisloOkruhu): Promise<void> {
    const riadky = [...(this.o.spravca.riadky.get(this.id)?.values() ?? [])].filter((r) => r.okruh === okruh && !r.zmazaneTrvalo && r.vKosiOd === undefined)
    for (const r of riadky) {
      delete r.odoslane
      delete r.nahrobok
      r.spinavy = r.hlavicka !== undefined || r.druh !== ''
      if (nahrobokNesedi(r)) r.overNahrobok = true
    }
    await this.o.spravca.db.zapis(['dokumenty'], (t) => {
      for (const r of riadky) t.uloz('dokumenty', r)
    })
  }

  #mojeOkruhy(): CisloOkruhu[] {
    if (this.rodina === undefined) return [0]
    const rola = this.rodina.mojaRola()
    if (rola === undefined) return []
    return rola === 'hlavny' || rola === 'dospely' ? [0, 1] : [0]
  }

  /**
   * `v_poriadku`: server má tú istú epochu, akú mám najvyššiu ja; len vtedy sa posiela.
   * `server_pozadu`: server hlási nižšiu alebo žiadnu. Nikdy nešifrujem starším kľúčom (P1).
   * `chyba_kluc`: k epoche servera kľúč nemám, alebo môj najvyšší kľúč vznikol pred posledným odobratím. Aj keby
   * server tvrdil, že novší nie je, týmto sa už nešifruje: pozná ho niekto, kto naň nemá právo.
   * `vymenim`: to isté u hlavného účtu; ten na nikoho nečaká, kľúč vymení sám.
   */
  #stavKluca(okruh: CisloOkruhu): 'v_poriadku' | 'chyba_kluc' | 'server_pozadu' | 'vymenim' {
    const r = this.rodina
    if (r === undefined) return 'v_poriadku'
    const moja = r.najvyssiaEpocha(okruh)
    if (moja === undefined) return 'chyba_kluc'
    const vek = !r.trebaVymenit(okruh) ? 'v_poriadku' : r.mojaRola() === 'hlavny' ? 'vymenim' : 'chyba_kluc'
    if (!this.#serverEpocha.has(okruh)) return this.#vitaj ? 'server_pozadu' : vek
    const server = this.#serverEpocha.get(okruh) ?? null
    if (server !== null && r.kluc(okruh, server) === undefined) return 'chyba_kluc'
    if (server === null || server < moja) return 'server_pozadu'
    return server > moja ? 'chyba_kluc' : vek
  }

  /** Úlohy hlavného účtu; vráti `true`, ak niečo poslal a treba počkať na odpoveď. */
  #riadenie(s: Spojenie, r: StavRodiny): boolean {
    if (this.#riadenieVLete !== undefined) return true
    if (r.mojaRola() !== 'hlavny' || !r.uplna || this.#chyba || this.#riadenieOd > this.#casServera()) return false
    for (const okruh of [0, 1] as const) {
      const o = r.okruh(okruh)
      const moja = r.najvyssiaEpocha(okruh)
      if (o === undefined || moja === undefined || !this.#serverEpocha.has(okruh)) continue
      const server = this.#serverEpocha.get(okruh) ?? null
      // Najprv treba kľúč, ktorý na serveri platí teraz; vyžiada sa v `#krok`.
      if (server !== null && (server > moja || r.kluc(okruh, server) === undefined)) continue
      // Výmena má prednosť pred všetkým ostatným: starý kľúč pozná niekto, kto už naň nemá právo.
      const vymenit = r.trebaVymenit(okruh) && (server === null || server === moja)
      if (!vymenit && server === moja) continue
      const nova = vymenit ? moja + 1 : server === null ? moja : server + 1
      const novy = (): KlucOkruhu => ({ epocha: nova, kluc: nahodne(32), n: r.retaz.n })
      // Kľúč medzi epochou servera a mojou nemusím mať; ak treba výmenu tak či tak, môže vzniknúť už tu.
      const kluc = vymenit ? novy() : (o.kluce.find((k) => k.epocha === nova) ?? (r.trebaVymenit(okruh) ? novy() : undefined))
      if (kluc === undefined) continue
      const baliky = r.prijemcovia(okruh).flatMap((clen) => r.balikyPre(clen, okruh, [kluc]) ?? [])
      this.#riadenieVLete = { okruh, epocha: nova }
      s.posli({ typ: 'epocha', okruh, nova, n: r.retaz.n, baliky })
      // Po strate servera treba doplniť aj staršie epochy všetkým.
      if (server === null || !vymenit) for (const clen of r.prijemcovia(okruh)) this.#trebaOdovzdat.push({ clen, okruh })
      return true
    }
    while (this.#trebaOdovzdat.length > 0) {
      const { clen, okruh } = this.#trebaOdovzdat[0]!
      const moja = r.klucNaSifrovanie(okruh)?.epocha
      const pripraveny = moja !== undefined && this.#serverEpocha.get(okruh) === moja
      // Komu patrí kľúč, určuje len reťaz, nikdy zoznam od servera (P7).
      const baliky = pripraveny ? r.balikyPre(clen, okruh, r.okruh(okruh)!.kluce.filter((k) => k.epocha <= moja)) : undefined
      if (baliky === undefined) {
        this.#trebaOdovzdat.shift()
        continue
      }
      this.#riadenieVLete = { okruh }
      s.posli({ typ: 'odovzdaj_okruh', okruh, pre: clen, baliky })
      return true
    }
    return false
  }

  /**
   * Pošle nový záznam reťaze. Splní sa hodnotou `prijaty`, alebo `iny`, ak na tom mieste už je
   * záznam od iného hlavného účtu; volajúci sa potom rozhodne znova nad novou reťazou.
   */
  posliZaznam(zaznam: Bajty): Promise<'prijaty' | 'iny'> {
    if (!this.#vitaj || this.#spojenie === undefined) return Promise.reject(new Chyba('offline'))
    if (this.#zaznam !== undefined) return Promise.reject(new Chyba('ine', 'iná zmena členstva ešte prebieha'))
    const n = dekodujZaznam(zaznam).n
    return new Promise((splnene, zlyhalo) => {
      this.#zaznam = { n, zaznam, splnene, zlyhalo }
      this.#spojenie!.posli({ typ: 'clenstvo', n, zaznam })
    })
  }
  #zlyhalZaznam(e: Chyba): void {
    this.#zaznam?.zlyhalo(e)
    this.#zaznam = undefined
  }

  /** Pošle výrok (zablokovanie, zmazanie priestoru); splní sa po potvrdení serverom. */
  posliVyrok(typ: 'zablokuj' | 'zmaz_priestor' | 'povys', vyrok: Bajty): Promise<void> {
    if (!this.#vitaj || this.#spojenie === undefined) return Promise.reject(new Chyba('offline'))
    if (this.#vyrok !== undefined) return Promise.reject(new Chyba('ine', 'iný výrok ešte prebieha'))
    return new Promise((splnene, zlyhalo) => {
      this.#vyrok = { typ, vyrok, splnene, zlyhalo, poslany: false }
      this.#naplanujKrok()
    })
  }

  // ───────── Príjem ─────────

  /** `otazka`: na ktoré `daj` je to odpoveď; že je rad dočítaný, smie povedať len odpoveď na najnovšie. */
  async #zmeny(m: SpravyServera['zmeny'], otazka: number | undefined): Promise<void> {
    const st = this.prijimac.stavOkruhu(m.okruh)
    if (m.od !== st.kurzor + 1) return // odpoveď na žiadosť, ktorú medzitým predbehla iná správa
    // Server nesmie vydávať neposlané obálky za prečítané ani klienta nechať pýtať sa dookola.
    if (m.do !== m.od - 1 + m.obalky.length || (m.obalky.length === 0 && !m.koniec)) {
      this.#podozrivy('dávka zmien nesedí s počtom obálok')
      this.#docitane.add(m.okruh)
      return
    }
    if (m.obalky.length > 0) {
      await this.prijimac.prijmi(m.okruh, m.od, m.obalky, { kurzor: m.do, stopa: m.stopa })
      this.#pokus = 0
    }
    if (!m.koniec || otazka !== this.#otazka || this.#docitane.has(m.okruh)) return
    this.#docitane.add(m.okruh)
    if (this.#citaneZnova.get(m.okruh) === 'cita') this.#citaneZnova.set(m.okruh, 'precitane')
    if (this.cerstvost.aktualne) await this.#zapisCerstvost(false)
    await this.prijimac.poDocitani(m.okruh)
    this.#poLehoteVKosi(m.okruh)
    const overit = [...this.#hovoriZmazane]
    this.#hovoriZmazane.clear()
    for (const dok of overit) {
      const r = this.o.spravca.riadok(this.id, dok)
      if (r === undefined || r.okruh !== m.okruh || r.zmazaneTrvalo) continue
      const v = await this.prijimac.serverHovoriZmazany(dok)
      if (v === 'vybavene') this.#blokovane.delete(dok)
      else if (v === 'bez_dokazu') {
        // Jeden odmietnutý dokument nezastaví ostatné; skúsi sa znova pri ďalšom overení radu.
        this.#odmietnute.add(dok)
        await this.prijimac.ohlas(dok, 'server vydáva dokument za zmazaný bez náhrobku')
      }
    }
  }

  /**
   * Zariadenie, ktoré obsah dokumentu už prečítalo, z radu nezistí, že ho server po lehote v koši
   * vyprázdnil. Preto náhrobok zopakuje: server odpovie `zmazany` (nič nezapíše) a dokument sa zmaže
   * aj tu, alebo náhrobok prijme, lehota sa tým nepredĺži a opýtam sa o deň.
   */
  #poLehoteVKosi(okruh: CisloOkruhu): void {
    const cas = this.o.teraz()
    for (const r of this.o.spravca.riadky.get(this.id)?.values() ?? []) {
      if (r.okruh !== okruh || r.zmazaneTrvalo || r.vKosiOd !== undefined || r.nahrobok?.druh !== 3 || zmazaneOd(r.hlavicka) === undefined) continue
      if (cas - (r.nahrobok.cas ?? 0) < CASY.trvaleZmazanie || cas - (this.#overeneZmazanie.get(r.dok) ?? -Infinity) < OVER_ZMAZANIE_PO) continue
      this.#overitZmazanie.add(r.dok)
    }
  }

  async #nove(m: SpravyServera['nove']): Promise<void> {
    this.#naServeri.set(m.okruh, Math.max(this.#naServeri.get(m.okruh) ?? 0, m.od + m.obalky.length - 1))
    this.#pribudlo(m.obalky)
    // Kým rad čítam, príde to isté aj v odpovedi na `daj`: server spracúva správy v poradí. Keď sa dnes už
    // čítať nedá, použije sa hneď; kurzor počká na doplnenie medzery.
    if (!this.#docitane.has(m.okruh) && (this.#citatOd.get(m.okruh) ?? 0) <= this.#casServera()) return
    const st = this.prijimac.stavOkruhu(m.okruh)
    const preskoc = Math.max(0, st.kurzor + 1 - m.od)
    const obalky = m.obalky.slice(preskoc)
    if (obalky.length === 0) return
    const od = m.od + preskoc
    const nadvazuje = od === st.kurzor + 1
    await this.prijimac.prijmi(m.okruh, od, obalky, nadvazuje ? { kurzor: od + obalky.length - 1, stopa: m.stopa } : undefined)
    // Medzera: obsah sa použil, kurzor počká, kým ju `daj` nedoplní.
    if (!nadvazuje) this.#docitane.delete(m.okruh)
  }

  // ───────── Odosielanie ─────────

  #jeFotka(dok: IdHex): boolean {
    const r = this.o.spravca.riadok(this.id, dok)
    return r !== undefined && jeFotka(r)
  }
  /** Server povie obsadené miesto len pri prihlásení; odvtedy sa k nemu ráta, čo pribudlo. */
  #pribudlo(obalky: readonly Uint8Array[]): void {
    const k = this.riadok.kvota
    if (k !== undefined) this.riadok.kvota = { ...k, zmeny: k.zmeny + obalky.reduce((n, b) => n + b.length, 0) }
  }

  /**
   * Text a nákupy majú vždy prednosť (0017): fotky idú až po nich a len kým na serveri ostáva miesto na texty.
   */
  #fotkyNaKoniec(riadky: readonly RiadokDokumentu[]): RiadokDokumentu[] {
    const fotky = riadky.filter((r) => jeFotka(r) && r.spinavy)
    if (fotky.length === 0) return [...riadky]
    const cas = this.o.teraz()
    if (this.#fotkyOd > cas) this.#krokNeskor(this.#fotkyOd - cas + 1)
    const { kvota } = this.riadok
    const idu = fotky.filter((r) => {
      // Čo na serveri už je, je len zmena hlavičky, napríklad odstránenie.
      if (r.odoslane !== undefined) return true
      const zmesti = kvota === undefined || velkostFotky(r) <= volneNaServeri(kvota)
      if (zmesti) this.#bezMiesta.delete(r.dok)
      else this.#bezMiesta.add(r.dok)
      return zmesti && this.#fotkyOd <= cas
    })
    return [...riadky.filter((r) => !fotky.includes(r)), ...idu]
  }

  #krokNeskorCasovac: ReturnType<typeof setTimeout> | undefined
  /** Kedy budík zazvoní; po chybe 0, vtedy už len čaká na zatvorenie spojenia. */
  #krokNeskorO: number | undefined
  /** Krok neskôr zistí všetko odznova, preto stačí jeden budík na najskorší z dôvodov. */
  #krokNeskor(ms: number): void {
    const cas = this.o.teraz() + Math.max(0, Math.min(ms, 2_000_000_000))
    if (this.#krokNeskorO !== undefined && this.#krokNeskorO <= cas) return
    clearTimeout(this.#krokNeskorCasovac)
    this.#krokNeskorO = cas
    this.#krokNeskorCasovac = setTimeout(() => {
      this.#krokNeskorO = undefined
      this.#naplanujKrok()
    }, cas - this.o.teraz())
  }

  #naplanujKrok(): void {
    const s = this.#spojenie
    if (s === undefined || !this.#vitaj) {
      this.#jePokoj()
      return
    }
    void this.#rad.spusti(() => (this.#spojenie === s ? this.#krok(s) : undefined)).catch((e: unknown) => this.#zlyhalo(s, e))
  }

  async #krok(s: Spojenie): Promise<void> {
    await this.#dalej(s)
    if (this.#vitaj && !s.skoncene) this.#ohlas(s)
  }

  #neodoslane(okruh: CisloOkruhu): Neodoslane {
    let pocet = 0
    const doky: IdHex[] = []
    let odmietnute = this.#chyba || this.#plne
    for (const r of this.o.spravca.riadky.get(this.id)?.values() ?? []) {
      if (r.okruh !== okruh || !(r.spinavy || r.overNahrobok === true || r.hned_caka === true) || this.#bezMiesta.has(r.dok)) continue
      pocet++
      // Vyberať podľa druhu nesmie: server by sa dozvedel, ktoré obálky sú zoznamy.
      if (doky.length < LIMITY.dokumentovVPredzvesti) doky.push(r.dok)
      odmietnute ||= this.#odmietnute.has(r.dok)
    }
    // Čo sa nepodarilo uložiť, sa ani neposiela; v riadku dokumentu o tom nič nie je.
    const neulozenych = this.o.neulozenych(okruh)
    const kod =
      neulozenych > 0
        ? KOD.plneZariadenie
        : odmietnute
          ? KOD.odmietnute
          : this.rodina !== undefined && !['v_poriadku', 'vymenim'].includes(this.#stavKluca(okruh))
            ? KOD.cakaNaKluc
            : this.#posielatOd > this.#casServera() && this.#stav === 'pozastavene'
              ? KOD.plnyServer
              : this.#pomale
                ? KOD.pomale
                : KOD.nezname
    return { pocet: Math.max(pocet, neulozenych), doky, kod, kedy: this.#planovac.kedy(), dokedy: this.#planovac.dokedy(), vLete: this.#vLete?.okruh === okruh }
  }

  /** Povie serveru, že niečo ešte neodišlo, alebo že už odišlo (0008). Nečaká na odpoveď a nič neblokuje. */
  #ohlas(s: Spojenie): void {
    if (!this.#jeKomuHovorit()) return
    for (const okruh of this.#mojeOkruhy()) {
      const { posli, znova } = this.#ohlasovanie.posud(okruh, this.#neodoslane(okruh), this.o.teraz())
      if (posli !== undefined) this.#posliOhlas(s, okruh, posli)
      if (znova !== undefined) this.#krokNeskor(znova)
    }
  }
  #jeKomuHovorit(): boolean {
    return this.#ohlasovanie.zapnute && (this.#mojeIne || (this.rodina?.retaz.stav.clenovia.size ?? 1) > 1)
  }
  #posliOhlas(s: Spojenie, okruh: CisloOkruhu, c: Omit<Caka, 'okruh'>): void {
    s.posli({ typ: 'caka', okruh, ...c }, false)
  }

  /** Jediné miesto, ktoré rozhoduje, čo poslať ďalej. */
  async #dalej(s: Spojenie): Promise<void> {
    if (!this.#vitaj || s.skoncene) return
    if (this.#retazMam()) for (const hotovo of [...this.#cakajuNaSpojenie]) hotovo()
    if (this.#vyrok !== undefined && !this.#vyrok.poslany) {
      this.#vyrok.poslany = true
      const { typ, vyrok } = this.#vyrok
      s.posli(typ === 'povys' ? { typ, zaznam: vyrok } : { typ, vyrok })
    }
    const r = this.rodina
    if (r !== undefined && !this.#chyba) {
      if (this.#clenstvoVLete) return
      const serverN = this.#serverN ?? -1
      if (serverN > r.retaz.n && this.#clenstvoOd > this.#casServera()) {
        this.#krokNeskor(this.#clenstvoOd - this.#casServera() + 1)
        s.odpovedala()
        this.#prepocitajStav()
        this.#jePokoj()
        return
      }
      if (serverN > r.retaz.n) {
        this.#clenstvoVLete = true
        s.posli({ typ: 'daj_clenstvo', od: r.retaz.n + 1 })
        return
      }
      if (serverN < r.retaz.n && this.#zaznam === undefined) {
        // Server stratil koniec reťaze; záznamy nesú podpisy, vrátiť ich smie každý člen.
        this.#serverN = serverN + 1
        this.#clenstvoVLete = true
        s.posli({ typ: 'clenstvo', n: serverN + 1, zaznam: r.retaz.zaznamy[serverN + 1]! })
        return
      }
      if (!r.uplna) this.#podozrivy('server zatajuje záznamy členstva')
      let pripomen = this.#riadenieOd > this.#casServera() ? this.#riadenieOd - this.#casServera() : Infinity
      for (const okruh of this.#mojeOkruhy()) {
        if (this.#kluceVLete.has(okruh)) return
        // Najvyšší kľúč nestačí: v rade môžu byť aj obálky staršej epochy, ku ktorej kľúč ešte nemám.
        if (this.#stavKluca(okruh) !== 'chyba_kluc' && this.prijimac.odlozenych('kluc', okruh) === 0) continue
        const cas = this.o.teraz()
        const { pokus, dalsia } = this.#kluceZiadane.get(okruh) ?? { pokus: 0, dalsia: cas }
        if (dalsia > cas) {
          pripomen = Math.min(pripomen, dalsia - cas)
          continue
        }
        this.#kluceZiadane.set(okruh, { pokus: pokus + 1, dalsia: cas + PRIPOMEN_KLUC[Math.min(pokus, PRIPOMEN_KLUC.length - 1)]! })
        this.#kluceVLete.add(okruh)
        s.posli({ typ: 'daj_kluce', okruh })
        return
      }
      if (pripomen !== Infinity) this.#krokNeskor(pripomen + 100)
      for (const okruh of this.#mojeOkruhy()) {
        if (this.#hlasenaEpocha.has(okruh) || this.#stavKluca(okruh) !== 'server_pozadu' || (this.#serverEpocha.get(okruh) ?? null) === null) continue
        this.#hlasenaEpocha.add(okruh)
        this.o.podozrenie('server hlási staršiu epochu')
      }
      if (this.#riadenie(s, r)) return
    }

    for (const okruh of this.#mojeOkruhy()) {
      if (this.#docitane.has(okruh) || (this.#citatOd.get(okruh) ?? 0) > this.#casServera()) continue
      if (!this.#dajVLete.has(okruh)) {
        const st = this.prijimac.stavOkruhu(okruh)
        this.#dajVLete.set(okruh, this.#otazka)
        this.#dajOdoslane = this.o.teraz()
        const prenos = this.#pomale && this.#maCoStiahnut(okruh) ? VELKA_DAVKA : 0
        s.posli({ typ: 'daj', okruh, od: st.kurzor, stopa: st.stopa, ...(this.#pomale ? { najviac: VELKA_DAVKA } : {}) }, true, prenos)
      }
      return
    }

    if (this.#vLete !== undefined) return
    this.#planovac.uvolniSplatne(this.o.teraz())
    if (!this.#chyba && this.#posielatOd <= this.#casServera()) {
      const okruhy = this.#mojeOkruhy()
      // Najprv texty zo všetkých okruhov, až potom fotky: výdavok pre dospelých inak čaká na fotky pre všetkých.
      const kroky = [...(okruhy.length > 1 ? okruhy.map((okruh) => ({ okruh, ajFotky: false })) : []), ...okruhy.map((okruh) => ({ okruh, ajFotky: true }))]
      for (const { okruh, ajFotky } of kroky) {
        const stavKluca = this.#stavKluca(okruh)
        // Hlavný účet kľúče nahrá v `#riadenie`; ostatní neposielajú nič, kým to neurobí.
        if (stavKluca !== 'v_poriadku') continue
        const polozky = await this.#pripravDavku(okruh, ajFotky)
        if (polozky.length === 0) continue
        if (s.skoncene) return
        const doky = new Set(polozky.map((p) => p.dok))
        const cakanie = this.#neodoslane(okruh)
        const velke = this.#pomale || polozky.reduce((n, p) => n + p.bajty.length, 0) > VELKA_DAVKA
        const predtym = velke && this.#jeKomuHovorit() ? this.#ohlasovanie.predDavkou(okruh, cakanie, this.o.teraz()) : undefined
        if (predtym !== undefined) this.#posliOhlas(s, okruh, predtym)
        const zostava = this.#ohlasovanie.ohlasene(okruh) && (this.#neuplna || cakanie.pocet > doky.size)
        this.#vLete = { cislo: ++this.#cislo, okruh, polozky, zostava, odoslana: this.o.teraz() }
        const prilohy = Object.fromEntries(polozky.filter((p) => p.nahrobok === 3).map((p) => [p.dok, this.#prilohy(p.dok)] as const).filter(([, z]) => z.length > 0))
        s.posli({ typ: 'posli', cislo: this.#cislo, okruh, obalky: polozky.map((p) => p.bajty), ...(zostava ? { zostava } : {}), ...(Object.keys(prilohy).length > 0 ? { prilohy } : {}) })
        this.#prepocitajStav()
        return
      }
    }
    // Kým sa dávka pripravovala, spojenie sa mohlo skončiť; o pokoji sa z neho už nedá usudzovať.
    if (s.skoncene) return
    if (!this.#chyba && this.#posielatOd > this.#casServera()) this.#krokNeskor(this.#posielatOd - this.#casServera() + 1)
    if (!this.#niecoVLete()) s.odpovedala()
    // Spojenie sa dostalo až do pokoja; pri trvalej chybe spracovania by sa inak pripájalo každú sekundu.
    if (!this.#chyba) this.#pokus = 0
    // Čo netreba poslať (zmena odišla v dávke, ktorá sa práve pripravovala), nemá na čo čakať.
    for (const dok of [...this.#planovac.cakajuce()]) {
      const r = this.o.spravca.riadok(this.id, dok)
      if (r === undefined || (!r.spinavy && r.overNahrobok !== true && r.hned_caka !== true)) this.#planovac.uvolni(dok)
    }
    if (!this.#planovac.prazdny) this.#budik()
    else if (!this.#citanieCaka()) this.#naposledy = this.o.teraz()
    this.#prepocitajStav()
    this.o.zmenaStavu()
    this.#jePokoj()
  }

  #prilohy(dok: IdHex): string[] {
    const p = (this.o.spravca.riadok(this.id, dok)?.hlavicka as { prilohy?: unknown } | undefined)?.prilohy
    return Array.isArray(p) ? p.filter((x): x is string => typeof x === 'string' && /^[0-9a-f]{32}$/u.test(x)).slice(0, LIMITY.prilohNaDokument) : []
  }

  /** Dokumenty, ktoré majú čo poslať. */
  #naOdoslanie(okruh: CisloOkruhu): RiadokDokumentu[] {
    const riadky = [...(this.o.spravca.riadky.get(this.id)?.values() ?? [])].filter((r) => {
      if (r.okruh !== okruh || this.#blokovane.has(r.dok)) return false
      if (r.zmazaneTrvalo) return r.hned_caka === true
      if (!r.spinavy && r.overNahrobok !== true && !this.#overitZmazanie.has(r.dok)) return false
      return !this.#planovac.caka(r.dok)
    })
    return this.#fotkyNaKoniec(riadky)
  }

  async #pripravDavku(okruh: CisloOkruhu, ajFotky: boolean): Promise<PolozkaOdoslania[]> {
    const polozky: PolozkaOdoslania[] = []
    this.#neuplna = false
    let bajtov = 0
    const sifrovaci = this.rodina === undefined ? { epocha: 0, kluc: this.o.ucet.sukromny.kluc } : this.rodina.klucNaSifrovanie(okruh)
    if (sifrovaci === undefined) return []
    const { epocha, kluc } = sifrovaci
    const zabalDo = (dok: IdHex, druh: HlavickaObalky['druh'], text: Uint8Array, hned = false): Bajty =>
      zabal(this.id, { druh, dok, okruh, epocha, zariadenie: this.o.zariadenie.id, hned }, kluc, this.o.zariadenie.podpis.tajny, text)
    /** Vráti `false`, ak sa obálka do dávky už nezmestí. */
    const pridaj = (p: PolozkaOdoslania): boolean => {
      const n = dlzkaVSprave(p.bajty)
      if (polozky.length > 0 && (bajtov + n > (this.#pomale ? VELKA_DAVKA : LIMITY.obalkySpolu) || polozky.length >= LIMITY.obalokVSprave)) return false
      polozky.push(p)
      bajtov += n
      return true
    }

    await this.o.spravca.vyprazdni()
    // Fotka, ktorú človek odstránil skôr, než odišla: server ani ostatní o nej nevedia, nemá prečo zaberať miesto.
    for (const r of this.o.spravca.riadky.get(this.id)?.values() ?? []) if (r.okruh === okruh && r.spinavy && jeFotka(r)) await this.prijimac.zahodNeposlanuFotku(r)
    for (const r of this.#naOdoslanie(okruh)) {
      if (polozky.length >= LIMITY.obalokVSprave) break
      // Fotka ide sama: kým odchádza, nákup by na ňu inak čakal.
      if ((polozky.length > 0 || !ajFotky) && jeFotka(r) && r.spinavy) break
      this.#planovac.uvolni(r.dok)
      if (r.zmazaneTrvalo) {
        if (!pridaj({ dok: r.dok, nahrobok: 3, bajty: zabalDo(r.dok, 3, kodujNahrobok({ zmazane: this.o.teraz(), prilohy: [] }), true) })) break
        continue
      }
      const cast = r.spinavy
        ? await this.o.spravca.pouzi({ priestor: this.id, dok: r.dok, okruh, druh: r.druh }, (d) => {
            // Čo stojí na chýbajúcom základe, odíde, až keď ho server pošle znova; dovtedy to nie je odoslané.
            if (d.neuplny) return undefined
            const od = zBajtov(r.odoslane)
            if (pokryva(od, d.verzia())) {
              r.spinavy = false
              return []
            }
            return exportPoCastiach(d.doc, od, NAJDLHSI_TEXT)
          })
        : []
      if (cast === undefined) continue
      if (cast.length > 0 && jeFotka(r) && r.vyslane !== true) {
        await this.o.spravca.db.zapis(['dokumenty'], (t) => t.uloz('dokumenty', { ...r, vyslane: true }))
        r.vyslane = true
      }
      let vsetko = true
      for (const text of cast) {
        if (!pridaj({ dok: r.dok, rozsah: rozsahZmeny(text), bajty: zabalDo(r.dok, 1, text) })) {
          vsetko = false
          break
        }
      }
      if (!vsetko) {
        this.#neuplna = true
        break
      }
      const overit = this.#overitZmazanie.delete(r.dok) && r.nahrobok?.druh === 3
      if (overit) this.#overeneZmazanie.set(r.dok, this.o.teraz())
      if (r.overNahrobok || overit) {
        const zmazane = zmazaneOd(r.hlavicka)
        if (!nahrobokNesedi(r)) {
          // Obnovený a hneď znova zmazaný, skôr než obnovenie odišlo: server by lehotu rátal od prvého zmazania.
          const { druh: posledny, zmazane: stare } = r.nahrobok ?? {}
          const zrusit = r.overNahrobok === true && posledny === 3 && stare !== undefined && zmazane !== undefined && stare !== zmazane && !(await this.o.spravca.pouzi({ priestor: this.id, dok: r.dok, okruh, druh: r.druh }, (d) => platneZmazania(d.doc).has(stare)))
          if (zrusit && !pridaj({ dok: r.dok, nahrobok: 4, bajty: zabalDo(r.dok, 4, new Uint8Array()) })) break
          if (!zrusit) {
            delete r.overNahrobok
            if (!overit) continue
          }
        }
        const druh = zmazane === undefined ? 4 : 3
        const text = zmazane === undefined ? new Uint8Array() : kodujNahrobok({ zmazane, prilohy: this.#prilohy(r.dok) })
        // Náhrobok ide až za zmenami dokumentu, aby `zmazane` v obsahu prišlo pred ním.
        if (!pridaj({ dok: r.dok, nahrobok: druh, ...(zmazane === undefined ? {} : { zmazane }), bajty: zabalDo(r.dok, druh, text) })) {
          if (overit) this.#overitZmazanie.add(r.dok)
          break
        }
      }
    }
    return polozky
  }

  async #prijate(m: SpravyServera['prijate']): Promise<void> {
    const v = this.#vLete
    if (v === undefined || v.cislo !== m.cislo || v.okruh !== m.okruh || m.vysledky.length !== v.polozky.length) return
    this.#vLete = undefined
    this.#zmeraj(v.polozky.reduce((n, p) => n + p.bajty.length, 0), this.o.teraz() - v.odoslana)
    if (m.vysledky.every((x) => 'por' in x)) {
      if (v.zostava) this.#ohlasovanie.ciastocne(v.okruh, this.#planovac.najstarsia() ?? this.o.teraz())
      else this.#ohlasovanie.odoslane(v.okruh)
    }
    const st = this.prijimac.stavOkruhu(v.okruh)
    const riadky = new Set<RiadokDokumentu>()
    let prvePor: number | undefined
    let poslednePor = 0
    let posledna: PolozkaOdoslania | undefined
    let vsetkoMam = true
    // Zápis, ktorého obsah už odišiel, môže ešte zlyhať; potvrdenie sa posudzuje až po ňom.
    await this.o.spravca.vyprazdni()
    for (const [i, vysledok] of m.vysledky.entries()) {
      const p = v.polozky[i]!
      const r = this.o.spravca.riadok(this.id, p.dok)
      if (r === undefined) continue
      if ('kod' in vysledok) {
        await this.#odmietnuta(p, vysledok)
        continue
      }
      this.#odmietnute.delete(p.dok)
      this.#pribudlo([p.bajty])
      prvePor ??= vysledok.por
      poslednePor = vysledok.por
      posledna = p
      riadky.add(r)
      if (r.zmazaneTrvalo) {
        delete r.hned_caka
      } else if (p.rozsah !== undefined) {
        const rozsah = p.rozsah
        const mam = await this.o.spravca.pouzi({ priestor: this.id, dok: p.dok, okruh: v.okruh, druh: r.druh }, (d) => this.o.spravca.potvrdene(d, rozsah))
        if (!mam) vsetkoMam = false
      } else if (p.nahrobok !== undefined) {
        r.nahrobok = novyNahrobok(r.nahrobok, p.nahrobok, vysledok.por, this.o.teraz(), p.zmazane)
        if (!nahrobokNesedi(r)) delete r.overNahrobok
      }
    }
    // Vlastné obálky späť neprídu; kurzor ich preskočí, len ak pred nimi v rade nič nechýba a ich obsah
    // je v zariadení naozaj uložený. Inak si ich zariadenie prečíta ako cudzie.
    if (vsetkoMam && prvePor !== undefined && prvePor === st.kurzor + 1 && posledna !== undefined) {
      st.kurzor = poslednePor
      st.stopa = m.stopa ?? naHex(sha256(posledna.bajty).subarray(0, 8))
    } else if (prvePor !== undefined) {
      this.#docitane.delete(v.okruh)
    }
    await this.o.spravca.db.zapis(['dokumenty', 'priestory'], (t) => {
      for (const r of riadky) t.uloz('dokumenty', r)
      t.uloz('priestory', this.riadok)
    })
    this.o.zmenaStavu()
  }

  /** Odmietnutá je len konkrétna obálka; ostatné platia (0002 §4.2). */
  async #odmietnuta(p: PolozkaOdoslania, v: Extract<VysledokObalky, { kod: unknown }>): Promise<void> {
    switch (v.kod) {
      case 'zmazany':
        if ((await this.prijimac.serverHovoriZmazany(p.dok)) !== 'vybavene') {
          // Dôkaz môže byť v tej časti radu, ktorú ešte nemám.
          this.#blokovane.add(p.dok)
          this.#hovoriZmazane.add(p.dok)
          this.#docitane.clear()
        }
        return
      case 'epocha':
      case 'preplnene':
        // Podrobnosť príde hneď za tým v správe `chyba`; dovtedy sa nič ďalšie neposiela.
        this.#posielatOd = this.#casServera() + 2000
        this.#krokNeskor(2100)
        return
      case 'plny':
        this.#blokovane.add(p.dok)
        // Bez fotky sa na serveri nezastavilo nič, na čom by niekomu chýbal text.
        if (p.rozsah !== undefined && this.#jeFotka(p.dok)) this.#bezMiesta.add(p.dok)
        else this.#plne = true
        return
      case 'bez_prava':
      case 'nespravne':
        this.#blokovane.add(p.dok)
        this.#oznacChybu()
        return
    }
  }
}

const kodJeOdmietnutie = (k: KodChybyServera): boolean => k === 'bez_prava' || k === 'nespravne' || k === 'plny'

/** Rozptyl opakovaní; na bezpečnosť nemá vplyv. */
function nahodnyZlomok(): number {
  const b = nahodne(4)
  return (b[0]! * 0x1000000 + b[1]! * 0x10000 + b[2]! * 0x100 + b[3]!) / 0x1_0000_0000
}
