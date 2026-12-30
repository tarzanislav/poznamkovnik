// SPDX-License-Identifier: MPL-2.0
// Rozpočet bez obrazovky: ako sa čo povie a čo sa kde ukáže. Súčty počíta jadro.

import { type Datum, type Id, KATEGORIE_ROZPOCTU, KROKY_PLATBY, type KategoriaRozpoctu, kategoriaTransakcie, type Mena, type MesiacRozpoctu, type PravidelnaPlatba, type RiadokKategorie, type Suma, type Transakcia } from '@poznamkovnik/jadro'
import { denSlovne, mesiacSRokom } from '../../lib/cas'
import type { TextyPripomienok } from '../../texty/pripomienky/sk'
import type { TextyRozpoctu } from '../../texty/rozpocet/sk'
import type { Texty } from '../../texty/sk'
import { sumaSlovom } from '../dni/logika'

export const MESIACOV_GRAFU = 6
/** Koľko naposledy použitých kategórií je po ruke. */
const NAPOSLEDY = 3

/** Vstavaná kategória svoj názov nemá, povie sa v jazyku toho, kto sa pozerá. */
export const nazovKategorie = (k: Pick<KategoriaRozpoctu, 'id' | 'nazov'>, t: TextyPripomienok): string => k.nazov || (t.kategorieRozpoctu[k.id as keyof typeof KATEGORIE_ROZPOCTU] ?? t.kategorieRozpoctu.ostatne)
/** Vlastná kategória má znak „ostatných“: zásuvky pri výdavku, mince v kvetináči pri príjme. */
export const obrazKategorie = (k: Pick<KategoriaRozpoctu, 'id' | 'druh'>): string => `rozpocet-${jeVstavana(k.id) ? k.id : k.druh === 'prijem' ? 'ine_prijmy' : 'ostatne'}`
export const jeVstavana = (id: Id): boolean => Object.hasOwn(KATEGORIE_ROZPOCTU, id)

/** Vstavané v poradí ponuky, vlastné za nimi podľa mena; Ostatné sú posledné. */
export function zoradKategorie(kategorie: readonly KategoriaRozpoctu[], t: TextyPripomienok, kod: string): readonly KategoriaRozpoctu[] {
  const poradie = Object.keys(KATEGORIE_ROZPOCTU)
  const miesto = (k: KategoriaRozpoctu): number => (k.id === 'ostatne' || k.id === 'ine_prijmy' ? 1000 : jeVstavana(k.id) ? poradie.indexOf(k.id) : 500)
  return [...kategorie].sort((a, b) => miesto(a) - miesto(b) || nazovKategorie(a, t).localeCompare(nazovKategorie(b, t), kod))
}

/** Kategórie, do ktorých sa naposledy zapisovalo, najnovšia prvá. */
export function naposledyPouzite(zapisy: readonly Transakcia[], kategorie: readonly KategoriaRozpoctu[]): readonly KategoriaRozpoctu[] {
  const podlaId = new Map(kategorie.map((k) => [k.id, k]))
  const v = new Set<KategoriaRozpoctu>()
  for (const t of [...zapisy].sort((a, b) => b.vytvorene - a.vytvorene || (a.id < b.id ? 1 : -1))) {
    if (v.size === NAPOSLEDY) break
    v.add(kategoriaTransakcie(t, podlaId))
  }
  return [...v]
}

/** „december 2026“; keď mesiac nezačína prvým, „10. december – 9. január“ slovami s dňami. */
export const menoObdobia = (m: MesiacRozpoctu, t: Texty): string => (m.od.endsWith('-01') ? mesiacSRokom(m.od, t) : `${denSlovne(m.od, t)} – ${denSlovne(m.po, t)}`)

/** „−15 €“ s ozajstným mínusom vo všetkých jazykoch. */
export const sumaSoZnamienkom = (suma: Suma, mena: Mena, kod: string): string => (suma < 0 ? `−${sumaSlovom(-suma, mena, kod)}` : sumaSlovom(suma, mena, kod))

/** Suma pri zápise: výdavok bez znamienka, čo pribudlo, s plusom. */
export const sumaZapisu = (t: Pick<Transakcia, 'suma' | 'mena' | 'druh'>, mena: Mena, kod: string): string => `${t.druh === 'vydavok' ? '' : '+'}${sumaSlovom(t.suma, t.mena ?? mena, kod)}`

/** Ako je na tom limit, slovom; farba pruhu to len opakuje. */
export function popisLimitu(r: Pick<RiadokKategorie, 'ostava' | 'kategoria'>, mena: Mena, kod: string, t: TextyRozpoctu): string | undefined {
  if (r.ostava === undefined) return undefined
  const limit = sumaSlovom(r.kategoria.limit!, mena, kod)
  if (r.ostava === 0) return t.kategorie.vycerpany(limit)
  return r.ostava < 0 ? t.kategorie.prekrocene(sumaSlovom(-r.ostava, mena, kod), limit) : t.kategorie.ostava(sumaSlovom(r.ostava, mena, kod), limit)
}
/** Aká časť dráhy je plná, 0 až 1. S limitom je dráha limit, bez neho najväčšia kategória. */
export const podielPruhu = (r: RiadokKategorie, najvacsia: Suma): number => {
  const celok = r.kategoria.limit ?? najvacsia
  return celok <= 0 ? 0 : Math.min(1, Math.max(0, r.suma / celok))
}

const DEN = 86_400_000
export const dniDo = (datum: Datum, dnes: Datum): number => Math.round((Date.parse(`${datum}T00:00:00Z`) - Date.parse(`${dnes}T00:00:00Z`)) / DEN)
/** Platby, ktoré sú po splatnosti alebo sa už pripomenuli; aspoň tie do troch dní. */
export const naZaplatenie = (platby: readonly PravidelnaPlatba[], dnes: Datum): readonly PravidelnaPlatba[] =>
  platby.filter((p) => dniDo(p.dalsia, dnes) <= Math.max(...KROKY_PLATBY, ...(p.kroky ?? []))).sort(podlaSplatnosti)
export const podlaSplatnosti = (a: PravidelnaPlatba, b: PravidelnaPlatba): number => (a.dalsia < b.dalsia ? -1 : a.dalsia > b.dalsia ? 1 : a.id < b.id ? -1 : 1)

export interface DenZapisov {
  readonly datum: Datum
  readonly zapisy: readonly Transakcia[]
}
/** Zápisy od najnovšieho dňa; v rámci dňa od posledného. Vyberie sa prvých `kolko`. */
export function poDnoch(zapisy: readonly Transakcia[], kolko = Infinity): readonly DenZapisov[] {
  const v: { datum: Datum; zapisy: Transakcia[] }[] = []
  for (const t of [...zapisy].sort((a, b) => (a.datum < b.datum ? 1 : a.datum > b.datum ? -1 : b.vytvorene - a.vytvorene || (a.id < b.id ? 1 : -1))).slice(0, kolko)) {
    if (v.at(-1)?.datum !== t.datum) v.push({ datum: t.datum, zapisy: [] })
    v.at(-1)!.zapisy.push(t)
  }
  return v
}
