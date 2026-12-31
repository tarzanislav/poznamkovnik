// SPDX-License-Identifier: MPL-2.0
import type { LoroDoc, LoroMap } from 'loro-crdt'
import {
  anoAleboNic,
  bezPrazdnych,
  cisloAleboNic,
  kopirujMapu,
  nastavMnozinu,
  nastavPole,
  objekt,
  overVelkost,
  text,
  textAleboNic,
  vyprazdniMapu,
  zoznamTextov,
} from '../dokumenty/polia'
import { Chyba } from '../chyby'
import { podlaPridania } from '../dokumenty/fotky'
import type { Dok } from '../dokumenty/spravca'
import { adresaOdkazu } from '../nastenka/adresa'
import { jeFarba, jeMenoSymbolu, NAJVIAC_ODKAZOV, overOdkaz } from '../nastenka/zaznamy'
import { poradieMedzi } from '../pomocky'
import {
  type Id,
  type KamDoplnit,
  type KamUlozit,
  type NovaPoznamka,
  type Odkaz,
  type OtvorenaPoznamka,
  type Poznamka,
  type Poznamky,
  PREDVOLENE_ZOSITY,
  type Sledovane,
  type Stitok,
  type Vratitelne,
  type Zaznam,
  type ZdrojPoznamky,
  type Zmena,
  type Zosit,
} from '../rozhranie'
import { nahodneIdDokumentu } from '../sifrovanie/kluce'
import { blokyTela, blokyZTextu, type Blok, doplnTelo, KOREN_TELA, odstranDoplnene, textBlokov, zalozTelo } from '../telo'
import { CeleDokumenty, type Surovy } from './cele-dokumenty'
import { KolekciaLoro, type PopisKolekcie } from './kolekcia'
import { cisloOkruhu, jedinyDokument, type KontextPriestoru, overPisanie, vratitelne } from './kontext'

/** Ako dlho po poslednom stlačení klávesu čakajú cudzie zmeny (0002 §4.3). */
export const PRESTAVKA_V_PISANI = 3000
const ULOZ_CAS_UPRAVY = 60_000

const PORADIE_PREDVOLENYCH = ((): Readonly<Record<string, string>> => {
  let p: string | undefined
  return Object.fromEntries(PREDVOLENE_ZOSITY.map((id) => [id, (p = poradieMedzi(p))]))
})()

export const POPIS_ZOSITOV: PopisKolekcie<Zosit> = {
  dokument: 'zosity',
  koren: 'zosity',
  polia: ['nazov', 'farba', 'ikona', 'poradie', 'archivovany'],
  vzdy: PREDVOLENE_ZOSITY,
  zoSurovych: (s, id) =>
    bezPrazdnych({
      nazov: text(s['nazov']),
      farba: cisloAleboNic(s['farba']),
      ikona: textAleboNic(s['ikona']),
      poradie: text(s['poradie'], PORADIE_PREDVOLENYCH[id] ?? 'V'),
      archivovany: anoAleboNic(s['archivovany']),
    }),
}

export const POPIS_STITKOV: PopisKolekcie<Stitok> = {
  dokument: 'zosity',
  koren: 'stitky',
  polia: ['nazov', 'farba'],
  zoSurovych: (s) => bezPrazdnych({ nazov: text(s['nazov']), farba: cisloAleboNic(s['farba']) }),
}

/** Cudzie zmeny odložené, kým používateľ píše; vedie ich synchronizácia. */
export interface OdlozenePriPisani {
  pocet(priestor: string, dok: string): Sledovane<number>
  pouzi(priestor: string, dok: string): Promise<void>
}

const POLIA_ODKAZU = ['adresa', 'nazov', 'symbol', 'farba', 'poradie'] as const

/** Odkazy z hlavičky poznámky, v poradí. Pokazený alebo nebezpečný sa neukáže; v dátach ostáva (0001 §7). */
export function odkazyHlavicky(h: unknown): readonly Odkaz[] | undefined {
  const von: Odkaz[] = []
  for (const [id, x] of Object.entries(objekt(h))) {
    const o = objekt(x)
    const adresa = adresaOdkazu(o['adresa'])
    if (o['zmazane'] !== undefined || adresa === undefined) continue
    von.push(bezPrazdnych({ id, adresa, nazov: text(o['nazov']), symbol: jeMenoSymbolu(o['symbol']) ? o['symbol'] : undefined, farba: jeFarba(o['farba']) ? o['farba'] : undefined, poradie: text(o['poradie']) }))
  }
  return von.length === 0 ? undefined : von.sort((a, b) => (a.poradie < b.poradie ? -1 : a.poradie > b.poradie ? 1 : a.id < b.id ? -1 : 1))
}

/** Odobraný odkaz sa vyprázdni a označí, jeho kľúč sa nemaže (0001 §3 zásada 7.5). */
function zapisOdkazy(h: LoroMap, zmena: Readonly<Record<Id, Omit<Odkaz, 'id'> | null>>, teraz: number): void {
  const m = h.ensureMergeableMap('odkazy')
  for (const [k, o] of Object.entries(zmena)) {
    if (o === null && m.get(k) === undefined) continue
    const z = m.ensureMergeableMap(k)
    if (o === null) {
      vyprazdniMapu(z)
      z.set('zmazane', teraz)
      continue
    }
    for (const p of POLIA_ODKAZU) if (z.get(p) !== o[p]) nastavPole(z, p, o[p])
    nastavPole(z, 'zmazane', undefined)
  }
}

const POLIA_HLAVICKY = ['nazov', 'zosit', 'pripnuta', 'farba', 'zdroj', 'archivovana'] as const

export class PoznamkyJadra extends CeleDokumenty<Poznamka> implements Poznamky {
  readonly zosity: KolekciaLoro<Zosit>
  readonly stitky: KolekciaLoro<Stitok>

  constructor(
    k: KontextPriestoru,
    readonly vCieli: (priestor: string) => PoznamkyJadra | undefined,
    readonly odlozene: OdlozenePriPisani,
  ) {
    super(k, 'poznamka')
    const kam = jedinyDokument(k, 0, 'zosity')
    this.zosity = new KolekciaLoro(k, POPIS_ZOSITOV, kam, (p) => vCieli(p)?.zosity)
    this.stitky = new KolekciaLoro(k, POPIS_STITKOV, kam, (p) => vCieli(p)?.stitky)
  }

  get hlavicky(): Sledovane<readonly Poznamka[]> {
    return this.hlavickyVsetky
  }
  get kos(): Sledovane<readonly Poznamka[]> {
    return this.hlavickyKos
  }
  jedna(id: Id): Sledovane<Poznamka | undefined> {
    return this.jedenZaznam(id)
  }

  protected zHlavicky(h: Surovy): Omit<Poznamka, keyof Zaznam> {
    return bezPrazdnych({
      nazov: text(h['nazov']),
      uryvok: text(h['uryvok']),
      zosit: textAleboNic(h['zosit']),
      stitky: zoznamTextov(h['stitky']),
      pripnuta: anoAleboNic(h['pripnuta']),
      farba: cisloAleboNic(h['farba']),
      zdroj: textAleboNic(h['zdroj']) as ZdrojPoznamky | undefined,
      archivovana: anoAleboNic(h['archivovana']),
      prilohy: podlaPridania(zoznamTextov(h['prilohy']), objekt(h['prilohy_info'])),
      odkazy: odkazyHlavicky(h['odkazy']),
      presunute_do: textAleboNic(objekt(h['presunute_do'])['dok']),
    })
  }

  async zmenOdkazy(id: Id, zmena: Readonly<Record<Id, Omit<Odkaz, 'id'> | null>>): Promise<Vratitelne> {
    overVelkost(zmena)
    for (const [k, o] of Object.entries(zmena)) {
      if (k === '' || k.length > 100) throw new Chyba('neplatne', 'Id')
      if (o !== null) overOdkaz(o)
    }
    const predtym = await this.zmenDokument(id, 'uprav', (_, h) => {
      const su = new Map((odkazyHlavicky(objekt((h.toJSON() as Surovy)['odkazy'])) ?? []).map(({ id: k, ...o }) => [k, o]))
      const pribudne = Object.entries(zmena).filter(([k, o]) => o !== null && !su.has(k)).length
      const ubudne = Object.entries(zmena).filter(([k, o]) => o === null && su.has(k)).length
      if (pribudne > 0 && su.size + pribudne - ubudne > NAJVIAC_ODKAZOV) throw new Chyba('plne', 'odkazy')
      zapisOdkazy(h, zmena, this.k.teraz())
      return Object.fromEntries(Object.keys(zmena).map((k) => [k, su.get(k) ?? null]))
    })
    return vratitelne(this.k, () => this.zmenDokument(id, 'uprav', (_, h) => zapisOdkazy(h, predtym, this.k.teraz())))
  }

  vytvor(nova: NovaPoznamka, kam?: KamUlozit): Promise<Poznamka> {
    return this.vytvorZBlokov(nova, blokyZTextu(nova.text ?? ''), kam)
  }

  /** `id` a `bloky` dodáva dovoz zo zálohy. */
  async vytvorZBlokov(nova: NovaPoznamka, bloky: readonly Blok[], kam?: KamUlozit, id: Id = nahodneIdDokumentu(), dalsie: Surovy = {}): Promise<Poznamka> {
    const okruh = cisloOkruhu(kam?.okruh ?? 'vsetci')
    overPisanie(this.k, okruh)
    overVelkost([nova, bloky])
    return this.k.spravca.pouzi({ priestor: this.k.id, dok: id, okruh, druh: this.druh }, async (d) => {
      await this.k.spravca.zmen(d, 'nova', (doc) => {
        const h = doc.getMap('hlavicka')
        this.zalozHlavicku(h)
        h.set('upravene', this.k.teraz())
        for (const [p, x] of Object.entries(dalsie)) nastavPole(h, p, x)
        h.set('nazov', nova.nazov ?? '')
        nastavPole(h, 'zosit', nova.zosit)
        nastavPole(h, 'farba', nova.farba)
        h.set('zdroj', nova.zdroj ?? 'rucne')
        if (nova.stitky !== undefined && nova.stitky.length > 0) nastavMnozinu(h, 'stitky', nova.stitky)
        zalozTelo(doc, bloky)
      })
      return this.zaznamTeraz(d)
    })
  }

  async uprav(id: Id, zmena: Zmena<Poznamka>): Promise<void> {
    overVelkost(zmena)
    await this.zmenDokument(id, 'uprav', (_, h) => {
      for (const p of POLIA_HLAVICKY) if (zmena[p] !== undefined) nastavPole(h, p, zmena[p])
      if (zmena.stitky !== undefined) nastavMnozinu(h, 'stitky', zmena.stitky ?? [])
      if (zmena.prilohy !== undefined) nastavMnozinu(h, 'prilohy', zmena.prilohy ?? [])
    })
  }

  async otvor(id: Id): Promise<OtvorenaPoznamka> {
    const kam = this.kam(id)
    let d = await this.k.spravca.otvor(kam)
    // Editor musí dostať objekt, ktorý sa už nevymení; odteraz to zaručuje `editorov`.
    while (d.pokazeny) {
      this.k.spravca.pusti(d)
      d = await this.k.spravca.otvor(kam)
    }
    try {
      this.kam(id)
      // Editor telo nikdy nezakladá; z prázdneho dokumentu by vzniklo druhé.
      if (d.neuplny) throw new Chyba('offline', 'časť poznámky v zariadení chýba, treba ju stiahnuť znova')
    } catch (e) {
      this.k.spravca.pusti(d)
      throw e
    }
    // Poznámku môžu mať otvorenú dve obrazovky; pre editor sa pustí až po poslednej.
    d.editorov++
    let casovac: ReturnType<typeof setTimeout> | undefined
    let zatvorena = false
    const cas = this.#zapisujCasUpravy(d)
    const pouzi = (): Promise<void> => this.odlozene.pouzi(kam.priestor, kam.dok)
    return {
      id,
      dokument: d.doc,
      kontajner: d.doc.getMap(KOREN_TELA),
      lenNaCitanie: d.lenNaCitanie || !this.k.smiemPisat(kam.okruh),
      cakajuceZmeny: this.odlozene.pocet(kam.priestor, kam.dok),
      pouziCakajuce: pouzi,
      oznamPisanie: () => {
        if (zatvorena) return
        d.pise = this.k.teraz()
        clearTimeout(casovac)
        casovac = setTimeout(() => {
          d.pise = 0
          void pouzi().catch(() => {})
        }, PRESTAVKA_V_PISANI)
      },
      prijmi: async (zmeny) => {
        if (zatvorena) throw new Chyba('zrusene')
        overPisanie(this.k, kam.okruh)
        cas.zmenene()
        await this.k.spravca.prijmiMiestnu(d, zmeny)
      },
      zatvor: async () => {
        if (zatvorena) return
        zatvorena = true
        clearTimeout(casovac)
        d.pise = 0
        try {
          d.doc.commit()
          await pouzi()
          await cas.dokonci()
          await this.k.spravca.ulozZvysok(d)
        } finally {
          d.editorov--
          this.k.spravca.pusti(d)
          this.k.odosli()
        }
      },
    }
  }

  /** Pri písaní sa čas úpravy v hlavičke zapíše najviac raz za minútu a pri zatvorení. */
  #zapisujCasUpravy(d: Dok): { zmenene(): void; dokonci(): Promise<void> } {
    let zapisane = 0
    let treba = false
    const zapis = async (): Promise<void> => {
      treba = false
      zapisane = this.k.teraz()
      await this.k.spravca.zmen(d, 'cas', (doc) => doc.getMap('hlavicka').set('upravene', zapisane))
    }
    const zmenene = (): void => {
      treba = true
      if (this.k.teraz() - zapisane >= ULOZ_CAS_UPRAVY) queueMicrotask(() => void (treba && zapis().catch(() => {})))
    }
    const zrus = d.doc.subscribe((e) => {
      if (e.by === 'local' && !e.origin?.startsWith('jadro:')) zmenene()
    })
    return {
      zmenene,
      dokonci: async () => {
        zrus()
        if (treba) await zapis()
      },
    }
  }

  async dopln(id: Id, doplnok: string, kam: KamDoplnit): Promise<Vratitelne> {
    overVelkost([doplnok, kam])
    const doplnene = await this.zmenDokument(id, 'dopln', (doc) => {
      if (doc.getMap(KOREN_TELA).get('nodeName') === undefined) zalozTelo(doc, [])
      return doplnTelo(doc, doplnok, kam)
    })
    return vratitelne(this.k, () => this.zmenDokument(id, 'dopln', (doc) => odstranDoplnene(doc, doplnene)))
  }

  async text(id: Id): Promise<string> {
    return textBlokov(await this.bloky(id))
  }

  bloky(id: Id): Promise<readonly Blok[]> {
    return this.k.spravca.pouzi(this.kam(id), (d) => blokyTela(d.doc))
  }

  override async kopiruj(id: Id, ciel: KontextPriestoru, okruh: 0 | 1, zostane = false): Promise<Id> {
    const c = this.vCieli(ciel.id)
    await Promise.all([c?.zosity.vsetky.pripravene(), c?.stitky.vsetky.pripravene()])
    return super.kopiruj(id, ciel, okruh, zostane)
  }

  protected kopirujObsah(zdroj: LoroDoc, ciel: LoroDoc, kam: KontextPriestoru): void {
    const telo = zdroj.getMap(KOREN_TELA)
    if (telo.get('nodeName') === undefined) zalozTelo(ciel, [])
    else kopirujMapu(telo, ciel.getMap(KOREN_TELA))
    kopirujMapu(zdroj.getMap('prilohy_info'), ciel.getMap('prilohy_info'))
    if (kam.id !== this.k.id) this.#zosuladOdkazy(ciel.getMap('hlavicka'), kam)
  }

  /** Vlastný zošit a štítky v cieľovom priestore nie sú; odkaz na ne by nikam neviedol. */
  #zosuladOdkazy(h: LoroMap, kam: KontextPriestoru): void {
    const ciel = this.vCieli(kam.id)
    const zosit = h.get('zosit')
    const predvoleny = (PREDVOLENE_ZOSITY as readonly unknown[]).includes(zosit)
    if (zosit !== undefined && !predvoleny && !ciel?.zosity.ma(String(zosit))) h.delete('zosit')
    const stitky = h.get('stitky') as LoroMap | undefined
    for (const s of stitky?.keys() ?? []) if (!ciel?.stitky.ma(s)) stitky!.set(s, false)
  }
}
