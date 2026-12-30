// SPDX-License-Identifier: MPL-2.0
// Texty k fotkám v poznámkach. Sú zvlášť, aby sa načítali až s nimi; pravidlá sú rovnaké ako v ../sk.ts.

import { sPoctom, tvar } from '../mnozne'

export const sk = {
  /** Kto fotku uvidí a čo ostáva tu. Číta sa pod fotkami stále. */
  vidiRodina: 'Rodina uvidí zmenšenú fotku. Väčšia ostáva len v tomto zariadení.',
  vidiaDospeli: 'Dospelí uvidia zmenšenú fotku. Väčšia ostáva len v tomto zariadení.',
  vidimJa: 'Na tvojich ďalších zariadeniach bude zmenšená fotka. Väčšia ostáva len v tomto.',
  zmensena: 'Toto je zmenšená fotka. Väčšia je v zariadení, kde vznikla.',
  lenTu: 'Táto fotka je len v tomto zariadení. Nikto iný ju nevidí.',
  bezMiesta: 'Táto fotka je zatiaľ len tu, miesto na fotky je plné. Keď sa uvoľní, odíde sama.',
  neprisla: 'Fotka sem ešte neprišla.',
  inde: 'Fotka je uložená len v zariadení, kde vznikla.',

  otvorit: (n: number, spolu: number) => (spolu === 1 ? 'Otvoriť fotku' : `Otvoriť fotku ${n} z ${spolu}`),
  poradie: (n: number, spolu: number) => (spolu === 1 ? 'Fotka' : `Fotka ${n} z ${spolu}`),
  priblizit: 'Priblížiť',
  oddialit: 'Oddialiť',
  otocit: 'Otočiť doprava',
  ulozit: 'Uložiť fotku',
  ulozena: 'Fotka je uložená',
  dalsia: 'Ďalšia fotka',
  predosla: 'Predošlá fotka',
  poslatRodine: 'Ukázať aj rodine',
  poslatDospelym: 'Ukázať aj dospelým',
  poslatMne: 'Poslať aj na moje zariadenia',
  poslana: 'Fotka sa posiela ostatným',

  odstranit: 'Odstrániť fotku',
  odstranitOtazka: 'Odstrániť fotku?',
  odstranitText: 'Zmizne aj ostatným a nedá sa vrátiť.',

  /** Fotka pri recepte (0021). */
  fotkaReceptu: 'Fotka receptu',
  pridat: 'Pridať fotku',
  vybrat: 'Vybrať fotku',
  odfotitInu: 'Odfotiť inú',
  vybratInu: 'Vybrať inú',
  vymenitOtazka: 'Vymeniť fotku?',
  vymenitText: 'Doterajšia zmizne aj ostatným a nedá sa vrátiť.',
  vymenit: 'Vymeniť',

  neotvorila: 'Fotku sa nepodarilo otvoriť. Skús ju znova odfotiť alebo vyber inú.',
  naraz: (n: number) => `Naraz sa ${tvar(n, 'dá', 'dajú', 'dá')} pridať najviac ${sPoctom(n, 'fotka', 'fotky', 'fotiek')}. Zvyšné pridaj potom.`,
  vPoznamke: (n: number) => `V poznámke môže byť najviac ${sPoctom(n, 'fotka', 'fotky', 'fotiek')}.`,
  lenObrazky: 'Sem sa dajú pridať len fotky a obrázky.',
  plno: 'Miesto na fotky je plné. Fotka ostala v tomto zariadení a ostatným odíde, keď sa miesto uvoľní.',
  plnoRada: 'Pomôže odstrániť staré fotky z poznámok a receptov. Miesto sa uvoľní po 30 dňoch.',
}

type Tvar<T> = T extends (...a: infer A) => string ? (...a: A) => string : T extends string ? string : { readonly [K in keyof T]: Tvar<T[K]> }
export type TextyFotiek = Tvar<typeof sk>
