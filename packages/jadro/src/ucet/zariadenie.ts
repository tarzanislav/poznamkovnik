// SPDX-License-Identifier: MPL-2.0
//
// Čo je v úschove (0003 §8): koreň účtu, kľúče tohto zariadenia a záchranný kód.
// Mená tajomstiev sú v ulozisko/uschova.ts.

import { type Bajty, bajtyNaText, type IdHex, naB64, textNaBajty, zB64 } from '@poznamkovnik/protokol'
import { objekt, textAleboNic } from '../dokumenty/hodnoty'
import type { Platforma, Uschova } from '../rozhranie'
import { jeMojeOsvedcenie, overKartu, overOsvedcenie, suVlastne, vyrobKartu, vyrobOsvedcenie } from '../sifrovanie/karta'
import { kluceUctu, type KluceUctu, kluceZariadenia, type KluceZariadenia, kluceZPrehliadaca, noveKluceZariadenia } from '../sifrovanie/kluce'
import { nahodne } from '../sifrovanie/primitiva'
import { kluceZachrany, novyKod } from '../sifrovanie/zachrana'
import { USCHOVA } from '../ulozisko/uschova'
import { doJson, type ZaznamKlucenky, zJson } from './klucenka'

export interface TotoZariadenie {
  readonly ucet: KluceUctu
  readonly kluce: KluceZariadenia
  readonly osvedcenie: Bajty
  readonly karta: Bajty
  /** Spoločné zariadenie rodiny: vlastná identita, ale žiadny súkromný priestor. */
  readonly spolocne: boolean
  readonly pridane: number
  /** Účet vznikol v tomto zariadení s týmto záchranným kódom; v dokumente účtu ešte byť nemusí. */
  readonly novyKod?: IdHex
  /** Účet mal pri párovaní ochranu 2 (0026); zariadenie to vie skôr, než sa prvý raz spojí so serverom. */
  readonly ochrana?: 2
}

export interface NoveZariadenie extends TotoZariadenie {
  readonly kod?: Bajty
}

/** Nový účet: všetko náhodné vzniká tu, bez siete (0003 §5.1). */
export function novyUcet(platforma: Platforma, cas: number, spolocne = false): NoveZariadenie {
  const ucet = kluceUctu(nahodne(32))
  const kluce = noveKluceZariadenia()
  const kod = spolocne ? undefined : novyKod()
  return {
    ucet,
    kluce,
    osvedcenie: vyrobOsvedcenie(ucet, { podpisPk: kluce.podpis.verejny, kxPk: kluce.kx.verejny }, platforma, cas),
    karta: vyrobKartu(ucet, cas),
    spolocne,
    pridane: cas,
    ...(kod === undefined ? {} : { kod, novyKod: kluceZachrany(kod).id }),
  }
}

/** Zariadenie, ktoré dostalo koreň existujúceho účtu (záchranný kód) a osvedčenie si podpíše samo. */
export function zariadenieUctu(koren: Uint8Array, platforma: Platforma, cas: number, kluce = noveKluceZariadenia(), osvedcenie?: Bajty): TotoZariadenie {
  const ucet = kluceUctu(koren)
  return {
    ucet,
    kluce,
    osvedcenie: osvedcenie ?? vyrobOsvedcenie(ucet, { podpisPk: kluce.podpis.verejny, kxPk: kluce.kx.verejny }, platforma, cas),
    karta: vyrobKartu(ucet, cas),
    spolocne: false,
    pridane: cas,
  }
}

/**
 * Uloží účet. Koreň a kľúče zariadenia sú v jednom zázname, ktorý sa zapíše POSLEDNÝ a naraz:
 * po páde uprostred platí buď starý stav (prázdno alebo doterajší účet), alebo celý nový.
 */
export async function ulozZariadenie(u: Uschova, z: NoveZariadenie, rodina?: ZaznamKlucenky): Promise<void> {
  if (z.kod !== undefined) await u.uloz(USCHOVA.zachrannyKod, z.kod)
  if (rodina !== undefined) await ulozRodinu(u, rodina)
  await u.uloz(
    USCHOVA.zariadenie,
    textNaBajty(
      JSON.stringify({
        v: 1,
        koren: naB64(z.ucet.koren),
        podpis: naB64(z.kluce.podpis.tajny),
        kx: naB64(z.kluce.kx.tajny),
        osvedcenie: naB64(z.osvedcenie),
        karta: naB64(z.karta),
        spolocne: z.spolocne,
        pridane: z.pridane,
        ...(z.novyKod === undefined ? {} : { novy_kod: z.novyKod }),
        ...(z.ochrana === undefined ? {} : { ochrana: z.ochrana }),
      }),
    ),
  )
}

/**
 * Účet a zariadenie zo záznamu v úschove. Verejné kľúče sa nikdy nečítajú, vždy sa vypočítajú z tajných a porovnajú
 * s kartou a osvedčením; bez zhody vyhodí chybu, aby sa nič neprepísalo ani neodoslalo. Najprv to skúsi prehliadač,
 * a keď to nevie alebo mu niečo nesedí, rozhodne pomalšia knižnica.
 */
export async function citajZariadenie(bajty: Uint8Array): Promise<TotoZariadenie> {
  const j = objekt(JSON.parse(bajtyNaText(bajty)))
  const pole = (k: string, dlzka?: number): Bajty => zB64(textAleboNic(j[k]) ?? '', dlzka)
  const tajne = [pole('koren', 32), pole('podpis', 32), pole('kx', 32)] as const
  const osvedcenie = pole('osvedcenie')
  const karta = pole('karta')
  let k = await kluceZPrehliadaca(...tajne)
  if (k === undefined || !(await suVlastne(k.ucet, k.kluce, osvedcenie, karta))) {
    k = { ucet: kluceUctu(tajne[0]), kluce: kluceZariadenia(tajne[1], tajne[2]) }
    if (!jeMojeOsvedcenie(overOsvedcenie(osvedcenie, k.ucet.identita.verejny), k.kluce) || overKartu(karta).id !== k.ucet.idClena) {
      throw new Error('úschova nesedí s účtom')
    }
  }
  const { ucet, kluce } = k
  const novyKod = textAleboNic(j['novy_kod']) as IdHex | undefined
  return { ucet, kluce, osvedcenie, karta, spolocne: j['spolocne'] === true, pridane: Number(j['pridane']) || 0, ...(novyKod === undefined ? {} : { novyKod }), ...(j['ochrana'] === 2 ? { ochrana: 2 } : {}) }
}

export const ulozRodinu = (u: Uschova, z: ZaznamKlucenky): Promise<void> => u.uloz(USCHOVA.rodina, textNaBajty(JSON.stringify(doJson(z))))

export async function nacitajRodinu(u: Uschova): Promise<ZaznamKlucenky | undefined> {
  const b = await u.nacitaj(USCHOVA.rodina)
  return b === undefined ? undefined : zJson(JSON.parse(bajtyNaText(b)))
}

/** Odloží koreň doterajšieho účtu na 30 dní (0003 §5.3). */
export const odlozStaryUcet = (u: Uschova, koren: Uint8Array, cas: number): Promise<void> =>
  u.uloz(USCHOVA.staryUcet, textNaBajty(JSON.stringify({ koren: naB64(koren), cas })))

/**
 * Zmaže odložený účet: po 30 dňoch, alebo hneď (`hned`), keď jeho miesto zaberie iný. Najprv jeho
 * poznámky v zariadení, potom koreň; po páde sa to zopakuje.
 */
export async function upracStaryUcet(u: Uschova, teraz: number, zahodPriestor: (id: IdHex) => Promise<void>, hned = false): Promise<void> {
  const b = await u.nacitaj(USCHOVA.staryUcet)
  if (b === undefined) return
  const j = objekt(JSON.parse(bajtyNaText(b)))
  if (!hned && teraz - Number(j['cas']) <= 30 * 86_400_000) return
  await zahodPriestor(kluceUctu(zB64(textAleboNic(j['koren']) ?? '', 32)).sukromny.id)
  await u.zmaz(USCHOVA.staryUcet)
}

export async function vyprazdniUschovu(u: Uschova): Promise<void> {
  for (const n of Object.values(USCHOVA)) await u.zmaz(n)
}
