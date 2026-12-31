// SPDX-License-Identifier: MPL-2.0
// Ktorý obrázok patrí ktorému receptu. Recept zo zbierky aj jeho vlastná kópia majú ten svoj, ostatné jeden zo štyroch
// všeobecných podľa toho, čo asi sú. Obrázok je len ozdoba: keď sa odhad pomýli, človek nepríde o nič.

import type { Recept } from '@poznamkovnik/jadro'
import { normalizuj } from '../../lib/text'
import FARBY from './jedla.json'

export type KlucObrazka = keyof typeof FARBY

type CoTreba = Pick<Recept, 'id' | 'nazov' | 'suroviny' | 'kopia_z'>

const jeKluc = (k: string | undefined): k is KlucObrazka => k !== undefined && Object.hasOwn(FARBY, k)
const zoZbierky = (id: string | undefined): string | undefined => (id?.startsWith('zb-') ? id.slice(3) : undefined)

/** Začiatky slov vo všetkých piatich jazykoch, malými písmenami a bez diakritiky; `KONIEC` = musí to byť celé slovo. */
export const KONIEC = '(?!\\p{L})'
export const slova = (...zaciatky: string[]): RegExp => new RegExp(`(^|[^\\p{L}])(${zaciatky.join('|')})`, 'u')
// Nemčina slová spája, preto sa tie jej hľadajú aj uprostred: Kartoffelsalat, Apfelkuchen, Hühnersuppe.
export const SALAT = /salat|salad|салат/
/** Slané jedlá, pri ktorých by múka, droždie alebo trocha cukru zmýlili. */
const SLANE = slova('pizz', 'пицц', 'polievk', 'polevk', 'soup', '\\p{L}*suppe', 'суп', 'omack', 'sauce', 'sosse', 'соус', 'gulas', 'goulash', 'gulasch', 'гуляш', 'lokse', 'halusk', 'tortill', 'masov', 'kurac', 'kurec', 'bravcov', 'veprov', 'hovadz', 'hovez', 'chicken', 'beef', 'pork', 'hahnchen', 'schwein', 'rind', 'куриц', 'курин', 'мяс', 'свин', 'говя')
const SLADKE = slova(
  'kolac', 'torta', 'torty', 'tortu', 'dort', 'babovk', 'zavin', 'strud', 'perni', 'medovni', 'palacink', 'lievanc', 'livanc', 'buchty', 'buchta', 'sisky', 'koblih', 'susien', 'cukrov', 'zakus', 'puding', 'muffin', 'brownie', 'tiramis', 'cheesecake', 'zmrzlin', 'rolad', 'piskot', 'vianock', 'vanock', 'linec', 'dzem', 'marmelad', 'kompot',
  'cake', 'cookie', 'biscuit', 'pancake', 'pudding', 'ice cream', `pies?${KONIEC}`, '\\p{L}*kuchen', '\\p{L}*torte', '\\p{L}*kekse?', '\\p{L}*platzchen', 'eiscreme',
  'торт', 'пирог', 'пирож', 'печень', 'блин', 'олад', 'пудинг', 'морожен', 'кекс', 'варень',
)
const PECIVO = slova('chlieb', 'chleb', 'peciv', 'rozk', 'rozok', 'rohlik', 'zeml', 'housk', 'bagel', 'baget', 'pagac', 'bread', `buns?${KONIEC}`, `rolls?${KONIEC}`, '\\p{L}*brot', 'хлеб', 'булоч', 'багет')
const DROZDIE = slova('drozdi', 'kvasnic', 'kvask', 'yeast', 'sourdough', 'hefe', 'sauerteig', 'дрожж', 'закваск')
const SLADKA_SUROVINA = slova('cukr', 'cukor', 'cokolad', 'kakao', 'dzem', 'sugar', 'chocolate', 'cocoa', `jam${KONIEC}`, '\\p{L}*zucker', 'schokolade', 'marmelade', 'сахар', 'шоколад', 'какао', 'варень')
/** Lyžica cukru patrí aj do omáčky; toľkoto gramov už znamená koláč. */
const VELA_CUKRU = 60

export function druhVlastneho({ nazov, suroviny }: Pick<Recept, 'nazov' | 'suroviny'>): KlucObrazka {
  const n = normalizuj(nazov)
  if (SALAT.test(n)) return 'vlastny-priloha'
  if (SLANE.test(n)) return 'vlastny-hlavne'
  if (SLADKE.test(n)) return 'vlastny-sladke'
  if (PECIVO.test(n)) return 'vlastny-pecivo'
  const mena = suroviny.map((s) => [normalizuj(s.nazov), s] as const)
  if (mena.some(([m, s]) => SLADKA_SUROVINA.test(m) && s.jednotka === 'g' && Number(s.mnozstvo ?? 0) >= VELA_CUKRU)) return 'vlastny-sladke'
  return mena.some(([m]) => DROZDIE.test(m)) ? 'vlastny-pecivo' : 'vlastny-hlavne'
}

export function obrazokReceptu(r: CoTreba): KlucObrazka {
  const kluc = zoZbierky(r.id) ?? zoZbierky(r.kopia_z)
  return jeKluc(kluc) ? kluc : druhVlastneho(r)
}

/** Farba pozadia obrázka: drží jeho miesto, kým sa stiahne, aj keď sa bez internetu stiahnuť nedá. */
export const farbaObrazka = (k: KlucObrazka): string => FARBY[k]
