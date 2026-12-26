// SPDX-License-Identifier: MPL-2.0
// Texty zbierky receptov. Zbierka je len po slovensky a po česky; ostatné jazyky o nej nič nehovoria (0012).

const sk = {
  vybrat: 'Vybrať zo zbierky',
  nadpis: 'Zbierka receptov',
  hladat: 'Hľadať v zbierke',
  nic: 'Taký recept v zbierke nie je.',
  stitky: { rychle: 'Rýchle do 30 minút', polievky: 'Polievky', hlavne: 'Hlavné jedlá', bez_masa: 'Bez mäsa', priloha: 'Prílohy a šaláty', pecivo: 'Chlieb a pečivo', sladke: 'Sladké', ranajky: 'Raňajky a desiata', sviatky: 'Vianoce a Veľká noc' },
  vsetko: 'Všetko',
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
  vybrat: 'Vybrat ze sbírky',
  nadpis: 'Sbírka receptů',
  hladat: 'Hledat ve sbírce',
  nic: 'Takový recept ve sbírce není.',
  stitky: { rychle: 'Rychlé do 30 minut', polievky: 'Polévky', hlavne: 'Hlavní jídla', bez_masa: 'Bez masa', priloha: 'Přílohy a saláty', pecivo: 'Chléb a pečivo', sladke: 'Sladké', ranajky: 'Snídaně a svačina', sviatky: 'Vánoce a Velikonoce' },
  vsetko: 'Všechno',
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
