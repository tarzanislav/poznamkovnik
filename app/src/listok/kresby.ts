// SPDX-License-Identifier: MPL-2.0
// Mená kresieb do voľného miesta na lístku; ukladajú sa s lístkom, preto sa nemenia (docs/nemenne-hodnoty.md).

export const KRESBY = [
  'zapisnik', 'kuchyna', 'svetielko', 'macka', 'caj', 'balony', 'prasiatko', 'stolik',
  'sova-knihy', 'steniatko', 'bylinky', 'vylet', 'ranajky', 'radio', 'jar', 'leto', 'jesen', 'zima', 'hviezdy', 'siva-macka',
  'kosik',
] as const
export type MenoKresby = (typeof KRESBY)[number]
/** Kým si ju človek nevyberie: podľa toho, čo na lístku je, poznámka podľa farby papiera. */
export const kresbaPodla = (druh: string | undefined, farba: number): MenoKresby => (druh === 'zoznam' ? 'kosik' : druh === 'pripomienky' ? 'caj' : druh === 'dni' ? 'balony' : druh === 'recept' ? 'kuchyna' : druh === 'jedalnicek' ? 'ranajky' : KRESBY[farba]!)
/** Človek kresbu na lístku nechce. */
export const BEZ_KRESBY = ''
export const jeKresba = (x: unknown): x is MenoKresby | '' => x === BEZ_KRESBY || KRESBY.includes(x as MenoKresby)
