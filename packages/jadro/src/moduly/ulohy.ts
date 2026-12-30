// SPDX-License-Identifier: MPL-2.0
//
// Pripomienky a termíny v dokumentoch Loro (0001 §5, M7). Každý okruh priestoru má vlastný dokument s odvodeným Id;
// navonok je to jedna kolekcia a kam záznam patrí, hovorí jeho `okruh`.

import { type LoroDoc, LoroMap } from 'loro-crdt'
import { Chyba } from '../chyby'
import { bezPrazdnych, cislo, cisloAleboNic, nastavPole, objekt, text, textAleboNic, vyprazdniMapu } from '../dokumenty/polia'
import type { Dok } from '../dokumenty/spravca'
import { noveId } from '../pomocky'
import { denZDatumu, minutyZCasu, pasmoZariadenia } from '../pripomienky/cas'
import { menoVyskytu } from '../pripomienky/plan'
import {
  dopisPripomienku,
  kamPosunulo,
  odlozenie,
  overPripomienku,
  overTermin,
  platneDo,
  platnePosuny,
  platnePridelenie,
  platnyTermin,
  pridelenie,
  prijatie,
  stavPripomienky,
  vybaveniePripomienky,
  vybavenieTerminu,
  type Zapis,
  zmenaDatumu,
  zobrazenie,
  zrusenieVybavenia,
} from '../pripomienky/zaznamy'
import {
  type Cas,
  type CielPresunu,
  type Id,
  type IdClena,
  type KamUlozit,
  type KategoriaTerminu,
  type KolekciaUloh,
  type MiestnyTermin,
  type Novy,
  PREDSTIH_TERMINU,
  type Pridelenie,
  type Pripomienka,
  type Pripomienky,
  type Sledovane,
  type Termin,
  type Vratitelne,
  type Vybavenie,
  type Zaznam,
  type Zmena,
  type ZmenaDatumu,
} from '../rozhranie'
import { Hodnota } from '../sledovane'
import { KolekciaLoro, type PopisKolekcie } from './kolekcia'
import { cisloOkruhu, jedinyDokument, type KontextPriestoru, OKRUHY, overPisanie, vratitelne } from './kontext'

type Surovy = Readonly<Record<string, unknown>>
type Cislo = 0 | 1

const VYBAVENIA = 'vybavenia'
/**
 * Mapa výskytov, na ktoré opakovanú vec posunulo „Hotovo“. Dve súbežné tak ostanú obe a platí to neskoršie (`platnyTermin`).
 * Je v nej aj dátum, ktorý napísal človek; čo v nej nie je, zapísala staršia verzia (`platnePosuny`).
 */
const POSUNUTE = 'posunute_na'
const ZMENA_DATUMU = 'zmena_datumu'
const PRIDELENIE = ['komu', 'pridelil', 'pridelene', 'videne', 'prijate', 'hotovo_kto', 'hotovo_kedy'] as const

const zPridelenia = (s: Surovy): Pridelenie =>
  platnePridelenie(
    {
      komu: textAleboNic(s['komu']),
      pridelil: textAleboNic(s['pridelil']),
      pridelene: cisloAleboNic(s['pridelene']),
      videne: cisloAleboNic(s['videne']),
      hotovo_kto: textAleboNic(s['hotovo_kto']),
      hotovo_kedy: cisloAleboNic(s['hotovo_kedy']),
    },
    objekt(s['prijate']),
  )

const zPosunutych = (s: Surovy, zapisany: string): readonly string[] => platnePosuny(objekt(s[POSUNUTE]), zapisany)
function zoZmenyDatumu(s: Surovy): ZmenaDatumu | undefined {
  const { kto, kedy } = objekt(s[ZMENA_DATUMU])
  return typeof kedy === 'number' ? bezPrazdnych({ kedy, kto: textAleboNic(kto) }) : undefined
}
/** Kto dátum určí sám, tomu platí; staré „Hotovo“ ho už neposunie. Ku svojmu dátumu sa verzia prizná v mape. */
const priUprave =
  (pole: 'termin' | 'do') =>
  (m: LoroMap, zmena: Surovy, ja: IdClena, teraz: Cas): void => {
    zapisDo(m, zmenaDatumu(m.toJSON() as Surovy, zmena, ja, teraz) as Zapis)
    if (zmena[pole] == null) return
    const posunute = m.ensureMergeableMap(POSUNUTE)
    vyprazdniMapu(posunute)
    posunute.set(kamPosunulo(zmena)!, false)
  }

/** Nečitateľný termín (upravená aplikácia) nesmie zhodiť zoznam: ostane s dátumom, ktorý nikoho neupozorní. */
function zTerminu(h: unknown): MiestnyTermin {
  const { datum, cas, pasmo } = objekt(h)
  return {
    datum: denZDatumu(datum) === undefined ? '1970-01-01' : (datum as string),
    ...(minutyZCasu(cas) === undefined ? {} : { cas: cas as string }),
    pasmo: text(pasmo, 'UTC'),
  }
}

export const POPIS_PRIPOMIENOK: PopisKolekcie<Pripomienka> = {
  dokument: 'pripomienky',
  koren: 'pripomienky',
  polia: ['nazov', 'termin', 'cely_den', 'opakovanie', 'predstihy', 'stupnovanie', 'stav', 'odlozene_do', 'ciel'],
  lenMetodou: [...PRIDELENIE, POSUNUTE, ZMENA_DATUMU],
  zoSurovych: (s) => {
    const zapisany = zTerminu(s['termin'])
    const { termin, opakovanie } = platnyTermin(zapisany, textAleboNic(s['opakovanie']), zPosunutych(s, menoVyskytu(zapisany)))
    const predstihy = Array.isArray(s['predstihy']) ? s['predstihy'].filter((x): x is number => cislo(x, -1) >= 0) : []
    const p = zPridelenia(s)
    const ciel = objekt(s['ciel'])
    return bezPrazdnych({
      nazov: text(s['nazov']),
      termin,
      cely_den: termin.cas === undefined,
      opakovanie,
      predstihy,
      stupnovanie: s['stupnovanie'] === 'bezne' ? 'bezne' : 'vypnute',
      ...stavPripomienky({ termin, predstihy, hotovo_kedy: p.hotovo_kedy, odlozene_do: cisloAleboNic(s['odlozene_do']), stav: text(s['stav']) }),
      ciel: typeof ciel['druh'] === 'string' && typeof ciel['id'] === 'string' ? (ciel as unknown as Pripomienka['ciel']) : undefined,
      zmena_datumu: zoZmenyDatumu(s),
      ...p,
    })
  },
  over: (z) => overPripomienku(z, false),
  priUprave: priUprave('termin'),
}

export const POPIS_TERMINOV: PopisKolekcie<Termin> = {
  dokument: 'terminy',
  koren: 'terminy',
  polia: ['kategoria', 'nazov', 'do', 'miesto', 'vziat', 'preco', 'opakovat_po_mesiacoch', 'poznamka_id'],
  lenMetodou: [...PRIDELENIE, VYBAVENIA, POSUNUTE, ZMENA_DATUMU],
  zoSurovych: (s) => {
    const kategoria = text(s['kategoria'])
    const zapisany = denZDatumu(s['do']) === undefined ? '1970-01-01' : (s['do'] as string)
    return bezPrazdnych({
      // Kategória z novšej verzie sa ukáže ako „iné“; v dátach ostáva, kým ju človek nezmení (0001 §7).
      kategoria: Object.hasOwn(PREDSTIH_TERMINU, kategoria) ? (kategoria as KategoriaTerminu) : 'ine',
      nazov: text(s['nazov']),
      do: platneDo(zapisany, zPosunutych(s, zapisany)),
      miesto: textAleboNic(s['miesto']),
      vziat: textAleboNic(s['vziat']),
      preco: textAleboNic(s['preco']),
      opakovat_po_mesiacoch: cisloAleboNic(s['opakovat_po_mesiacoch']),
      poznamka_id: textAleboNic(s['poznamka_id']),
      vybavenia: Object.values(objekt(s[VYBAVENIA]))
        .map(objekt)
        .filter((v) => typeof v['kedy'] === 'number')
        .map((v): Vybavenie => ({ kedy: v['kedy'] as number, kto: text(v['kto']) }))
        .sort((a, b) => a.kedy - b.kedy),
      zmena_datumu: zoZmenyDatumu(s),
      ...zPridelenia(s),
    })
  },
  over: (z) => overTermin(z, false),
  priUprave: priUprave('do'),
}

/** Texty živých záznamov dokumentu na hľadanie. */
export function textyUloh(druh: string, doc: LoroDoc): { readonly id: Id; readonly nazov: string; readonly text: string; readonly upravene: number }[] {
  return Object.entries(doc.getMap(druh).toJSON() as Surovy).flatMap(([id, h]) => {
    const s = objekt(h)
    if (s['zmazane'] !== undefined) return []
    return [{ id, nazov: text(s['nazov']), text: ['nazov', 'miesto', 'vziat', 'preco'].map((p) => text(s[p])).filter((t) => t !== '').join('\n'), upravene: cislo(s['upravene']) }]
  })
}

const zapisDo = (m: LoroMap, z: Zapis): void => {
  for (const [k, h] of Object.entries(z)) {
    // Zmazanie sa zapíše, aj keď pole práve prázdne je: druhý ho mohol medzitým vyplniť a staré tam nemá čo robiť.
    if (h === undefined) m.delete(k)
    else nastavPole(m, k, h)
  }
}

const rovnake = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b)

abstract class Ulohy<T extends Zaznam & Pridelenie> implements KolekciaUloh<T> {
  readonly #vsetky = new Hodnota<readonly T[]>([], false, () => this.#zacni())
  readonly #kos = new Hodnota<readonly T[]>([], false, () => this.#zacni())
  readonly #jednotlive = new Map<Id, Hodnota<T | undefined>>()
  readonly #casti: (KolekciaLoro<T> | undefined)[] = []
  readonly #sledovane = new Set<KolekciaLoro<T>>()
  #mapa = new Map<Id, T>()
  #zacate = false
  #planovane = false

  constructor(
    readonly k: KontextPriestoru,
    readonly popis: PopisKolekcie<T>,
    readonly vCieli: (priestor: string) => Ulohy<T> | undefined,
  ) {}

  protected abstract over(z: Zapis): void
  /** Čo sa pri „Hotovo“ zapíše. */
  protected abstract vybavenie(zaznam: T): Zapis
  protected dopis(z: Zapis): Zapis {
    return z
  }

  get vsetky(): Sledovane<readonly T[]> {
    return this.#vsetky
  }
  get kos(): Sledovane<readonly T[]> {
    return this.#kos
  }

  /** Dokument okruhu; `undefined`, keď na okruh nemám kľúč alebo právo. Rola sa môže zmeniť, preto sa pýta vždy znova. */
  cast(okruh: Cislo): KolekciaLoro<T> | undefined {
    if (!this.k.vidim(okruh) || this.k.semienko(okruh) === undefined) return undefined
    return (this.#casti[okruh] ??= new KolekciaLoro(this.k, this.popis, jedinyDokument(this.k, okruh, this.popis.dokument), (p) => this.vCieli(p)?.cast(okruh)))
  }
  #viditelne(): KolekciaLoro<T>[] {
    return ([0, 1] as const).map((o) => this.cast(o)).filter((c) => c !== undefined)
  }

  #zacni(): void {
    this.#zacate = true
    for (const c of this.#viditelne()) {
      if (this.#sledovane.has(c)) continue
      this.#sledovane.add(c)
      c.vsetky.subscribe(() => this.#naplanuj())
      c.kos.subscribe(() => this.#naplanuj())
    }
    this.#naplanuj()
  }

  #naplanuj(): void {
    if (this.#planovane) return
    this.#planovane = true
    queueMicrotask(() => {
      this.#planovane = false
      this.#spoj()
    })
  }

  #spoj(): void {
    const casti = this.#viditelne()
    if (casti.length === 0 || casti.some((c) => !c.vsetky.nacitane() || !c.kos.nacitane())) return
    const [vsetci, dospeli] = casti
    const zive = new Map(vsetci!.vsetky.hodnota().map((z) => [z.id, z]))
    // Presun príde ako dve zmeny, preto je chvíľu záznam v oboch okruhoch. Platí ten, ktorý vidia všetci.
    for (const z of dospeli?.vsetky.hodnota() ?? []) if (!zive.has(z.id)) zive.set(z.id, z)
    // Dvaja naraz presúvali tam a späť a každý okruh tvrdí, že je v tom druhom. Ukáže sa dospelým, aby sa nestratil.
    const odisli = new Set(vsetci!.presunute().map((z) => z.id))
    for (const { zmazane: _, ...z } of dospeli?.presunute() ?? []) if (odisli.has(z.id)) zive.set(z.id, z as T)
    // Aj v koši raz, hoci ho jeden zmazal pred presunom a druhý po ňom.
    const kos = new Map([dospeli, vsetci].flatMap((c) => c?.kos.hodnota() ?? []).filter((z) => !zive.has(z.id)).map((z) => [z.id, z]))
    this.#mapa = new Map([...kos, ...zive])
    this.#vsetky.nastav([...zive.values()])
    this.#kos.nastav([...kos.values()])
    for (const [id, h] of this.#jednotlive) h.nastav(this.#mapa.get(id))
  }

  zmena(d: Dok): void {
    for (const c of this.#casti) if (c?.kam.dok === d.kam.dok) c.zmena(d)
  }
  /** Zmenila sa rola alebo kľúče. */
  obnovZoznam(): void {
    if (this.#zacate) this.#zacni()
  }

  jeden(id: Id): Sledovane<T | undefined> {
    let h = this.#jednotlive.get(id)
    if (h === undefined) {
      h = new Hodnota<T | undefined>(this.#mapa.get(id), this.#vsetky.nacitane(), () => this.#zacni())
      this.#jednotlive.set(id, h)
    }
    return h
  }

  /** Dokument, v ktorom záznam práve je; rovnaké poradie ako v `#spoj`. */
  async #najdi(id: Id, hladam: 'zivy' | 'zmazany' = 'zivy'): Promise<KolekciaLoro<T>> {
    const casti = this.#viditelne()
    const stavy = await Promise.all(casti.map((c) => c.stavZaznamu(id)))
    const kde = [hladam, hladam === 'zivy' ? 'zmazany' : 'zivy'].map((s) => stavy.indexOf(s as 'zivy')).find((i) => i >= 0)
    if (kde !== undefined) return casti[kde]!
    if (stavy.length < 2 || stavy.some((s) => s !== 'presunuty')) throw new Chyba('nenajdene')
    await casti[1]!.obnov(id)
    return casti[1]!
  }

  async pridaj(novy: Novy<T>, kam?: KamUlozit): Promise<T> {
    const okruh = cisloOkruhu(kam?.okruh ?? 'vsetci')
    overPisanie(this.k, okruh)
    this.over(novy as Zapis)
    return this.cast(okruh)!.pridaj(this.dopis(novy as Zapis) as unknown as Novy<T>, { okruh: OKRUHY[okruh]! })
  }

  async uprav(id: Id, zmena: Zmena<T>): Promise<void> {
    this.popis.over?.(zmena, false)
    await (await this.#najdi(id)).uprav(id, this.dopis(zmena as Zapis) as Zmena<T>)
  }

  /** Dieťa maže a presúva len to, čo samo zapísalo (0001 §2.2); vynucuje to len aplikácia. */
  async #smiemOdstranit(c: KolekciaLoro<T>, id: Id): Promise<void> {
    if (this.k.mojaRola() === 'dieta' && (await c.jeden(id).pripravene())?.vytvoril !== this.k.ja) throw new Chyba('bez_prava')
  }

  async zmaz(id: Id): Promise<Vratitelne> {
    const c = await this.#najdi(id)
    await this.#smiemOdstranit(c, id)
    return c.zmaz(id)
  }
  async obnov(id: Id): Promise<void> {
    await (await this.#najdi(id, 'zmazany')).obnov(id)
  }

  async presun(id: Id, ciel: CielPresunu): Promise<Id> {
    const z = await this.#najdi(id)
    await this.#smiemOdstranit(z, id)
    const cielova = this.vCieli(ciel.priestor)
    if (cielova === undefined) throw new Chyba('nenajdene')
    const okruh = cisloOkruhu(ciel.okruh ?? 'vsetci')
    overPisanie(this.k, z.kam.okruh)
    overPisanie(cielova.k, okruh)
    const kam = cielova.cast(okruh)!
    // V mojom priestore som sám, vec pridelená niekomu inému by tam už nikoho neupozornila.
    if (kam !== z) await z.presunDo(kam, id, cielova.k.druh === 'sukromny' ? (m) => zapisDo(m, pridelenie(undefined, this.k.ja, 0)) : undefined)
    return id
  }

  /** Skopíruje všetky záznamy okruhu `vsetci` (spojenie účtov, odchod z rodiny). */
  async kopirujDo(ciel: Ulohy<T>): Promise<void> {
    await this.cast(0)!.kopirujDo(ciel.cast(0)!)
  }

  /** Pridá záznam zo zálohy aj s tým, kedy bol vybavený. Pridelenie nie: členovia v ňom sú z iného účtu. */
  async dovez(z: Surovy): Promise<boolean> {
    const c = this.cast(0)!
    const id = text(z['id'])
    if (id === '' || (await c.maVDokumente(id))) return false
    this.over(z)
    await c.pridaj({ ...this.dopis(z), id } as unknown as Novy<T>)
    const vybavenia = Array.isArray(z[VYBAVENIA]) ? z[VYBAVENIA].map(objekt).filter((v) => typeof v['kedy'] === 'number') : []
    if (z['hotovo_kedy'] === undefined && vybavenia.length === 0) return true
    await c.zmenZaznam(id, 'dovoz', (m) => {
      zapisDo(m, { hotovo_kto: textAleboNic(z['hotovo_kto']), hotovo_kedy: cisloAleboNic(z['hotovo_kedy']) })
      for (const v of vybavenia) m.ensureMergeableMap(VYBAVENIA).set(noveId(v['kedy'] as number), { kedy: v['kedy'] as number, kto: text(v['kto']) })
    })
    return true
  }

  /** Vráti dokument, v ktorom záznam je. */
  protected async zapis(id: Id, ucel: string, f: (zaznam: T) => Zapis): Promise<Id> {
    const c = await this.#najdi(id)
    await c.zmenZaznam(id, ucel, (m, zaznam) => zapisDo(m, f(zaznam)))
    return c.kam.dok
  }

  /** Zápis, ktorý sa dá vrátiť. Vráti sa len to, čo odvtedy nezmenil nikto iný. */
  protected async vratitelnyZapis(id: Id, ucel: string, f: (zaznam: T, m: LoroMap) => Zapis, vrat?: (m: LoroMap) => void): Promise<Vratitelne> {
    const c = await this.#najdi(id)
    const { pred, po } = await c.zmenZaznam(id, ucel, (m, zaznam) => {
      const z = f(zaznam, m)
      const polia = (): Record<string, unknown> => Object.fromEntries(Object.keys(z).map((k) => [k, m.get(k)]))
      const pred = polia()
      zapisDo(m, z)
      return { pred, po: polia() }
    })
    return vratitelne(this.k, () =>
      c.zmenZaznam(id, 'vrat', (m) => {
        for (const [k, h] of Object.entries(pred)) if (rovnake(m.get(k), po[k])) nastavPole(m, k, h)
        vrat?.(m)
      }),
    )
  }

  async pridel(id: Id, komu: IdClena | undefined): Promise<void> {
    this.k.pridelene(await this.zapis(id, 'pridel', () => pridelenie(komu, this.k.ja, this.k.teraz())), id)
  }
  async prijmi(id: Id): Promise<void> {
    await this.zapis(id, 'prijmi', (z) => prijatie(z, this.k.ja, this.k.teraz()))
    this.k.pridelenaVidena()
  }
  async oznacVidene(id: Id): Promise<void> {
    const c = await this.#najdi(id)
    // Najprv sa pozrie, aby otvorenie zoznamu nezapisovalo nič, čo netreba.
    const z = await c.jeden(id).pripravene()
    if (z === undefined || zobrazenie(z, this.k.ja, this.k.teraz()) === undefined) return
    await c.zmenZaznam(id, 'videne', (m, teraz) => zapisDo(m, zobrazenie(teraz, this.k.ja, this.k.teraz()) ?? {}))
    this.k.pridelenaVidena()
  }
  hotovo(id: Id): Promise<Vratitelne> {
    return this.vybav(id)
  }
  /** „Hotovo“ aj s tým, kam vec posunulo; `navyse` zapíše, čo k tomu patrí, a vráti, ako sa to zruší. */
  protected vybav(id: Id, navyse?: { readonly zapis: (m: LoroMap) => void; readonly zrus: (m: LoroMap) => void }): Promise<Vratitelne> {
    let kam: string | undefined
    let predtym = ''
    return this.vratitelnyZapis(
      id,
      'hotovo',
      (z, m) => {
        navyse?.zapis(m)
        const v = this.vybavenie(z)
        kam = kamPosunulo(v)
        if (kam !== undefined) {
          const posunute = m.ensureMergeableMap(POSUNUTE)
          // Čo nie je ďalej než zapísaný termín, už nič nemení; mapa tak nerastie s každým dňom. Po dátume zo staršej verzie
          // neplatí z mapy nič.
          predtym = kamPosunulo(m.toJSON() as Surovy) ?? ''
          const zoStarsej = posunute.get(predtym) === undefined
          for (const k of posunute.keys()) if (zoStarsej || k <= predtym) posunute.delete(k)
          posunute.set(kam, true)
        }
        return v
      },
      (m) => {
        navyse?.zrus(m)
        if (kam === undefined) return
        const posunute = m.ensureMergeableMap(POSUNUTE)
        posunute.delete(kam)
        if (kamPosunulo(m.toJSON() as Surovy) === predtym) posunute.set(predtym, false)
      },
    )
  }
  async zrusHotovo(id: Id): Promise<void> {
    await this.zapis(id, 'hotovo', () => zrusenieVybavenia)
  }
}

export class PripomienkyJadra extends Ulohy<Pripomienka> implements Pripomienky {
  constructor(k: KontextPriestoru, vCieli: (priestor: string) => PripomienkyJadra | undefined) {
    super(k, POPIS_PRIPOMIENOK, vCieli)
  }
  protected over(z: Zapis): void {
    overPripomienku(z, true)
  }
  protected override dopis(z: Zapis): Zapis {
    const { termin } = z as { readonly termin?: MiestnyTermin }
    // Do dát patrí len to, čo termín má mať; `cas: undefined` by Loro uložilo ako prázdnu hodnotu.
    return dopisPripomienku(termin === undefined ? z : { ...z, termin: bezPrazdnych({ datum: termin.datum, cas: termin.cas, pasmo: termin.pasmo }) })
  }
  protected vybavenie(p: Pripomienka): Zapis {
    return vybaveniePripomienky(p, this.k.ja, this.k.teraz(), pasmoZariadenia())
  }
  odloz(id: Id, dokedy: Cas | undefined): Promise<Vratitelne> {
    return this.vratitelnyZapis(id, 'odloz', (p) => odlozenie(p, dokedy, this.k.teraz()))
  }
}

export class TerminyJadra extends Ulohy<Termin> {
  constructor(k: KontextPriestoru, vCieli: (priestor: string) => TerminyJadra | undefined) {
    super(k, POPIS_TERMINOV, vCieli)
  }
  protected over(z: Zapis): void {
    overTermin(z, true)
  }
  protected vybavenie(t: Termin): Zapis {
    return vybavenieTerminu(t, this.k.ja, this.k.teraz(), pasmoZariadenia())
  }
  /** Vybavenia sú mapa s náhodným kľúčom, takže dve súbežné „Vybavené“ ostanú obe (R4). */
  override hotovo(id: Id): Promise<Vratitelne> {
    const vybavenie = noveId(this.k.teraz())
    return this.vybav(id, {
      zapis: (m) => void m.ensureMergeableMap(VYBAVENIA).set(vybavenie, { kedy: this.k.teraz(), kto: this.k.ja }),
      zrus: (m) => m.ensureMergeableMap(VYBAVENIA).delete(vybavenie),
    })
  }
  override async zrusHotovo(id: Id): Promise<void> {
    const t = await this.jeden(id).pripravene()
    if (t?.hotovo_kedy === undefined) return
    const { hotovo_kedy } = t
    await this.vratitelnyZapis(id, 'hotovo', (_, m) => {
      const v = m.ensureMergeableMap(VYBAVENIA)
      for (const [k, h] of Object.entries(objekt(v.toJSON()))) if (objekt(h)['kedy'] === hotovo_kedy) v.delete(k)
      return { hotovo_kto: undefined, hotovo_kedy: undefined }
    })
  }
}

