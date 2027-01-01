// SPDX-License-Identifier: MPL-2.0
// Texty receptov a jedálnička. Sú zvlášť, aby sa načítali až s nimi; pravidlá sú rovnaké ako v ../sk.ts.

import type { JedloDna } from '@poznamkovnik/jadro'
import type { JednotkaReceptu } from '../../moduly/recepty/jednotky'
import { sPoctom } from '../mnozne'

export const sk = {
  recepty: 'Recepty',
  jedalnicek: 'Jedálniček',
  porcie: (n: number) => sPoctom(n, 'porcia', 'porcie', 'porcií'),
  surovin: (n: number) => sPoctom(n, 'surovina', 'suroviny', 'surovín'),

  zoznam: {
    novy: 'Nový recept',
    hladat: 'Hľadať recept alebo surovinu',
    nic: 'Taký recept tu nie je.',
    prazdnyNadpis: 'Zapíš si prvý recept',
    prazdnyText: 'Môžeš ho napísať alebo vložiť skopírovaný text, rozdelí sa sám.',
    napriklad: 'Napríklad',
    priklad: { nazov: 'Palacinky', suroviny: '250 g múky\n500 ml mlieka\n2 vajcia\nštipka soli', postup: 'Vymiešaj hladké cesto.\nNechaj ho 20 minút odpočívať.\nPeč z oboch strán.' },
  },

  /** Časti zoznamu receptov; voľba vo formulári je tá istá. */
  kategorie: {
    nadpis: 'Kategória',
    vsetko: 'Všetko',
    ukazat: (n: number) => `Ukázať všetky (${n})`,
    vsetkyRecepty: 'Všetky recepty',
    casti: { polievky: 'Polievky', s_masom: 'Jedlá s mäsom a rybou', bez_masa: 'Jedlá bez mäsa', prilohy: 'Prílohy a šaláty', ranajky: 'Raňajky a desiata', pecivo: 'Chlieb a pečivo', sladke: 'Sladké', ine: 'Ostatné' },
  },

  zapis: {
    upravit: 'Upraviť recept',
    suroviny: 'Suroviny',
    surovinyPopis: 'Každú na nový riadok.',
    postup: 'Postup',
    postupPopis: 'Každý krok na nový riadok.',
    porcie: 'Počet porcií',
    menej: 'Menej porcií',
    viac: 'Viac porcií',
    vlozit: 'Vložiť celý recept',
    vlozitText: 'Vlož sem skopírovaný text. Suroviny a postup sa rozdelia samy a nič sa nestratí.',
    vlozitPole: 'Text receptu',
    rozdelit: 'Rozdeliť',
    rozdelene: 'Text je rozdelený na suroviny a postup',
    odkaz: 'Odkaz na zdroj',
    bezNazvu: 'Recept bez názvu',
    ulozene: 'Recept je uložený',
  },

  /** Ako skopírovať text z fotky funkciou zariadenia. Kto pri tom fotku vidí, sa musí povedať. */
  fotka: {
    nadpis: 'Recept z fotky',
    uvod: 'Text z fotky vie skopírovať telefón aj počítač.',
    iphone: 'Fotku otvor vo Fotkách, podrž prst na texte a ťukni na Kopírovať.',
    android: 'Fotku otvor v aplikácii Google Fotky, ťukni na Objektív, vyber text a skopíruj ho. Fotku pri tom spracuje Google.',
    windows: 'Fotku otvor na obrazovke, vo Windows 11 stlač Win + Shift + T, označ text a skopíruj ho. Dá sa to aj v Nástroji na výstrižky.',
    potom: 'Skopírovaný text potom vlož sem, suroviny a postup sa rozdelia samy. Čísla skontroluj podľa fotky.',
    odlozit: 'Stranu z kuchárky si môžeš k receptu aj odložiť ako fotku: ulož ho a ťukni na fotoaparát na obrázku.',
  },

  detail: {
    varit: 'Varíme',
    doNakupu: 'Suroviny do nákupu',
    naplanovat: 'Dať do jedálnička',
    poslat: 'Poslať recept',
    vytlacit: 'Vytlačiť',
    zmazat: 'Zmazať recept',
    zmazany: 'Recept je v koši',
    povodne: (porcie: string) => `Prepočítané. Recept je na ${porcie}.`,
    pecenie: 'Pri pečení sa čas a veľkosť formy nemenia rovnako ako suroviny. Zvoľ inú formu a cesto sleduj.',
    odznova: 'Zrušiť odškrtnutie',
    lenTu: 'Odškrtnutie vidíš len v tomto zariadení.',
    komu: 'Kto ho uvidí?',
    zdroj: 'Zdroj',
    bezSurovin: 'Suroviny tu ešte nie sú.',
    bezPostupu: 'Postup tu ešte nie je.',
    niet: 'Tento recept tu už nie je',
  },

  varenie: {
    krok: (n: number, zo: number) => `Krok ${n} z ${zo}`,
    vKroku: (n: number) => `Krok ${n}`,
    dalej: 'Ďalej',
    spat: 'Späť',
    koniec: 'Dovarené',
    zavriet: 'Skončiť varenie',
    spusti: (cas: string) => `Spustiť časovač: ${cas}`,
    casovace: 'Časovače',
    zrusit: (co: string) => `Zrušiť časovač: ${co}`,
    uplynul: (co: string) => `Čas uplynul: ${co}`,
    vypnut: 'Vypnúť',
    pravda: 'Displej nezhasne. Časovač zazvoní, len kým je aplikácia otvorená: keď ju zavrieš alebo zamkneš telefón, ozvať sa nemusí.',
    precitat: 'Prečítať nahlas',
    necitat: 'Prestať čítať',
    citatSam: 'Čítať každý krok',
    bezHlasu: 'V tomto zariadení nie je hlas, ktorý by recept prečítal bez internetu.',
    /** Druhú vetu nahrádza v telefóne s Androidom tlačidlo, ktoré tie nastavenia otvorí. */
    pridatHlas: 'Pridáš ho v nastaveniach zariadenia pri prevode textu na reč.',
    nastaveniaHlasu: 'Nastavenia hlasu',
  },

  plan: {
    tyzden: 'Tento týždeň',
    buduci: 'Budúci týždeň',
    minuly: 'Minulý týždeň',
    predosly: 'Predošlý týždeň',
    dalsi: 'Ďalší týždeň',
    spolocny: 'Spoločný',
    moj: 'Môj',
    dnes: 'Dnes',
    pridat: 'Pridať jedlo',
    prazdny: 'Napíš ku dňu jedlo alebo vyber recept.',
    doNakupu: 'Suroviny na celý týždeň do nákupu',
    vytlacit: 'Vytlačiť jedálniček',
    nadpis: 'Čo budeme jesť?',
    pole: 'Jedlo alebo recept',
    kedy: 'Kedy',
    den: 'Deň',
    kto: 'Kto varí',
    nikto: 'Zatiaľ nikto',
    vari: (meno: string) => `Varí ${meno}`,
    upravit: (co: string) => `Upraviť: ${co}`,
    odstranit: 'Odstrániť z jedálnička',
    odstranene: (co: string) => `Odstránené: ${co}`,
    pridane: (co: string) => `V jedálničku: ${co}`,
    lenJa: 'Recept vidíš len ty. Ostatní uvidia len jeho názov.',
  },
  jedla: { ranajky: 'Raňajky', desiata: 'Desiata', obed: 'Obed', olovrant: 'Olovrant', vecera: 'Večera', ine: 'Iné' } satisfies Record<JedloDna, string>,

  nakup: {
    nadpis: 'Suroviny do nákupu',
    text: 'Čo máš doma, odškrtni.',
    kam: 'Na zoznam',
    pridat: (n: number) => `Pridať na zoznam: ${n}`,
    uzJe: 'už je na zozname',
    kupene: 'nedávno kúpené',
    nic: 'Všetko z tohto už na zozname je.',
    bezReceptov: 'V tomto týždni nie je recept so surovinami.',
  },

  /** Štyri tvary: 1, 2 – 4, 5 a viac, zlomok („½ lyžice“). Skratka má jeden. */
  jednotky: {
    g: 'g', dkg: 'dkg', kg: 'kg', ml: 'ml', cl: 'cl', dl: 'dl', l: 'l', oz: 'oz', lb: 'lb',
    lyzica: 'lyžica|lyžice|lyžíc|lyžice',
    lyzicka: 'lyžička|lyžičky|lyžičiek|lyžičky',
    hrncek: 'hrnček|hrnčeky|hrnčekov|hrnčeka',
    pohar: 'pohár|poháre|pohárov|pohára',
    stipka: 'štipka|štipky|štipiek|štipky',
    hrst: 'hrsť|hrste|hrstí|hrste',
    strucik: 'strúčik|strúčiky|strúčikov|strúčika',
    platok: 'plátok|plátky|plátkov|plátka',
    kocka: 'kocka|kocky|kociek|kocky',
    vetvicka: 'vetvička|vetvičky|vetvičiek|vetvičky',
    zvazok: 'zväzok|zväzky|zväzkov|zväzku',
    konzerva: 'konzerva|konzervy|konzerv|konzervy',
    bal: 'balíček|balíčky|balíčkov|balíčka',
  } satisfies Record<JednotkaReceptu, string>,
}

type Tvar<T> = T extends (...a: infer A) => string ? (...a: A) => string : T extends string ? string : { readonly [K in keyof T]: Tvar<T[K]> }
export type TextyReceptov = Tvar<typeof sk>
