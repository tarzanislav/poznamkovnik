// SPDX-License-Identifier: MPL-2.0
// Texty modulu Pripomienky. Sú zvlášť, aby sa načítali až s modulom; pravidlá sú rovnaké ako v ../sk.ts.

import { sPoctom, tvar } from '../mnozne'

/** Streda, sobota a nedeľa sú ženského rodu. */
const zensky = (den: number) => den === 2 || den === 5 || den === 6

export const sk = {
  pripomienky: 'Pripomienky',
  terminy: 'Termíny',
  prazdneNadpis: 'Zatiaľ tu nič nie je',
  prazdneText: 'Napíš, čo a kedy, napríklad „zajtra 7:00 zobrať kostým“.',
  prazdneTerminyNadpis: 'Zatiaľ tu nič nie je',
  prazdneTerminyText: 'Sem patrí, čo má koniec platnosti: STK, poistka, pas, záruka. Napíš napríklad „STK 15. 3.“.',
  vsetkoVybavene: 'Všetko je vybavené',
  skupiny: { zmeskane: 'Zmeškané', dnes: 'Dnes', zajtra: 'Zajtra', neskor: 'Neskôr', vybavene: 'Vybavené', do30: 'Do 30 dní' },

  zapis: {
    pripomienka: 'Nová pripomienka',
    termin: 'Nový termín',
    prikladPripomienky: 'zajtra 7:00 zobrať kostým',
    prikladTerminu: 'STK 15. 3. 2027',
    kedy: 'Kedy?',
    chybaNazov: 'Napíš ešte, čo treba pripomenúť.',
    uzBolo: 'Tento čas už bol. Zmeň ho.',
    zmenit: (co: string) => `Zmeniť: ${co}`,
    ulozene: (kedy: string) => `Pripomenie sa: ${kedy}`,
    terminUlozeny: (kedy: string) => `Termín: ${kedy}`,
  },

  cas: {
    dnes: 'dnes',
    zajtra: 'zajtra',
    celyDen: 'celý deň',
    dni: ['pondelok', 'utorok', 'streda', 'štvrtok', 'piatok', 'sobota', 'nedeľa'],
    dniSkratky: ['po', 'ut', 'st', 'št', 'pi', 'so', 'ne'],
    /** Do konca termínu. */
    ostava: (dni: number) => (dni === 0 ? 'dnes' : dni === 1 ? 'zajtra' : `o ${sPoctom(dni, 'deň', 'dni', 'dní')}`),
    po: (dni: number) => `${sPoctom(dni, 'deň', 'dni', 'dní')} po termíne`,
  },

  opakovanie: {
    nadpis: 'Opakovať',
    nie: 'Neopakovať',
    dni: (n: number) => (n === 1 ? 'každý deň' : `každé ${sPoctom(n, 'deň', 'dni', 'dní')}`),
    tyzdne: (n: number) => (n === 1 ? 'každý týždeň' : `každé ${sPoctom(n, 'týždeň', 'týždne', 'týždňov')}`),
    mesiace: (n: number) => (n === 1 ? 'každý mesiac' : `každé ${sPoctom(n, 'mesiac', 'mesiace', 'mesiacov')}`),
    roky: (n: number) => (n === 1 ? 'každý rok' : `každé ${sPoctom(n, 'rok', 'roky', 'rokov')}`),
    pracovne: 'každý pracovný deň',
    /** Deň v mesiaci podľa poradia: prvý pondelok, posledná streda. */
    poradie: (poradie: number, den: number, meno: string) => `${zensky(den) ? { 1: 'prvá', 2: 'druhá', 3: 'tretia', 4: 'štvrtá' }[poradie] ?? 'posledná' : { 1: 'prvý', 2: 'druhý', 3: 'tretí', 4: 'štvrtý' }[poradie] ?? 'posledný'} ${meno}`,
    denVMesiaci: (den: number) => (den === -1 ? 'posledný deň' : `${den}. deň`),
    /** Pravidlo z novšej verzie, ktoré táto nevie povedať slovami. */
    ine: 'opakuje sa',
  },

  predstih: {
    nadpis: 'Upozorniť',
    vcas: 'V ten čas',
    /** Celodenná vec. */
    rano: 'Ráno o 8:00',
    minut: (n: number) => `${sPoctom(n, 'minútu', 'minúty', 'minút')} predtým`,
    hodin: (n: number) => (n === 1 ? 'hodinu predtým' : `${sPoctom(n, 'hodinu', 'hodiny', 'hodín')} predtým`),
    dni: (n: number) => (n === 1 ? 'deň predtým' : `${sPoctom(n, 'deň', 'dni', 'dní')} predtým`),
    tyzden: 'týždeň predtým',
  },

  detail: {
    pripomienka: 'Pripomienka',
    termin: 'Termín',
    co: 'Čo treba pripomenúť',
    coTermin: 'Názov',
    den: 'Deň',
    cas: 'Čas',
    celyDen: 'Celý deň',
    celyDenPopis: 'Bez presnej hodiny',
    rano: 'Ráno',
    vecer: 'Večer',
    oTyzden: 'O týždeň',
    kategoria: 'Druh',
    miesto: 'Miesto',
    miestoPriklad: 'Napríklad Lesná 4',
    vziat: 'Čo si vziať',
    vziatPriklad: 'Napríklad preukaz poistenca',
    poVybaveni: 'Po vybavení',
    znova: (mesiacov: number) => (mesiacov % 12 === 0 ? `Znova o ${sPoctom(mesiacov / 12, 'rok', 'roky', 'rokov')}` : `Znova o ${sPoctom(mesiacov, 'mesiac', 'mesiace', 'mesiacov')}`),
    raz: 'Už sa neopakuje',
    poznamka: 'Poznámka',
    zoznam: 'Nákupný zoznam',
    pridatPoznamku: 'Pridať poznámku',
    odpojit: (co: string) => `Odpojiť: ${co}`,
    kalendar: 'Pridať do kalendára',
    kalendarHotovo: 'Súbor je pripravený. Otvor ho a kalendár si ho uloží.',
    naposledyVybavene: (kedy: string) => `Naposledy vybavené ${kedy}`,
  },

  komu: {
    nadpis: 'Komu',
    lenJa: 'Len mne',
    rodina: 'Celej rodine',
    pre: (kto: string) => `Komu: ${kto}`,
    od: (kto: string) => `Od: ${kto}`,
    nevidene: (kto: string) => `${kto}: zatiaľ nevidené`,
    videne: (kto: string, kedy: string) => `${kto}: videné ${kedy}`,
    beriem: 'Beriem',
    beriesTo: 'Berieš to ty',
    berie: (kto: string) => `Berie to ${kto}`,
    hotovo: 'Hotovo',
    vybavene: (kto: string, kedy: string) => `Vybavené: ${kto}, ${kedy}`,
  },

  ukony: {
    vybavit: (co: string) => `Vybavené: ${co}`,
    vratit: (co: string) => `Vrátiť medzi nevybavené: ${co}`,
    vybavena: (co: string) => `Vybavené: ${co}`,
    najblizsie: (co: string, kedy: string) => `Vybavené: ${co}. Najbližšie ${kedy}`,
    odlozit: 'Odložiť',
    odlozitCo: (co: string) => `Odložiť: ${co}`,
    oHodinu: 'O hodinu',
    naVecer: 'Na večer',
    naZajtra: 'Na zajtra ráno',
    vlastny: 'Iný čas',
    odlozena: (kedy: string) => `Odložené na: ${kedy}`,
    zmazana: (co: string) => `Zmazané: ${co}`,
    pripomenut: 'Pripomenúť',
    otvorit: 'Otvoriť',
  },

  upozornenie: {
    teraz: 'Pripomienka',
    zmeskane: (n: number) => `${tvar(n, 'Zmeškaná', 'Zmeškané', 'Zmeškaných')} ${sPoctom(n, 'pripomienka', 'pripomienky', 'pripomienok')}`,
    este: (n: number) => `a ešte ${n}`,
    ukazat: 'Ukázať',
    /** Pravdivé pre dnešný stav: pri zavretej aplikácii ešte nepríde nič (lib/upozornenia.ts). */
    lenOtvorena: 'Poznámkovník ťa zatiaľ upozorní, len keď je otvorený. Čo sa zmešká, uvidíš hneď po otvorení.',
    kalendar: 'Ak sa má telefón ozvať aj inokedy, otvor pripomienku a ťukni na „Pridať do kalendára“.',
    rozumiem: 'Rozumiem',
  },

  /** Čo sa stane, keď je aplikácia zavretá. Nikdy nie viac, než potvrdil server (0009 B). */
  dorucenie: {
    nadpis: 'Upozornenia',
    prepinac: 'Upozorniť, aj keď je aplikácia zavretá',
    prepinacPopis: 'Platí pre toto zariadenie.',
    skryt: 'Neukazovať, o čo ide',
    skrytPopis: 'Na zamknutej obrazovke bude len „Máš pripomienku“. Platí na všetkých tvojich zariadeniach.',
    ponuka: 'Poznámkovník ťa vie upozorniť, aj keď je zavretý. Stačí to na tomto zariadení raz povoliť.',
    zapnut: 'Zapnúť upozornenia',
    terazNie: 'Teraz nie',
    akoNaTo: 'Ako na to',
    nepodariloSa: 'Upozornenia sa nepodarilo zapnúť. Skús to znova, keď bude internet.',
    pride: 'Príde, aj keď je aplikácia zavretá.',
    posielaSa: 'Nechaj aplikáciu chvíľu otvorenú, kým sa upozornenie pripraví.',
    /** Android: budík je v telefóne. Nesľubovať viac, telefón ho môže zrušiť. */
    vTelefone: 'Telefón sa ozve, aj keď je aplikácia zavretá. Niekedy však nemusí, keď šetrí batériu.',
    vTelefoneNepresne: 'Telefón sa ozve, aj keď je aplikácia zavretá, ale môže meškať. Keď šetrí batériu, nemusí sa ozvať vôbec.',
    neskor: 'Príde, ak aplikáciu dovtedy aspoň raz otvoríš. Včas ti to pripomenieme.',
    lenOtvorena: 'Príde, len keď je aplikácia otvorená.',
    preco: {
      nezapnute: 'Upozornenia na tomto zariadení nie sú zapnuté.',
      odmietnute: 'Prehliadač má upozornenia z Poznámkovníka zakázané. Povolíš ich v jeho nastaveniach.',
      plocha: 'Na iPhone a iPade to ide, až keď si Poznámkovník pridáš na plochu.',
      nevie: 'Tento prehliadač upozornenia do zavretej aplikácie nevie.',
      spolocne: 'Spoločné zariadenie upozorní, len keď je aplikácia otvorená.',
      server: 'Upozornenia do zavretej aplikácie zatiaľ neposielame.',
      vela_zariadeni: 'Upozornenia máš zapnuté už na piatich zariadeniach. Vypni ich tam, kde ich netreba.',
      sluzba: 'Prehliadač upozornenia opakovane odmietol. Skúsime to znova pri každom otvorení.',
      vela: 'Na ten deň je upozornení priveľa.',
      dnes_dost: 'Dnes už bolo zmien priveľa. Zajtra aplikáciu otvor a upozornenie sa pripraví.',
      telefon_odmietnute: 'Upozornenia z Poznámkovníka sú v telefóne vypnuté. Zapneš ich v jeho nastaveniach.',
      telefon_obmedzene: 'Telefón nedovolí Poznámkovníku pracovať na pozadí. Zmeníš to v jeho nastaveniach.',
    },
    /** Pri „Komu“, keď vec patrí celej rodine. */
    inemu: 'Kto má Poznámkovník zavretý, dozvie sa o tom, až keď ho otvorí. Keď to medzitým niekto vybaví, ostatným môže telefón zazvoniť aj tak.',
    /** To isté, keď patrí niekomu inému: jemu zazvoní hneď (0022), ale len keď to má zapnuté. */
    clenovi: 'Ak má zapnuté upozornenia, telefón sa mu o chvíľu ozve. Inak to uvidí, keď Poznámkovník otvorí.',
    nastaveniaTelefonu: 'Otvoriť nastavenia telefónu',
    ineZariadenie: 'Pripomienku zapísanú na inom zariadení telefón oznámi, až keď na ňom Poznámkovník otvoríš.',
    /** Zavreté zariadenie sa o tom nemá ako dozvedieť (0009 B1 bod 5); platí v telefóne aj v prehliadači. */
    vybaveneInde: 'Keď pripomienku medzitým vybaví niekto iný alebo ty na inom zariadení, upozornenie môže prísť aj tak. Po otvorení uvidíš, či je hotová.',
    /** Návod pre telefóny, ktoré budíky rušia. Len to, čo platí všade; mená položiek má každý výrobca iné. */
    navod: {
      nadpis: 'Keď upozornenia nechodia',
      uvod: 'Niektoré telefóny šetria batériu tak, že zavretým aplikáciám zrušia budíky. Poznámkovník to sám nezmení, ty áno.',
      bateria: 'Ťukni na „Otvoriť nastavenia telefónu“. Na stránke Poznámkovníka nájdi batériu a povoľ mu prácu na pozadí bez obmedzenia.',
      samsung: 'Samsung má aj zoznam uspávaných aplikácií. Poznámkovník v ňom nemá byť.',
      zastavenie: 'Keď Poznámkovník v nastaveniach telefónu nasilu zastavíš, neozve sa, kým ho znova neotvoríš.',
      zapnutie: 'Po zapnutí telefónu ho najprv odomkni. Čo sa zatiaľ zmeškalo, príde hneď potom.',
    },
  },

  /** Upozornenie na zamknutej obrazovke. */
  /** Nová vec v spoločnom nákupe (0019). Bez slovies v rode: pridať ju mohol ktokoľvek. */
  nakup: {
    balik: { nadpis: 'Nákup', text: 'Do spoločného nákupu pribudlo niečo nové.' },
    skryte: 'Máš niečo nové v rodine',
    pribudlo: (veci: string, dalsich: number, kto: string) => `Do nákupu pribudlo: ${veci}${dalsich > 0 ? ` a ešte ${dalsich}` : ''}${kto ? ` (${kto})` : ''}`,
    pozriet: 'Pozrieť',
    upozornit: 'Upozorniť na nové veci v nákupe',
    upozornitPopis: 'Keď niekto z rodiny pridá do spoločného zoznamu. Platí pre toto zariadenie.',
    opakovat: 'Pripomínať každú polhodinu, kým zoznam neotvorím',
    opakovatPopis: 'V tichých hodinách sa neozve.',
    ponuka: 'Chceš o nových veciach vedieť, aj keď je aplikácia zavretá?',
  },

  pridelene: {
    /** Druh upozornení v nastaveniach telefónu s Androidom; patrí sem aj nákup. */
    kanal: 'Novinky od rodiny',
    balik: 'Niekto z rodiny ti pridelil pripomienku.',
    upozornit: 'Upozorniť, keď mi niekto pridelí pripomienku',
  },

  balik: {
    skryte: 'Máš pripomienku',
    viac: (n: number) => sPoctom(n, 'pripomienka', 'pripomienky', 'pripomienok'),
    vyzva: 'Otvor Poznámkovník, aby pripomienky chodili ďalej.',
    zmeskane: 'Zmeškané',
    odlozit: 'Odložiť o hodinu',
    zmeskaneViac: 'Zmeškané pripomienky',
    zmeskaneSkryte: 'Otvor Poznámkovník a pozri si ich.',
  },

  /** Dôležité dni: v upozornení, v pruhu aj na obrazovke. Meno je vždy v nadpise, vo vete sa neskloňuje. */
  den: {
    druhy: { narodeniny: 'narodeniny', meniny: 'meniny', vyrocie: 'výročie', pamiatka: 'deň spomienky', vlastna: 'dôležitý deň' },
    narodeniny: (kedy: string) => `${kedy} má narodeniny`,
    meniny: (kedy: string) => `${kedy} má meniny`,
    rokov: (n: number) => sPoctom(n, 'rok', 'roky', 'rokov'),
    vyrocie: (n: number) => `${n}. výročie`,
    /** Deň, ktorý práve bol; dozvie sa ho, kto aplikáciu dva dni neotvoril. */
    bolo: (dni: number) => (dni === 1 ? 'včera' : `pred ${dni} dňami`),
    vyberDarcek: 'Čas vybrať darček.',
  },

  ticho: {
    nadpis: 'Tiché hodiny',
    text: 'V tomto čase ťa Poznámkovník neruší. Čo v ňom vyjde, príde naraz po ňom.',
    zapnute: 'Neruší ma v noci',
    od: 'Od',
    do: 'Do',
    prideAz: (cas: string) => `V tichých hodinách neruší, príde o ${cas}.`,
  },

  /** Pod textom nápadu v upozornení aj v pruhu. */
  napad: 'Nápad, ku ktorému sa chceš vrátiť',
  /** Rozpočet: v upozornení, v pruhu aj na obrazovke. Suma v upozornení nikdy nie je. */
  platba: { nadpis: 'Pravidelná platba', po: (dni: number) => `splatná bola ${dni === 1 ? 'včera' : `pred ${dni} dňami`}` },
  limit: { minute: (percent: number) => `Minutých je ${percent} % limitu`, vycerpany: 'Limit je vyčerpaný' },
  kategorieRozpoctu: {
    potraviny: 'Potraviny', byvanie: 'Bývanie', energie: 'Energie a služby', doprava: 'Doprava', deti: 'Deti', zdravie: 'Zdravie', oblecenie: 'Oblečenie', volny_cas: 'Voľný čas', darceky: 'Darčeky',
    skola: 'Škola', zvierata: 'Zvieratá', sporenie: 'Sporenie', ostatne: 'Ostatné', mzda: 'Mzda', prispevky: 'Príspevky', ine_prijmy: 'Iné príjmy',
  },

  kategorie: { lekar: 'Lekár', zubar: 'Zubár', veterinar: 'Veterinár', zaruka: 'Záruka', licencia: 'Licencia', poistka: 'Poistka', stk: 'STK', ek: 'Emisná kontrola', doklad: 'Doklad', ine: 'Iné' },
}

type Tvar<T> = T extends (...a: infer A) => string ? (...a: A) => string : T extends string ? string : T extends readonly string[] ? readonly string[] : { readonly [K in keyof T]: Tvar<T[K]> }
export type TextyPripomienok = Tvar<typeof sk>
