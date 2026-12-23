// SPDX-License-Identifier: MPL-2.0
// Texty Dôležitých dní. Sú zvlášť, aby sa načítali až s nimi; pravidlá sú rovnaké ako v ../sk.ts. Druhy dní a vek
// („narodeniny“, „42 rokov“) sú v ../pripomienky, lebo ich hovorí aj upozornenie.

import { sPoctom, tvar } from '../mnozne'

export const sk = {
  /** Obrazovka to hovorí stále: nikto sa nemá báť, že darček uvidí ten, pre koho je. */
  lenTy: 'Vidíš to len ty. Rodina tieto dni ani darčeky neuvidí.',
  prazdneNadpis: 'Na koho nechceš zabudnúť?',
  prazdneText: 'Napíš meno a dátum narodenia. Meniny sa doplnia samy.',
  najblizsie: 'Najbližšie dni',
  najblizsiePrazdne: 'V najbližších 60 dňoch nič nie je.',
  ludia: 'Ľudia',
  ine: 'Výročia a iné dni',
  bezDatumu: 'bez dátumu',

  zapis: {
    pole: 'Nový človek alebo výročie',
    priklad: 'Katka, sestra, 12. 3. 1985',
    kedy: 'Kedy?',
    chybaMeno: 'Napíš ešte meno.',
    zmenit: (co: string) => `Zmeniť: ${co}`,
    pridane: (kto: string) => `Pridané: ${kto}`,
  },

  clovek: {
    novy: 'Nový človek',
    upravit: 'Upraviť',
    meno: 'Meno',
    priezvisko: 'Priezvisko',
    vztah: 'Kto to je',
    vztahPriklad: 'Napríklad sestra',
    narodeniny: 'Narodeniny',
    den: 'Deň',
    mesiac: 'Mesiac',
    rok: 'Rok',
    rokPopis: 'Rok nemusíš vedieť.',
    zlyDen: 'Taký deň v kalendári nie je.',
    zlyRok: 'Skontroluj rok.',
    meniny: 'Meniny',
    meninyIne: 'Iný deň',
    meninyZiadne: 'Nesledovať',
    krajiny: { SK: 'Slovensko', CZ: 'Česko' },
    pamiatka: 'Už nie je medzi nami',
    pamiatkaPopis: 'Deň narodenia sa pripomenie ticho, bez zvuku a bez gratulácie.',
    velkosti: 'Veľkosti',
    velkostiPriklad: 'Napríklad topánky 38, tričko M',
    poznamky: 'Poznámky',
    poznamkyPriklad: 'Napríklad obľúbená farba',
    doplnit: 'Doplniť narodeniny',
    pridatDen: 'Pridať iný deň',
    dobreVediet: 'Dobré vedieť',
    zmazane: (co: string) => `Zmazané: ${co}`,
  },

  den: {
    nadpis: 'Dôležitý deň',
    nazov: 'Názov',
    druh: 'Druh',
    rokPopis: 'Odkedy sa roky počítajú. Nemusíš ho vedieť.',
    vyrocie: 'Výročie',
    pamiatka: 'Deň spomienky',
    vlastna: 'Iný deň',
  },

  darceky: {
    nadpis: 'Darčeky',
    pole: 'Nápad na darček',
    priklad: 'teplé papuče 25 €',
    darovane: 'Už darované',
    stav: 'Stav',
    stavy: { napad: 'nápad', kupene: 'kúpené', zabalene: 'zabalené', odovzdane: 'odovzdané' },
    /** Tlačidlo posunie darček o krok ďalej. */
    dalsi: { napad: 'Kúpené', kupene: 'Zabalené', zabalene: 'Odovzdané' },
    podobny: (co: string) => `Podobný darček tu už je: ${co}`,
    darcek: 'Darček',
    cena: 'Cena',
    mena: 'Mena',
    zlaCena: 'Cenu napíš číslom, napríklad 12,50.',
    poznamka: 'Poznámka',
    kPlanu: 'Kam patrí',
    bezPlanu: 'K narodeninám alebo len tak',
    doNakupu: (co: string) => `Pridať do nákupu: ${co}`,
    vNakupe: (co: string) => `V tvojom nákupnom zozname, vidíš ho len ty: ${co}`,
  },

  plan: {
    nadpis: 'Plány darčekov',
    naplanovat: 'Naplánovať darčeky',
    novy: 'Nový plán darčekov',
    upravit: 'Plán darčekov',
    navrh: (rok: number) => `Vianoce ${rok}`,
    rozpocet: 'Rozpočet',
    rozpocetPopis: 'Nemusíš ho mať.',
    preKoho: 'Pre koho',
    kupene: (suma: string) => `Kúpené za ${suma}`,
    zRozpoctu: (suma: string, rozpocet: string) => `Kúpené za ${suma} z ${rozpocet}`,
    ostava: (suma: string) => `Ostáva ${suma}`,
    prekrocene: (suma: string) => `Rozpočet je prekročený o ${suma}`,
    napady: (suma: string) => `V nápadoch ešte ${suma}`,
    bez: (n: number) => `Ešte bez darčeka: ${n}`,
    vsetci: 'Každý už niečo má',
    nic: 'zatiaľ nič',
    prazdny: 'V pláne zatiaľ nikto nie je.',
    minuly: 'Naposledy tu boli aj',
    pridat: (kto: string) => `Pridať do plánu: ${kto}`,
    pridatVsetkych: 'Pridať všetkých',
    odobrat: (kto: string) => `Odobrať z plánu: ${kto}`,
    pocet: (n: number) => sPoctom(n, 'človek', 'ľudia', 'ľudí'),
  },

  kroky: {
    nadpis: 'Upozorniť',
    preVsetkych: 'Upozornenia pre všetkých',
    text: (cas: string) => `Upozornenie príde ráno o ${cas}. Pri každom človeku sa to dá zmeniť.`,
    narodeniny: 'Narodeniny a výročia',
    meniny: 'Meniny',
    vDen: 'V ten deň',
    vopred: (n: number) => `${n} ${tvar(n, 'deň', 'dni', 'dní')} vopred`,
    nikdy: 'Neupozorní.',
    akoVsetci: 'Ako pre všetkých',
    ticho: 'Pripomenie sa v ten deň ráno, bez zvuku.',
    zapnute: 'Pripomenúť v ten deň',
  },
}

type Tvar<T> = T extends (...a: infer A) => string ? (...a: A) => string : T extends string ? string : { readonly [K in keyof T]: Tvar<T[K]> }
export type TextyDni = Tvar<typeof sk>
