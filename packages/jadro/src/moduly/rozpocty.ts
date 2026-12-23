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
import { datumZoDna, naMiestny, pasmoZariadenia } from '../pripomienky/cas'
import { platneDo } from '../pripomienky/zaznamy'
import type {
  CielPresunu, Datum, Id, IdPriestoru, KamUlozit, KategoriaRozpoctu, LimitRozpoctu, Mena, Novy, OtvorenyRozpocet, PravidelnaPlatba, Rozpocet, Rozpocty, Sledovane, Transakcia, Vratitelne, Zaznam, Zmena, Zrus,
} from '../rozhranie'
import { dalsiaSplatnost } from '../rozpocet/platby'
import { dosiahnuteLimity, KATEGORIE_ROZPOCTU, mesiacRozpoctu, OSTATNE, prehladMesiaca } from '../rozpocet/pocty'
import { DRUHY_TRANSAKCIE, jeDatumRozpoctu, jeMena, overKategoriu, overPlatbu, overRozpocet, overTransakciu, POSLEDNY_ROK, PRVY_ROK, vydavokZPlatby } from '../rozpocet/zaznamy'
import { Hodnota } from '../sledovane'
import { KolekciaLoro, type PopisKolekcie } from './kolekcia'
import { jedinyDokument, type KontextPriestoru, OKRUHY, overPisanie, vratitelne } from './kontext'

type Surovy = Readonly<Record<string, unknown>>

export const DOKUMENT_ROZPOCTU = 'rozpocet-zaklad'
const DOKUMENT_ROKA = 'rozpocet'
/** Kam platbu posunulo „Zaplatené“; dve súbežné ostanú obe a platí neskoršie, ako pri termínoch (0001 §5 M7). */
const POSUNUTE = 'posunute_na'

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
    }),
  over: overTransakciu,
}
/** Čo sa nedá prečítať alebo je druhu z novšej verzie, sa neukáže ani neráta: nevieme, či peniaze pribudli, alebo ubudli. */
const jeCitatelna = (t: Transakcia): boolean => t.suma > 0 && t.datum !== '' && (DRUHY_TRANSAKCIE as readonly unknown[]).includes(t.druh)

const POPIS_PLATIEB: PopisKolekcie<PravidelnaPlatba> = {
  dokument: DOKUMENT_ROZPOCTU,
  koren: 'pravidelne',
  polia: ['nazov', 'suma', 'mena', 'kategoria', 'opakovanie', 'dalsia', 'kroky', 'pripomienka', 'vytvarat_same'],
  lenMetodou: [POSUNUTE],
  zoSurovych: (s) =>
    bezPrazdnych({
      nazov: text(s['nazov']),
      suma: suma(s['suma']) ?? 0,
      mena: mena(s['mena']),
      kategoria: textAleboNic(s['kategoria']),
      opakovanie: text(s['opakovanie']),
      dalsia: platneDo(jeDatumRozpoctu(s['dalsia']) ? s['dalsia'] : '', Object.keys(objekt(s[POSUNUTE]))),
      kroky: Array.isArray(s['kroky']) ? s['kroky'].filter((x): x is number => Number.isInteger(x) && x >= 0) : undefined,
      pripomienka: textAleboNic(s['pripomienka']),
      vytvarat_same: anoAleboNic(s['vytvarat_same']),
    }),
  over: overPlatbu,
  // Kto dátum určí sám, tomu platí; staré „Zaplatené“ ho už neposunie.
  priUprave: (m, zmena) => {
    if (zmena['dalsia'] != null) vyprazdniMapu(m.ensureMergeableMap(POSUNUTE))
  },
}

/** Kolekcia v okruhu rozpočtu; kam záznam patrí, sa preto nehovorí. Prvý zápis rozpočet založí. */
class VRozpocte<T extends Zaznam> extends KolekciaLoro<T> {
  constructor(k: KontextPriestoru, popis: PopisKolekcie<T>, kam: Kam, readonly zaloz: () => Promise<unknown>) {
    super(k, popis, kam, () => undefined)
  }
  override async pridaj(novy: Novy<T>): Promise<T> {
    this.popis.over?.(novy, true)
    await this.zaloz()
    return super.pridaj(novy, { okruh: OKRUHY[this.kam.okruh]! })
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
    this.pravidelne = new VRozpocte(k, POPIS_PLATIEB, this.#kam, () => this.#zaloz())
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
    const zaciatok = cislo(h['zaciatok_mesiaca'])
    nastavZmenene(this.hlavicka, {
      id: this.id,
      nazov: text(h['nazov']),
      mena: mena(h['mena']) ?? 'EUR',
      zaciatok_mesiaca: Number.isInteger(zaciatok) && zaciatok >= 1 && zaciatok <= 28 ? zaciatok : 1,
      vytvorene: cislo(h['vytvorene']),
      upravene: cislo(h['upravene']),
      vytvoril: text(h['vytvoril'], this.k.ja),
      priestor: this.k.id,
      okruh: OKRUHY[this.okruh]!,
    })
  }

  async #zmenHlavicku(ucel: string, f: (h: LoroMap) => void): Promise<void> {
    overPisanie(this.k, this.okruh)
    await this.k.spravca.zmen(await this.#otvor(), ucel, (doc) => {
      const h = doc.getMap('hlavicka')
      if (h.get('vytvorene') === undefined) {
        h.set('vytvorene', this.k.teraz())
        h.set('vytvoril', this.k.ja)
      }
      f(h)
      h.set('upravene', this.k.teraz())
    })
  }

  async #zaloz(): Promise<void> {
    overPisanie(this.k, this.okruh)
    if ((await this.#otvor()).doc.getMap('hlavicka').get('vytvorene') === undefined) await this.#zmenHlavicku('novy', () => {})
  }

  async uprav(zmena: Zmena<Rozpocet>): Promise<void> {
    overRozpocet(zmena)
    overVelkost(zmena)
    await this.#zmenHlavicku('uprav', (h) => {
      for (const p of ['nazov', 'mena', 'zaciatok_mesiaca'] as const) if (zmena[p] !== undefined) nastavPole(h, p, zmena[p])
    })
  }

  zmena(d: Dok): void {
    if (d.kam.dok === this.id) {
      if (this.hlavicka.nacitane()) this.#zmenaHlavicky(d)
      this.kategorie.zmena(d)
      this.pravidelne.zmena(d)
    } else if (d.druh === DOKUMENT_ROKA) {
      for (const r of this.#roky.values()) if (r.kam.dok === d.kam.dok) r.zmena(d)
      if (this.#vKosi.size > 0 || this.kosTransakcii.nacitane()) this.#pripojKos()
    }
  }

  // ───────── Transakcie ─────────

  #rok(rok: number): VRozpocte<Transakcia> {
    let r = this.#roky.get(rok)
    if (r === undefined) this.#roky.set(rok, (r = new VRozpocte(this.k, POPIS_TRANSAKCII, jedinyDokument(this.k, this.okruh, DOKUMENT_ROKA, `${this.id}|${rok}`), () => this.#zaloz())))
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

  transakcie(od: Datum, po: Datum): Sledovane<readonly Transakcia[]> {
    if (!jeDatumRozpoctu(od) || !jeDatumRozpoctu(po) || od > po) throw new Chyba('neplatne', 'rozsah')
    const kluc = `${od}|${po}`
    let h = this.#rozsahy.get(kluc)
    if (h === undefined) {
      const nova: Hodnota<readonly Transakcia[]> = new Hodnota<readonly Transakcia[]>([], false, () => {
        const roky = Array.from({ length: rokZ(po) - rokZ(od) + 1 }, (_, i) => this.#rok(rokZ(od) + i).vsetky)
        const prepocitaj = naraz(() => {
          if (roky.every((r) => r.nacitane())) nova.nastav(kazduRaz(roky.map((r) => r.hodnota())).filter((t) => jeCitatelna(t) && t.datum >= od && t.datum <= po))
        })
        for (const r of roky) r.subscribe(prepocitaj)
      })
      h = nova
      this.#rozsahy.set(kluc, h)
    }
    return h
  }

  readonly #vKosi = new Set<number>()
  readonly kosTransakcii: Hodnota<readonly Transakcia[]> = new Hodnota<readonly Transakcia[]>([], false, () => this.#pripojKos())
  readonly #prepocitajKos = naraz(() => {
    const roky = [...this.#vKosi].map((r) => this.#rok(r))
    if (roky.some((r) => !r.kos.nacitane() || !r.vsetky.nacitane())) return
    const zive = new Set(roky.flatMap((r) => r.vsetky.hodnota().map((t) => t.id)))
    this.kosTransakcii.nastav(kazduRaz(roky.map((r) => r.kos.hodnota())).filter((t) => jeCitatelna(t) && !zive.has(t.id)))
  })
  #pripojKos(): void {
    for (const rok of this.#znameRoky()) {
      if (this.#vKosi.has(rok)) continue
      this.#vKosi.add(rok)
      this.#rok(rok).kos.subscribe(this.#prepocitajKos)
      this.#rok(rok).vsetky.subscribe(this.#prepocitajKos)
    }
    this.#prepocitajKos()
  }

  /** Rok, v ktorom záznam práve je; najprv medzi tými, ktoré sú už otvorené. */
  async #najdi(id: Id, hladam: 'zivy' | 'zmazany' = 'zivy'): Promise<VRozpocte<Transakcia>> {
    let inde: VRozpocte<Transakcia> | undefined
    for (const rok of new Set([...this.#roky.keys(), ...this.#znameRoky()])) {
      const stav = await this.#rok(rok).stavZaznamu(id)
      if (stav === hladam) return this.#rok(rok)
      if (stav === 'zivy' || stav === 'zmazany') inde ??= this.#rok(rok)
    }
    if (inde === undefined) throw new Chyba('nenajdene')
    return inde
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
      m.set('upravene', this.k.teraz())
    })
  }

  async zmazTransakciu(id: Id): Promise<Vratitelne> {
    return (await this.#najdi(id)).zmaz(id)
  }
  async obnovTransakciu(id: Id): Promise<void> {
    await (await this.#najdi(id, 'zmazany')).obnov(id)
  }

  async zaplat(platba: Id): Promise<Vratitelne> {
    const p = (await this.pravidelne.vsetky.pripravene()).find((x) => x.id === platba)
    if (p === undefined) throw new Chyba('nenajdene')
    const kam = dalsiaSplatnost(p)
    if (kam === undefined) throw new Chyba('len_na_citanie', 'Toto opakovanie vie posunúť až novšia verzia')
    const vydavok = vydavokZPlatby(p, this.k.ja)
    const rok = this.#rok(rokZ(p.dalsia))
    // Výdavok už mohol zapísať ten druhý, alebo toto zariadenie, keď ho uprostred zavreli. Druhý z toho nebude.
    const uzJe = ['zivy', 'presunuty'].includes((await rok.stavZaznamu(vydavok.id!)) ?? '')
    if (!uzJe) await rok.pridaj(vydavok)
    await this.pravidelne.zmenZaznam(platba, 'hotovo', (m) => {
      const posunute = m.ensureMergeableMap(POSUNUTE)
      for (const x of posunute.keys()) if (x <= p.dalsia) posunute.delete(x)
      posunute.set(kam, true)
      m.set('dalsia', kam)
    })
    return vratitelne(this.k, async () => {
      if (!uzJe) await this.zmazTransakciu(vydavok.id!)
      await this.pravidelne.zmenZaznam(platba, 'vrat', (m) => {
        m.ensureMergeableMap(POSUNUTE).delete(kam)
        if (m.get('dalsia') === kam) m.set('dalsia', p.dalsia)
      })
    })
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

  async #menaTeraz(): Promise<Mena> {
    return (await this.hlavicka.pripravene())!.mena
  }

  /** Čo sa pri kópii záznamu zmení: suma v inej mene si ju nesie so sebou a „platil som ja“ ostane mnou aj v inom účte. */
  async #prevod(ciel: RozpocetJadra): Promise<{ readonly zaznam: (m: LoroMap) => void; readonly inaMena: boolean }> {
    const [moja, jeho] = [await this.#menaTeraz(), await ciel.#menaTeraz()]
    return {
      inaMena: moja !== jeho,
      zaznam: (m) => {
        const je = mena(m.get('mena')) ?? moja
        nastavPole(m, 'mena', je === jeho ? undefined : je)
        if (m.get('platil') === this.k.ja) m.set('platil', ciel.k.ja)
      },
    }
  }

  /** Prázdny rozpočet prevezme menu a začiatok mesiaca toho, ktorý doň prichádza. */
  async #pripravCiel(ciel: RozpocetJadra): Promise<void> {
    const h = (await this.hlavicka.pripravene())!
    if (h.vytvorene !== 0 && (await ciel.hlavicka.pripravene())!.vytvorene === 0) await ciel.uprav({ mena: h.mena, zaciatok_mesiaca: h.zaciatok_mesiaca })
  }

  async kopirujDo(ciel: RozpocetJadra, presun = false): Promise<void> {
    await this.#pripravCiel(ciel)
    const { zaznam, inaMena } = await this.#prevod(ciel)
    const kategoria = (m: LoroMap): void => {
      if (inaMena) nastavPole(m, 'limit', undefined)
    }
    const roky = this.#znameRoky()
    if (!presun) {
      await this.kategorie.kopirujDo(ciel.kategorie, undefined, kategoria)
      await this.pravidelne.kopirujDo(ciel.pravidelne, undefined, zaznam)
      for (const r of roky) await this.#rok(r).kopirujDo(ciel.#rok(r), undefined, zaznam)
      return
    }
    await this.kategorie.presunVsetkyDo(ciel.kategorie, kategoria, jeVstavana)
    await this.pravidelne.presunVsetkyDo(ciel.pravidelne, zaznam)
    for (const r of roky) await this.#rok(r).presunVsetkyDo(ciel.#rok(r), zaznam)
    for (const k of await this.kategorie.vsetky.pripravene()) if (k.limit !== undefined) await this.kategorie.uprav(k.id, { limit: null })
  }

  async presunTransakciu(id: Id, priestor: IdPriestoru): Promise<void> {
    const ciel = this.vCieli(priestor)
    if (ciel === undefined) throw new Chyba('bez_prava')
    if (ciel === this) return
    overPisanie(ciel.k, ciel.okruh)
    const z = await this.#najdi(id)
    const t = (await z.jeden(id).pripravene())!
    await this.#pripravCiel(ciel)
    // Vlastná kategória ide s ňou, inak by v druhom rozpočte bola medzi Ostatnými.
    if (t.kategoria !== undefined && !jeVstavana(t.kategoria) && !(await ciel.kategorie.maVDokumente(t.kategoria)) && (await this.kategorie.maVDokumente(t.kategoria)))
      await this.kategorie.kopirujDo(ciel.kategorie, [t.kategoria], (m) => nastavPole(m, 'limit', undefined))
    await z.presunDo(ciel.#rok(rokZ(t.datum)), id, (await this.#prevod(ciel)).zaznam)
  }

  /** Všetko okrem koša; `undefined`, kým doň nikto nič nezapísal. */
  async doZalohy(): Promise<RozpocetZalohy | undefined> {
    const h = (await this.hlavicka.pripravene())!
    if (h.vytvorene === 0) return undefined
    const transakcie: Transakcia[] = []
    for (const r of this.#znameRoky()) transakcie.push(...(await this.#rok(r).vsetky.pripravene()).filter(jeCitatelna))
    return {
      mena: h.mena, zaciatok_mesiaca: h.zaciatok_mesiaca, transakcie,
      kategorie: (await this.kategorie.vsetky.pripravene()).filter((k) => !jeVstavana(k.id) || k.limit !== undefined),
      pravidelne: await this.pravidelne.vsetky.pripravene(),
    }
  }

  /** Dovoz zo zálohy; čo tu už je, sa nemení. `skus` ráta pridané a zapisuje chyby. */
  async dovez(z: Surovy, skus: (co: string, f: () => Promise<boolean>) => Promise<void>): Promise<void> {
    const zMeny = mena(z['mena']) ?? 'EUR'
    if ((await this.hlavicka.pripravene())!.vytvorene === 0) await skus('rozpočet', async () => (await this.uprav({ mena: zMeny, zaciatok_mesiaca: cislo(z['zaciatok_mesiaca'], 1) }), true))
    const moja = await this.#menaTeraz()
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

/** Dvaja mohli naraz opraviť dátum toho istého výdavku do rôznych rokov; keď sú vidieť oba, platí neskoršia oprava. */
function kazduRaz(roky: readonly (readonly Transakcia[])[]): readonly Transakcia[] {
  if (roky.length === 1) return roky[0]!
  const v = new Map<Id, Transakcia>()
  for (const t of roky.flat()) if ((v.get(t.id)?.upravene ?? -1) <= t.upravene) v.set(t.id, t)
  return [...v.values()]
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
    if (kam !== z) await z.kopirujDo(kam, true)
    return kam.id
  }

  async vytvor(_novy: Novy<Rozpocet>, _kam?: KamUlozit): Promise<Rozpocet> {
    throw esteNieJe('Viac rozpočtov')
  }
  async zmaz(_id: Id): Promise<Vratitelne> {
    throw esteNieJe('Zmazanie rozpočtu')
  }
}
