// SPDX-License-Identifier: MPL-2.0
//
// Recepty a jedálniček (0001 §5 M13, 0012). Recept je celý dokument; jedálniček je jeden dokument na rok pondelka a jedlo
// v ňom má pevný kľúč, takže dve zariadenia bez internetu zapíšu do toho istého týždňa bez straty.

import { type LoroDoc, LoroMap, type LoroMovableList } from 'loro-crdt'
import { Chyba, esteNieJe } from '../chyby'
import { anoAleboNic, bezPrazdnych, cislo, cisloAleboNic, kopirujMapu, kopirujZoznam, nastavMnozinu, nastavPole, objekt, overVelkost, text, textAleboNic, vyprazdniMapu, zoznamTextov } from '../dokumenty/polia'
import { podlaPridania } from '../dokumenty/fotky'
import { mnozina } from '../dokumenty/projekcie'
import type { Dok, Kam } from '../dokumenty/spravca'
import { datumZoDna, denVTyzdni, denZDatumu } from '../pripomienky/cas'
import { noveId } from '../pomocky'
import type { CielPresunu, Datum, Id, IdClena, JedloDna, JedloVPlane, KrokReceptu, NoveJedlo, NovyRecept, Recept, Recepty, Sledovane, Surovina, Vratitelne, Zaznam } from '../rozhranie'
import { nahodneIdDokumentu } from '../sifrovanie/kluce'
import { Hodnota } from '../sledovane'
import { CeleDokumenty, type Surovy } from './cele-dokumenty'
import { jedinyDokument, type KontextPriestoru, overPisanie, vratitelne } from './kontext'
import { zPridelenia } from './zoznamy'

const JEDLA_DNA: readonly JedloDna[] = ['ranajky', 'desiata', 'obed', 'olovrant', 'vecera', 'ine']
const NAJVIAC_PORCII = 999

const JEDNODUCHE = ['nazov', 'porcie', 'priprava_min', 'varenie_min', 'narocnost', 'zdroj_nazov', 'zdroj_odkaz', 'licencia', 'kopia_z'] as const
const MNOZINY = ['jedla_dna', 'stitky'] as const

type NovaSurovina = NovyRecept['suroviny'][number]
type NovyKrok = NovyRecept['kroky'][number]

// ───────── Suroviny a kroky ─────────

/** Množstvo s jednotkou je jedna nedeliteľná hodnota (0001 §3 zásada 7.6). */
const mnozstvo = (s: NovaSurovina): object | undefined =>
  s.mnozstvo === undefined && s.jednotka === undefined ? undefined : bezPrazdnych({ pocet: s.mnozstvo, do: s.mnozstvo_do, jednotka: s.jednotka })

function zmenPole(m: LoroMap, kluc: string, hodnota: unknown): void {
  if (JSON.stringify(m.get(kluc)) !== JSON.stringify(hodnota)) nastavPole(m, kluc, hodnota)
}
function zapisSurovinu(m: LoroMap, s: NovaSurovina): void {
  for (const p of ['nazov', 'poznamka', 'surovina', 'volitelna', 'skupina'] as const) zmenPole(m, p, s[p])
  zmenPole(m, 'mnozstvo', mnozstvo(s))
}
const zapisKrok = (m: LoroMap, k: NovyKrok): void => zmenPole(m, 'text', k.text)

/** Prvky zoznamu s `id`, každé raz: rovnaké dvakrát by vzniklo len upravenou aplikáciou. */
function prvky(h: unknown): Surovy[] {
  const videne = new Set<unknown>()
  return (Array.isArray(h) ? h.map(objekt) : []).filter((x) => typeof x['id'] === 'string' && x['id'] !== '' && !videne.has(x['id']) && videne.add(x['id']))
}
const surovina = (s: Surovy): Surovina => {
  const m = objekt(s['mnozstvo'])
  return bezPrazdnych({
    id: text(s['id']),
    nazov: text(s['nazov']),
    mnozstvo: textAleboNic(m['pocet']),
    mnozstvo_do: textAleboNic(m['do']),
    jednotka: textAleboNic(m['jednotka']),
    poznamka: textAleboNic(s['poznamka']),
    surovina: textAleboNic(s['surovina']),
    volitelna: anoAleboNic(s['volitelna']),
    skupina: textAleboNic(s['skupina']),
  })
}
const krok = (s: Surovy): KrokReceptu => ({ id: text(s['id']), text: text(s['text']) })

function miesto(l: LoroMovableList, id: Id): number {
  for (let i = 0; i < l.length; i++) if ((l.get(i) as LoroMap).get('id') === id) return i
  return -1
}

/** Ktoré z čísel môžu ostať na mieste, aby sa ostatných presúvalo čo najmenej (najdlhšia rastúca podpostupnosť). */
function ostanu(poradie: readonly number[]): ReadonlySet<number> {
  const dlzky: number[] = []
  const pred: number[] = []
  let koniec = -1
  poradie.forEach((x, i) => {
    dlzky[i] = 1
    pred[i] = -1
    for (let j = 0; j < i; j++) if (poradie[j]! < x && dlzky[j]! >= dlzky[i]!) [dlzky[i], pred[i]] = [dlzky[j]! + 1, j]
    if (koniec === -1 || dlzky[i]! > dlzky[koniec]!) koniec = i
  })
  const von = new Set<number>()
  for (let i = koniec; i !== -1; i = pred[i]!) von.add(poradie[i]!)
  return von
}

/**
 * Zoznam po úprave: chýbajúce prvky odstráni, zmeneným zapíše zmenené polia, nové pridá a presunuté presunie. Celý sa
 * nenahrádza nikdy, inak by sa súbežná zmena vedľajšej suroviny stratila (0001 §5 M13).
 */
function zosulad<T extends { readonly id?: Id }>(l: LoroMovableList, chcem: readonly T[], teraz: number, zapis: (m: LoroMap, prvok: T) => void): void {
  const ciel = chcem.map((prvok) => ({ prvok, id: prvok.id ?? noveId(teraz) }))
  const miesta = new Map(ciel.map(({ id }, i) => [id, i]))
  if (miesta.size !== ciel.length) throw new Chyba('neplatne', 'Rovnaké Id dvakrát')
  const videne = new Set<string>()
  for (let i = l.length - 1; i >= 0; i--) {
    const id = String((l.get(i) as LoroMap).get('id'))
    if (!miesta.has(id) || videne.has(id)) l.delete(i, 1)
    videne.add(id)
  }
  const stoja = ostanu(l.toArray().map((m) => miesta.get(String((m as LoroMap).get('id')))!))
  ciel.forEach(({ prvok, id }, i) => {
    const bolo = miesto(l, id)
    // Každý presunutý aj nový prvok príde hneď za svojho predchodcu; ten už na svojom mieste je.
    const za = i === 0 ? 0 : miesto(l, ciel[i - 1]!.id) + 1
    let m: LoroMap
    if (bolo < 0) {
      m = l.insertContainer(za, new LoroMap())
      m.set('id', id)
    } else {
      m = l.get(bolo) as LoroMap
      if (!stoja.has(i)) {
        const kam = bolo < za ? za - 1 : za
        if (kam !== bolo) l.move(bolo, kam)
      }
    }
    zapis(m, prvok)
  })
}

function over(r: Partial<NovyRecept>): void {
  if (r.nazov !== undefined && typeof r.nazov !== 'string') throw new Chyba('neplatne', 'názov')
  if (r.porcie !== undefined && !(Number.isFinite(r.porcie) && r.porcie > 0 && r.porcie <= NAJVIAC_PORCII)) throw new Chyba('neplatne', 'porcie')
  if ((r.suroviny ?? []).some((s) => typeof s.nazov !== 'string') || (r.kroky ?? []).some((k) => typeof k.text !== 'string')) throw new Chyba('neplatne', 'suroviny a kroky')
  overVelkost(r)
}

function zapisRecept(doc: LoroDoc, h: LoroMap, r: Partial<NovyRecept>, teraz: number): void {
  for (const p of JEDNODUCHE) if (p in r) zmenPole(h, p, r[p])
  for (const p of MNOZINY) if (r[p] !== undefined) nastavMnozinu(h, p, r[p])
  if (r.suroviny !== undefined) zosulad(doc.getMovableList('suroviny'), r.suroviny, teraz, zapisSurovinu)
  if (r.kroky !== undefined) zosulad(doc.getMovableList('kroky'), r.kroky, teraz, zapisKrok)
}

export class DokumentyReceptov extends CeleDokumenty<Recept> {
  constructor(k: KontextPriestoru) {
    super(k, 'recept')
  }

  protected zHlavicky(h: Surovy): Omit<Recept, keyof Zaznam> {
    const fotky = objekt(h['prilohy_info'])
    return bezPrazdnych({
      nazov: text(h['nazov']),
      prilohy: podlaPridania(Object.keys(fotky).filter((id) => objekt(fotky[id])['zmazane'] === undefined), fotky),
      porcie: cislo(h['porcie'], 4),
      priprava_min: cisloAleboNic(h['priprava_min']),
      varenie_min: cisloAleboNic(h['varenie_min']),
      narocnost: cisloAleboNic(h['narocnost']) as 1 | 2 | 3 | undefined,
      jedla_dna: zoznamTextov(h['jedla_dna']) as JedloDna[],
      stitky: zoznamTextov(h['stitky']),
      zdroj_nazov: textAleboNic(h['zdroj_nazov']),
      zdroj_odkaz: textAleboNic(h['zdroj_odkaz']),
      licencia: textAleboNic(h['licencia']),
      kopia_z: textAleboNic(h['kopia_z']),
      suroviny: prvky(h['suroviny']).map(surovina),
      kroky: prvky(h['kroky']).map(krok),
    })
  }

  /** `id` a `dalsie` (časy vzniku) dodáva dovoz zo zálohy. */
  async vytvor(novy: NovyRecept, id: Id = nahodneIdDokumentu(), dalsie: Surovy = {}): Promise<Recept> {
    overPisanie(this.k, 0)
    over(novy)
    return this.k.spravca.pouzi({ priestor: this.k.id, dok: id, okruh: 0, druh: this.druh }, async (d) => {
      await this.k.spravca.zmen(d, 'novy', (doc) => {
        const h = doc.getMap('hlavicka')
        this.zalozHlavicku(h)
        h.set('upravene', this.k.teraz())
        for (const [p, x] of Object.entries(dalsie)) nastavPole(h, p, x)
        zapisRecept(doc, h, novy, this.k.teraz())
      })
      return this.zaznamTeraz(d)
    })
  }

  async uprav(id: Id, zmena: Partial<NovyRecept>): Promise<void> {
    over(zmena)
    await this.zmenDokument(id, 'uprav', (doc, h) => zapisRecept(doc, h, zmena, this.k.teraz()))
  }

  /** Dieťa maže a presúva len to, čo samo zapísalo (0001 §2.2); vynucuje to len aplikácia. */
  #overMazanie(id: Id): void {
    if (this.k.mojaRola() === 'dieta' && objekt(this.k.spravca.riadok(this.k.id, id)?.hlavicka)['vytvoril'] !== this.k.ja) throw new Chyba('bez_prava')
  }
  override async zmaz(id: Id): Promise<Vratitelne> {
    this.#overMazanie(id)
    return super.zmaz(id)
  }
  override async presun(id: Id, ciel: CielPresunu): Promise<Id> {
    this.#overMazanie(id)
    if (ciel.okruh === 'dospeli') throw new Chyba('neplatne', 'Recepty sú len v okruhu vsetci')
    return super.presun(id, ciel)
  }

  protected kopirujObsah(zdroj: LoroDoc, ciel: LoroDoc): void {
    for (const l of ['suroviny', 'kroky']) kopirujZoznam(zdroj.getMovableList(l), ciel.getMovableList(l))
    kopirujMapu(zdroj.getMap('prilohy_info'), ciel.getMap('prilohy_info'))
  }
}

// ───────── Jedálniček ─────────

/** Pondelok týždňa, v ktorom deň je. */
function pondelokDna(datum: unknown): Datum {
  const den = denZDatumu(datum)
  if (den === undefined) throw new Chyba('neplatne', 'dátum')
  return datumZoDna(den - denVTyzdni(den) + 1)
}

function zJedla(kluc: string, h: unknown): JedloVPlane | undefined {
  const s = objekt(h)
  const [datum, jedlo] = kluc.split('|')
  if (s['zmazane'] !== undefined || (s['recept'] === undefined && s['poznamka'] === undefined) || denZDatumu(datum) === undefined || !JEDLA_DNA.includes(jedlo as JedloDna)) return undefined
  return bezPrazdnych({
    datum: datum!,
    jedlo: jedlo as JedloDna,
    recept: textAleboNic(s['recept']),
    nazov: textAleboNic(s['nazov']),
    variant: textAleboNic(s['variant']) as JedloVPlane['variant'],
    pre: mnozina(s['pre']),
    poznamka: textAleboNic(s['poznamka']),
    zamknute: anoAleboNic(s['zamknute']),
    ...zPridelenia(s),
  })
}

const poradieJedal = (a: JedloVPlane, b: JedloVPlane): number => (a.datum === b.datum ? JEDLA_DNA.indexOf(a.jedlo) - JEDLA_DNA.indexOf(b.jedlo) : a.datum < b.datum ? -1 : 1)
const jedlaTyzdna = (tyzden: unknown): JedloVPlane[] =>
  Object.entries(objekt(tyzden))
    .map(([k, h]) => zJedla(k, h))
    .filter((j) => j !== undefined)
    .sort(poradieJedal)

const PRIDELENIE = ['komu', 'pridelil', 'pridelene', 'videne', 'hotovo_kto', 'hotovo_kedy'] as const

export class ReceptyJadra implements Recepty {
  readonly dokumenty: DokumentyReceptov
  /** Sledované týždne; dokument ich roka ostáva otvorený. */
  readonly #tyzdne = new Map<Datum, Hodnota<readonly JedloVPlane[]>>()

  constructor(readonly k: KontextPriestoru) {
    this.dokumenty = new DokumentyReceptov(k)
  }

  get vlastne(): Sledovane<readonly Recept[]> {
    return this.dokumenty.hlavickyVsetky
  }
  get kos(): Sledovane<readonly Recept[]> {
    return this.dokumenty.hlavickyKos
  }
  jeden(id: Id): Sledovane<Recept | undefined> {
    return this.dokumenty.jedenZaznam(id)
  }
  vytvor(novy: NovyRecept): Promise<Recept> {
    return this.dokumenty.vytvor(novy)
  }
  uprav(id: Id, zmena: Partial<NovyRecept>): Promise<void> {
    return this.dokumenty.uprav(id, zmena)
  }
  presun(id: Id, ciel: CielPresunu): Promise<Id> {
    return this.dokumenty.presun(id, ciel)
  }
  zmaz(id: Id): Promise<Vratitelne> {
    return this.dokumenty.zmaz(id)
  }
  obnov(id: Id): Promise<void> {
    return this.dokumenty.obnov(id)
  }

  // Hodnotenie a história varenia prídu neskôr (0012).
  get kuchyna(): never {
    throw esteNieJe('Hodnotenie receptov')
  }
  async ohodnot(): Promise<void> {
    throw esteNieJe('Hodnotenie receptov')
  }
  async uvarene(): Promise<Vratitelne> {
    throw esteNieJe('História varenia')
  }

  /** Obsah otvoreného dokumentu sa zmenil. */
  zmena(d: Dok): void {
    if (d.druh !== 'jedalnicek') return
    for (const [pondelok, h] of this.#tyzdne) {
      if (h.nacitane() && this.#kam(pondelok).dok === d.kam.dok) h.nastav(jedlaTyzdna(tyzden(d.doc, pondelok)?.toJSON()))
    }
  }

  /** Rok jedálnička je rok pondelka týždňa (0001 §3 zásada 6). */
  #kam(pondelok: Datum): Kam {
    return jedinyDokument(this.k, 0, 'jedalnicek', pondelok.slice(0, 4))
  }

  tyzden(den: Datum): Sledovane<readonly JedloVPlane[]> {
    const pondelok = pondelokDna(den)
    let h = this.#tyzdne.get(pondelok)
    if (h === undefined) {
      const nova: Hodnota<readonly JedloVPlane[]> = new Hodnota<readonly JedloVPlane[]>([], false, () => {
        void (async () => {
          const d = await this.k.spravca.otvor(this.#kam(pondelok))
          nova.nastav(jedlaTyzdna(tyzden(d.doc, pondelok)?.toJSON()))
        })().catch(() => nova.nastav([]))
      })
      h = nova
      this.#tyzdne.set(pondelok, h)
    }
    return h
  }

  /** `f` dostane mapu jedla; vráti sa to, čo vráti `f`. */
  async #zmenJedlo<R>(datum: Datum, jedlo: JedloDna, ucel: string, f: (m: LoroMap) => R): Promise<R> {
    const pondelok = pondelokDna(datum)
    if (!JEDLA_DNA.includes(jedlo)) throw new Chyba('neplatne', 'jedlo dňa')
    overPisanie(this.k, 0)
    return this.k.spravca.pouzi(this.#kam(pondelok), (d) =>
      this.k.spravca.zmen(d, ucel, (doc) => f(doc.getMap('tyzdne').ensureMergeableMap(pondelok).ensureMergeableMap(`${datum}|${jedlo}`))),
    )
  }

  async nastavJedlo(datum: Datum, jedlo: JedloDna, hodnota: NoveJedlo | null): Promise<Vratitelne> {
    if (hodnota !== null && hodnota.recept === undefined && !hodnota.poznamka) throw new Chyba('neplatne', 'jedlo bez receptu aj bez textu')
    overVelkost(hodnota)
    const pred = await this.#zmenJedlo(datum, jedlo, 'jedlo', (m) => {
      const bolo = m.toJSON() as Surovy
      if (hodnota === null) {
        odstran(m, this.k.teraz())
        return bolo
      }
      const zivy = zJedla(`${datum}|${jedlo}`, bolo) !== undefined
      zapisJedlo(m, hodnota)
      // Kto varí, sa týka dňa, nie receptu; hotové bolo predošlé jedlo. Po odstránení sa začína odznova (zásada 7.5).
      for (const p of zivy ? (['hotovo_kto', 'hotovo_kedy'] as const) : PRIDELENIE) nastavPole(m, p, undefined)
      return bolo
    })
    return vratitelne(this.k, () =>
      this.#zmenJedlo(datum, jedlo, 'jedlo', (m) => {
        const bolo = zJedla(`${datum}|${jedlo}`, pred)
        if (bolo === undefined) return odstran(m, this.k.teraz())
        zapisJedlo(m, bolo)
        for (const p of PRIDELENIE) nastavPole(m, p, pred[p])
      }),
    )
  }

  /** Jedlo, ktoré medzitým niekto odstránil, sa pridelením ani označením neobnoví. */
  #zmenZive(datum: Datum, jedlo: JedloDna, ucel: string, f: (m: LoroMap) => void): Promise<void> {
    return this.#zmenJedlo(datum, jedlo, ucel, (m) => {
      if (m.keys().length === 0 || m.get('zmazane') !== undefined) throw new Chyba('nenajdene')
      f(m)
    })
  }

  async pridelJedlo(datum: Datum, jedlo: JedloDna, komu: IdClena | undefined): Promise<void> {
    await this.#zmenZive(datum, jedlo, 'pridel', (m) => {
      nastavPole(m, 'komu', komu)
      nastavPole(m, 'pridelil', komu === undefined ? undefined : this.k.ja)
      nastavPole(m, 'pridelene', komu === undefined ? undefined : this.k.teraz())
      nastavPole(m, 'videne', undefined)
    })
  }

  async hotovoJedlo(datum: Datum, jedlo: JedloDna, hotovo: boolean): Promise<void> {
    await this.#zmenZive(datum, jedlo, 'hotovo', (m) => {
      nastavPole(m, 'hotovo_kto', hotovo ? this.k.ja : undefined)
      nastavPole(m, 'hotovo_kedy', hotovo ? this.k.teraz() : undefined)
    })
  }

  /** Jedlá zo všetkých rokov (záloha). */
  async vsetkyJedla(): Promise<readonly JedloVPlane[]> {
    const von: JedloVPlane[] = []
    await this.#roky((doc) => void von.push(...Object.values(doc.getMap('tyzdne').toJSON() as Surovy).flatMap(jedlaTyzdna)))
    return von.sort(poradieJedal)
  }

  async #roky(f: (doc: LoroDoc) => unknown): Promise<void> {
    for (const r of [...(this.k.spravca.riadky.get(this.k.id)?.values() ?? [])]) {
      if (r.druh === 'jedalnicek' && r.okruh === 0 && !r.zmazaneTrvalo) await this.k.spravca.pouzi({ priestor: this.k.id, dok: r.dok, okruh: 0, druh: r.druh }, (d) => f(d.doc))
    }
  }

  /** Dovoz zo zálohy: deň, na ktorý už niečo je, nemení. */
  async dovezJedlo(j: Surovy, recepty: ReadonlyMap<Id, Id>): Promise<boolean> {
    const nove = zJedla(`${text(j['datum'])}|${text(j['jedlo'])}`, { ...j, pre: {}, zmazane: undefined })
    if (nove === undefined) throw new Chyba('neplatne')
    if ((await this.tyzden(nove.datum).pripravene()).some((x) => x.datum === nove.datum && x.jedlo === nove.jedlo)) return false
    // Ľudia zo zálohy tu nie sú tí istí, preto sa neprenáša, kto varí.
    await this.nastavJedlo(nove.datum, nove.jedlo, { ...nove, ...(nove.recept === undefined ? {} : { recept: recepty.get(nove.recept) ?? nove.recept }) })
    return true
  }

  /** Vloží jedlá do jedálnička iného priestoru; čo tam už je, má prednosť. `recepty`: staré Id receptu → Id jeho kópie. */
  async kopirujJedalnicekDo(ciel: ReceptyJadra, recepty: ReadonlyMap<Id, Id>): Promise<void> {
    const roky = new Map<Datum, readonly (readonly [string, LoroMap])[]>()
    await this.#roky((doc) => {
      const tyzdne = doc.getMap('tyzdne')
      for (const p of tyzdne.keys()) {
        const t = tyzdne.get(p)
        // Pokazený týždeň (upravená aplikácia) nesmie zastaviť kopírovanie ostatných.
        if (t instanceof LoroMap && denZDatumu(p) !== undefined) roky.set(p, t.keys().flatMap((k) => (zJedla(k, (t.get(k) as LoroMap).toJSON?.()) === undefined ? [] : [[k, t.get(k) as LoroMap] as const])))
      }
    })
    for (const [pondelok, jedla] of roky) {
      if (jedla.length === 0) continue
      await ciel.k.spravca.pouzi(ciel.#kam(pondelok), (d) =>
        ciel.k.spravca.zmen(d, 'presun', (doc) => {
          const t = doc.getMap('tyzdne').ensureMergeableMap(pondelok)
          for (const [k, z] of jedla) {
            if (zJedla(k, (t.get(k) as LoroMap | undefined)?.toJSON()) !== undefined) continue
            const m = t.ensureMergeableMap(k)
            odstran(m, 0)
            kopirujMapu(z, m)
            nastavPole(m, 'zmazane', undefined)
            const recept = recepty.get(text(z.get('recept')))
            if (recept !== undefined) m.set('recept', recept)
            for (const p of ['komu', 'pridelil', 'hotovo_kto']) if (z.get(p) === this.k.ja) m.set(p, ciel.k.ja)
          }
        }),
      )
    }
  }
}

function tyzden(doc: LoroDoc, pondelok: Datum): LoroMap | undefined {
  const t = doc.getMap('tyzdne').get(pondelok)
  return t instanceof LoroMap ? t : undefined
}

/** Kľúč jedla sa nikdy nemaže, len jeho polia (0001 §3 zásada 7.5). */
function odstran(m: LoroMap, teraz: number): void {
  vyprazdniMapu(m)
  m.set('zmazane', teraz)
}

function zapisJedlo(m: LoroMap, j: Omit<NoveJedlo, 'datum' | 'jedlo'>): void {
  for (const p of ['recept', 'nazov', 'variant', 'poznamka', 'zamknute'] as const) nastavPole(m, p, j[p])
  if (j.pre.length > 0 || m.get('pre') !== undefined) nastavMnozinu(m, 'pre', j.pre)
  nastavPole(m, 'zmazane', undefined)
}
