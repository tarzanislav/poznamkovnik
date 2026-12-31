// SPDX-License-Identifier: MPL-2.0
//
// Údaje účtu: profil, nastavenia, zariadenia, kľúčenka a záchranný kód (0001 §5 M10, 0003 §3).
// Bežný účet ich má v dokumente `ucet` súkromného priestoru, takže ich dostanú všetky jeho
// zariadenia. Spoločné zariadenie rodiny súkromný priestor nemá a drží si ich miestne.

import { adresaSluzby, type Bajty, type IdHex, naB64, spoj, textNaBajty, zB64 } from '@poznamkovnik/protokol'
import { LoroDoc, type LoroMap } from 'loro-crdt'
import { Chyba } from '../chyby'
import { bezPrazdnych, cislo, cisloAleboNic, nastavPole, objekt, overVelkost, text, textAleboNic } from '../dokumenty/polia'
import type { Dok, Kam, SpravcaDokumentov } from '../dokumenty/spravca'
import type { NastaveniaUctu, Platforma, Profil } from '../rozhranie'
import { desifruj, DLZKA_NONCE, hkdf, nahodne, sifruj } from '../sifrovanie/primitiva'
import type { ZaznamKlucenky } from './klucenka'
import { vymazZDokumentu, zapisDoDokumentu, zDokumentu } from './klucenka'

export const PREDVOLENE_NASTAVENIA: NastaveniaUctu = {
  mena: 'EUR',
  tiche_hodiny: [{ od: '22:00', do: '07:00', dni: [1, 2, 3, 4, 5, 6, 7] }],
  pamatas_si: true,
  rezim_fotiek: 'vyvazene',
  tyzdenny_prehlad: { den: 7, cas: '18:00' },
  skryt_text_upozorneni: false,
  kroky_narodenin: [14, 1, 0],
  kroky_menin: [0],
  moduly: {},
  uvody: {},
}

/** Bez predvolenej hodnoty; kým si ju človek nezvolí, v dokumente nie je. */
const NEPOVINNE = ['predvoleny_zoznam', 'oblast_skoly'] as const
/** Číta aj zapisuje sa len toto; čo pridala novšia verzia, v dokumente ostane nedotknuté. */
const POLIA_NASTAVENI: readonly string[] = [...Object.keys(PREDVOLENE_NASTAVENIA), ...NEPOVINNE]

export interface ZaznamZariadenia {
  readonly id: IdHex
  readonly nazov: string
  readonly platforma: Platforma
  readonly pridane: number
  readonly osvedcenie?: string
  /** Verzia aplikácie, ktorá zariadenie naposledy otvorila; píšu ju verzie, ktoré poznajú ochranu 2. */
  readonly aplikacia?: string
  readonly odber?: Odber
  /** Upozornenia, na ktoré človek na tom zariadení reagoval a od ktorých závisí ďalšie: kľúč → kedy. */
  readonly odozvy?: Readonly<Record<string, number>>
}

/**
 * Odber Web Push zariadenia (0009 B1). Vďaka nemu balík pre zavretý telefón vyrobí aj počítač. Server z neho pozná len
 * adresu a verejný kľúč lístkov; `p256dh`, `auth` a `tajny` účet nikdy neopustia.
 */
export interface Odber {
  readonly adresa: string
  readonly p256dh: string
  readonly auth: string
  /** Pár kľúčov na lístky (P-256). */
  readonly kluc: string
  readonly tajny: string
  /** Adresa aplikácie v tom prehliadači. */
  readonly povod: string
  readonly jazyk: string
  readonly pasmo: string
  readonly od: number
}

/** Odber, ktorému táto verzia nerozumie, akoby nebol; v dokumente ostáva. */
function citajOdber(h: unknown): Odber | undefined {
  const o = objekt(h)
  const v = { od: cislo(o['od']) } as Record<string, unknown>
  for (const k of ['adresa', 'p256dh', 'auth', 'kluc', 'tajny', 'povod', 'jazyk', 'pasmo']) v[k] = text(o[k])
  const odber = v as unknown as Odber
  const kluce = [[odber.p256dh, 87], [odber.kluc, 87], [odber.auth, 22], [odber.tajny, 43]] as const
  if (kluce.some(([k, dlzka]) => k.length !== dlzka || !/^[\w-]+$/u.test(k)) || adresaSluzby(odber.adresa) === undefined || !/^https?:\/\/[^/]+$/u.test(odber.povod)) return undefined
  return odber
}

/** Kde údaje účtu bývajú. */
export interface UlozenieUctu {
  citaj(): Readonly<Record<string, unknown>>
  zmen(ucel: string, f: (doc: LoroDoc) => void): Promise<void>
}

/** Dokument v súkromnom priestore. */
export class UlozenieVDokumente implements UlozenieUctu {
  private constructor(
    readonly spravca: SpravcaDokumentov,
    readonly d: Dok,
  ) {}
  static async otvor(spravca: SpravcaDokumentov, kam: Kam): Promise<UlozenieVDokumente> {
    return new UlozenieVDokumente(spravca, await spravca.otvor(kam))
  }
  citaj(): Readonly<Record<string, unknown>> {
    return this.d.doc.toJSON() as Record<string, unknown>
  }
  zmen(ucel: string, f: (doc: LoroDoc) => void): Promise<void> {
    return this.spravca.zmen(this.d, ucel, f)
  }
}

/** Miestne uloženie pre spoločné zariadenie: ten istý dokument, len sa nikam neposiela. */
export class UlozenieMiestne implements UlozenieUctu {
  constructor(
    readonly doc: LoroDoc,
    readonly uloz: (snimka: Uint8Array) => Promise<void>,
    readonly poZmene: () => void,
  ) {}
  citaj(): Readonly<Record<string, unknown>> {
    return this.doc.toJSON() as Record<string, unknown>
  }
  async zmen(_ucel: string, f: (doc: LoroDoc) => void): Promise<void> {
    f(this.doc)
    this.doc.commit()
    this.poZmene()
    await this.uloz(this.doc.export({ mode: 'snapshot' }))
  }
}

export class UdajeUctu {
  constructor(
    readonly u: UlozenieUctu,
    readonly teraz: () => number,
  ) {}

  profil(): Profil {
    const p = objekt(this.u.citaj()['profil'])
    return { meno: text(p['meno']), farba: cislo(p['farba']) }
  }

  upravProfil(zmena: Partial<Profil>): Promise<void> {
    overVelkost(zmena)
    return this.u.zmen('profil', (doc) => {
      const p = doc.getMap('profil')
      if (zmena.meno !== undefined) p.set('meno', zmena.meno)
      if (zmena.farba !== undefined) p.set('farba', zmena.farba)
    })
  }

  nastavenia(): NastaveniaUctu {
    const c = this.u.citaj()
    const n = objekt(c['nastavenia'])
    const v: Record<string, unknown> = { ...PREDVOLENE_NASTAVENIA }
    for (const k of POLIA_NASTAVENI) {
      const predvolene = v[k]
      // Hodnota iného druhu, než čakáme (novšia verzia), sa nepoužije, ale v dátach ostane.
      if (n[k] !== undefined && (predvolene === undefined || typeof n[k] === typeof predvolene)) v[k] = n[k]
    }
    v['moduly'] = logicke(c['moduly'])
    v['uvody'] = logicke(c['uvody'])
    return v as unknown as NastaveniaUctu
  }

  upravNastavenia(zmena: Readonly<Record<string, unknown>>): Promise<void> {
    overVelkost(zmena)
    return this.u.zmen('nastavenia', (doc) => {
      const n = doc.getMap('nastavenia')
      for (const k of POLIA_NASTAVENI) {
        if (k !== 'moduly' && k !== 'uvody' && zmena[k] !== undefined) nastavPole(n, k, zmena[k])
      }
    })
  }

  nastavPriznak(mapa: 'moduly' | 'uvody', modul: string, hodnota: boolean): Promise<void> {
    if (modul === '' || modul.length > 50) return Promise.reject(new Chyba('neplatne'))
    return this.u.zmen(mapa, (doc) => doc.getMap(mapa).set(modul, hodnota))
  }

  // ───────── Zariadenia ─────────

  zariadenia(): ZaznamZariadenia[] {
    return Object.entries(objekt(this.u.citaj()['zariadenia'])).flatMap(([id, h]) => {
      const z = objekt(h)
      if (z['zmazane'] !== undefined) return []
      const platforma = text(z['platforma'], 'web') as Platforma
      const odozvy = Object.fromEntries(Object.entries(objekt(z['odozvy'])).filter((x): x is [string, number] => typeof x[1] === 'number'))
      return [bezPrazdnych({ id, nazov: text(z['nazov']), platforma, pridane: cislo(z['pridane']), osvedcenie: textAleboNic(z['osvedcenie']), aplikacia: textAleboNic(z['aplikacia']), odber: citajOdber(z['odber']), odozvy })]
    })
  }

  /** Každé zariadenie píše len svoje. Hodnota je jedna, aby sa z dvoch odberov nikdy nezložil tretí. */
  zapisUpozornenia(id: IdHex, zmena: { readonly odber?: Odber | null; readonly odozvy?: Readonly<Record<string, number>> }): Promise<void> {
    return this.u.zmen('upozornenia', (doc) => {
      const m = doc.getMap('zariadenia').ensureMergeableMap(id)
      if (zmena.odber !== undefined) nastavPole(m, 'odber', zmena.odber)
      if (zmena.odozvy !== undefined) nastavPole(m, 'odozvy', zmena.odozvy)
    })
  }

  zapisZariadenie(z: ZaznamZariadenia): Promise<void> {
    return this.u.zmen('zariadenie', (doc) => {
      const m = doc.getMap('zariadenia').ensureMergeableMap(z.id)
      m.set('nazov', z.nazov)
      m.set('platforma', z.platforma)
      m.set('pridane', z.pridane)
      nastavPole(m, 'osvedcenie', z.osvedcenie)
      nastavPole(m, 'aplikacia', z.aplikacia)
    })
  }
  zapisVerziu(id: IdHex, aplikacia: string): Promise<void> {
    return this.u.zmen('zariadenie', (doc) => (doc.getMap('zariadenia').ensureMergeableMap(id) as LoroMap).set('aplikacia', aplikacia))
  }

  premenujZariadenie(id: IdHex, nazov: string): Promise<void> {
    overVelkost(nazov)
    if (!this.zariadenia().some((z) => z.id === id)) return Promise.reject(new Chyba('nenajdene'))
    return this.u.zmen('zariadenie', (doc) => (doc.getMap('zariadenia').ensureMergeableMap(id) as LoroMap).set('nazov', nazov))
  }

  // ───────── Kľúčenka ─────────

  klucenka(): ZaznamKlucenky[] {
    return zDokumentu(objekt(this.u.citaj()['klucenka']))
  }
  ulozKluce(z: ZaznamKlucenky): Promise<void> {
    return this.u.zmen('kluce', (doc) => zapisDoDokumentu(doc.getMap('klucenka'), z))
  }
  zmazKluce(priestor: IdHex): Promise<void> {
    return this.u.zmen('kluce', (doc) => vymazZDokumentu(doc.getMap('klucenka'), priestor, this.teraz()))
  }

  // ───────── Ochrana 2 (0026 §4.1) ─────────

  /** Účet prešiel; `odtlacok` musí volajúci porovnať s vlastným. `zaloha`: ktorá záloha už má podpis 2. */
  ochrana(): { readonly odtlacok?: string; readonly zaloha?: string } {
    const o = objekt(this.u.citaj()['ochrana'])
    return bezPrazdnych({ odtlacok: textAleboNic(o['odtlacok']), zaloha: textAleboNic(o['zaloha']) })
  }
  zapisOchranu(z: { readonly odtlacok: Uint8Array; readonly zaloha?: IdHex }): Promise<void> {
    const nove = { odtlacok: naB64(z.odtlacok), ...(z.zaloha === undefined ? {} : { zaloha: z.zaloha }) }
    const je = this.ochrana()
    if (je.odtlacok === nove.odtlacok && (nove.zaloha === undefined || je.zaloha === nove.zaloha)) return Promise.resolve()
    return this.u.zmen('ochrana', (doc) => {
      for (const [k, h] of Object.entries(nove)) doc.getMap('ochrana').set(k, h)
    })
  }

  // ───────── Záchranný kód ─────────

  zachrana(): { readonly id?: IdHex; readonly zabaleny?: string; readonly odlozene?: string; readonly cas?: number } {
    const z = objekt(this.u.citaj()['zachrana'])
    return bezPrazdnych({ id: textAleboNic(z['id']), zabaleny: textAleboNic(z['zabaleny']), odlozene: textAleboNic(z['odlozene']), cas: cisloAleboNic(z['cas']) })
  }
  /** Kód je v dokumente zabalený kľúčom z koreňa, aby ho iné zariadenie účtu vedelo ukázať. */
  ulozZachranu(id: IdHex, kod: Uint8Array, koren: Uint8Array): Promise<void> {
    const zabaleny = naB64(zabalKod(kod, koren))
    return this.u.zmen('zachrana', (doc) => {
      const m = doc.getMap('zachrana')
      m.set('id', id)
      m.set('zabaleny', zabaleny)
      m.set('cas', this.teraz())
    })
  }
  potvrdOdlozenie(id: IdHex): Promise<void> {
    return this.u.zmen('zachrana', (doc) => doc.getMap('zachrana').set('odlozene', id))
  }
  rozbalKod(koren: Uint8Array): Bajty | undefined {
    const { zabaleny } = this.zachrana()
    if (zabaleny === undefined) return undefined
    try {
      const b = zB64(zabaleny)
      return desifruj(hkdf(koren, 'pn1-zachrana-obal'), b.subarray(0, DLZKA_NONCE), b.subarray(DLZKA_NONCE), AAD_KODU)
    } catch {
      return undefined
    }
  }
}

const AAD_KODU = textNaBajty('pn1-zachrana-obal')

function zabalKod(kod: Uint8Array, koren: Uint8Array): Bajty {
  const nonce = nahodne(DLZKA_NONCE)
  return spoj(nonce, sifruj(hkdf(koren, 'pn1-zachrana-obal'), nonce, kod, AAD_KODU))
}

const logicke = (h: unknown): Record<string, boolean> =>
  Object.fromEntries(Object.entries(objekt(h)).filter((x): x is [string, boolean] => typeof x[1] === 'boolean'))
