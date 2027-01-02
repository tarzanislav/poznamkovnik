// SPDX-License-Identifier: MPL-2.0
// Predajňa pripravená na prácu: tovar nájditeľný podľa Id, kódu a čísla na váhe, overené pravidlá a nastavenie pokladnice.

import { type Pravidla, pravidlo } from './pravidla'
import { type Obal, OBALY, rozborKodu, type Tovar } from './tovar'
import { ano, nie, type Vysledok } from './zaklad'

export interface Nastavenie {
  readonly nazov: string
  readonly adresa: string
  /** Kód pokladnice na doklade; zjavne cvičný, aby ho nikto nehľadal u finančnej správy. */
  readonly kodPokladnice: string
  /** Prihlasovacie kódy pokladníkov podľa čísla; mená sa nezadávajú. */
  readonly pokladnici: Readonly<Record<string, string>>
  /** Zľava v percentách, ktorú smie dať pokladník sám. */
  readonly zlavaBezVeduceho: number
  /** `rucne`: zálohu za obal musí pokladník pridať klávesom, aby sa na ňu učil myslieť. */
  readonly zalohy: 'samy' | 'rucne'
}
export const NASTAVENIE: Nastavenie = {
  nazov: 'Dobrokôš',
  adresa: 'Cvičná 1, Vymyslené Mesto',
  kodPokladnice: 'CVICNA-0000-0001',
  pokladnici: { 1: '1111', 2: '2222', 3: '3333' },
  zlavaBezVeduceho: 10,
  zalohy: 'samy',
}

export interface Predajna {
  readonly tovar: ReadonlyMap<string, Tovar>
  readonly podlaEan: ReadonlyMap<string, Tovar>
  readonly podlaPlu: ReadonlyMap<number, Tovar>
  readonly pravidla: Pravidla
  /** Krok zaokrúhlenia hotovosti v centoch. */
  readonly krokHotovosti: number
  readonly nastavenie: Nastavenie
}

/** Bez overených sadzieb DPH a zaokrúhlenia sa predávať nedá, preto sa to zistí hneď a nie pri prvom doklade. */
export function pripravPredajnu(tovar: readonly Tovar[], pravidla: Pravidla, nastavenie: Partial<Nastavenie> = {}): Vysledok<Predajna> {
  const [krok, sadzby, mraz] = [pravidlo(pravidla, 'hotovost_krok'), pravidlo(pravidla, 'dph_sadzby'), pravidlo(pravidla, 'mrazene_najviac')]
  if (!krok.ok) return krok
  if (!sadzby.ok) return sadzby
  if (!mraz.ok) return mraz
  const [podlaId, podlaEan, podlaPlu] = [new Map<string, Tovar>(), new Map<string, Tovar>(), new Map<number, Tovar>()]
  for (const t of tovar) {
    if (podlaId.has(t.id)) return nie('id_obsadene', t.id)
    if ((t.ean !== undefined && podlaEan.has(t.ean)) || (t.plu !== undefined && podlaPlu.has(t.plu))) return nie('kod_obsadeny', t.id)
    if (t.dph !== 0 && !sadzby.hodnota.includes(t.dph)) return nie('zla_sadzba', t.id)
    if (t.skladovanie === 'mrazene' && t.teplota!.do > mraz.hodnota) return nie('mimo_rozsahu', `${t.id}.teplota`)
    podlaId.set(t.id, t)
    if (t.ean !== undefined) podlaEan.set(t.ean, t)
    if (t.plu !== undefined) podlaPlu.set(t.plu, t)
  }
  return ano({ tovar: podlaId, podlaEan, podlaPlu, pravidla, krokHotovosti: krok.hodnota, nastavenie: { ...NASTAVENIE, ...nastavenie } })
}

const ZALOHA = { plast: 'zaloha_plast', plech: 'zaloha_plech', sklo: 'zaloha_sklo' } as const satisfies Record<Obal, string>
/** Záloha za jeden obal v centoch. */
export const zalohaZa = (o: Predajna, obal: Obal): Vysledok<number> => pravidlo(o.pravidla, ZALOHA[obal])
/** Od koľkých rokov sa tovar predáva; 0 = komukoľvek. */
export const odVeku = (o: Predajna, t: Tovar): Vysledok<number> =>
  t.vek === undefined ? ano(0) : pravidlo(o.pravidla, t.vek === 18 ? 'vek_alkohol_tabak' : 'vek_energeticke')
/** Tovar, ktorý potrebuje neoverené pravidlo, sa nepredá; lepšie nič než naučiť zle. */
export function daSaPredat(o: Predajna, t: Tovar): Vysledok<Tovar> {
  const vek = odVeku(o, t)
  if (!vek.ok) return vek
  const zaloha = t.zaloha === undefined ? ano(0) : zalohaZa(o, t.zaloha)
  return zaloha.ok ? ano(t) : zaloha
}
/** Obaly, za ktoré sa dnes vie vrátiť záloha. */
export const zalohovane = (o: Predajna): readonly Obal[] => OBALY.filter((b) => zalohaZa(o, b).ok)

export interface Nacitane {
  readonly tovar: Tovar
  /** Len z etikety váhy. */
  readonly gramy?: number
}
/** Tovar podľa kódu z čítačky alebo z klávesnice. */
export function najdiKod(o: Predajna, kod: string): Vysledok<Nacitane> {
  const k = rozborKodu(kod)
  if (!k.ok) return k
  if (k.hodnota.druh === 'vaha') {
    const t = o.podlaPlu.get(k.hodnota.plu)
    return t?.predaj === 'vaha' ? ano({ tovar: t, gramy: k.hodnota.gramy }) : nie('neznamy_kod')
  }
  const t = o.podlaEan.get(k.hodnota.ean)
  return t ? ano({ tovar: t }) : nie('neznamy_kod')
}
