// SPDX-License-Identifier: MPL-2.0
//
// Údaje účtu: profil, nastavenia, zariadenia, kľúčenka a záchranný kód (0001 §5 M10, 0003 §3).
// Bežný účet ich má v dokumente `ucet` súkromného priestoru, takže ich dostanú všetky jeho
// zariadenia. Spoločné zariadenie rodiny súkromný priestor nemá a drží si ich miestne.

import { type Bajty, type IdHex, naB64, spoj, textNaBajty, zB64 } from '@poznamkovnik/protokol'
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
  moduly: {},
  uvody: {},
}

export interface ZaznamZariadenia {
  readonly id: IdHex
  readonly nazov: string
  readonly platforma: Platforma
  readonly pridane: number
  readonly osvedcenie?: string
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
    for (const k of [...Object.keys(PREDVOLENE_NASTAVENIA), 'predvoleny_zoznam']) {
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
      for (const k of [...Object.keys(PREDVOLENE_NASTAVENIA), 'predvoleny_zoznam']) {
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
      return [bezPrazdnych({ id, nazov: text(z['nazov']), platforma, pridane: cislo(z['pridane']), osvedcenie: textAleboNic(z['osvedcenie']) })]
    })
  }

  zapisZariadenie(z: ZaznamZariadenia): Promise<void> {
    return this.u.zmen('zariadenie', (doc) => {
      const m = doc.getMap('zariadenia').ensureMergeableMap(z.id)
      m.set('nazov', z.nazov)
      m.set('platforma', z.platforma)
      m.set('pridane', z.pridane)
      nastavPole(m, 'osvedcenie', z.osvedcenie)
    })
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
