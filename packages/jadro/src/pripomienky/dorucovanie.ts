// SPDX-License-Identifier: MPL-2.0
//
// Upozornenia do zavretej aplikácie (0009 B1). Zariadenie drží na serveri zoznam zašifrovaných balíkov pre seba aj pre
// ostatné moje zariadenia a porovnáva ho so svojím plánom. Žiadny iný plán ani fronta nie sú: po výpadku, páde alebo
// zmene na inom zariadení stačí porovnať znova.

import { adresaSluzby, BUDIKY, type IdHex, naB64, naHex, type SpravaBudiky, type SpravaBudikyMam, type StavBudikov, textNaBajty, zB64, type ZmenaBudikov } from '@poznamkovnik/protokol'
import { cislo, objekt, textAleboNic, zoznamTextov } from '../dokumenty/hodnoty'
import { Chyba } from '../chyby'
import type { Cas, Dorucenie, Dorucovanie, DovodNedorucenia, Id, IdClena, NastaveniaUctu, ObalUpozorneni, Sledovane, StavDorucovania, TextyUpozorneni, UkazaneUpozornenie, Upozornenie, Zaznelo, ZaznamyPlanu } from '../rozhranie'
import { nahodne, sha256 } from '../sifrovanie/primitiva'
import { Hodnota } from '../sledovane'
import type { Odber, ZaznamZariadenia } from '../ucet/dokument'
import { Rad } from '../zamok'
import { novyKlucListkov, podpisovacListkov, zasifrujUpozornenie } from './balik'
import { DEN, pasmoZariadenia } from './cas'
import { type Budik, budik, NAKUP, obsahBalika, PRIDELENE, VYZVA } from './obsah'
import { planUpozorneni } from './plan'
import { type Vyber, vyberNaServer } from './vyber'

/** Na vlastnú zmenu niekto čaká: telefón o chvíľu zamkne (0006, trieda „hneď“). */
const VLASTNA = { po: 1_500, najneskor: 6_000 }
/** Kto zapisuje pripomienky celý večer, nemá minúť denný počet zmien; odchod z aplikácie ich pošle hneď. */
const VLASTNA_CASTO = { po: 20_000, najneskor: 60_000 }
const CASTO_OD = BUDIKY.zapisovZaDen / 3
/** Zmenu odinakiaľ nahrá ten, kto ju urobil; ostatní sa pozrú až po tomto čase a po dočítaní všetkých priestorov. */
const CUDZIA = 20_000
const ROZPTYL = 10_000
/** Priestor, ktorý sa nedá dočítať (rodina bez kľúča), nesmie navždy zastaviť pripomienky z ostatných. */
const BEZ_VSETKYCH = { vlastna: 20_000, cudzia: 300_000 }
/** Kto nedostal odpoveď, pošle to znova. */
const ODPOVED = 30_000
/** Služba prehliadača práve neodpovedá alebo zlyhalo úložisko. */
const PO_CHYBE = 300_000
/** Keď server odmietol aj vlastný zoznam (iné hodiny, iná verzia), skúsi sa to znova, aj keď spojenie trvá celý deň. */
const PO_ODMIETNUTI = 3_600_000
/** Koľko odberov po sebe služba zrušila bez jediného doručenia, kým to aplikácia prizná. */
const ODMIETNUTI = 2
const ODOZVY_PO = 40 * DEN

export interface OkolieDorucovania {
  /** Začne sledovať pripomienky a termíny. */
  zacni(): void
  /** Hodiny servera, kým ich zariadenie pozná: podľa nich sa rozhoduje, čo ešte len bude. */
  teraz(): Cas
  readonly toto: IdHex
  readonly spolocne: boolean
  readonly kluc: Uint8Array
  ja(): IdClena
  nastavenia(): NastaveniaUctu
  /** Zariadenia účtu z jeho dokumentu a tie, ktoré účet odpojil. */
  zariadenia(): { readonly vsetky: readonly ZaznamZariadenia[]; readonly odpojene: ReadonlySet<IdHex> }
  zapis(zmena: { readonly odber?: Odber | null; readonly odozvy?: Readonly<Record<string, number>> }): Promise<void>
  /** `false`, keď spojenie nie je. */
  posli(s: SpravaBudiky): boolean
  zaznelo(kluce: readonly string[]): Promise<void>
  odozva(kluce: readonly string[]): Promise<void>
  nacitaj(): Promise<unknown>
  uloz(stav: UlozeneDorucovanie): Promise<void>
}
/** Čo si zariadenie pamätá len u seba (`miestne`, kľúč `dorucovanie`). */
interface UlozeneDorucovanie {
  /** Doručuje server upozornenia? */
  readonly server: boolean
  /** Zoznam tohto zariadenia, ako ho server naposledy potvrdil. */
  readonly odtlacok: string
  readonly budiky: readonly string[]
  /** Odpojené zariadenia, o ktorých už odber vie; každé ďalšie pozná jeho tajomstvá a treba nový. */
  readonly odpojene: readonly IdHex[]
  readonly odmietnuti: number
}
export interface SpojenieDorucovania {
  readonly pripojene: boolean
  /** Súkromný priestor je dočítaný; dovtedy je zoznam zariadení aj pripomienok možno starý. */
  readonly sukromny: boolean
  readonly vsetky: boolean
}
/** Zoznam jedného zariadenia, ktorý treba zmeniť; bez `ciel` sa odhlasuje toto zariadenie. */
interface Zmena {
  readonly ciel?: Ciel
  /** Odtlačok celého plánu; podľa neho sa spozná, že sa odvtedy nezmenil. */
  readonly podpis: string
  readonly nove: readonly Budik[]
  readonly ostavaju: readonly string[]
}
interface Ciel {
  readonly z: ZaznamZariadenia & { readonly odber: Odber }
  readonly odtlacok: string
  readonly budiky: readonly Budik[]
  readonly vyber: Vyber
}

const odtlacokAdresy = (adresa: string): string => naHex(sha256(textNaBajty(adresa)).subarray(0, 8))
const NIC: ZaznamyPlanu = { pripomienky: [], terminy: [] }

export class DorucovanieZariadenia implements Dorucovanie {
  readonly stav = new Hodnota<StavDorucovania>({ stav: 'vypnute', preco: 'server' }, false)
  readonly #vece = new Map<Id, Hodnota<Dorucenie | undefined>>()
  readonly #rad = new Rad()
  #obal: ObalUpozorneni | undefined
  #zaznamy: ZaznamyPlanu | undefined
  #ulozene: UlozeneDorucovanie = { server: false, odtlacok: '', budiky: [], odpojene: [], odmietnuti: 0 }
  #spojenie: SpojenieDorucovania = { pripojene: false, sukromny: false, vsetky: false }
  #odkedySukromny = 0
  /** Čo má server; `undefined`, kým to na tomto spojení nepovedal. */
  #server: ReadonlyMap<IdHex, StavBudikov> | undefined
  #zapisov = 0
  #vLete: { readonly koniec: Cas; readonly plany: ReadonlyMap<IdHex, string> } | undefined
  /** Naposledy potvrdený plán cudzieho zariadenia; keď sa odvtedy nezmenil môj, zoznam mu niekto zmenil naschvál. */
  readonly #potvrdene = new Map<IdHex, string>()
  #vlastna: { readonly prva: Cas; readonly posledna: Cas } | undefined
  #cudzia: { readonly podpis: string; readonly od: Cas } | undefined
  #pauzaDo = 0
  /**
   * Server poslednú zmenu odmietol. `ine`: boli v nej aj zoznamy iných zariadení, kým nič neprijme, ide len vlastný.
   * `vsetko`: neprešiel ani ten, znova sa skúsi po `#skusPo`.
   */
  #odmietol: 'ine' | 'vsetko' | undefined
  #skusPo = 0
  #poslalIne = false
  #zapina = false
  #zatvorene = false
  #nacitane!: () => void
  readonly #zaznamySu = new Promise<void>((s) => (this.#nacitane = s))
  #casovac: ReturnType<typeof setTimeout> | undefined
  readonly #cakaju = new Set<() => void>()

  constructor(readonly o: OkolieDorucovania) {}

  // ───────── Vstupy ─────────

  pripoj(obal: ObalUpozorneni): void {
    this.#obal = obal
    this.o.zacni()
    void this.#rad.spusti(async () => {
      const u = objekt(await this.o.nacitaj().catch(() => undefined))
      const zDisku = { server: u['server'] === true, odtlacok: textAleboNic(u['odtlacok']) ?? '', budiky: zoznamTextov(u['budiky']), odpojene: zoznamTextov(u['odpojene']), odmietnuti: cislo(u['odmietnuti']) }
      const skorsie = this.#skorsie
      this.#skorsie = undefined
      this.#ulozene = zDisku
      this.#zapamataj(skorsie ?? {})
      await this.#zosuladOdber()
    }).catch(() => {}).then(() => this.prehodnot())
  }

  /** Pripomienky a termíny zo všetkých priestorov; pri vypnutom module prázdne. */
  zmenaZaznamov(z: ZaznamyPlanu): void {
    this.#zaznamy = z
    this.#nacitane()
    this.prehodnot()
  }

  /** Človek práve niečo zmenil na tomto zariadení. */
  mojaZmena(): void {
    const cas = this.o.teraz()
    this.#vlastna = { prva: this.#vlastna?.prva ?? cas, posledna: cas }
    this.prehodnot()
  }

  spojenie(s: SpojenieDorucovania): void {
    const pred = this.#spojenie
    if (pred.pripojene === s.pripojene && pred.sukromny === s.sukromny && pred.vsetky === s.vsetky) return
    this.#spojenie = s
    if (!s.pripojene) {
      const serverMal = this.#server
      this.#server = undefined
      this.#vLete = undefined
      this.#odmietol = undefined
      // Čo server preskočil, lebo zariadenie nepoznal, sa po novom spojení pošle znova; medzitým sa mohlo pripojiť.
      for (const id of this.#potvrdene.keys()) if (serverMal?.has(id) !== true) this.#potvrdene.delete(id)
      this.#hotovo()
    }
    if (s.sukromny && !pred.sukromny) {
      this.#odkedySukromny = this.o.teraz()
      // Kto upozornenia doručuje, ohlásil sa skôr, než odpovedal na otázku o zmenách.
      if (this.#server === undefined && this.#ulozene.server) this.#zapamataj({ server: false, budiky: [] })
    }
    this.prehodnot()
  }

  budikyMam(m: SpravaBudikyMam): void {
    this.#server = new Map(m.zariadenia.map((z) => [z.zariadenie, z]))
    this.#zapisov = m.zapisov
    if (this.#vLete !== undefined) for (const [id, podpis] of this.#vLete.plany) this.#potvrdene.set(id, podpis)
    this.#vLete = undefined
    this.#odmietol = undefined
    const moje = this.#server.get(this.o.toto)
    this.#zapamataj({ server: true, odtlacok: moje?.odtlacok ?? '', budiky: moje?.budiky ?? [] })
    this.#hotovo()
    this.prehodnot()
  }

  chyba(kod: string, skusPo: Cas | undefined): void {
    this.#vLete = undefined
    // Neprijalo sa nič, aj keď medzitým prišla správa o zmene od iného zariadenia.
    this.#potvrdene.clear()
    if (kod === 'preplnene') this.#pauzaDo = skusPo ?? this.o.teraz() + 3_600_000
    else if (this.#poslalIne && this.#odmietol === undefined) {
      this.#odmietol = 'ine'
      this.mojaZmena()
    } else {
      this.#odmietol = 'vsetko'
      this.#skusPo = this.o.teraz() + PO_ODMIETNUTI
    }
    this.#hotovo()
    this.prehodnot()
  }

  /** Aplikácia odchádza do pozadia: čo sa zmenilo, musí odísť hneď (U1). Splní sa po potvrdení alebo keď niet čo poslať. */
  async predPozadim(): Promise<void> {
    if (this.#obal === undefined) return
    // Druhý raz pre to, čo sa zmenilo, kým odchádzala predošlá zmena.
    for (let i = 0; i < 2; i++) {
      await this.#rad.spusti(() => this.#posud(true)).catch(() => {})
      if (this.#vLete === undefined) return
      await new Promise<void>((s) => this.#cakaju.add(s))
    }
  }

  zatvor(): void {
    this.#zatvorene = true
    clearTimeout(this.#casovac)
    this.#hotovo()
  }

  /** Účet z tohto zariadenia odchádza. Zrušený odber služba odmietne a server naň zabudne, aj keď sa tu už nikto nepripojí. */
  async odhlasPrehliadac(): Promise<void> {
    const push = this.#push
    this.#obal = undefined
    await push?.zrus().catch(() => {})
  }

  // ───────── Zapnutie na tomto zariadení ─────────

  get #push(): ObalUpozorneni['push'] {
    return this.#obal?.push
  }

  async zapni(): Promise<StavDorucovania> {
    const push = this.#push
    // Otázka prehliadača musí nasledovať hneď po ťuknutí, preto pred ňou nesmie byť žiadne čakanie.
    if (push?.povolenie() === 'mozno') await push.opytajSa().catch(() => {})
    this.#zapina = true
    try {
      await this.#rad.spusti(() => this.#zosuladOdber())
    } catch (e) {
      throw new Chyba('offline', 'odber sa nepodarilo založiť', { cause: e })
    } finally {
      this.#zapina = false
    }
    this.mojaZmena()
    await this.#zaznamySu
    this.#prepocitajStav()
    return this.stav.nahliadni()
  }

  async vypni(): Promise<void> {
    await this.#rad.spusti(async () => {
      await this.o.zapis({ odber: null })
      await this.#push?.zrus().catch(() => {})
    })
    this.mojaZmena()
  }

  #mojOdber(): Odber | undefined {
    return this.o.zariadenia().vsetky.find((z) => z.id === this.o.toto)?.odber
  }

  /** Porovná odber v prehliadači s tým, čo je v účte; keď treba, založí nový s novým kľúčom. */
  async #zosuladOdber(): Promise<void> {
    const push = this.#push
    const mam = this.#mojOdber()
    if (push === undefined || this.o.spolocne || (mam === undefined && !this.#zapina)) return
    if (push.povolenie() !== 'povolene') {
      if (mam !== undefined) await this.o.zapis({ odber: null })
      return
    }
    const odpojene = [...this.o.zariadenia().odpojene]
    const { odpojene: zname, odmietnuti } = this.#ulozene
    const skutocny = await push.odber().catch(() => undefined)
    const zrusilaSluzba = mam !== undefined && (mam.adresa === this.#odmietnuta || this.#zoServera(this.o.toto, mam)?.zruseny === true)
    const plati =
      mam !== undefined && skutocny !== undefined && !zrusilaSluzba && odpojene.every((id) => zname.includes(id)) &&
      skutocny.adresa === mam.adresa && naB64(skutocny.p256dh) === mam.p256dh && naB64(skutocny.auth) === mam.auth
    const okolo = { povod: push.povod, jazyk: this.#obal!.jazyk(), pasmo: pasmoZariadenia() }
    if (plati) {
      if (mam.povod !== okolo.povod || mam.jazyk !== okolo.jazyk || mam.pasmo !== okolo.pasmo) await this.o.zapis({ odber: { ...mam, ...okolo } })
      return
    }
    const { verejny, tajny } = await novyKlucListkov()
    const novy = await push.prihlas(zB64(verejny))
    if (adresaSluzby(novy.adresa) === undefined) {
      this.#neznamaSluzba = true
      await push.zrus()
      if (mam !== undefined) await this.o.zapis({ odber: null })
      return
    }
    this.#zapamataj({ odpojene, odmietnuti: zrusilaSluzba ? odmietnuti + 1 : odmietnuti })
    await this.o.zapis({ odber: { adresa: novy.adresa, p256dh: naB64(novy.p256dh), auth: naB64(novy.auth), kluc: verejny, tajny, ...okolo, od: this.o.teraz() } })
    // Zapína ho človek, alebo starý odber prestal platiť; tak či tak sa na nový zoznam čaká.
    this.mojaZmena()
  }
  #neznamaSluzba = false

  /** Musí sa odber vymeniť alebo doplniť? Lacná otázka pred `#zosuladOdber`, aby sa prehliadača nepýtalo po každej zmene. */
  #odberTreba(): boolean {
    const mam = this.#mojOdber()
    if (mam === undefined || this.#push === undefined) return false
    if (this.#push.povolenie() !== 'povolene' || mam.jazyk !== this.#obal!.jazyk() || mam.pasmo !== pasmoZariadenia()) return true
    return this.#spojenie.sukromny && (this.#zoServera(this.o.toto, mam)?.zruseny === true || [...this.o.zariadenia().odpojene].some((id) => !this.#ulozene.odpojene.includes(id)))
  }

  // ───────── Čo zaznelo, kým bola aplikácia zavretá ─────────

  async ukazane(co: readonly UkazaneUpozornenie[]): Promise<void> {
    if (co.length === 0) return
    if (this.#ulozene.odmietnuti > 0) this.#zapamataj({ odmietnuti: 0 })
    await this.#zaznamySu
    for (const x of co) await (x.odozva ? this.o.odozva(this.#rozloz(x)) : this.o.zaznelo(this.#rozloz(x)))
  }
  /** Kľúče toho, čo upozornenie ukázalo; súhrn sa rozloží podľa plánu z času, keď zaznel. */
  #rozloz({ kluc, kedy }: UkazaneUpozornenie): readonly string[] {
    const plan = planUpozorneni(kedy, this.#zaznamy ?? NIC, { ja: this.o.ja(), pasmo: pasmoZariadenia(), tiche_hodiny: this.o.nastavenia().tiche_hodiny, zaznelo: this.#odozvy(this.o.toto), dopredu: 0, lenBuduce: true })
    return [VYZVA, NAKUP, PRIDELENE].includes(kluc) ? [] : (plan.find((u) => u.kluc === kluc)?.kluce ?? [kluc])
  }

  /** Odozvu ostatné moje zariadenia potrebujú, len keď od nej závisí ďalšie upozornenie. */
  async odozva(kluce: readonly string[]): Promise<void> {
    const mam = this.#mojOdber()
    if (mam === undefined) return
    const doteraz = this.#odozvy(this.o.toto)
    const cas = this.o.teraz()
    const nove = new Map([...doteraz, ...kluce.filter((k) => !doteraz.has(k)).map((k): [string, Zaznelo] => [k, { kedy: cas, odozva: cas }])])
    const podpis = (odozvy: ReadonlyMap<string, Zaznelo>): string => this.#vyber(mam, odozvy, 0).upozornenia.map((u) => u.kluc).join()
    if (podpis(nove) === podpis(doteraz)) return
    await this.o.zapis({ odozvy: Object.fromEntries([...nove].filter(([, z]) => z.kedy > cas - ODOZVY_PO).map(([k, z]) => [k, z.kedy])) })
  }

  #odozvy(id: IdHex): ReadonlyMap<string, Zaznelo> {
    return new Map(Object.entries(this.o.zariadenia().vsetky.find((z) => z.id === id)?.odozvy ?? {}).map(([k, kedy]) => [k, { kedy, odozva: kedy }]))
  }

  // ───────── Plán ─────────

  #vyber({ pasmo }: Pick<Odber, 'pasmo'>, odozvy: ReadonlyMap<string, Zaznelo>, dnes: number): Vyber {
    return vyberNaServer(this.o.teraz(), this.#zaznamy ?? NIC, { ja: this.o.ja(), pasmo, tiche_hodiny: this.o.nastavenia().tiche_hodiny, odozvy, dnes })
  }

  /** Čo má server pre odber, ktorý zariadenie práve má; zoznam starého odberu sa neráta. */
  #zoServera(id: IdHex, odber: Odber): StavBudikov | undefined {
    const s = this.#server?.get(id)
    return s?.odtlacok === odtlacokAdresy(odber.adresa) ? s : undefined
  }

  /** Zariadenia účtu, ktoré majú dostávať upozornenia, a čo má byť na ich zoznamoch. */
  #ciele(): readonly Ciel[] {
    const { vsetky, odpojene } = this.o.zariadenia()
    const skryty = this.o.nastavenia().skryt_text_upozorneni
    return vsetky
      .filter((z): z is Ciel['z'] => z.odber !== undefined && !odpojene.has(z.id) && (z.id === this.o.toto || this.#zoServera(z.id, z.odber)?.zruseny !== true))
      .sort((a, b) => a.odber.od - b.odber.od || (a.id < b.id ? -1 : 1))
      .slice(0, BUDIKY.zariadeni)
      .map((z) => {
        const vyber = this.#vyber(z.odber, this.#odozvy(z.id), this.#zoServera(z.id, z.odber)?.dnes ?? 0)
        const vytvor = (kedy: Cas, u?: Upozornenie): Budik => budik(this.o.kluc, z.id, z.odber, skryty, kedy, u)
        return { z, odtlacok: odtlacokAdresy(z.odber.adresa), vyber, budiky: [...vyber.upozornenia.map((u) => vytvor(u.kedy, u)), ...(vyber.vyzva === undefined ? [] : [vytvor(vyber.vyzva)])] }
      })
  }

  // ───────── Porovnanie a odoslanie ─────────

  /** Odber pre zvončeky (0019, 0022): `null` = upozornenia tu zapnuté nie sú, `undefined` = ešte sa to nevie. */
  odberZvonceka(): Odber | null | undefined {
    const mam = this.#mojOdber()
    if (mam === undefined) return null
    const s = this.stav.nahliadni()
    // Keď služba odmietla už viac odberov, tento je nový a skúsiť ho treba; inak by sa nikdy nezistilo, že už platí.
    return s.stav === 'zapnute' || s.preco === 'sluzba' ? mam : undefined
  }
  texty(jazyk: string): Promise<TextyUpozorneni> | undefined {
    return this.#obal?.texty(jazyk)
  }
  /** Služba odber odmietla pri zvončeku; tento priestor by sa o tom dozvedel až pri ďalšej pripomienke. */
  odberNeplati(adresa: string): void {
    this.#odmietnuta = adresa
    this.over()
  }
  #odmietnuta = ''

  /** Človek sa vrátil do aplikácie; prehliadač mohol odber medzitým vymeniť alebo zrušiť. */
  over(): void {
    if (this.#obal !== undefined) void this.#rad.spusti(() => this.#zosuladOdber()).catch(() => {}).then(() => this.prehodnot())
  }

  prehodnot(): void {
    if (this.#obal === undefined || this.#zatvorene) return
    clearTimeout(this.#casovac)
    // Zmeny, ktoré prišli naraz, sa posúdia raz.
    this.#casovac = setTimeout(() => void this.#rad.spusti(() => this.#posud(false)).catch(() => this.#znovaO(PO_CHYBE)), 50)
  }
  #znovaO(ms: number): void {
    clearTimeout(this.#casovac)
    if (!this.#zatvorene) this.#casovac = setTimeout(() => this.prehodnot(), Math.min(Math.max(ms, 100), 2_000_000_000))
  }
  #hotovo(): void {
    for (const s of this.#cakaju) s()
    this.#cakaju.clear()
  }

  async #posud(hned: boolean): Promise<void> {
    if (this.#zatvorene || this.#obal === undefined || this.#zaznamy === undefined) return
    if (this.#odberTreba()) await this.#zosuladOdber()
    const cas = this.o.teraz()
    const ciele = this.#ciele()
    this.#prepocitajStav(ciele)
    if (this.#vLete !== undefined) {
      if (this.#vLete.koniec > cas) return this.#znovaO(this.#vLete.koniec - cas)
      this.#vLete = undefined
      this.#hotovo()
    }
    const zmeny = this.#rozdiel(this.#odmietol === undefined ? ciele : ciele.filter((c) => c.z.id === this.o.toto))
    if (zmeny.length === 0) {
      if (this.#odmietol === 'vsetko') {
        // Čo prekážalo, človek medzitým zmenil; server má pre toto zariadenie presne to, čo má mať.
        this.#odmietol = 'ine'
        this.#prepocitajStav(ciele)
      }
      if (this.#server !== undefined) this.#vlastna = undefined
      this.#cudzia = undefined
      // Prvé upozornenie o chvíľu zaznie a zoznam sa skráti; vtedy treba stav pre obrazovku povedať znova.
      return this.#znovaO(Math.min(...ciele.flatMap((c) => c.budiky.slice(0, 1).map((b) => b.kedy - cas + 1000)), 3_600_000))
    }
    if (this.#server === undefined) return
    const kedy = Math.max(this.#pauzaDo, this.#odmietol === 'vsetko' ? this.#skusPo : 0, hned && (this.#vlastna !== undefined || this.#spojenie.vsetky) ? 0 : this.#kedySmie(zmeny))
    if (kedy > cas) return this.#znovaO(kedy - cas)
    await this.#posli(zmeny)
  }

  #kedySmie(zmeny: readonly Zmena[]): Cas {
    const podpis = zmeny.map((z) => z.podpis).join('|')
    if (this.#cudzia?.podpis !== podpis) this.#cudzia = { podpis, od: this.o.teraz() + (nahodne(1)[0]! / 256) * ROZPTYL }
    const bezVsetkych = (ms: number): Cas => (this.#spojenie.vsetky ? 0 : this.#spojenie.sukromny ? this.#odkedySukromny + ms : Infinity)
    if (this.#vlastna === undefined) return Math.max(this.#cudzia.od + CUDZIA, bezVsetkych(BEZ_VSETKYCH.cudzia))
    const { po, najneskor } = this.#zapisov >= CASTO_OD ? VLASTNA_CASTO : VLASTNA
    return Math.max(Math.min(this.#vlastna.posledna + po, this.#vlastna.prva + najneskor), bezVsetkych(BEZ_VSETKYCH.vlastna))
  }

  /** Zoznamy, ktoré sa líšia od plánu; v jednej správe je najviac toľko nových balíkov, koľko unesie. */
  #rozdiel(ciele: readonly Ciel[]): Zmena[] {
    if (this.#server === undefined) return []
    const von: Zmena[] = []
    let novych = 0
    for (const ciel of ciele) {
      const { id, odber } = ciel.z
      const mam = this.#zoServera(id, odber)
      if (mam?.zruseny === true) continue
      if (!this.#server.has(id) && ciel.budiky.length === 0) continue
      const maServer = new Set(mam?.budiky)
      const nove = ciel.budiky.filter((b) => !maServer.has(b.id))
      const ostavaju = ciel.budiky.flatMap((b) => (maServer.has(b.id) ? [b.id] : []))
      if (mam !== undefined && nove.length === 0 && ostavaju.length === maServer.size) continue
      const podpis = `${id}:${ciel.odtlacok}:${ciel.budiky.map((b) => b.id).join()}`
      // Tento zoznam som už raz nahral a niekto ho odvtedy zmenil, hoci u mňa sa nezmenilo nič: má novšiu verziu
      // aplikácie alebo novšie údaje. Svoj zoznam si nakoniec určí samo zariadenie, ktorému patrí.
      if (id !== this.o.toto && this.#potvrdene.get(id) === podpis) continue
      if (novych + nove.length > BUDIKY.naZariadenie) break
      novych += nove.length
      von.push({ ciel, podpis, nove, ostavaju })
    }
    if (this.#server.has(this.o.toto) && this.#mojOdber() === undefined) von.push({ podpis: `${this.o.toto}:`, nove: [], ostavaju: [] })
    return von
  }

  async #posli(zmeny: readonly Zmena[]): Promise<void> {
    const skryty = this.o.nastavenia().skryt_text_upozorneni
    const zoznamy: ZmenaBudikov[] = []
    const upozornenia: Uint8Array[] = []
    for (const { ciel, nove, ostavaju } of zmeny) {
      if (ciel === undefined) {
        zoznamy.push({ zariadenie: this.o.toto, adresa: null, kluc: null, ostavaju: [], nove: [] })
        continue
      }
      const { odber } = ciel.z
      const [texty, listok] = await Promise.all([this.#obal!.texty(odber.jazyk), podpisovacListkov({ verejny: odber.kluc, tajny: odber.tajny }, odber.adresa, odber.povod)])
      const kluce = { p256dh: zB64(odber.p256dh), auth: zB64(odber.auth) }
      const hotove = await Promise.all(nove.map(async (b) => ({ id: b.id, kedy: b.kedy, listok: await listok(b.kedy), balik: await zasifrujUpozornenie(kluce, obsahBalika(b, odber, skryty, texty)) })))
      zoznamy.push({ zariadenie: ciel.z.id, adresa: odber.adresa, kluc: zB64(odber.kluc), ostavaju, nove: hotove.map(({ id, kedy, listok: l }) => ({ id, kedy, listok: l })) })
      upozornenia.push(...hotove.map((h) => h.balik))
    }
    if (this.#server === undefined || !this.o.posli({ zoznamy, upozornenia })) return
    this.#vlastna = undefined
    this.#poslalIne = zmeny.some((z) => z.ciel !== undefined && z.ciel.z.id !== this.o.toto)
    this.#vLete = { koniec: this.o.teraz() + ODPOVED, plany: new Map(zmeny.flatMap(({ ciel, podpis }) => (ciel === undefined ? [] : [[ciel.z.id, podpis]]))) }
    this.#znovaO(ODPOVED)
  }

  /** Server sa mohol ohlásiť skôr, než sa prečítalo, čo si zariadenie pamätá; nesmie to prepísať. */
  #skorsie: Partial<UlozeneDorucovanie> | undefined = {}
  #zapamataj(zmena: Partial<UlozeneDorucovanie>): void {
    const nove = { ...this.#ulozene, ...zmena }
    if (JSON.stringify(nove) === JSON.stringify(this.#ulozene)) return
    this.#ulozene = nove
    if (this.#skorsie !== undefined) return void (this.#skorsie = { ...this.#skorsie, ...zmena })
    void this.o.uloz(nove).catch(() => {})
  }

  // ───────── Pravda pre obrazovku ─────────

  pre(id: Id): Sledovane<Dorucenie | undefined> {
    let v = this.#vece.get(id)
    if (v === undefined) {
      this.#vece.set(id, (v = new Hodnota<Dorucenie | undefined>(undefined, false)))
      this.prehodnot()
    }
    return v
  }

  #vypocitajStav(ciele: readonly Ciel[]): StavDorucovania {
    const vypnute = (preco: DovodNedorucenia): StavDorucovania => ({ stav: 'vypnute', preco })
    if (this.o.spolocne) return vypnute('spolocne')
    const push = this.#push
    if (push === undefined || this.#neznamaSluzba) return vypnute('nevie')
    if (!this.#ulozene.server || this.#odmietol === 'vsetko') return vypnute('server')
    const povolenie = push.povolenie()
    if (povolenie === 'odmietnute' || povolenie === 'plocha' || povolenie === 'nevie') return vypnute(povolenie)
    if (povolenie === 'mozno' || this.#mojOdber() === undefined) return vypnute('nezapnute')
    if (this.#ulozene.odmietnuti >= ODMIETNUTI) return vypnute('sluzba')
    return ciele.some((c) => c.z.id === this.o.toto) ? { stav: 'zapnute' } : vypnute('vela_zariadeni')
  }

  #prepocitajStav(ciele = this.#ciele()): void {
    if (this.#obal === undefined || this.#zaznamy === undefined) return
    const novy = this.#vypocitajStav(ciele)
    if (!this.stav.nacitane() || JSON.stringify(novy) !== JSON.stringify(this.stav.nahliadni())) this.stav.nastav(novy)
    if (this.#vece.size === 0) return
    const moj = ciele.find((c) => c.z.id === this.o.toto)
    const potvrdene = new Set(moj !== undefined && this.#ulozene.odtlacok === moj.odtlacok ? this.#ulozene.budiky : [])
    const vyber = moj?.vyber ?? this.#vyber({ pasmo: pasmoZariadenia() }, new Map(), 0)
    // Rozhoduje najbližšie upozornenie na vec.
    const najblizsie = new Map<Id, Dorucenie>()
    const zarad = (u: Upozornenie, d: Dorucenie): void => {
      for (const p of u.polozky) if (!najblizsie.has(p.zaznam.id)) najblizsie.set(p.zaznam.id, d)
    }
    if (novy.stav === 'vypnute') for (const u of vyber.upozornenia) zarad(u, { stav: 'len_otvorena', preco: novy.preco })
    else {
      const caka: Dorucenie = this.#pauzaDo > this.o.teraz() ? { stav: 'len_otvorena', preco: 'dnes_dost' } : { stav: 'posiela_sa' }
      for (const b of moj?.budiky ?? []) if (b.u !== undefined) zarad(b.u, potvrdene.has(b.id) ? { stav: 'pride' } : caka)
    }
    for (const u of vyber.vynechane) zarad(u, { stav: 'len_otvorena', preco: novy.stav === 'vypnute' ? novy.preco : 'vela' })
    const neskor: Dorucenie = novy.stav === 'vypnute' ? { stav: 'len_otvorena', preco: novy.preco } : { stav: 'neskor' }
    for (const [id, h] of this.#vece) {
      const nove = najblizsie.get(id) ?? (vyber.neskor.has(id) ? neskor : undefined)
      if (!h.nacitane() || JSON.stringify(nove) !== JSON.stringify(h.nahliadni())) h.nastav(nove)
    }
  }
}
