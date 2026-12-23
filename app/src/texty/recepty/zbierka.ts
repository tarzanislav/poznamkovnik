// SPDX-License-Identifier: MPL-2.0
// Texty zbierky receptov. Zbierka je len po slovensky a po česky; ostatné jazyky o nej nič nehovoria (0012).

const sk = {
  vybrat: 'Vybrať zo zbierky',
  nadpis: 'Zbierka receptov',
  hladat: 'Hľadať v zbierke',
  nic: 'Taký recept v zbierke nie je.',
  stitky: { polievky: 'Polievky', hlavne: 'Hlavné jedlá', bez_masa: 'Bez mäsa', sladke: 'Sladké', rychle: 'Rýchle do 30 minút' },
  vsetko: 'Všetko',
  denVopred: 'začni deň vopred',
  pridat: 'Pridať medzi moje',
  pridane: 'Recept je medzi tvojimi',
  otvorit: 'Otvoriť môj recept',
  nevyskusane: 'Zatiaľ nevyskúšané',
  nevyskusaneText: 'Podľa tohto zápisu ešte nikto nevaril. Množstvá a časy ber ako začiatok a uprav si ich podľa seba.',
  zdroj: 'Napísané pre Poznámkovník',
}
export type TextyZbierky = typeof sk

const cs: TextyZbierky = {
  vybrat: 'Vybrat ze sbírky',
  nadpis: 'Sbírka receptů',
  hladat: 'Hledat ve sbírce',
  nic: 'Takový recept ve sbírce není.',
  stitky: { polievky: 'Polévky', hlavne: 'Hlavní jídla', bez_masa: 'Bez masa', sladke: 'Sladké', rychle: 'Rychlé do 30 minut' },
  vsetko: 'Všechno',
  denVopred: 'začni den předem',
  pridat: 'Přidat mezi moje',
  pridane: 'Recept je mezi tvými',
  otvorit: 'Otevřít můj recept',
  nevyskusane: 'Zatím nevyzkoušené',
  nevyskusaneText: 'Podle tohoto zápisu ještě nikdo nevařil. Množství a časy ber jako začátek a uprav si je podle sebe.',
  zdroj: 'Napsáno pro Poznámkovník',
}

export const zbierka = { sk, cs }
