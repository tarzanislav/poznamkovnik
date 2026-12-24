// SPDX-License-Identifier: MPL-2.0
//
// Rozpočet (0001 §5 M14, 0013). V priestore je jeden: v mojom súkromný, v rodine v okruhu `dospeli`. Základ (mena, kategórie,
// pravidelné platby) je jeden dokument, transakcie sú po rokoch. Id oboch sú odvodené, takže dvaja, čo začnú naraz bez
// internetu, píšu do toho istého rozpočtu.

import type { LoroMap } from 'loro-crdt'
import { Chyba, esteNieJe } from '../chyby'
import { jeSuma } from '../dni/zaznamy'
import { anoAleboNic, bezPrazdnych, cislo, nastavPole, objekt, overVelkost, text, textAleboNic, vyprazdniMapu } from '../dokumenty/polia'
import type { Dok, Kam } from '../dokumenty/spravca'
import { noveId } from '../pomocky'
import { datumZoDna, naMiestny, pasmoZariadenia } from '../pripomienky/cas'
import { platneDo } from '../pripomienky/zaznamy'
import type {
  CielPresunu, Datum, Id, IdClena, IdPriestoru, KamUlozit, KategoriaRozpoctu, LimitRozpoctu, Mena, Novy, OtvorenyRozpocet, PravidelnaPlatba, Rozpocet, Rozpocty, Sledovane, Transakcia, Vratitelne, Zaznam, Zmena, Zrus,
} from '../rozhranie'
import { dalsiaSplatnost } from '../rozpocet/platby'
import { dosiahnuteLimity, KATEGORIE_ROZPOCTU, mesiacRozpoctu, OSTATNE, prehladMesiaca } from '../rozpocet/pocty'
import { DRUHY_TRANSAKCIE, jeDatumRozpoctu, jeMena, overKategoriu, overPlatbu, overRozpocet, overTransakciu, idVydavkov, POSLEDNY_ROK, PRVY_ROK, vydavokZPlatby } from '../rozpocet/zaznamy'
import { Hodnota } from '../sledovane'
import { KolekciaLoro, type PopisKolekcie } from './kolekcia'
import { jedinyDokument, type KontextPriestoru, OKRUHY, overPisanie, vratitelne } from './kontext'

type Surovy = Readonly<Record<string, unknown>>

export const DOKUMENT_ROZPOCTU = 'rozpocet-zaklad'
const DOKUMENT_ROKA = 'rozpocet'
/**
 * Kam platbu posunulo „Zaplatené“; dve súbežné ostanú obe a platí neskoršie, ako pri termínoch (0001 §5 M7). Kľúč je deň a značka
 * ťuknutia, takže „Vrátiť“ zruší len to svoje, aj keď o druhom ešte nevie.
 */
const POSUNUTE = 'posunute_na'
const denPosunu = (kluc: string): Datum => kluc.slice(0, 10)
/** Tie isté značky vo výdavku: kým ho drží aspoň jedno nevrátené „Zaplatené“, je zapísaný. */
const ZAPLATENE = 'zaplatene'
/**
 * Mena a začiatok mesiaca z účtu, ktorý sa pripojil k tomuto. Vtedy sa ešte nevie, či cieľový účet svoj rozpočet má, preto
 * platia, len keď si ich nikto nezvolil.
 */
const PREVZATE = 'prevzate'

/**
 * Mena, v ktorej rozpočet kto začal: značka → `{ mena, kedy }`. Dvaja dospelí bez internetu ho môžu začať každý v inej; platí tá
 * skoršia, aby sa sumy toho, kto už zapisuje, nezačali rátať v inej. Čo si potom niekto zvolí v nastavení, je v `mena`.
 */
const ZACIATKY = 'zaciatky'
const zoZaciatkov = (h: Surovy): readonly Mena[] =>
  Object.entries(objekt(h[ZACIATKY]))
    .map(([k, x]) => ({ k, mena: mena(objekt(x)['mena']), kedy: cislo(objekt(x)['kedy']) }))
    .sort((a, b) => a.kedy - b.kedy || (a.k < b.k ? -1 : 1))
    .flatMap((x) => x.mena ?? [])
/** Kým server základ spoločného rozpočtu nepotvrdil, mena je napísaná aj pri sume (`mena_zo_zaciatku`). */
const ZO_ZACIATKU = 'mena_zo_zaciatku'

const nieco = (h: unknown): string | undefined => textAleboNic(h)?.trim() || undefined
const suma = (h: unknown): number | undefined => (jeSuma(h) && h > 0 ? h : undefined)
const mena = (h: unknown): Mena | undefined => (jeMena(h) ? h : undefined)
export const jeVstavana = (id: Id): id is keyof typeof KATEGORIE_ROZPOCTU => Object.hasOwn(KATEGORIE_ROZPOCTU, id)

const POPIS_KATEGORII: PopisKolekcie<KategoriaRozpoctu> = {
  dokument: DOKUMENT_ROZPOCTU,
  koren: 'kategorie',
  polia: ['nazov', 'druh', 'ikona', 'limit', 'prenasat_zostatok'],
  vzdy: Object.keys(KATEGORIE_ROZPOCTU),
  zoSurovych: (s, id) =>
    bezPrazdnych({
      nazov: text(s['nazov']),
      druh: jeVstavana(id) ? KATEGORIE_ROZPOCTU[id] : s['druh'] === 'prijem' ? 'prijem' : 'vydavok',
      ikona: textAleboNic(s['ikona']),
      limit: suma(s['limit']),
      prenasat_zostatok: anoAleboNic(s['prenasat_zostatok']),
    }),
  over: overKategoriu,
}

const POPIS_TRANSAKCII: PopisKolekcie<Transakcia> = {
  dokument: DOKUMENT_ROKA,
  koren: 'transakcie',
  polia: ['datum', 'suma', 'mena', 'druh', 'kategoria', 'poznamka', 'platil', 'pravidelna'],
  zoSurovych: (s) =>
    bezPrazdnych({
      datum: jeDatumRozpoctu(s['datum']) ? s['datum'] : '',
      suma: suma(s['suma']) ?? 0,
      mena: mena(s['mena']),
      druh: s['druh'] as Transakcia['druh'],
      kategoria: textAleboNic(s['kategoria']),
      poznamka: nieco(s['poznamka']),
      platil: textAleboNic(s['platil']),
      pravidelna: textAleboNic(s['pravidelna']),
      z_ineho_roka: anoAleboNic(s['z_ineho_roka']),
      mena_zo_zaciatku: anoAleboNic(s[ZO_ZACIATKU]),
    }),
  over: overTransakciu,
  lenMetodou: ['z_ineho_roka', ZAPLATENE, ZO_ZACIATKU],
  drzi: ZAPLATENE,
}
/** Čo sa nedá prečítať alebo je druhu z novšej verzie, sa neukáže ani neráta: nevieme, či peniaze pribudli, alebo ubudli. */
const jeCitatelna = (t: Transakcia): boolean => t.suma > 0 && t.datum !== '' && (DRUHY_TRANSAKCIE as readonly unknown[]).includes(t.druh)

const POPIS_PLATIEB: PopisKolekcie<PravidelnaPlatba> = {
  dokument: DOKUMENT_ROZPOCTU,
  koren: 'pravidelne',
  polia: ['nazov', 'suma', 'mena', 'kategoria', 'opakovanie', 'dalsia', 'kroky', 'pripomienka', 'vytvarat_same'],
  lenMetodou: [POSUNUTE, ZO_ZACIATKU],
  zoSurovych: (s) =>
    bezPrazdnych({
      nazov: text(s['nazov']),
      suma: suma(s['suma']) ?? 0,
      mena: mena(s['mena']),
      kategoria: textAleboNic(s['kategoria']),
      opakovanie: text(s['opakovanie']),
      dalsia: platneDo(jeDatumRozpoctu(s['dalsia']) ? s['dalsia'] : '', Object.keys(objekt(s[POSUNUTE])).map(denPosunu)),
      kroky: Array.isArray(s['kroky']) ? s['kroky'].filter((x): x is number => Number.isInteger(x) && x >= 0) : undefined,
      pripomienka: textAleboNic(s['pripomienka']),
      vytvarat_same: anoAleboNic(s['vytvarat_same']),
      mena_zo_zaciatku: anoAleboNic(s[ZO_ZACIATKU]),
    }),
  over: overPlatbu,
  // Kto dátum určí sám, tomu platí; staré „Zaplatené“ ho už neposunie.
  priUprave: (m, zmena) => {
    if (zmena['dalsia'] != null) vyprazdniMapu(m.ensureMergeableMap(POSUNUTE))
  },
}

/** Kolekcia v okruhu rozpočtu; kam záznam patrí, sa preto nehovorí. Prvý zápis rozpočet založí. */
class VRozpocte<T extends Zaznam> extends KolekciaLoro<T> {
  /** `neista`: mena, ktorú treba pri novej sume napísať, lebo rozpočet mohol súbežne začať niekto v inej. */
  constructor(k: KontextPriestoru, popis: PopisKolekcie<T>, kam: Kam, readonly zaloz: () => Promise<unknown>, readonly neista: () => Promise<Mena | undefined> = async () => undefined) {
    super(k, popis, kam, () => undefined)
  }
  override async pridaj(novy: Novy<T>, _kam?: KamUlozit, navyse?: (m: LoroMap) => void): Promise<T> {
    this.popis.over?.(novy, true)
    await this.zaloz()
    const neista = mena((novy as Surovy)['mena']) === undefined ? await this.neista() : undefined
    return super.pridaj(neista === undefined ? novy : { ...novy, mena: neista }, { okruh: OKRUHY[this.kam.okruh]! }, (m) => {
      if (neista !== undefined) m.set(ZO_ZACIATKU, true)
      navyse?.(m)
    })
  }
  override async uprav(id: Id, zmena: Zmena<T>): Promise<void> {
    this.popis.over?.(zmena, false)
    await this.zaloz()
    return super.uprav(id, zmena)
  }
}
class Kategorie extends VRozpocte<KategoriaRozpoctu> {
  override async zmaz(id: Id): Promise<Vratitelne> {
    if (Object.values<string>(OSTATNE).includes(id)) throw new Chyba('neplatne', 'Ostatné sa nemažú, sú v nich veci bez kategórie')
    return super.zmaz(id)
  }
}

/** Zmeny, ktoré prišli naraz, sa prepočítajú raz. */
function naraz(f: () => void): () => void {
  let planovane = false
  return () => {
    if (planovane) return
    planovane = true
    queueMicrotask(() => {
      planovane = false
      f()
    })
  }
}
const nastavZmenene = <T>(h: Hodnota<T>, nove: T): void => {
  if (!h.nacitane() || JSON.stringify(nove) !== JSON.stringify(h.nahliadni())) h.nastav(nove)
}
const rokZ = (datum: Datum): number => Number(datum.slice(0, 4))

/** Jeden rozpočet: čo je v zálohe. */
export interface RozpocetZalohy {
  readonly mena: Mena
  readonly zaciatok_mesiaca: number
  readonly kategorie: readonly KategoriaRozpoctu[]
  readonly pravidelne: readonly PravidelnaPlatba[]
  readonly transakcie: readonly Transakcia[]
}

export class RozpocetJadra implements OtvorenyRozpocet {
  readonly #kam: Kam
  #zaklad: Promise<Dok> | undefined
  readonly hlavicka = new Hodnota<Rozpocet | undefined>(undefined, false, () => void this.#otvor().then((d) => this.#zmenaHlavicky(d), () => {}))
  readonly kategorie: Kategorie
  readonly pravidelne: VRozpocte<PravidelnaPlatba>
  readonly #roky = new Map<number, VRozpocte<Transakcia>>()
  readonly #rozsahy = new Map<string, Hodnota<readonly Transakcia[]>>()

  constructor(
    readonly k: KontextPriestoru,
    readonly okruh: 0 | 1,
    readonly vCieli: (priestor: string) => RozpocetJadra | undefined,
  ) {
    this.#kam = jedinyDokument(k, okruh, DOKUMENT_ROZPOCTU)
    this.kategorie = new Kategorie(k, POPIS_KATEGORII, this.#kam, () => this.#zaloz())
    this.pravidelne = new VRozpocte(k, POPIS_PLATIEB, this.#kam, () => this.#zaloz(), () => this.#neistaMena())
  }

  get id(): Id {
    return this.#kam.dok
  }

  // ───────── Hlavička ─────────

  #otvor(): Promise<Dok> {
    return (this.#zaklad ??= this.k.spravca.otvor(this.#kam).catch((e: unknown) => {
      this.#zaklad = undefined
      throw e
    }))
  }

  #zmenaHlavicky(d: Dok): void {
    const h = d.doc.getMap('hlavicka').toJSON() as Surovy
    const prevzate = objekt(h[PREVZATE])
    const zaciatok = cislo(h['zaciatok_mesiaca'], cislo(prevzate['zaciatok_mesiaca']))
    nastavZmenene(this.hlavicka, {
      id: this.id,
      nazov: text(h['nazov']),
      mena: mena(h['mena']) ?? zoZaciatkov(h)[0] ?? mena(prevzate['mena']) ?? 'EUR',
      zaciatok_mesiaca: Number.isInteger(zaciatok) && zaciatok >= 1 && zaciatok <= 28 ? zaciatok : 1,
      vytvorene: cislo(h['vytvorene']),
      upravene: cislo(h['upravene']),
      vytvoril: text(h['vytvoril'], this.k.ja),
      priestor: this.k.id,
      okruh: OKRUHY[this.okruh]!,
    })
  }

  /** `zaciatok`: mena, v ktorej sa rozpočet začína, keď ešte nie je. */
  async #zmenHlavicku(ucel: string, f: (h: LoroMap, novy: boolean) => void, zaciatok?: Mena): Promise<void> {
    overPisanie(this.k, this.okruh)
    await this.k.spravca.zmen(await this.#otvor(), ucel, (doc) => {
      const h = doc.getMap('hlavicka')
      const novy = h.get('vytvorene') === undefined
      if (novy) {
        h.set('vytvorene', this.k.teraz())
        h.set('vytvoril', this.k.ja)
        if (zaciatok !== undefined) h.ensureMergeableMap(ZACIATKY).set(noveId(this.k.teraz()), { mena: zaciatok, kedy: this.k.teraz() })
      }
      f(h, novy)
      h.set('upravene', this.k.teraz())
    })
  }

  async #zaloz(): Promise<void> {
    overPisanie(this.k, this.okruh)
    if ((await this.#otvor()).doc.getMap('hlavicka').get('vytvorene') === undefined) await this.#zmenHlavicku('novy', () => {}, 'EUR')
  }
  /** Mena spoločného rozpočtu, o ktorom server ešte nevie, a preto ani nikto iný. Súkromný začínam len ja. */
  async #neistaMena(): Promise<Mena | undefined> {
    return this.okruh === 1 && this.k.spravca.riadok(this.k.id, this.id)?.odoslane === undefined ? (await this.#hlavickaTeraz()).mena : undefined
  }
  /** Sumy, ktoré si menu nesú len pre istotu, sa pri zmene meny správajú ako ostatné. Keď naozaj začali dvaja v rôznej, nie. */
  async #zmenMenuZoZaciatku(z: Mena, na: Mena): Promise<void> {
    if (this.okruh === 0 || z === na || new Set(zoZaciatkov((await this.#otvor()).doc.getMap('hlavicka').toJSON() as Surovy)).size > 1) return
    for (const k of [this.pravidelne, ...this.#znameRoky().map((r) => this.#rok(r))] as VRozpocte<Transakcia | PravidelnaPlatba>[])
      for (const t of await k.vsetky.pripravene()) if (t.mena_zo_zaciatku === true && t.mena === z) await k.zmenZaznam(t.id, 'uprav', (m) => m.set('mena', na))
  }

  async uprav(zmena: Zmena<Rozpocet>): Promise<void> {
    overRozpocet(zmena)
    overVelkost(zmena)
    if (zmena.mena != null) await this.#zmenMenuZoZaciatku((await this.#hlavickaTeraz()).mena, zmena.mena)
    await this.#zmenHlavicku('uprav', (h, novy) => {
      for (const p of ['nazov', 'mena', 'zaciatok_mesiaca'] as const) if (zmena[p] !== undefined && !(novy && p === 'mena')) nastavPole(h, p, zmena[p])
    }, zmena.mena ?? undefined)
  }

  zmena(d: Dok): void {
    if (d.kam.dok === this.id) {
      if (this.hlavicka.nacitane()) this.#zmenaHlavicky(d)
      this.kategorie.zmena(d)
      this.pravidelne.zmena(d)
    } else if (d.druh === DOKUMENT_ROKA) {
      for (const r of this.#roky.values()) if (r.kam.dok === d.kam.dok) r.zmena(d)
      // Rok, o ktorom sme nevedeli: môže patriť do koša alebo k oprave dátumu.
      if (this.#prepocty.length > 0) this.#prepocitaj()
    }
  }

  // ───────── Transakcie ─────────

  #rok(rok: number): VRozpocte<Transakcia> {
    let r = this.#roky.get(rok)
    if (r === undefined) this.#roky.set(rok, (r = new VRozpocte(this.k, POPIS_TRANSAKCII, jedinyDokument(this.k, this.okruh, DOKUMENT_ROKA, `${this.id}|${rok}`), () => this.#zaloz(), () => this.#neistaMena())))
    return r
  }

  #idRokov: ReadonlyMap<string, number> | undefined
  /** Roky, z ktorých v zariadení niečo je. Z Id dokumentu sa rok vyčítať nedá, preto sa spočítajú všetky možné. */
  #znameRoky(): readonly number[] {
    this.#idRokov ??= new Map(Array.from({ length: POSLEDNY_ROK - PRVY_ROK + 1 }, (_, i) => [jedinyDokument(this.k, this.okruh, DOKUMENT_ROKA, `${this.id}|${PRVY_ROK + i}`).dok, PRVY_ROK + i]))
    const von: number[] = []
    for (const r of this.k.spravca.riadky.get(this.k.id)?.values() ?? []) {
      const rok = r.druh === DOKUMENT_ROKA && !r.zmazaneTrvalo ? this.#idRokov.get(r.dok) : undefined
      if (rok !== undefined) von.push(rok)
    }
    return von.sort()
  }

  /** Roky, na ktoré sa niekto pozerá. */
  readonly #sledovane = new Set<number>()
  readonly #prepocty: ((zname: readonly number[]) => void)[] = []
  readonly #prepocitaj = naraz(() => {
    const zname = this.#znameRoky()
    for (const f of this.#prepocty) f(zname)
  })
  #sleduj(roky: readonly number[]): void {
    for (const rok of roky) {
      if (this.#sledovane.has(rok)) continue
      this.#sledovane.add(rok)
      this.#rok(rok).vsetky.subscribe(this.#prepocitaj)
      this.#rok(rok).kos.subscribe(this.#prepocitaj)
    }
  }
  #presuvaloSa(): boolean {
    return [...this.#sledovane].some((r) => this.#rok(r).presunute().length > 0 || this.#rok(r).vsetky.hodnota().some((t) => t.z_ineho_roka === true))
  }
  /** Čo platí v daných rokoch; `undefined`, kým nie sú načítané. */
  #platne(roky: readonly number[], zname: readonly number[]): Platne | undefined {
    this.#sleduj(roky)
    // Oprava dátumu cez Nový rok necháva stopu v oboch rokoch. Len vtedy treba na správnu odpoveď poznať všetky.
    const presuvalo = this.#presuvaloSa()
    if (presuvalo) this.#sleduj(zname)
    const treba = (presuvalo ? [...this.#sledovane] : roky).map((r) => this.#rok(r))
    if (treba.some((r) => !r.vsetky.nacitane() || !r.kos.nacitane())) return undefined
    const [zive, kos] = [treba.map((r) => r.vsetky.hodnota()), treba.map((r) => r.kos.hodnota())]
    return presuvalo ? jednaKopia(zive, kos, treba.map((r) => r.presunute())) : { zive: zive.flat(), kos: kos.flat() }
  }
  /** Hodnota spočítaná z rokov, ktoré sa načítajú, až keď ju niekto chce. Rok, z ktorého nič nie je, sa neotvára; keď pribudne, prepočíta sa. */
  #zRokov(patri: (rok: number) => boolean, vyber: (p: Platne) => readonly Transakcia[]): Hodnota<readonly Transakcia[]> {
    const h: Hodnota<readonly Transakcia[]> = new Hodnota<readonly Transakcia[]>([], false, () => {
      this.#prepocty.push((zname) => {
        const p = this.#platne(zname.filter(patri), zname)
        if (p !== undefined) h.nastav(vyber(p).filter(jeCitatelna))
      })
      this.#prepocitaj()
    })
    return h
  }

  transakcie(od: Datum, po: Datum): Sledovane<readonly Transakcia[]> {
    if (!jeDatumRozpoctu(od) || !jeDatumRozpoctu(po) || od > po) throw new Chyba('neplatne', 'rozsah')
    const kluc = `${od}|${po}`
    let h = this.#rozsahy.get(kluc)
    if (h === undefined) {
      this.#rozsahy.set(kluc, (h = this.#zRokov((r) => r >= rokZ(od) && r <= rokZ(po), (p) => p.zive.filter((t) => t.datum >= od && t.datum <= po))))
    }
    return h
  }
  readonly kosTransakcii = this.#zRokov(() => true, (p) => p.kos)

  /** Rok, v ktorom záznam práve je. */
  async #najdi(id: Id, hladam: 'zivy' | 'zmazany' = 'zivy'): Promise<VRozpocte<Transakcia>> {
    // Zvyčajne je na obrazovke, teda v pamäti, a dátum mu nikto do iného roka neopravil.
    for (const r of this.#roky.values()) if (hladam === 'zivy' && r.ma(id) && r.jeden(id).hodnota()?.z_ineho_roka !== true) return r
    const kopie = await this.#kopie(id)
    for (const stav of hladam === 'zivy' ? (['zivy', 'zmazany'] as const) : (['zmazany', 'zivy'] as const)) {
      const k = kopie.find((x) => x.stav === stav)
      if (k !== undefined) return k.r
    }
    // Dvaja naraz opravovali tam a späť a každý rok tvrdí, že záznam je v tom druhom. Platí posledná oprava.
    const [k] = kopie
    if (k === undefined) throw new Chyba('nenajdene')
    await k.r.obnov(id)
    return k.r
  }
  /** Všetky výskyty záznamu, od naposledy upraveného. */
  async #kopie(id: Id): Promise<readonly { readonly r: VRozpocte<Transakcia>; readonly stav: 'zivy' | 'zmazany' | 'presunuty'; readonly t: Transakcia }[]> {
    const von = []
    for (const rok of new Set([...this.#roky.keys(), ...this.#znameRoky()])) {
      const r = this.#rok(rok)
      const stav = await r.stavZaznamu(id)
      if (stav !== undefined) von.push({ r, stav, t: (await r.jeden(id).pripravene())! })
    }
    return von.sort((a, b) => novsia(b.t, a.t))
  }

  async pridajTransakciu(nova: Novy<Transakcia>): Promise<Transakcia> {
    overTransakciu(nova, true)
    return this.#rok(rokZ(nova.datum)).pridaj(nova)
  }

  async upravTransakciu(id: Id, zmena: Zmena<Transakcia>): Promise<void> {
    overTransakciu(zmena, false)
    const z = await this.#najdi(id)
    const kam = zmena.datum == null ? z : this.#rok(rokZ(zmena.datum))
    if (kam === z) return z.uprav(id, zmena)
    // Zmena ide v tej istej dávke ako kópia: záznam so starým dátumom by v novom roku nikto nevidel.
    overVelkost(zmena)
    await z.presunDo(kam, id, (m) => {
      for (const p of POPIS_TRANSAKCII.polia) if (zmena[p as keyof typeof zmena] !== undefined) nastavPole(m, p, zmena[p as keyof typeof zmena])
      m.set('z_ineho_roka', true)
      m.set('upravene', this.k.teraz())
    })
  }

  async zmazTransakciu(id: Id): Promise<Vratitelne> {
    const r = await this.#najdi(id)
    const v = await r.zmaz(id)
    // Skrytá kópia z iného roka by sa po zmazaní ukázala namiesto nej.
    if (r.jeden(id).hodnota()?.z_ineho_roka === true) for (const k of await this.#kopie(id)) if (k.stav === 'zivy') await k.r.zmaz(id)
    return v
  }
  async obnovTransakciu(id: Id): Promise<void> {
    await (await this.#najdi(id, 'zmazany')).obnov(id)
  }

  async zaplat(platba: Id): Promise<Vratitelne> {
    const p = (await this.pravidelne.vsetky.pripravene()).find((x) => x.id === platba)
    if (p === undefined) throw new Chyba('nenajdene')
    const kam = dalsiaSplatnost(p)
    if (kam === undefined) throw new Chyba('len_na_citanie', 'Toto opakovanie vie posunúť až novšia verzia')
    const rok = this.#rok(rokZ(p.dalsia))
    // Výdavok už mohol zapísať ten druhý, alebo toto zariadenie, keď ho uprostred zavreli. Druhý z toho nebude.
    const zapisane = new Map<Id, Datum>()
    for (const id of idVydavkov(p)) if (['zivy', 'presunuty'].includes((await rok.stavZaznamu(id)) ?? '')) zapisane.set(id, (await rok.jeden(id).pripravene())!.datum)
    // Mena rozpočtu sa k sume nepíše; či ju pre istotu treba, rozhodne `pridaj`.
    const { mena: jehoMena, ...bezMeny } = p
    const { vydavok, uzJe } = vydavokZPlatby(jehoMena === (await this.#hlavickaTeraz()).mena ? bezMeny : p, this.k.ja, zapisane)
    const znacka = noveId(this.k.teraz())
    const kluc = `${kam}|${znacka}`
    if (!uzJe) await rok.pridaj(vydavok, undefined, (m) => m.ensureMergeableMap(ZAPLATENE).set(znacka, true))
    await this.pravidelne.zmenZaznam(platba, 'hotovo', (m) => {
      const posunute = m.ensureMergeableMap(POSUNUTE)
      for (const x of posunute.keys()) if (denPosunu(x) <= p.dalsia) posunute.delete(x)
      posunute.set(kluc, true)
      m.set('dalsia', kam)
    })
    return vratitelne(this.k, async () => {
      if (!uzJe) await this.#vratVydavok(vydavok.id, znacka)
      await this.pravidelne.zmenZaznam(platba, 'vrat', (m) => {
        m.ensureMergeableMap(POSUNUTE).delete(kluc)
        if (m.get('dalsia') === kam) m.set('dalsia', p.dalsia)
      })
    })
  }
  /** Výdavok, ktorý medzitým zaplatil aj ten druhý, ostáva. */
  async #vratVydavok(id: Id, znacka: string): Promise<void> {
    const ostava = await (await this.#najdi(id)).zmenZaznam(id, 'vrat', (m) => {
      const zaplatene = m.ensureMergeableMap(ZAPLATENE)
      zaplatene.delete(znacka)
      return zaplatene.keys().length > 0
    })
    if (!ostava) await this.zmazTransakciu(id)
  }

  // ───────── Upozornenie na limit ─────────

  /** Transakcie sa kvôli nemu čítajú, len keď nejaký limit je. */
  readonly limity: Hodnota<readonly LimitRozpoctu[]> = new Hodnota<readonly LimitRozpoctu[]>([], false, () => {
    let sledujem = ''
    let zrus: Zrus = () => {}
    const prepocitaj = naraz(() => {
      const [h, kategorie] = [this.hlavicka.hodnota(), this.kategorie.vsetky.hodnota()]
      if (h === undefined || !this.kategorie.vsetky.nacitane()) return
      const mesiac = mesiacRozpoctu(datumZoDna(naMiestny(pasmoZariadenia(), this.k.teraz()).den), h.zaciatok_mesiaca)
      const chcem = kategorie.some((k) => k.limit !== undefined) ? mesiac.od : ''
      if (chcem !== sledujem) {
        sledujem = chcem
        zrus()
        zrus = chcem === '' ? () => {} : this.transakcie(mesiac.od, mesiac.po).subscribe(prepocitaj)
      }
      if (chcem === '') return nastavZmenene(this.limity, [])
      const t = this.transakcie(mesiac.od, mesiac.po)
      if (t.nacitane()) nastavZmenene(this.limity, dosiahnuteLimity(this.id, prehladMesiaca(t.hodnota(), kategorie, mesiac, h.mena), mesiac))
    })
    this.hlavicka.subscribe(prepocitaj)
    this.kategorie.vsetky.subscribe(prepocitaj)
  })

  // ───────── Presuny, spojenie účtov a záloha ─────────

  /**
   * Čo sa pri kópii záznamu zmení: suma si nesie svoju menu, keď cieľ má inú alebo sa to ešte nevie, a „platil som ja“ ostane
   * mnou aj v inom účte.
   */
  #prevod(moja: Mena, jeho: Mena | undefined, ja: IdClena): (m: LoroMap) => void {
    return (m) => {
      const je = mena(m.get('mena')) ?? moja
      nastavPole(m, 'mena', je === jeho ? undefined : je)
      nastavPole(m, ZO_ZACIATKU, undefined)
      if (m.get('platil') === this.k.ja) m.set('platil', ja)
    }
  }

  async #hlavickaTeraz(): Promise<Rozpocet> {
    return (await this.hlavicka.pripravene())!
  }
  /** Prázdny rozpočet prevezme menu a začiatok mesiaca toho, z ktorého doň niečo ide. Vráti obe meny. */
  async #pripravCiel(ciel: RozpocetJadra): Promise<readonly [Mena, Mena]> {
    const h = await this.#hlavickaTeraz()
    if ((await ciel.#hlavickaTeraz()).vytvorene === 0) await ciel.uprav({ mena: h.mena, zaciatok_mesiaca: h.zaciatok_mesiaca })
    return [h.mena, (await ciel.#hlavickaTeraz()).mena]
  }

  /**
   * Spojenie účtov. O cieľovom rozpočte toto zariadenie ešte nič nevie, preto sa nesmie prepísať nič, čo si tam človek zvolil:
   * mena ide do `prevzate` a limity sa neprenášajú.
   */
  async kopirujDo(ciel: RozpocetJadra): Promise<void> {
    if (this.k.spravca.riadok(this.k.id, this.id) === undefined) return
    const h = await this.#hlavickaTeraz()
    if (h.vytvorene === 0) return
    await ciel.#zmenHlavicku('presun', (m) => m.set(PREVZATE, { mena: h.mena, zaciatok_mesiaca: h.zaciatok_mesiaca }))
    const vlastne = (await this.kategorie.vsetky.pripravene()).filter((k) => !jeVstavana(k.id)).map((k) => k.id)
    await this.kategorie.kopirujDo(ciel.kategorie, vlastne, (m) => nastavPole(m, 'limit', undefined))
    const zaznam = this.#prevod(h.mena, undefined, ciel.k.ja)
    await this.pravidelne.kopirujDo(ciel.pravidelne, undefined, zaznam)
    for (const r of this.#znameRoky()) await this.#rok(r).kopirujDo(ciel.#rok(r), undefined, zaznam)
  }

  /** Všetko do iného rozpočtu; tu neostane nič, ani v koši. */
  async presunDo(ciel: RozpocetJadra): Promise<void> {
    const [moja, jeho] = await this.#pripravCiel(ciel)
    const zaznam = this.#prevod(moja, jeho, ciel.k.ja)
    await this.kategorie.presunVsetkyDo(ciel.kategorie, (m) => moja !== jeho && nastavPole(m, 'limit', undefined), jeVstavana)
    await this.pravidelne.presunVsetkyDo(ciel.pravidelne, zaznam)
    for (const r of this.#znameRoky()) await this.#rok(r).presunVsetkyDo(ciel.#rok(r), zaznam)
    for (const k of await this.kategorie.vsetky.pripravene()) if (k.limit !== undefined) await this.kategorie.uprav(k.id, { limit: null })
  }

  async presunTransakciu(id: Id, priestor: IdPriestoru): Promise<void> {
    const ciel = this.vCieli(priestor)
    if (ciel === undefined) throw new Chyba('bez_prava')
    if (ciel === this) return
    overPisanie(ciel.k, ciel.okruh)
    const z = await this.#najdi(id)
    const t = (await z.jeden(id).pripravene())!
    const meny = await this.#pripravCiel(ciel)
    // Vlastná kategória ide s ňou, inak by v druhom rozpočte bola medzi Ostatnými.
    if (t.kategoria !== undefined && !jeVstavana(t.kategoria) && !(await ciel.kategorie.maVDokumente(t.kategoria)) && (await this.kategorie.maVDokumente(t.kategoria)))
      await this.kategorie.kopirujDo(ciel.kategorie, [t.kategoria], (m) => nastavPole(m, 'limit', undefined))
    await z.presunDo(ciel.#rok(rokZ(t.datum)), id, this.#prevod(...meny, ciel.k.ja))
  }

  /** Všetko okrem koša; `undefined`, kým doň nikto nič nezapísal. */
  async doZalohy(): Promise<RozpocetZalohy | undefined> {
    if (this.k.spravca.riadok(this.k.id, this.id) === undefined) return undefined
    const h = await this.#hlavickaTeraz()
    if (h.vytvorene === 0) return undefined
    return {
      mena: h.mena, zaciatok_mesiaca: h.zaciatok_mesiaca,
      transakcie: await this.transakcie(`${PRVY_ROK}-01-01`, `${POSLEDNY_ROK}-12-31`).pripravene(),
      kategorie: (await this.kategorie.vsetky.pripravene()).filter((k) => !jeVstavana(k.id) || k.limit !== undefined),
      pravidelne: await this.pravidelne.vsetky.pripravene(),
    }
  }

  /** Dovoz zo zálohy; čo tu už je, sa nemení. `skus` ráta pridané a zapisuje chyby. */
  async dovez(z: Surovy, skus: (co: string, f: () => Promise<boolean>) => Promise<void>): Promise<void> {
    const zMeny = mena(z['mena']) ?? 'EUR'
    if ((await this.#hlavickaTeraz()).vytvorene === 0) await skus('rozpočet', async () => (await this.uprav({ mena: zMeny, zaciatok_mesiaca: cislo(z['zaciatok_mesiaca'], 1) }), true))
    const moja = (await this.#hlavickaTeraz()).mena
    const sMenou = (x: Surovy): Surovy => {
      const je = mena(x['mena']) ?? zMeny
      return { ...x, mena: je === moja ? undefined : je }
    }
    const zoznam = (co: string): Surovy[] => (Array.isArray(z[co]) ? z[co].map(objekt) : [])
    for (const k of zoznam('kategorie')) {
      const [id, limit] = [text(k['id']), zMeny === moja ? k['limit'] : undefined]
      await skus('kategória', async () => {
        if (id === '' || (jeVstavana(id) && limit === undefined) || (await this.kategorie.maVDokumente(id))) return false
        if (jeVstavana(id)) await this.kategorie.uprav(id, { limit: limit as number })
        else await this.kategorie.pridaj({ ...k, id, limit } as unknown as Novy<KategoriaRozpoctu>)
        return true
      })
    }
    for (const p of zoznam('pravidelne')) await skus('platba', () => dovezZaznam(this.pravidelne, sMenou(p)))
    for (const t of zoznam('transakcie')) await skus('rozpočet', async () => (overTransakciu(t, true), dovezZaznam(this.#rok(rokZ(t['datum'] as Datum)), sMenou(t))))
  }
}

async function dovezZaznam<T extends Zaznam>(k: VRozpocte<T>, z: Surovy): Promise<boolean> {
  if (text(z['id']) === '' || (await k.maVDokumente(text(z['id'])))) return false
  await k.pridaj(z as unknown as Novy<T>)
  return true
}

interface Platne {
  readonly zive: readonly Transakcia[]
  readonly kos: readonly Transakcia[]
}
const novsia = (a: Transakcia, b: Transakcia): number => a.upravene - b.upravene || (a.datum < b.datum ? -1 : 1)
/**
 * Dvaja mohli naraz opraviť dátum toho istého výdavku do rôznych rokov alebo tam a späť. Každý sa ukáže raz: živý pred zmazaným,
 * zmazaný pred presunutým a z rovnakých posledná oprava. Na všetkých zariadeniach je to ten istý.
 */
function jednaKopia(zive: readonly (readonly Transakcia[])[], kos: readonly (readonly Transakcia[])[], presunute: readonly (readonly Transakcia[])[]): Platne {
  const najnovsie = (kopie: readonly (readonly Transakcia[])[]): Map<Id, Transakcia> => {
    const v = new Map<Id, Transakcia>()
    for (const t of kopie.flat()) if (!v.has(t.id) || novsia(v.get(t.id)!, t) < 0) v.set(t.id, t)
    return v
  }
  const [z, k, p] = [najnovsie(zive), najnovsie(kos), najnovsie(presunute)]
  const stratene = [...p.values()].filter((t) => !z.has(t.id) && !k.has(t.id)).map(({ zmazane: _, ...t }) => t)
  return { zive: [...z.values(), ...stratene], kos: [...k.values()].filter((t) => !z.has(t.id)) }
}

export class RozpoctyJadra implements Rozpocty {
  /** Znova napojí sledované hodnoty; volá sa po zmene roly alebo kľúčov. */
  readonly #napojenia: (() => void)[] = []
  readonly vsetky = this.#zrkadlo((r, nastav: (h: readonly Rozpocet[]) => void) => r.hlavicka.subscribe((h) => h !== undefined && nastav([h])))
  readonly platby = this.#zrkadlo((r, nastav: (h: readonly PravidelnaPlatba[]) => void) => r.pravidelne.vsetky.subscribe((p) => r.pravidelne.vsetky.nacitane() && nastav(p.filter((x) => x.dalsia !== ''))))
  readonly limity = this.#zrkadlo((r, nastav: (h: readonly LimitRozpoctu[]) => void) => r.limity.subscribe((l) => r.limity.nacitane() && nastav(l)))
  #rozpocet: RozpocetJadra | undefined

  constructor(
    readonly k: KontextPriestoru,
    readonly vCieli: (priestor: string) => RozpoctyJadra | undefined,
  ) {}

  /** `undefined`, kým na okruh nemám právo alebo kľúč. Rola sa môže zmeniť, preto sa pýta vždy znova. */
  get rozpocet(): RozpocetJadra | undefined {
    const okruh = this.k.druh === 'sukromny' ? 0 : 1
    if (!this.k.vidim(okruh) || this.k.semienko(okruh) === undefined) return undefined
    return (this.#rozpocet ??= new RozpocetJadra(this.k, okruh, (p) => this.vCieli(p)?.rozpocet))
  }

  #zrkadlo<T>(sleduj: (r: RozpocetJadra, nastav: (h: readonly T[]) => void) => Zrus): Hodnota<readonly T[]> {
    let zacate = false
    let zrus: Zrus = () => {}
    const napoj = (): void => {
      if (!zacate) return
      zrus()
      zrus = () => {}
      const r = this.rozpocet
      if (r === undefined) h.nastav([])
      else zrus = sleduj(r, (x) => h.nastav(x))
    }
    const h: Hodnota<readonly T[]> = new Hodnota<readonly T[]>([], false, () => {
      zacate = true
      napoj()
    })
    this.#napojenia.push(napoj)
    return h
  }

  zmena(d: Dok): void {
    this.#rozpocet?.zmena(d)
  }
  obnovZoznam(): void {
    for (const n of this.#napojenia) n()
  }

  #jeden(id: Id): RozpocetJadra {
    const r = this.rozpocet
    if (r?.id !== id) throw new Chyba('nenajdene')
    return r
  }
  otvor(id: Id): RozpocetJadra {
    return this.#jeden(id)
  }
  async uprav(id: Id, zmena: Zmena<Rozpocet>): Promise<void> {
    await this.#jeden(id).uprav(zmena)
  }
  async presun(id: Id, ciel: CielPresunu): Promise<Id> {
    const z = this.#jeden(id)
    const kam = this.vCieli(ciel.priestor)?.rozpocet
    if (kam === undefined) throw new Chyba('bez_prava')
    overPisanie(this.k, z.okruh)
    overPisanie(kam.k, kam.okruh)
    if (kam !== z) await z.presunDo(kam)
    return kam.id
  }

  async vytvor(_novy: Novy<Rozpocet>, _kam?: KamUlozit): Promise<Rozpocet> {
    throw esteNieJe('Viac rozpočtov')
  }
  async zmaz(_id: Id): Promise<Vratitelne> {
    throw esteNieJe('Zmazanie rozpočtu')
  }
}
