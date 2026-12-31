// SPDX-License-Identifier: MPL-2.0
// Texty zbierky receptov. Zbierka je len po slovensky a po česky; ostatné jazyky o nej nič nehovoria (0012).

const sk = {
  moje: 'Moje',
  mojeRecepty: 'Moje recepty',
  nadpis: 'Zbierka receptov',
  stitky: { rychle: 'Rýchle do 30 minút', sviatky: 'Vianoce a Veľká noc' },
  denVopred: 'začni deň vopred',
  praca: 'z toho práca',
  rady: 'Keď sa nepodarí',
  pridat: 'Pridať medzi moje',
  pridane: 'Recept je medzi tvojimi',
  otvorit: 'Otvoriť môj recept',
  nevyskusane: 'Zatiaľ nevyskúšané',
  nevyskusaneText: 'Podľa tohto zápisu ešte nikto nevaril. Množstvá a časy ber ako začiatok a uprav si ich podľa seba.',
  zdroj: 'Napísané pre Poznámkovník',
}
export type TextyZbierky = typeof sk

const cs: TextyZbierky = {
  moje: 'Moje',
  mojeRecepty: 'Moje recepty',
  nadpis: 'Sbírka receptů',
  stitky: { rychle: 'Rychlé do 30 minut', sviatky: 'Vánoce a Velikonoce' },
  denVopred: 'začni den předem',
  praca: 'z toho práce',
  rady: 'Když se nepovede',
  pridat: 'Přidat mezi moje',
  pridane: 'Recept je mezi tvými',
  otvorit: 'Otevřít můj recept',
  nevyskusane: 'Zatím nevyzkoušené',
  nevyskusaneText: 'Podle tohoto zápisu ještě nikdo nevařil. Množství a časy ber jako začátek a uprav si je podle sebe.',
  zdroj: 'Napsáno pro Poznámkovník',
}

export const zbierka = { sk, cs }
