// SPDX-License-Identifier: MPL-2.0
//
// Rozhranie jadra Poznámkovníka – jediná vec, ktorú moduly (M2–M15) z jadra poznajú.
// Bez implementácie. Stabilné od 24. 12. 2026 ráno: potom sa smie len pridávať
// (nové metódy, nové voliteľné polia), nikdy meniť ani odoberať – rovnaké pravidlo
// ako pre dáta (docs/rozhodnutia/0001-datovy-model.md §7).
//
// Zásady pre moduly:
//  1. Modul nikdy nesiaha na Loro, IndexedDB, sieť ani kľúče. Všetko ide cez toto rozhranie.
//  2. Čítanie je reaktívne (`Sledovane`), zápis je `Promise`, ktorý sa splní až po trvalom
//     uložení v zariadení. Na server sa nečaká nikdy.
//  3. Zápis mení len polia, ktoré modul pošle. Neznáme polia v dátach ostávajú.
//  4. Všetky časy sú milisekundy UTC; dátumy a miestne termíny sú texty (pozri typy nižšie).
//  5. Kým `Sledovane.nacitane()` nie je `true`, hodnota je predbežná (prázdna). Modul vtedy
//     nič nezakladá ani nemaže („niet zoznamu, založím predvolený“ je chyba).
//  6. Svelte: `$` funguje len na premennej v komponente. Zbierku najprv priraď do premennej
//     (`const zoznamy = priestor.zoznamy.hlavicky.vsetky`), potom používaj `$zoznamy`.
//  7. Jadro beží v zariadení raz. Druhé okno dostane `uz_otvorene` a pracuje cez hlavné okno.
//
// Mená sú po slovensky bez diakritiky. Jediná výnimka je `subscribe`: zhoduje sa
// so zmluvou úložísk (store) vo Svelte, takže `$hodnota` funguje bez obalu.

// ───────────────────────── Základné typy ─────────────────────────

/** UUIDv7 ako text. Vzniká v zariadení. */
export type Id = string;
export type IdPriestoru = string;
export type IdClena = Id;
export type IdZariadenia = string;
export type IdPrilohy = string;

/** Milisekundy od 1. 1. 1970 UTC. */
export type Cas = number;
/** `RRRR-MM-DD` */
export type Datum = string;
/** `MM-DD` */
export type DenVRoku = string;
/** `HH:MM`, 24-hodinový */
export type CasDna = string;
/** Celé číslo v centoch alebo halieroch. */
export type Suma = number;
export type Mena = 'EUR' | 'CZK';
/** Desatinné číslo ako text s bodkou, napr. "1.5". */
export type Mnozstvo = string;
/** Text RRULE (podmnožina zo zadania M7). */
export type Opakovanie = string;

export interface MiestnyTermin {
  readonly datum: Datum;
  /** Chýba pri celodennom termíne. */
  readonly cas?: CasDna;
  /** IANA, napr. "Europe/Bratislava". */
  readonly pasmo: string;
}

export type DruhPriestoru = 'sukromny' | 'rodina' | 'zoznam';
export type Okruh = 'vsetci' | 'dospeli';
export type Rola = 'hlavny' | 'dospely' | 'dieta' | 'zariadenie' | 'host';
export type Platforma = 'windows' | 'android' | 'web';

/** Zruší sledovanie. */
export type Zrus = () => void;

/**
 * Reaktívna hodnota. `subscribe` zavolá príjemcu hneď s aktuálnou hodnotou
 * a potom pri každej zmene (aj zo synchronizácie), najneskôr do 100 ms.
 * Zavolá ho aj pri prechode na „načítané“, hoci hodnota ostala rovnaká (napr. prázdna),
 * aby rozhranie vedelo prestať ukazovať „Načítava sa“.
 */
export interface Sledovane<T> {
  hodnota(): T;
  /** `false`, kým sa dokument ešte nenačítal z úložiska; hodnota je vtedy predbežná. */
  nacitane(): boolean;
  /** Splní sa prvou načítanou hodnotou. */
  pripravene(): Promise<T>;
  subscribe(prijemca: (hodnota: T) => void): Zrus;
}

/**
 * Dokedy sa dá posledný krok vrátiť. Oznam s tlačidlom Späť svieti 30 s, ale kým je na ňom prst alebo fokus, čaká
 * (starší ľudia, čítačka; WCAG 2.2.1 žiada desaťnásobok). Tlačidlo nesmie sľubovať, čo už nejde, preto je tu viac.
 */
export const VRATIT_DO_MS = 5 * 60_000

/** Výsledok zápisu, ktorý sa dá do `VRATIT_DO_MS` vrátiť tlačidlom Späť. */
export interface Vratitelne {
  /** Vráti zmenu. Druhé zavolanie nerobí nič, po uplynutí času hodí `neskoro`. */
  vrat(): Promise<void>;
}

export type KodChyby =
  | 'nenajdene'
  | 'len_na_citanie' // dokument vyžaduje novšiu verziu aplikácie
  | 'bez_prava' // rola nemá kľúč alebo právo
  | 'plne' // kvóta priestoru alebo zariadenia
  | 'neplatne' // neplatný vstup
  | 'neskoro' // čas na vrátenie kroku uplynul
  | 'zrusene'
  | 'offline' // operácia potrebuje server (párovanie, obnova)
  | 'vyprsane'
  /** Modul alebo operácia ešte nie je v tejto verzii (nápady, zdravie…). */
  | 'este_nie_je'
  /** Úložisko neodpovedá: systém ho bežiacej aplikácii odpojil (iPhone, WebKit 277615). Pomôže nové načítanie. */
  | 'ulozisko_odpojene'
  /** Pri párovaní: na druhom zariadení je verzia, ktorá ochranu 2 nepozná; najprv ju treba aktualizovať. */
  | 'stara_druha_strana'
  /** Úložisko v zariadení vie čítať až novšia verzia aplikácie; nič sa nezmazalo. */
  | 'novsie_ulozisko'
  | 'ine';

export interface ChybaJadra extends Error {
  readonly kod: KodChyby;
}

// ───────────────────────── Spoločné polia záznamov ─────────────────────────

export interface Zaznam {
  readonly id: Id;
  readonly vytvorene: Cas;
  readonly upravene: Cas;
  readonly vytvoril: IdClena;
  /** V koši od… */
  readonly zmazane?: Cas;
  /** Odvodené, neukladá sa do záznamu. */
  readonly priestor: IdPriestoru;
  /** Odvodené, neukladá sa do záznamu. */
  readonly okruh: Okruh;
}

/** „Komu / kto pridelil / videné / hotovo“ – rovnaké pri pripomienke, termíne, zozname a jedle. */
export interface Pridelenie {
  readonly komu?: IdClena;
  readonly pridelil?: IdClena;
  readonly pridelene?: Cas;
  readonly videne?: Cas;
  /** Kedy ten, komu vec patrí, ťukol „Beriem“ (`KolekciaUloh.prijmi`). Po zmene `komu` neplatí. */
  readonly prijate?: Cas;
  readonly hotovo_kto?: IdClena;
  readonly hotovo_kedy?: Cas;
}

/** Kedy sa pri pripomienke alebo termíne naposledy zmenilo, na kedy je a ako vopred sa má ozvať. */
export interface ZmenaDatumu {
  readonly kedy: Cas;
  /** Kto to zmenil a teda o tom vie; chýba, keď dátum posunulo `hotovo()`. */
  readonly kto?: IdClena;
}

type PoliaZaznamu = keyof Zaznam;
type PoliaPridelenia = keyof Pridelenie;
/** Jadro ich počíta, modul ich nikdy neposiela. */
type PoliaOdvodene = 'uryvok' | 'pocetPoloziek' | 'pocetOdskrtnutych';
/** Menia sa len vlastnou metódou (`vybavenia` pridáva `hotovo()`), nikdy cez `pridaj` a `uprav`. */
type PoliaLenMetodou = 'vybavenia' | 'zmena_datumu' | 'z_ineho_roka' | 'mena_zo_zaciatku';
/** To isté, ale pri založení sa zadať smú (`KolekciaPlanov.zmenOsoby`). */
type PoliaPoZalozeni = 'osoby';

/** Nový záznam: bez spoločných a odvodených polí; `id` smie modul dodať sám (napr. pri importe). */
export type Novy<T extends Zaznam> =
  Omit<T, PoliaZaznamu | PoliaPridelenia | PoliaOdvodene | PoliaLenMetodou> & { readonly id?: Id };

/** Zmena záznamu: len polia, ktoré sa menia. `null` pole vyprázdni. */
export type Zmena<T extends Zaznam> = {
  readonly [K in Exclude<keyof T, PoliaZaznamu | PoliaPridelenia | PoliaOdvodene | PoliaLenMetodou | PoliaPoZalozeni>]?: T[K] | null;
};

export interface CielPresunu {
  readonly priestor: IdPriestoru;
  readonly okruh?: Okruh;
}

export interface KamUlozit {
  /** Predvolene `vsetci`. */
  readonly okruh?: Okruh;
}

/** Kolekcia záznamov jedného druhu v jednom priestore. */
export interface Kolekcia<T extends Zaznam> {
  /** Bez záznamov v koši. Poradie neurčené; triedi modul. */
  readonly vsetky: Sledovane<readonly T[]>;
  /** Záznamy v koši mladšie ako 30 dní. */
  readonly kos: Sledovane<readonly T[]>;
  jeden(id: Id): Sledovane<T | undefined>;
  pridaj(novy: Novy<T>, kam?: KamUlozit): Promise<T>;
  uprav(id: Id, zmena: Zmena<T>): Promise<void>;
  /** Presun do koša. */
  zmaz(id: Id): Promise<Vratitelne>;
  obnov(id: Id): Promise<void>;
  /**
   * Kópia do iného priestoru alebo okruhu a zmazanie pôvodného záznamu (0001 §3 bod 5).
   * Prílohy sa prenesú. Vráti Id v cieli.
   */
  presun(id: Id, ciel: CielPresunu): Promise<Id>;
}

/** Kolekcia, ktorej záznamy sa dajú prideliť členovi. */
export interface PridelitelnaKolekcia<T extends Zaznam & Pridelenie> extends Kolekcia<T> {
  /** `komu = undefined` pridelenie zruší. Vynuluje `videne`. */
  pridel(id: Id, komu: IdClena | undefined): Promise<void>;
  /** Zapíše `videne`, ak je vec pridelená mne a ešte nie je videná. Inak nerobí nič. */
  oznacVidene(id: Id): Promise<void>;
  /**
   * Pri opakovanej veci posunie termín na ďalší výskyt (0001 §5, M7), ktorý ešte len bude: po dovolenke netreba
   * vybaviť každý zmeškaný deň zvlášť. Druhé ťuknutie by posunulo ešte raz, obrazovka mu má zabrániť.
   * Pri termíne Strážcu je to JEDINÝ spôsob, ako pridať vybavenie: zapíše `{ kedy, kto }`
   * do `vybavenia` a pri `opakovat_po_mesiacoch` posunie `do`. Dve súbežné „Vybavené“ ostanú obe.
   */
  hotovo(id: Id): Promise<Vratitelne>;
  zrusHotovo(id: Id): Promise<void>;
}

/** Pripomienky a termíny: vec sa dá aj prevziať. */
export interface KolekciaUloh<T extends Zaznam & Pridelenie> extends PridelitelnaKolekcia<T> {
  /**
   * „Beriem“. Vec bez „Komu“ pridelí mne, mne pridelenú potvrdí (`prijate`). Čo má niekto iný, odmietne (`neplatne`);
   * na to je `pridel`. Keď ťuknú dvaja naraz, na všetkých zariadeniach ostane ten istý jeden.
   */
  prijmi(id: Id): Promise<void>;
}

// ───────────────────────── M2 Poznámky ─────────────────────────

/**
 * Predvolený zošit Domov zakladá jadro samo, s pevným Id (rovnaké v každom účte), aby po spojení
 * účtov nebol dvakrát. Modul ho nezakladá. Prázdny `nazov` znamená „zobraz preložený
 * predvolený názov podľa Id“; po premenovaní používateľom nesie jeho text.
 */
export const PREDVOLENE_ZOSITY = ['zosit-domov'] as const;

export interface Zosit extends Zaznam {
  readonly nazov: string;
  readonly farba?: number;
  readonly ikona?: string;
  readonly poradie: string;
  readonly archivovany?: boolean;
}

export interface Stitok extends Zaznam {
  readonly nazov: string;
  readonly farba?: number;
}

export type ZdrojPoznamky = 'rucne' | 'hlas' | 'fotka' | 'schranka' | 'zdielanie';

/** Hlavička poznámky. Telo sa otvára zvlášť (`Poznamky.otvor`). */
export interface Poznamka extends Zaznam {
  readonly nazov: string;
  /** Prvých asi 200 znakov tela, bloky oddelené `\n`, so značkami ako v `Poznamky.text`; odvodené, na zoznamy. */
  readonly uryvok: string;
  readonly zosit?: Id;
  readonly stitky: readonly Id[];
  readonly pripnuta?: boolean;
  readonly farba?: number;
  readonly zdroj?: ZdrojPoznamky;
  readonly archivovana?: boolean;
  readonly prilohy: readonly IdPrilohy[];
  /** Dlaždice pod textom (0024), v poradí; chýba, keď žiadna nie je. */
  readonly odkazy?: readonly Odkaz[];
  /** Len v pôvodnom zázname po presune medzi mnou a rodinou: kde je teraz. */
  readonly presunute_do?: Id;
}

/** Odkaz s maľovaným symbolom. `symbol` je meno obrázka v aplikácii, `farba` 0–7. Adresu smie mať len takú, akú pustí `adresaOdkazu`. */
export interface Odkaz {
  readonly id: Id;
  readonly adresa: string;
  readonly nazov: string;
  readonly symbol?: string;
  readonly farba?: number;
  readonly poradie: string;
}

export interface NovaPoznamka {
  readonly nazov?: string;
  /** Čistý text; každý riadok je odsek. */
  readonly text?: string;
  readonly zosit?: Id;
  readonly stitky?: readonly Id[];
  readonly zdroj?: ZdrojPoznamky;
  readonly farba?: number;
}

/**
 * Otvorené telo poznámky. `dokument` (LoroDoc) a `kontajner` (LoroMap `telo`) sú objekty Loro
 * pre väzbu editora (loro-prosemirror); zámerne `unknown`, aby rozhranie nezáviselo od verzie
 * Loro. Pracuje s nimi len modul M2. Tvar tela určuje 0001 §5 M2. Telo vždy existuje už pri
 * otvorení, editor ho nikdy nezakladá. Zápisy jadra majú pôvod (origin), ktorý sa začína `jadro:`.
 */
export interface OtvorenaPoznamka {
  readonly id: Id;
  readonly dokument: unknown;
  readonly kontajner: unknown;
  /** `true`, ak dokument vyžaduje novšiu verziu aplikácie. */
  readonly lenNaCitanie: boolean;
  /** Počet zmien z iných zariadení, ktoré čakajú na prestávku v písaní. */
  readonly cakajuceZmeny: Sledovane<number>;
  /** Pustí čakajúce zmeny do editora hneď. */
  pouziCakajuce(): Promise<void>;
  /** Editor volá pri každom stlačení klávesu; jadro podľa toho odkladá vzdialené zmeny. */
  oznamPisanie(): void;
  /**
   * Zmeny z druhej kópie toho istého dokumentu v tomto zariadení (lístok na ploche, 0023). Uložia sa a odošlú, akoby
   * vznikli v `dokument`; splní sa po trvalom uložení. Čo nenadväzuje, odmietne (`neplatne`).
   */
  prijmi(zmeny: Uint8Array): Promise<void>;
  /** Uloží a uvoľní dokument. */
  zatvor(): Promise<void>;
}

export type KamDoplnit = 'koniec' | 'zaciatok' | { readonly podNadpis: string };

export interface Poznamky {
  readonly hlavicky: Sledovane<readonly Poznamka[]>;
  readonly kos: Sledovane<readonly Poznamka[]>;
  jedna(id: Id): Sledovane<Poznamka | undefined>;
  vytvor(nova: NovaPoznamka, kam?: KamUlozit): Promise<Poznamka>;
  uprav(id: Id, zmena: Zmena<Poznamka>): Promise<void>;
  otvor(id: Id): Promise<OtvorenaPoznamka>;
  /** Doplní text do existujúcej poznámky (M4). */
  dopln(id: Id, text: string, kam: KamDoplnit): Promise<Vratitelne>;
  /**
   * Celý text poznámky (zdieľanie, export): riadok na blok, `- ` bod, `1. ` číslo,
   * `- [ ] ` a `- [x] ` úloha, `# ` a `## ` nadpis. Bez tučného a kurzívy.
   */
  text(id: Id): Promise<string>;
  /** Pridá, prepíše alebo (`null`) odoberie odkazy s danými Id; ostatných sa nedotkne. Návrat späť vráti predošlé. */
  zmenOdkazy(id: Id, zmena: Readonly<Record<Id, Omit<Odkaz, 'id'> | null>>): Promise<Vratitelne>;
  /** Kópia do iného priestoru alebo okruhu a zmazanie pôvodnej (0001 §3 bod 5). Vráti nové Id. */
  presun(id: Id, ciel: CielPresunu): Promise<Id>;
  zmaz(id: Id): Promise<Vratitelne>;
  obnov(id: Id): Promise<void>;
  readonly zosity: Kolekcia<Zosit>;
  readonly stitky: Kolekcia<Stitok>;
}

// ───────────────────────── M5 Nákupné zoznamy ─────────────────────────

export type Triedenie = 'kategoria' | 'obchod' | 'rucne' | 'abeceda';
export type Jednotka = 'ks' | 'kg' | 'g' | 'l' | 'ml' | 'bal';

export interface Zoznam extends Zaznam, Pridelenie {
  readonly nazov: string;
  readonly triedenie: Triedenie;
  readonly obchod?: Id;
  /** Odvodené. */
  readonly pocetPoloziek: number;
  /** Odvodené. */
  readonly pocetOdskrtnutych: number;
}

export interface Polozka {
  readonly id: Id;
  readonly nazov: string;
  readonly mnozstvo?: Mnozstvo;
  readonly jednotka?: Jednotka;
  readonly poznamka?: string;
  readonly kategoria?: Id;
  readonly odskrtnute: boolean;
  readonly odskrtol?: IdClena;
  readonly odskrtnute_kedy?: Cas;
  /** „Beriem to“. */
  readonly beriem?: IdClena;
  readonly pridal: IdClena;
  readonly recept?: Id;
  readonly priloha?: IdPrilohy;
  readonly z_receptov?: ZReceptov;
}

/** Koľko z množstva pridali recepty. Jednotka je vlastná, nie jednotka veci. */
export interface ZReceptov {
  readonly jednotka: Jednotka;
  /** Id receptu → koľko. */
  readonly kolko: Readonly<Record<Id, Mnozstvo>>;
}

export type NovaPolozka = Pick<Polozka, 'nazov'> &
  Partial<Pick<Polozka, 'mnozstvo' | 'jednotka' | 'poznamka' | 'kategoria' | 'recept' | 'priloha' | 'z_receptov'>>;

export type ZmenaPolozky = {
  readonly [K in 'nazov' | 'mnozstvo' | 'jednotka' | 'poznamka' | 'kategoria' | 'priloha' | 'z_receptov']?: Polozka[K] | null;
};

export interface Kategoria extends Zaznam {
  readonly nazov: string;
  readonly ikona?: string;
  readonly poradie: string;
}

export interface Obchod extends Zaznam {
  readonly nazov: string;
  readonly retazec?: string;
  readonly mesto?: string;
  readonly poradie_kategorii: readonly Id[];
}

export interface PamatPolozky {
  readonly kategoria?: Id;
  readonly mnozstvo?: Mnozstvo;
  readonly jednotka?: Jednotka;
}

export interface Zoznamy {
  readonly hlavicky: PridelitelnaKolekcia<Zoznam>;
  /**
   * Predvolený nákupný zoznam priestoru. Zakladá ho jadro samo (dokument s odvodeným Id,
   * prázdny `nazov` = preložené „Nákup“), modul ho nikdy nezakladá. Ktorý zoznam je predvolený
   * pre rýchle zachytenie, určuje nastavenie účtu `predvoleny_zoznam`; ak chýba, je to tento.
   */
  readonly predvoleny: Sledovane<Id>;
  /** Položky v uloženom (ručnom) poradí; triedenie podľa kategórie robí modul. */
  polozky(zoznam: Id): Sledovane<readonly Polozka[]>;
  /** `zdroj` je voľný text pre značku pôvodu (napr. "recept", "zachytenie"). */
  pridajPolozky(zoznam: Id, polozky: readonly NovaPolozka[], zdroj?: string): Promise<Vratitelne>;
  upravPolozku(zoznam: Id, polozka: Id, zmena: ZmenaPolozky): Promise<void>;
  /**
   * Recepty pošlú na vec, koľko z nej potrebujú. Čo tie isté recepty poslali minule, sa nahradí; čo pridal človek a iné
   * recepty, ostane. Odoslania z dvoch zariadení bez spojenia sa sčítajú. `jednotka` platí, keď vec množstvo nemala.
   */
  prispejNaPolozku(zoznam: Id, polozka: Id, z: ZReceptov, jednotka?: Jednotka): Promise<Vratitelne>;
  /**
   * Z rovnakých vecí, ktoré vznikli súbežne, ostane jedna: `polozka` dostane, čo poslali recepty a pridali ľudia pri
   * ostatných, a tie zmiznú. Ktorá ostane, musí na každom zariadení vyjsť rovnako.
   */
  spojPolozky(zoznam: Id, polozka: Id, ostatne: readonly Id[]): Promise<void>;
  odskrtni(zoznam: Id, polozka: Id, odskrtnute: boolean): Promise<void>;
  /**
   * Človek so zoznamom práve chodí po obchode. Kým sa naň nikto iný nepozerá, odškrtnutia sa zbierajú do
   * spoločných dávok. Vrátená funkcia režim ukončí a všetko odošle.
   */
  vObchode(zoznam: Id): Zrus;
  /** `beriem = false` zruší. */
  beriem(zoznam: Id, polozka: Id, beriem: boolean): Promise<void>;
  /** Presunie položku pred `pred`; bez `pred` na koniec. */
  presunPolozku(zoznam: Id, polozka: Id, pred?: Id): Promise<void>;
  zmazPolozku(zoznam: Id, polozka: Id): Promise<Vratitelne>;
  zmazOdskrtnute(zoznam: Id): Promise<Vratitelne>;
  readonly kategorie: Kolekcia<Kategoria>;
  readonly obchody: Kolekcia<Obchod>;
  /** Ručné preradenia (kľúč = normalizovaný názov). */
  readonly pamat: Sledovane<ReadonlyMap<string, PamatPolozky>>;
  zapamataj(normalizovanyNazov: string, pamat: PamatPolozky): Promise<void>;
}

// ───────────────────────── M7 Pripomienky a Strážca termínov ─────────────────────────

export type StavPripomienky = 'aktivna' | 'odlozena' | 'hotova' | 'zrusena';
export type DruhCiela = 'poznamka' | 'zoznam' | 'osoba' | 'napad' | 'termin' | 'recept';

export interface Pripomienka extends Zaznam, Pridelenie {
  readonly nazov: string;
  /** Pri opakovaní prvý nevybavený výskyt; `hotovo()` ho posunie. Bez `cas` je celodenná a ozve sa ráno o 8:00. */
  readonly termin: MiestnyTermin;
  /** Odpis toho, že `termin` nemá `cas`; dopĺňa ho jadro. */
  readonly cely_den?: boolean;
  /** Skladá a číta sa cez `pravidloNaText` a `opisOpakovania`; iný text `pridaj` a `uprav` odmietnu (`neplatne`). */
  readonly opakovanie?: Opakovanie;
  /** Minúty pred termínom, koľkokrát sa má ozvať; `[1440, 0]` = deň vopred a v čase termínu. Prázdne je to isté ako `[0]`. */
  readonly predstihy: readonly number[];
  /** `bezne`: kým ju niekto nevybaví alebo na ňu na tomto zariadení nezareaguje, ozve sa znova o 15 minút a o hodinu. */
  readonly stupnovanie: 'vypnute' | 'bezne';
  /** Počíta ho jadro tak, aby po súbežných zmenách platilo jedno: hotová má prednosť pred odloženou. */
  readonly stav: StavPripomienky;
  /** Len pri stave `odlozena`; nastavuje ho `odloz()`. */
  readonly odlozene_do?: Cas;
  /** Na čo pripomienka odkazuje; mení sa vždy celé. */
  readonly ciel?: { readonly druh: DruhCiela; readonly id: Id };
  /** Zapisuje ho jadro. */
  readonly zmena_datumu?: ZmenaDatumu;
}

export type KategoriaTerminu =
  | 'lekar' | 'zubar' | 'veterinar' | 'zaruka' | 'licencia'
  | 'poistka' | 'stk' | 'ek' | 'doklad' | 'ine';

export interface Vybavenie {
  readonly kedy: Cas;
  readonly kto: IdClena;
}

export interface Termin extends Zaznam, Pridelenie {
  readonly kategoria: KategoriaTerminu;
  readonly nazov: string;
  readonly do: Datum;
  readonly miesto?: string;
  readonly vziat?: string;
  readonly preco?: string;
  readonly opakovat_po_mesiacoch?: number;
  readonly poznamka_id?: Id;
  /** Od najstaršieho. */
  readonly vybavenia: readonly Vybavenie[];
  /** Zapisuje ho jadro. */
  readonly zmena_datumu?: ZmenaDatumu;
}

/** Koľko dní pred termínom sa Strážca ozve prvý raz; potom od troch dní pred ním denne a týždeň po ňom. */
export const PREDSTIH_TERMINU: Readonly<Record<KategoriaTerminu, number>> = {
  lekar: 30, zubar: 30, veterinar: 14, zaruka: 30, licencia: 14,
  // Poistku treba vypovedať najneskôr šesť týždňov vopred, vybavenie dokladov trvá aj mesiac.
  poistka: 60, stk: 30, ek: 30, doklad: 60, ine: 14,
};

export interface Pripomienky extends KolekciaUloh<Pripomienka> {
  /**
   * Do chvíle `dokedy` sa pripomienka neozve a potom raz áno; `undefined` odloženie zruší. Odložiť sa dá len na neskôr
   * než teraz a než prvé upozornenie na termín, inak `neplatne` (vtedy treba zmeniť termín).
   */
  odloz(id: Id, dokedy: Cas | undefined): Promise<Vratitelne>;
}

// Opakovanie. Funkcie vyváža `@poznamkovnik/jadro`: pravidloNaText, pravidloZTextu, opisOpakovania, dalsiVyskyt,
// casTerminu, terminZCasu, oKolkoDni, pasmoZariadenia, koniecTichychHodin, planUpozorneni, doKalendara.

/** Pravidlo opakovania rozložené na časti; vetu z neho skladá obrazovka. */
export interface PravidloOpakovania {
  readonly kazde: 'den' | 'tyzden' | 'mesiac' | 'rok';
  /** 2 = každý druhý; 1–999. */
  readonly interval: number;
  /** Len `tyzden`: dni 1 = pondelok … 7 = nedeľa. */
  readonly dni?: readonly number[];
  /** Len `mesiac` a `rok`: 1–31, -1 = posledný deň. Mesiac, ktorý taký deň nemá, sa vynechá. */
  readonly dniMesiaca?: readonly number[];
  /** Len `mesiac` a `rok`, namiesto `dniMesiaca`: `{ kolky: 1, den: 1 }` = prvý pondelok, `kolky: -1` = posledný. */
  readonly poradia?: readonly { readonly kolky: number; readonly den: number }[];
  /** Len `rok`: 1–12. Pri `poradia` musí byť uvedený. */
  readonly mesiace?: readonly number[];
  /** `do` je posledný deň vrátane; `pocet` ráta aj samotný termín. */
  readonly koniec?: { readonly do: Datum; readonly cas?: Cas } | { readonly pocet: number };
}

// Upozornenia (0009 A).

export type PolozkaUpozornenia =
  | {
      readonly co: 'pripomienka' | 'termin';
      readonly zaznam: Pripomienka | Termin;
      /** Výskyt, na ktorý sa upozorňuje; pri opakovanej veci môže byť neskorší než `zaznam.termin`. */
      readonly vyskyt: MiestnyTermin;
    }
  /** Dôležitý deň (M8). */
  | { readonly co: 'den'; readonly zaznam: DenRoka; readonly vyskyt: MiestnyTermin }
  /** Pravidelná platba (M14); `vyskyt` je deň splatnosti. */
  | { readonly co: 'platba'; readonly zaznam: PravidelnaPlatba; readonly vyskyt: MiestnyTermin }
  /** Limit kategórie (M14); `vyskyt` je začiatok mesiaca rozpočtu. Len v otvorenej aplikácii. */
  | { readonly co: 'limit'; readonly zaznam: LimitRozpoctu; readonly vyskyt: MiestnyTermin }
  /** Nápad (M9), ku ktorému sa človek chcel vrátiť. */
  | { readonly co: 'napad'; readonly zaznam: PripomenutieNapadu; readonly vyskyt: MiestnyTermin };

export interface Upozornenie {
  /** Ten istý, kým sa upozornenie nezmení; hodí sa ako Id systémového upozornenia. */
  readonly kluc: string;
  readonly kedy: Cas;
  /** `po_tichu`: viac vecí, ktoré vyšli do tichých hodín. `zmeskane`: čo malo zaznieť, kým zariadenie spalo. */
  readonly druh: 'pripomienka' | 'termin' | 'den' | 'platba' | 'limit' | 'napad' | 'po_tichu' | 'zmeskane';
  /** 1 bežné, 2 výraznejšie, 3 naliehavé (dnes, po termíne, posledný pokus). */
  readonly uroven: 1 | 2 | 3;
  /** Aspoň jedna; v súhrne každý záznam raz. */
  readonly polozky: readonly PolozkaUpozornenia[];
  /** Čo sa ohlási cez `Upozornenia.zaznelo`, keď sa upozornenie ukáže. */
  readonly kluce: readonly string[];
}

export interface ZaznamyPlanu {
  readonly pripomienky: readonly Pripomienka[];
  readonly terminy: readonly Termin[];
  /** Narodeniny, meniny a výročia (`dniRoka`). */
  readonly dni?: readonly DenRoka[];
  readonly platby?: readonly PravidelnaPlatba[];
  /** Limity, na ktoré sa má upozorniť hneď. Do zavretej aplikácie nejdú, preto ich plán pri `lenBuduce` vynechá. */
  readonly limity?: readonly LimitRozpoctu[];
  readonly napady?: readonly PripomenutieNapadu[];
}

export interface Zaznelo {
  readonly kedy: Cas;
  /** Kedy človek na tomto zariadení zareagoval (otvoril alebo zavrel upozornenie). */
  readonly odozva?: Cas;
}

export interface NastaveniaPlanu {
  readonly ja: IdClena;
  /** Predvolene pásmo zariadenia. */
  readonly pasmo?: string;
  readonly tiche_hodiny: readonly TichyInterval[];
  /** Čo už na tomto zariadení zaznelo; druhý raz sa neukáže. */
  readonly zaznelo: ReadonlyMap<string, Zaznelo>;
  /** Koľko ms dopredu; predvolene 14 dní. */
  readonly dopredu?: number;
  /** Bez „Zmeškaných“: doručiť do zavretej aplikácie sa dá len to, čo ešte len bude. */
  readonly lenBuduce?: boolean;
}

/** Upozornenia tohto zariadenia zo všetkých priestorov. Stav „zaznelo“ sa nesynchronizuje (0001 §6). */
export interface Upozornenia {
  /**
   * Plán na 14 dní, od najbližšieho. Prepočíta sa po každej zmene záznamov a nastavení. Obal si nastaví časovač na
   * prvé `kedy`; keď uplynie, upozornenie ukáže a zavolá `zaznelo`. Vypnutý modul (`pripomienky`, `dni`,
   * `rozpocet`) v ňom nič nemá.
   */
  readonly plan: Sledovane<readonly Upozornenie[]>;
  /** Prepočíta plán k tejto chvíli. Volá sa pri návrate do popredia; z toho, čo medzitým prešlo, bude súhrn „Zmeškané“. */
  prepocitaj(): void;
  /** Upozornenie sa ukázalo (`Upozornenie.kluce`); na tomto zariadení už nepríde. */
  zaznelo(kluce: readonly string[]): Promise<void>;
  /** Človek upozornenie otvoril alebo zavrel; výraznejšie opakovanie už netreba. */
  odozva(kluce: readonly string[]): Promise<void>;
  /** Upozornenia do zavretej aplikácie. */
  readonly dorucovanie: Dorucovanie;
}

// Upozornenia do zavretej aplikácie (0009 B).

/** Prečo upozornenie príde len v otvorenej aplikácii. */
export type DovodNedorucenia =
  /** Dá sa zapnúť ťuknutím (`Dorucovanie.zapni`). */
  | 'nezapnute'
  /** Povolenie človek v prehliadači odmietol; vrátiť sa dá len v jeho nastaveniach. */
  | 'odmietnute'
  /** iPhone a iPad: najprv treba aplikáciu pridať na plochu. */
  | 'plocha'
  /** Prehliadač alebo jeho služba to nevie. */
  | 'nevie'
  /** Spoločné zariadenie rodiny nepatrí nikomu. */
  | 'spolocne'
  /** Server upozornenia nedoručuje, alebo to ešte nevieme. */
  | 'server'
  /** Účet už má upozornenia zapnuté na piatich zariadeniach. */
  | 'vela_zariadeni'
  /** Služba prehliadača upozornenia opakovane odmietla. */
  | 'sluzba'
  /** Android a Windows: upozornenia aplikácie sú v systéme vypnuté; zapnúť sa dajú len v jeho nastaveniach. */
  | 'telefon_odmietnute'
  /** Android: telefón má aplikácii zakázanú prácu na pozadí a budíky jej nespustí. */
  | 'telefon_obmedzene';

/** Ako je na tom toto zariadenie. */
export type StavDorucovania = { readonly stav: 'zapnute' } | { readonly stav: 'vypnute'; readonly preco: DovodNedorucenia };

/** Čo sa stane s najbližším upozornením na jednu vec, keď človek aplikáciu zavrie. Nikdy nesľubuje, čo server nepotvrdil. */
export type Dorucenie =
  /** Server ho má. Zavretie aplikácie ani vypnutie telefónu mu nevadí. */
  | { readonly stav: 'pride' }
  /**
   * Android: budík je v tomto telefóne. Internet netreba, ale niektoré telefóny ho kvôli batérii zrušia. `presne`: na minútu.
   * Windows: zazvoní, kým aplikácia beží, aj so zavretým oknom.
   */
  | { readonly stav: 'v_telefone'; readonly presne: boolean }
  /** Na server ešte neprišlo: „Nechaj aplikáciu chvíľu otvorenú.“ */
  | { readonly stav: 'posiela_sa' }
  /** Je ďalej, než zoznam na serveri siaha; príde, keď sa dovtedy niektoré moje zariadenie otvorí. */
  | { readonly stav: 'neskor' }
  /** `vela`: na ten deň je upozornení viac, než sa dá doručiť. `dnes_dost`: dnes sa už zoznam na serveri zmeniť nedá. */
  | { readonly stav: 'len_otvorena'; readonly preco: DovodNedorucenia | 'vela' | 'dnes_dost' };

export interface TextUpozornenia {
  readonly nadpis: string;
  readonly text: string;
}
/** Slová upozornení v jednom jazyku. Dni počíta k `Upozornenie.kedy`, lebo vtedy ich človek číta. */
export interface TextyUpozorneni {
  /** `skryty`: človek nechce, aby bolo na zamknutej obrazovke vidieť, o čo ide. */
  upozornenie(u: Upozornenie, kde: { readonly pasmo: string; readonly skryty: boolean }): TextUpozornenia;
  /** „Otvor Poznámkovník, aby pripomienky chodili ďalej.“ */
  readonly vyzva: TextUpozornenia;
  /** V spoločnom nákupe pribudlo niečo nové; čo, to upozornenie nevie. */
  nakup(skryty: boolean): TextUpozornenia;
  /** Niekto z rodiny mi pridelil pripomienku; ktorú a kto, to upozornenie nevie. */
  pridelene(skryty: boolean): TextUpozornenia;
  /** Pred nadpis upozornenia, ktoré prišlo neskoro. */
  readonly zmeskane: string;
  /** Slová, ktoré telefón s Androidom ukáže bez aplikácie. Skloňovať podľa počtu nevie. */
  readonly telefon: {
    /** Ako sa volá druh upozornení v nastaveniach telefónu. */
    readonly kanal: string;
    /** „Odložiť o hodinu“ */
    readonly odlozit: string;
    /** Nadpis súhrnu; pod ním sú názvy, pri skrytom texte `zmeskaneText`. */
    readonly zmeskaneNadpis: string;
    readonly zmeskaneText: string;
  };
}

/** Jedno upozornenie, ktoré ukáže telefón sám. */
export interface BudikTelefonu {
  readonly kluc: string;
  readonly kedy: Cas;
  readonly nadpis: string;
  readonly text: string;
  /** Čo otvorí ťuknutie: Id pripomienky alebo termínu, celá cesta pri dôležitom dni (`dni/<Id>`) a platbe; prázdne otvorí zoznam. */
  readonly zaznam: string;
  readonly kluce: readonly string[];
  /** Neskoršie opakovania, ktoré telefón po odozve na toto zruší sám. */
  readonly rusi: readonly string[];
  readonly odlozit: boolean;
  /** Bez zvuku a vibrovania (pamätný deň). */
  readonly ticho?: true;
}
export interface PlanTelefonu {
  /** Chce tu človek pripomienky? Keď nie, plán je prázdny a telefón sa kvôli nemu na pozadí nebudí. */
  readonly zapnute: boolean;
  readonly budiky: readonly BudikTelefonu[];
  /** Zmeškané po zapnutí telefónu v tichých hodinách počká na ich koniec. */
  readonly ticho: readonly { readonly od: Cas; readonly do: Cas }[];
  readonly slova: TextyUpozorneni['telefon'] & { readonly zmeskane: string };
}
/** Čo sa v telefóne stalo bez jadra. */
export interface UdalostTelefonu {
  readonly cislo: number;
  readonly druh: 'zaznelo' | 'odozva' | 'odlozene';
  readonly kedy: Cas;
  readonly kluce: readonly string[];
  /** Len pri `odlozene`. */
  readonly zaznam: Id;
  readonly dokedy: Cas;
}
export interface StavTelefonu {
  /** `mozno`: na povolenie sa treba opýtať, a to len ťuknutím. */
  readonly povolenie: 'povolene' | 'mozno' | 'odmietnute';
  readonly presne: boolean;
  readonly obmedzene: boolean;
}
/**
 * Budíky v telefóne s Androidom: plán je uložený v ňom, zašifrovaný, a zvoní bez internetu aj bez bežiacej aplikácie.
 * To isté rozhranie má Windows, kde plán drží bežiaca aplikácia v pamäti (docs/rozhodnutia/0015).
 */
export interface BudikyTelefonu {
  stav(): Promise<StavTelefonu>;
  /** Ukáže otázku systému. */
  opytajSa(): Promise<unknown>;
  /**
   * Nahradí celý plán naraz. `potvrdene` je číslo poslednej udalosti, ktorú už jadro zapísalo; čo sa stalo po nej, si
   * telefón v novom pláne zohľadní sám. `zhasni` sú ukázané upozornenia, ktoré už neplatia.
   */
  naplanuj(plan: PlanTelefonu, potvrdene: number, zhasni: readonly string[]): Promise<void>;
  /** Nepotvrdené udalosti od najstaršej a kľúče upozornení, ktoré v telefóne visia. */
  zaznelo(): Promise<{ readonly udalosti: readonly UdalostTelefonu[]; readonly ukazane: readonly string[] }>;
  zmaz(): Promise<void>;
  /**
   * Windows: má zmeškané ohlásiť systém? Áno, keď je okno zavreté a pruh v aplikácii nikto nevidí. Android si zmeškané
   * stráži sám z uloženého plánu, preto mu chýba.
   */
  zmeskane?(): boolean;
}

/** Odber Web Push z prehliadača. */
export interface OdberPrehliadaca {
  readonly adresa: string;
  readonly p256dh: Uint8Array;
  readonly auth: Uint8Array;
}
/** Web Push tohto prehliadača; nič z toho nepoužíva jadro bez súhlasu človeka. */
export interface PushPrehliadaca {
  /** `mozno`: na povolenie sa treba opýtať, a to len ťuknutím. */
  povolenie(): 'povolene' | 'mozno' | 'odmietnute' | 'plocha' | 'nevie';
  /** Ukáže otázku prehliadača. */
  opytajSa(): Promise<void>;
  odber(): Promise<OdberPrehliadaca | undefined>;
  /** Nový odber s verejným kľúčom `kluc`; starý sa zruší. */
  prihlas(kluc: Uint8Array): Promise<OdberPrehliadaca>;
  zrus(): Promise<void>;
}

/** Čo jadro o upozorneniach nevie samo. */
export interface ObalUpozorneni {
  /** Texty v jazyku zariadenia, ktorému sa upozornenie chystá; nemusí to byť jazyk tohto. */
  texty(jazyk: string): Promise<TextyUpozorneni>;
  jazyk(): string;
  /** Chýba tam, kde Web Push nie je (Android a Windows ako aplikácia). */
  readonly push?: PushPrehliadaca & {
    /** Adresa aplikácie, napr. „https://app.example“; otvorí ju ťuknutie na upozornenie. */
    readonly povod: string;
  };
}

/** Čo ukázal pomocný skript, kým bola aplikácia zavretá. */
export interface UkazaneUpozornenie {
  readonly kluc: string;
  readonly kedy: Cas;
  /** Človek ho otvoril alebo zavrel. */
  readonly odozva: boolean;
}

export interface Dorucovanie {
  readonly stav: Sledovane<StavDorucovania>;
  /** Čo platí pre jednu pripomienku alebo termín; `undefined` = na túto vec toto zariadenie neupozorní. */
  pre(id: Id): Sledovane<Dorucenie | undefined>;
  /** Volá sa raz po otvorení jadra. Bez neho jadro nič nedoručuje. */
  pripoj(obal: ObalUpozorneni): void;
  /** Len z ťuknutia človeka: prehliadač sa inak na povolenie neopýta. */
  zapni(): Promise<StavDorucovania>;
  vypni(): Promise<void>;
  /** Ohlási, čo na tomto zariadení ukázal pomocný skript (telefónu sa jadro opýta samo); v otvorenej aplikácii už nezaznie. */
  ukazane(co: readonly UkazaneUpozornenie[]): Promise<void>;
}

// Zvonček nákupu (0019).

/** Veci, ktoré do jedného zoznamu pridali ostatní a človek ich na tomto zariadení ešte nevidel. */
export interface NoveVNakupe {
  readonly zoznam: Id;
  readonly priestor: IdPriestoru;
  readonly polozky: readonly Polozka[];
}
/** Má toto zariadenie zazvoniť, keď niekto pridá do nákupu? `opakovane`: každú polhodinu, kým sa človek nepozrie. */
export type VolbaNakupu = 'nie' | 'raz' | 'opakovane';
/** Kľúč, pod ktorým je `VolbaNakupu` v nastaveniach zariadenia; predvolene `raz`. */
export const NASTAVENIE_NAKUPU = 'nakup-zvoni';

export interface ZvoncekNakupu {
  readonly nove: Sledovane<readonly NoveVNakupe[]>;
  /** Človek má zoznam na očiach: nové veci v ňom už nie sú nové a na žiadnom jeho zariadení kvôli nim nezazvoní. */
  videne(zoznam: Id): Promise<void>;
  /** Človek sa o nových veciach dozvedel inak (oznam v aplikácii); nové ostávajú, len už nezazvonia. */
  zbadane(): void;
}

// Zvonček pridelenej pripomienky (0022).

/** Kľúč v nastaveniach zariadenia: má sa ozvať, keď mi niekto pridelí pripomienku? `nie` alebo predvolené `raz`. */
export const NASTAVENIE_PRIDELENYCH = 'pridelene-zvoni';

export interface ZvoncekPridelenych {
  /** Človek o tom, čo mu niekto pridelil, už vie; na žiadnom jeho zariadení kvôli tomu nezazvoní. */
  zbadane(): void;
}

export interface MoznostiKalendara {
  readonly teraz: Cas;
  /** Predvolene pásmo zariadenia. */
  readonly pasmo?: string;
  /** Meno kalendára, keď sa vyváža viac vecí. */
  readonly nazov?: string;
  /** Text pod udalosťou; predvolene pri termíne `preco` a `vziat`, pri pripomienke nič. */
  readonly popis?: (zaznam: Pripomienka | Termin) => string;
}

// ───────────────────────── M8 Dôležité dni a darčeky ─────────────────────────

export interface Osoba extends Zaznam {
  readonly meno: string;
  readonly priezvisko?: string;
  readonly vztah?: string;
  readonly narodeniny?: DenVRoku;
  readonly rok_narodenia?: number;
  /** Kalendár, z ktorého sú `meniny`; chýba = meniny sa podľa kalendára nesledujú. */
  readonly krajina_menin?: 'SK' | 'CZ';
  /**
   * Deň menín z kalendára `krajina_menin`. Ukladá sa, nepočíta sa v každom zariadení zvlášť: kalendár má obrazovka, plán
   * upozornení jadro, a všetky zariadenia musia prísť na to isté.
   */
  readonly meniny?: DenVRoku;
  /** Vlastný deň menín; má prednosť pred `meniny`. */
  readonly meniny_rucne?: readonly DenVRoku[];
  /** Koľko dní pred narodeninami upozorniť; prázdne = vôbec, chýba = `NastaveniaUctu.kroky_narodenin`. */
  readonly kroky_dni?: readonly number[];
  /** To isté pre meniny a `NastaveniaUctu.kroky_menin`. */
  readonly kroky_menin?: readonly number[];
  readonly velkosti?: string;
  readonly poznamky?: string;
  /** Človek už nežije: jeho deň sa pripomína ticho, meniny a darčeky nie. */
  readonly pamiatka?: boolean;
  readonly farba?: number;
}

export interface Prilezitost extends Zaznam {
  readonly osoba?: Id;
  readonly druh: 'vyrocie' | 'pamiatka' | 'vlastna';
  readonly den: DenVRoku;
  readonly rok?: number;
  readonly nazov: string;
  /** Chýba = pri `pamiatka` len v ten deň, inak `NastaveniaUctu.kroky_narodenin`. */
  readonly kroky_dni?: readonly number[];
  readonly ticho?: boolean;
}

export type StavDarceka = 'napad' | 'kupene' | 'zabalene' | 'odovzdane';
export const STAVY_DARCEKA: readonly StavDarceka[] = ['napad', 'kupene', 'zabalene', 'odovzdane'];

export interface Darcek extends Zaznam {
  readonly osoba: Id;
  readonly prilezitost?: Id;
  /** Plán, do ktorého darček patrí; bez neho je k narodeninám alebo len tak. */
  readonly plan?: Id;
  readonly nazov: string;
  readonly odkaz?: string;
  /** Cena a mena sú v dátach jedna hodnota; mení sa vždy oboje. */
  readonly cena?: Suma;
  readonly mena?: Mena;
  readonly stav: StavDarceka;
  /** Kedy ho človek dostal alebo dostane. */
  readonly rok?: number;
  readonly poznamka?: string;
}

export interface PlanDarcekov extends Zaznam {
  readonly sezona: string;
  readonly rozpocet?: Suma;
  readonly mena?: Mena;
  /** Id osoby → stav. Zapisuje sa `bez`: ako je na tom človek naozaj, hovoria jeho darčeky (`prehladPlanu`). */
  readonly osoby: Readonly<Record<Id, StavDarceka | 'bez'>>;
}

export interface KolekciaPlanov extends Kolekcia<PlanDarcekov> {
  /** Pridá a odoberie (`null`) ľudí; ostatných nechá tak. Cez `uprav` sa `osoby` meniť nedajú. */
  zmenOsoby(id: Id, zmena: Readonly<Record<Id, StavDarceka | 'bez' | null>>): Promise<void>;
}

/** Len v súkromnom priestore; v rodine prístup skončí kódom `este_nie_je`. */
export interface Ludia {
  readonly osoby: Kolekcia<Osoba>;
  readonly prilezitosti: Kolekcia<Prilezitost>;
  readonly darceky: Kolekcia<Darcek>;
  readonly plany: KolekciaPlanov;
}

// Funkcie nad nimi vyváža `@poznamkovnik/jadro`: dniRoka, najblizsieDni, datumVRoku, menoOsoby, najdiMeniny,
// podobnyDarcek, prehladPlanu, minulyPlan.

export type DruhDna = 'narodeniny' | 'meniny' | 'vyrocie' | 'pamiatka' | 'vlastna';

/** Deň, ktorý sa pripomína každý rok. Počíta sa z osôb a príležitostí, nikde sa neukladá. */
export interface DenRoka {
  /** `<Id osoby>:narodeniny`, `<Id osoby>:meniny` alebo Id príležitosti. */
  readonly id: string;
  readonly druh: DruhDna;
  /** Meno človeka alebo názov príležitosti; dvaja rovnakého mena sa líšia priezviskom alebo vzťahom. */
  readonly nazov: string;
  readonly osoba?: Id;
  readonly den: DenVRoku;
  readonly rok?: number;
  /** Koľko dní vopred upozorniť, od najväčšieho. */
  readonly kroky: readonly number[];
  /** Pamätný deň: bez zvuku, bez gratulácie a bez veku. */
  readonly ticho: boolean;
  /** Človek už má darček, ktorý čaká na odovzdanie; netreba pripomínať, aby sa vybral. */
  readonly maDarcek: boolean;
  readonly vytvorene: Cas;
}

/** Jeden konkrétny výskyt dňa. */
export interface VyskytDna {
  readonly den: DenRoka;
  readonly datum: Datum;
  /** O koľko dní od začiatku výberu. */
  readonly o: number;
  /** Koľko rokov to v ten deň bude; chýba bez roku a pri tichom dni. */
  readonly rokov?: number;
  readonly jubileum: boolean;
}

/** Mená podľa dňa, „Nadežda, Naďa“; kľúče, ktoré nie sú `MM-DD`, sa preskočia. */
export type KalendarMenin = Readonly<Record<string, string>>;
/** Meno z kalendára → jeho zdrobneniny, „Katka, Kaťa“. */
export type Zdrobneniny = Readonly<Record<string, string>>;

export interface PrehladPlanu {
  readonly ludia: readonly { readonly osoba: Osoba; readonly darceky: readonly Darcek[]; /** Má už niečo kúpené? */ readonly ma: boolean }[];
  /** Súčty podľa mien, v ktorých sa nakupovalo; `napady` ešte kúpené nie sú. */
  readonly kupene: readonly { readonly suma: Suma; readonly mena: Mena }[];
  readonly napady: readonly { readonly suma: Suma; readonly mena: Mena }[];
  /** Koľko ostáva z rozpočtu, záporné pri prekročení; počíta sa len z cien v mene rozpočtu. */
  readonly ostava?: Suma;
  /** Kto bol v pláne minulého roka a v tomto nie je. */
  readonly chybaju: readonly Osoba[];
}

// ───────────────────────── M9 Nápady ─────────────────────────

/** Zahodený nápad je v koši (`zmazane`), preto vlastný stav nemá. */
export type StavNapadu = 'novy' | 'rozpracovany' | 'hotovy';
export const STAVY_NAPADU: readonly StavNapadu[] = ['novy', 'rozpracovany', 'hotovy'];

export interface Napad extends Zaznam {
  /** Najviac 5 000 znakov; názov nápad nemá. */
  readonly text: string;
  readonly stav: StavNapadu;
  /** Kedy sa má ozvať; do plánu upozornení sa berie odtiaľto, pripomienka z neho nevzniká. */
  readonly pripomenut?: Cas;
  /** Kedy ho človek pri týždennom prezretí ponechal. */
  readonly prezrety?: Cas;
  /** Poznámka, ktorá z neho vznikla. */
  readonly poznamka_id?: Id;
}

/** Nápad, na ktorý sa má upozorniť. Počíta sa z nápadov, nikde sa neukladá. */
export interface PripomenutieNapadu {
  readonly id: Id;
  /** Prvý riadok textu. */
  readonly nazov: string;
  readonly kedy: Cas;
}

// Funkcie nad nimi vyváža `@poznamkovnik/jadro`: naPrezretie, posledneTyzdenne, spomienka, zapisSpomienku, podobneNapady, nazovNapadu.

// ───────────────────────── M16 Nástenka ─────────────────────────

/** Nástenka, ktorá je v každom priestore vždy: v súkromnom „Moja“, v rodine „Spoločná“. */
export const HLAVNA_NASTENKA = 'hlavna';

export interface Nastenka extends Zaznam {
  /** Prázdny pri hlavnej, kým ju človek nepremenuje. */
  readonly nazov: string;
  readonly symbol?: string;
  readonly farba?: number;
  readonly poradie: string;
}

/**
 * `vec` je pripnutá vec z aplikácie: kartička na ňu len ukazuje, nič z nej neopisuje. `pochvala` je pre jedného člena rodiny;
 * verzia, ktorá ju nepozná, ju ukáže ako oznam, preto má vždy aj `nazov` a `symbol`. To isté platí o `vyzva`: úlohy na pár dní,
 * za každú nálepka. `cast` je obrazovka aplikácie (Recepty, šach, uzly): kartička nesie len jej adresu, žiadny obsah.
 */
export type DruhKarticky = 'odkaz' | 'kod' | 'oznam' | 'vec' | 'pochvala' | 'vyzva' | 'cast';
export const DRUHY_KARTICIEK: readonly DruhKarticky[] = ['odkaz', 'kod', 'oznam', 'vec', 'pochvala', 'vyzva', 'cast'];
/** `vyzva` pri vlastnej výzve: jej úlohy sú riadky v `text` a Id úlohy je číslo riadku od 1. */
export const VLASTNA_VYZVA = 'vlastna';
/** Člen → miesto na cestičke (Id úlohy, ktorá tam bola na začiatku) → Id nálepky alebo inej úlohy. */
export type PriebehVyzvy = Readonly<Record<IdClena, Readonly<Record<Id, string>>>>;
export type DruhPripnutej = 'zoznam' | 'poznamka' | 'pripomienka' | 'termin' | 'osoba' | 'recept' | 'jedalnicek';
export const DRUHY_PRIPNUTYCH: readonly DruhPripnutej[] = ['zoznam', 'poznamka', 'pripomienka', 'termin', 'osoba', 'recept', 'jedalnicek'];
/** `vec_id` pripnutého jedálnička. Priestor má práve jeden a vlastné Id nemá (0025). */
export const PRIPNUTY_JEDALNICEK = 'jedalnicek';
export type TypKodu = 'qr' | 'code128' | 'ean13' | 'ean8';
export const TYPY_KODOV: readonly TypKodu[] = ['qr', 'code128', 'ean13', 'ean8'];

export interface Karticka extends Zaznam {
  readonly nastenka: Id;
  readonly druh: DruhKarticky;
  /** Pri pripnutej veci smie byť prázdny: ukáže sa jej vlastný. */
  readonly nazov: string;
  /** Text oznamu, obsah kódu alebo úlohy vlastnej výzvy po riadkoch. */
  readonly text?: string;
  /** Len pri `odkaz`. */
  readonly adresa?: string;
  /** Len pri `kod`. */
  readonly typ_kodu?: TypKodu;
  readonly vec_druh?: DruhPripnutej;
  /** Pri `osoba` Id človeka alebo príležitosti, pri `jedalnicek` vždy `PRIPNUTY_JEDALNICEK`. */
  readonly vec_id?: Id;
  /** `rodina`: kartička na mojej nástenke ukazuje na vec v rodine. Inak je vec v tom istom priestore ako kartička. */
  readonly vec_kde?: 'rodina';
  /** Len pri `vec_druh: poznamka`: fotka z tej poznámky, ktorú kartička ukáže namiesto textu. Bez neho sa fotka neukáže. */
  readonly fotka?: IdPrilohy;
  /** Len pri `pochvala`: koho chváli. Po odchode z rodiny s kópiou ho už nikto nepozná, vtedy ostáva `nazov`. */
  readonly komu?: IdClena;
  /** Len pri `pochvala`: Id obrázka. Môže ho poznať len novšia verzia. */
  readonly pochvala?: string;
  /** Len pri `vyzva`: Id výzvy alebo `VLASTNA_VYZVA`. Môže ho poznať len novšia verzia. */
  readonly vyzva?: string;
  /** Len pri `vyzva`: čo je hotové. Mení sa cez `Nastenky.nalep`, `uprav` ho nemení. */
  readonly nalepky?: PriebehVyzvy;
  /** Len pri `vyzva`: ktorú úlohu si kto vymenil za inú. Mení sa cez `Nastenky.vymenUlohu`. */
  readonly vymenene?: PriebehVyzvy;
  /** Len pri `cast`: adresa obrazovky bez mriežky, napríklad `hry/sach`. Môže ju poznať len novšia verzia. */
  readonly cast?: string;
  readonly symbol?: string;
  readonly farba?: number;
  readonly poradie: string;
  /** Posledný deň, keď sa ukazuje. */
  readonly do?: Datum;
}

export interface Nastenky {
  readonly nastenky: Kolekcia<Nastenka>;
  readonly karticky: Kolekcia<Karticka>;
  /** Moje Id v tomto priestore; pod ním sú moje nálepky. */
  readonly ja: IdClena;
  /** Úloha výzvy je hotová a má nálepku; `null` ju odlepí. Každý člen a každá úloha je samostatný zápis, preto sa súbežné spoja. */
  nalep(karticka: Id, clen: IdClena, miesto: Id, nalepka: string | null): Promise<void>;
  /** Namiesto úlohy na tomto mieste bude iná; `null` vráti pôvodnú. */
  vymenUlohu(karticka: Id, clen: IdClena, miesto: Id, uloha: Id | null): Promise<void>;
}

// ───────────────────────── M17 Záhradka ─────────────────────────

/** Rastlinka na záhone člena; jeho rastlinky majú čísla od 1 a rastie vždy len posledná. */
export interface ZasadenaRastlina {
  readonly clen: IdClena;
  readonly cislo: number;
  /** Id rastliny; môže ho poznať len novšia verzia. */
  readonly druh: string;
  readonly zasadene: Datum;
  /** Obratá je v albume. */
  readonly obrate?: Datum;
}

/** Vyliata kvapka. `kluc` je `<deň>|<odtlačok veci>`: tá istá vec ju dá len raz, nech sa polieva z ktoréhokoľvek zariadenia. */
export interface VyliataKvapka {
  readonly kto: IdClena;
  readonly kluc: string;
  /** Rastlinka, na ktorú sa vyliala. */
  readonly clen: IdClena;
  readonly cislo: number;
}

/** Podiel šírky a hĺbky trávnika, 0 až 1; `y` 0 je pri plote. */
export interface MiestoOzdoby {
  readonly x: number;
  readonly y: number;
}

export interface StavZahrady {
  readonly rastliny: readonly ZasadenaRastlina[];
  /** Kvapky rastliniek, ktoré ešte rastú, a všetky z posledných dní; staršie jadro nečíta. */
  readonly kvapky: readonly VyliataKvapka[];
  readonly ozdoby: Readonly<Record<string, MiestoOzdoby>>;
}

/** V rodine spoločná záhrada, v súkromnom priestore vlastná. Koľko kvapiek kto má a v akom je rastlinka štádiu, počíta modul. */
export interface Zahrada {
  readonly ja: IdClena;
  readonly stav: Sledovane<StavZahrady>;
  /** Na môj záhon. Kým predošlá nie je obratá, `neplatne`. */
  zasad(druh: string): Promise<void>;
  /** Moju rastlinku do albumu. */
  ober(cislo: number): Promise<void>;
  /** `false`: kvapka z tejto veci už vyliata je. */
  vylej(kluc: string, rastlinka: Pick<ZasadenaRastlina, 'clen' | 'cislo'>): Promise<boolean>;
  /** `null` ozdobu odloží. */
  postav(ozdoba: string, miesto: MiestoOzdoby | null): Promise<void>;
  /** Moje rastlinky z inej záhrady (kto záhradku mal, kým bol sám). Čo je tu ďalej, ostáva. Vráti, koľko ich pribudlo. */
  prenesZo(zdroj: Zahrada): Promise<number>;
}

// ───────────────────────── M13 Recepty a jedálniček ─────────────────────────

export type JedloDna = 'ranajky' | 'desiata' | 'obed' | 'olovrant' | 'vecera' | 'ine';

export interface Surovina {
  readonly id: Id;
  readonly nazov: string;
  readonly mnozstvo?: Mnozstvo;
  /** Horný okraj pri „2 – 3 strúčiky“. */
  readonly mnozstvo_do?: Mnozstvo;
  readonly jednotka?: string;
  readonly poznamka?: string;
  /** Id z katalógu surovín; chýba = neznáma surovina. */
  readonly surovina?: Id;
  readonly volitelna?: boolean;
  readonly skupina?: string;
}

export interface KrokReceptu {
  readonly id: Id;
  readonly text: string;
}

/** Vlastný recept. Recepty štartovacej zbierky sú súčasť aplikácie a cez jadro nejdú. */
export interface Recept extends Zaznam {
  readonly nazov: string;
  /**
   * Fotky, od najskôr pridanej; hlavná je posledná (0021). Aplikácia ponúka jednu, dve sú tu, len keď ich naraz pridali
   * dvaja. Pridávajú a odstraňujú sa cez `Prilohy`.
   */
  readonly prilohy: readonly IdPrilohy[];
  readonly porcie: number;
  readonly priprava_min?: number;
  readonly varenie_min?: number;
  readonly narocnost?: 1 | 2 | 3;
  readonly jedla_dna: readonly JedloDna[];
  /** Kategória ako `cast:<kľúč>` (0012); hodnoty, ktoré aplikácia nepozná, nechá tak. */
  readonly stitky: readonly string[];
  readonly zdroj_nazov?: string;
  readonly zdroj_odkaz?: string;
  readonly licencia?: string;
  /** Id receptu zo zbierky, z ktorého vznikla táto kópia. */
  readonly kopia_z?: Id;
  readonly suroviny: readonly Surovina[];
  readonly kroky: readonly KrokReceptu[];
}

/** Surovina a krok bez `id` sú nové; s `id` sa porovnajú s existujúcimi. */
export type NovyRecept = Omit<Recept, PoliaZaznamu | 'prilohy' | 'suroviny' | 'kroky'> & {
  readonly suroviny: readonly (Omit<Surovina, 'id'> & { readonly id?: Id })[];
  readonly kroky: readonly (Omit<KrokReceptu, 'id'> & { readonly id?: Id })[];
};

/** Hodnotenie a história; kľúčom je Id receptu (vlastného aj zo zbierky). */
export interface ZaznamKuchyne {
  readonly recept: Id;
  readonly hodnotenie?: 1 | 2 | 3 | 4 | 5;
  readonly poznamky?: string;
  readonly uvarene: readonly Datum[];
}

export interface JedloVPlane extends Pridelenie {
  readonly datum: Datum;
  readonly jedlo: JedloDna;
  readonly recept?: Id;
  /** Názov receptu, keď ho sem niekto dal: ukáže sa tomu, kto recept nevidí, a keď ho už niet. */
  readonly nazov?: string;
  readonly variant?: 'spolu' | 'zaklad' | 'zvlast';
  /** Pre koho je jedlo; prázdne = pre všetkých. */
  readonly pre: readonly IdClena[];
  /** Jedlo bez receptu („pizza“) alebo poznámka k receptu. Bez receptu aj bez poznámky jedlo nie je. */
  readonly poznamka?: string;
  readonly zamknute?: boolean;
}

export type NoveJedlo = Omit<JedloVPlane, PoliaPridelenia>;

export interface Recepty {
  readonly vlastne: Sledovane<readonly Recept[]>;
  readonly kos: Sledovane<readonly Recept[]>;
  jeden(id: Id): Sledovane<Recept | undefined>;
  vytvor(novy: NovyRecept): Promise<Recept>;
  /**
   * Polia po jednom. `suroviny` a `kroky`, ak sú v zmene, jadro porovná podľa `id`:
   * zmení zmenené, pridá nové (bez `id`), odstráni chýbajúce, presunie presunuté.
   * Nikdy nenahrádza celý zoznam. Posielaj vždy `id` existujúcich prvkov.
   */
  uprav(id: Id, zmena: Partial<NovyRecept>): Promise<void>;
  presun(id: Id, ciel: CielPresunu): Promise<Id>;
  zmaz(id: Id): Promise<Vratitelne>;
  obnov(id: Id): Promise<void>;
  readonly kuchyna: Sledovane<ReadonlyMap<Id, ZaznamKuchyne>>;
  ohodnot(recept: Id, zmena: { readonly hodnotenie?: 1 | 2 | 3 | 4 | 5 | null; readonly poznamky?: string | null }): Promise<void>;
  uvarene(recept: Id, datum: Datum): Promise<Vratitelne>;
  /** Jedlá týždňa, ktorý sa začína pondelkom `pondelok`. */
  tyzden(pondelok: Datum): Sledovane<readonly JedloVPlane[]>;
  /**
   * Nahradí jedlo v danom dni a jedle dňa; `null` ho odstráni. Kto varí, pri nahradení ostáva; po odstránení začína nové
   * jedlo odznova. `datum` a `jedlo` vnútri `hodnota` sa neberú do úvahy.
   */
  nastavJedlo(datum: Datum, jedlo: JedloDna, hodnota: NoveJedlo | null): Promise<Vratitelne>;
  /** „Kto varí“. */
  pridelJedlo(datum: Datum, jedlo: JedloDna, komu: IdClena | undefined): Promise<void>;
  hotovoJedlo(datum: Datum, jedlo: JedloDna, hotovo: boolean): Promise<void>;
}

// Zdravotné obmedzenia (0001 §10). Len okruh `dospeli`.

export type Alergen =
  | 'lepok' | 'korovce' | 'vajcia' | 'ryby' | 'arasidy' | 'soja' | 'mlieko'
  | 'orechy' | 'zeler' | 'horcica' | 'sezam' | 'siricitany' | 'vlci_bob' | 'makkyse';
export type Dieta = 'bezlepkova' | 'bez_laktozy' | 'vegetarianska' | 'veganska';
export type Predvolba = 'menej_sladkeho' | 'menej_soli';

export interface Obmedzenia {
  readonly clen: IdClena;
  readonly alergeny: readonly Alergen[];
  readonly diety: readonly Dieta[];
  readonly predvolby: readonly Predvolba[];
  /** Id surovín z katalógu. */
  readonly zakazane: readonly Id[];
  readonly plati_do?: Datum;
  readonly suhlas: Cas;
  readonly zapisal: IdClena;
}

export interface Zdravie {
  /** `undefined`, kým nemám kľúč okruhu `dospeli` (rola dieťa, zariadenie). */
  readonly obmedzenia: Sledovane<ReadonlyMap<IdClena, Obmedzenia> | undefined>;
  nastav(clen: IdClena, obmedzenia: Omit<Obmedzenia, 'clen' | 'suhlas' | 'zapisal'>): Promise<void>;
  zmazClena(clen: IdClena): Promise<void>;
  /**
   * Zmaže celý dokument aj s históriou na všetkých zariadeniach a na serveri, bez koša.
   * Automatické denné zálohy tento dokument neobsahujú.
   */
  zmazVsetko(): Promise<void>;
}

// ───────────────────────── M14 Rozpočet ─────────────────────────

/**
 * Rozpočet priestoru. Je v ňom práve jeden: v mojom priestore súkromný, v rodine spoločný pre dospelých (okruh `dospeli`).
 * Nezakladá sa, existuje vždy; kým doň nikto nič nezapísal, je `vytvorene` 0.
 */
export interface Rozpocet extends Zaznam {
  readonly nazov: string;
  /** Mena celého rozpočtu. Po zmene sa sumy neprepočítajú. */
  readonly mena: Mena;
  /** 1–28 */
  readonly zaciatok_mesiaca: number;
}

export interface KategoriaRozpoctu extends Zaznam {
  /** Prázdny pri vstavanej kategórii (`KATEGORIE_ROZPOCTU`): obrazovka ukáže preložený názov podľa Id. */
  readonly nazov: string;
  readonly druh: 'prijem' | 'vydavok';
  readonly ikona?: string;
  /** Mesačný limit; platí vždy pre celý mesiac. */
  readonly limit?: Suma;
  readonly prenasat_zostatok?: boolean;
}

export interface Transakcia extends Zaznam {
  readonly datum: Datum;
  /** Vždy kladná; či pribudla alebo ubudla, hovorí `druh`. */
  readonly suma: Suma;
  /** Chýba = mena rozpočtu. Iná je po spojení dvoch účtov s rôznou menou; do súčtov sa taká suma neráta. */
  readonly mena?: Mena;
  /** `vratka` znižuje, čo sa minulo v kategórii. */
  readonly druh: 'prijem' | 'vydavok' | 'vratka';
  /** Chýba alebo už neexistuje = Ostatné. */
  readonly kategoria?: Id;
  readonly poznamka?: string;
  readonly platil?: IdClena;
  /** Platba, z ktorej vznikla. */
  readonly pravidelna?: Id;
  /** Dátum jej niekto opravil do iného roka; zapisuje jadro. */
  readonly z_ineho_roka?: boolean;
  /** `mena` doplnilo jadro, kým nebolo isté, že rozpočet súbežne nezačal niekto v inej; po zmene meny rozpočtu sa zmení s ňou. */
  readonly mena_zo_zaciatku?: boolean;
}

export interface PravidelnaPlatba extends Zaznam {
  readonly nazov: string;
  readonly suma: Suma;
  readonly mena?: Mena;
  /** Ako pri transakcii. */
  readonly mena_zo_zaciatku?: boolean;
  readonly kategoria?: Id;
  /** Mesačne alebo ročne s jedným dňom v mesiaci (`opakovaniePlatby`). Deň, ktorý v mesiaci nie je, znamená posledný deň. */
  readonly opakovanie: Opakovanie;
  /** Najbližšia nezaplatená splatnosť; posúva ju `zaplat()`. */
  readonly dalsia: Datum;
  /** Koľko dní pred splatnosťou upozorniť; prázdne = vôbec, chýba = 3. */
  readonly kroky?: readonly number[];
  /** Nepoužíva sa: pripomienka sa odvodzuje z platby, záznam z nej nevzniká (0013). */
  readonly pripomienka?: Id;
  readonly vytvarat_same?: boolean;
}

/** Kategória, z ktorej limitu je tento mesiac minutých aspoň 80 %. Počíta sa, nikde sa neukladá. */
export interface LimitRozpoctu {
  /** `<Id rozpočtu>:<Id kategórie>` */
  readonly id: string;
  readonly kategoria: Id;
  /** Vlastný názov kategórie; prázdny pri vstavanej. */
  readonly nazov: string;
  /** Začiatok mesiaca rozpočtu, ktorého sa to týka. */
  readonly mesiac: Datum;
  readonly percent: 80 | 100;
}

export interface OtvorenyRozpocet {
  readonly hlavicka: Sledovane<Rozpocet | undefined>;
  /** Vstavané kategórie sú v nej vždy, kým ich niekto nezmaže. */
  readonly kategorie: Kolekcia<KategoriaRozpoctu>;
  readonly pravidelne: Kolekcia<PravidelnaPlatba>;
  /** Transakcie s dátumom v rozsahu vrátane okrajov. Načíta potrebné ročné dokumenty. */
  transakcie(od: Datum, po: Datum): Sledovane<readonly Transakcia[]>;
  /** Transakcie v koši, zo všetkých rokov. */
  readonly kosTransakcii: Sledovane<readonly Transakcia[]>;
  pridajTransakciu(nova: Novy<Transakcia>): Promise<Transakcia>;
  /** Oprava dátumu do iného roka záznam presunie, `id` ostane (0001 §3 zásada 6). */
  upravTransakciu(id: Id, zmena: Zmena<Transakcia>): Promise<void>;
  zmazTransakciu(id: Id): Promise<Vratitelne>;
  obnovTransakciu(id: Id): Promise<void>;
  /** Presunie jednu transakciu do rozpočtu iného priestoru; `id` ostane. */
  presunTransakciu(id: Id, priestor: IdPriestoru): Promise<void>;
  /**
   * „Zaplatené“: zapíše výdavok ku dňu splatnosti a posunie `dalsia`. Keď to isté urobia dvaja naraz, výdavok je jeden.
   * Opakovanie z novšej verzie odmietne kódom `len_na_citanie`.
   */
  zaplat(platba: Id): Promise<Vratitelne>;
}

export interface Rozpocty {
  /** Rozpočet tohto priestoru; prázdne v rodine, kým nemám kľúč okruhu `dospeli` (rola dieťa, spoločné zariadenie). */
  readonly vsetky: Sledovane<readonly Rozpocet[]>;
  /** Ďalší rozpočet v tom istom priestore ešte nie je (`este_nie_je`). */
  vytvor(novy: Novy<Rozpocet>, kam?: KamUlozit): Promise<Rozpocet>;
  uprav(id: Id, zmena: Zmena<Rozpocet>): Promise<void>;
  otvor(id: Id): OtvorenyRozpocet;
  /** Presunie všetko do rozpočtu iného priestoru, k tomu, čo v ňom už je. Vráti Id cieľového rozpočtu. */
  presun(id: Id, ciel: CielPresunu): Promise<Id>;
  /** Ešte nie je (`este_nie_je`). */
  zmaz(id: Id): Promise<Vratitelne>;
  /** Pravidelné platby a dosiahnuté limity pre plán upozornení; prázdne, kým na rozpočet nemám právo. */
  readonly platby: Sledovane<readonly PravidelnaPlatba[]>;
  readonly limity: Sledovane<readonly LimitRozpoctu[]>;
}

// Funkcie nad nimi vyváža `@poznamkovnik/jadro`: mesiacRozpoctu, posunMesiac, prehladMesiaca, mesiaceGrafu, kategoriaTransakcie,
// opakovaniePlatby, mesiacovPlatby, splatnosti, KATEGORIE_ROZPOCTU.

// ───────────────────────── Prílohy (M3) ─────────────────────────

export interface Priloha {
  readonly id: IdPrilohy;
  readonly mime: string;
  readonly sirka?: number;
  readonly vyska?: number;
  readonly bajty: number;
  /** Originál je na serveri. */
  readonly nahrate: boolean;
  /** Originál je v tomto zariadení. */
  readonly originalTu: boolean;
  /** Zmenšená čitateľná fotka je v priestore poznámky alebo receptu: vidia ju všetci, čo vidia ich, aj moje ostatné zariadenia. */
  readonly zdielana: boolean;
  /** Má prísť aj ostatným; keď ešte nie je `zdielana`, je na ceste alebo čaká na miesto. Staršie fotky sa neposielajú samé. */
  readonly preVsetkych: boolean;
  /** O koľko stupňov v smere hodinových ručičiek ju treba pri ukázaní otočiť. */
  readonly otocenie?: 90 | 180 | 270;
  /** Zariadenie, ktoré originál vytvorilo (na text „Fotka je zatiaľ len v zariadení …“). */
  readonly zariadenie?: IdZariadenia;
}

export interface Vlastnik {
  readonly priestor: IdPriestoru;
  readonly okruh?: Okruh;
  readonly druh: 'poznamka' | 'zoznam' | 'napad' | 'recept';
  readonly id: Id;
}

/** Miesto na zmenšené fotky v jednom priestore na serveri (0017), v bajtoch. */
export interface MiestoNaFotky {
  /** Fotky, ktoré vidno; v `pouzite` sú aj odstránené, kým ich server po 30 dňoch nezmaže. */
  readonly pocet: number;
  readonly pouzite: number;
  /** Podiel kvóty priestoru určený fotkám. */
  readonly najviac: number;
  /** Koľko sa ešte zmestí; menej než `najviac - pouzite`, keď je priestor plný textov. */
  readonly volne: number;
}

/** Fotky v poznámkach a receptoch. `kde` je Id vlastníka: po presune má tú istú fotku aj pôvodný v koši, preto ho obrazovka uvádza. */
export interface Prilohy {
  /**
   * Uloží už spracovaný obrázok a jeho čitateľnú zmenšeninu (zmenšenie robí M3). `obsah` do 1 MB ostáva len v tomto
   * zariadení, `nahlad` do 100 kB dostanú všetci, čo vidia vlastníka; väčšie odmietne kódom `plne`. Keď sa `nahlad` na
   * spoločné miesto nezmestí, fotka pri ňom ostane a vo výsledku je `zdielana: false`.
   */
  uloz(obsah: Blob, nahlad: Blob, vlastnik: Vlastnik, rozmery?: { readonly sirka: number; readonly vyska: number }): Promise<Priloha>;
  /** Pošle ostatným fotku, ktorá je zatiaľ len tu. Bez miesta skončí kódom `plne`. */
  zdielaj(id: IdPrilohy, nahlad: Blob, kde?: Id): Promise<void>;
  miesto(priestor: IdPriestoru): MiestoNaFotky;
  info(id: IdPrilohy, kde?: Id): Sledovane<Priloha | undefined>;
  /** Čitateľná zmenšenina. `undefined`, ak sem ešte neprišla alebo ostala v zariadení, kde vznikla. */
  nahlad(id: IdPrilohy, kde?: Id): Promise<Blob | undefined>;
  /** Originál; `undefined`, ak nie je v tomto zariadení. */
  obsah(id: IdPrilohy): Promise<Blob | undefined>;
  /** Otočí o 90° v smere hodinových ručičiek, pre všetkých. */
  otoc(id: IdPrilohy, kde?: Id): Promise<void>;
  /** Odstráni fotku od vlastníka. Miesto na serveri sa uvoľní po 30 dňoch. */
  zmaz(id: IdPrilohy, kde?: Id): Promise<void>;
}

// ───────────────────────── Priestor ─────────────────────────

export interface InfoPriestoru {
  readonly id: IdPriestoru;
  readonly druh: DruhPriestoru;
  readonly nazov: string;
  readonly mojaRola: Rola;
  /** Okruhy, ku ktorým mám kľúč. */
  readonly okruhy: readonly Okruh[];
}

/**
 * Všetky dáta jedného priestoru. Kolekcie sa načítajú až pri prvom sledovaní.
 * Táto verzia má `poznamky`, `zoznamy`, `pripomienky`, `terminy`, `recepty` (bez hodnotenia a histórie varenia), `rozpocty`
 * `nastenky`, `zahrada` a v súkromnom priestore `ludia` a `napady`. Prístup k ostatným vyhodí chybu s kódom `este_nie_je`; tvar ich rozhrania ostáva.
 */
export interface Priestor {
  readonly info: Sledovane<InfoPriestoru>;
  readonly poznamky: Poznamky;
  readonly zoznamy: Zoznamy;
  /** V rodine spája okruhy `vsetci` a `dospeli`; kam záznam patrí, hovorí jeho `okruh`. */
  readonly pripomienky: Pripomienky;
  readonly terminy: KolekciaUloh<Termin>;
  readonly ludia: Ludia;
  /** Len v súkromnom priestore; rodina nápady nevidí. */
  readonly napady: Kolekcia<Napad>;
  readonly recepty: Recepty;
  readonly rozpocty: Rozpocty;
  readonly nastenky: Nastenky;
  readonly zahrada: Zahrada;
  /** Len v priestore `rodina`; inde `undefined`. */
  readonly zdravie: Zdravie | undefined;
}

// ───────────────────────── Účet, zariadenia, rodina ─────────────────────────

export interface Clen {
  readonly id: IdClena;
  readonly meno: string;
  /** 0–7 */
  readonly farba: number;
  /** Id obrázka, ktorý si člen vybral; chýba, keď žiadny nemá. Môže ho poznať len novšia verzia. */
  readonly zviera?: string;
  readonly rola: Rola;
  readonly pridany: Cas;
  readonly odobrany?: Cas;
  readonly somToJa: boolean;
}

export interface Zariadenie {
  readonly id: IdZariadenia;
  readonly nazov: string;
  readonly platforma: Platforma;
  readonly pridane: Cas;
  readonly zablokovane?: Cas;
  readonly totoZariadenie: boolean;
  /**
   * Zo servera; `undefined`, kým nie je spojenie. Server čas obnovuje najviac raz za týždeň, zariadenie teda mohlo byť
   * aktívne aj o týždeň neskôr.
   */
  readonly naposledyVidene?: Cas;
  /** Beží na ňom verzia, ktorá pozná ochranu 2 (0026). Staršia sa po prechode účtu pripojí až po aktualizácii. */
  readonly poznaOchranu2: boolean;
}

/** Ochrana účtu a rodiny (0026): 1 je doterajšia, 2 hybridná. Rastie, nikdy neklesá. */
export interface StavOchrany {
  readonly ucet: 1 | 2;
  /** Pri ochrane 1 členovia, ktorých účet ešte neprešiel; rodina prejde sama, keď nečaká na nikoho. */
  readonly rodina?: { readonly ochrana: 1 | 2; readonly cakaNa: readonly IdClena[] };
}

export interface Profil {
  readonly meno: string;
  readonly farba: number;
}

export type ZmenaClena = Partial<Profil> & { readonly zviera?: string | null };

export type UcelParovania = 'zariadenie' | 'clen';

/** Odpoveď na otázku „Čie je toto zariadenie?“ */
export type CieZariadenie =
  | { readonly kto: 'moje' }
  | { readonly kto: 'clen'; readonly meno: string; readonly rola: 'dospely' | 'dieta' }
  | { readonly kto: 'spolocne'; readonly nazov: string };

export type StavParovania =
  | { readonly krok: 'caka_na_druhu_stranu' }
  /**
   * Potvrdenie je povinné vždy (0003 §5.2) a OBE strany pri ňom opíšu 6 číslic z druhého zariadenia:
   *   1. prijímajúca ukáže `kontrolnyKod` (prvých šesť) a odovzdávajúca ho opíše;
   *   2. odovzdávajúca potom v kroku `caka_na_opisanie` ukáže druhých šesť a opíše ich prijímajúca.
   * `popis`: s kým sa páruje (názov zariadenia, meno člena, meno účtu alebo názov rodiny); je to len
   * text od druhej strany, totožnosť dokazujú až číslice.
   * Rolu strany určuje obrazovka; ak obe ohlásia rovnakú, párovanie skončí `neplatne`.
   */
  | {
      readonly krok: 'caka_na_potvrdenie';
      readonly popis: string;
      /** Len prijímajúca strana: číslice, ktoré ukazuje druhej. */
      readonly kontrolnyKod?: string;
      readonly odovzdava?: 'cely_ucet' | 'rodinu' | 'rodinu_aj_dospelych';
      readonly navrhovanaRola?: Rola;
      /** Na tomto zariadení už účet je; jeho poznámky sa pridajú k cieľovému účtu. */
      readonly zluciDoterajsiUcet?: boolean;
    }
  /** Odovzdávajúca strana kód overila; ukazuje druhých 6 číslic a čaká, kým ich opíše druhá strana. */
  | { readonly krok: 'caka_na_opisanie'; readonly popis: string; readonly kontrolnyKod: string }
  | { readonly krok: 'prenasa_sa' }
  | { readonly krok: 'hotovo' }
  | { readonly krok: 'zlyhalo'; readonly kod: KodChyby };

export interface Parovanie {
  /** Text QR kódu (`PN1:…`), ak túto stranu treba nasnímať; inak `undefined`. */
  readonly qr: string | undefined;
  /** Kedy QR kód prestane platiť. */
  readonly plati_do: Cas;
  readonly stav: Sledovane<StavParovania>;
  /**
   * Potvrdí druhú stranu číslicami `kod` opísanými z jej obrazovky; chýbajúci alebo nesprávny kód →
   * `neplatne`, tretí nesprávny pokus párovanie zruší. Pri vstupe člena hlavný účet určí rolu.
   * `bezZlucenia`: prijímajúca strana s doterajším účtom ho nechce preniesť („začať odznova“);
   * jej doterajšie dáta ostanú len v úschove ako `stary_ucet`.
   */
  potvrd(volby?: {
    readonly kod?: string;
    readonly rola?: 'hlavny' | 'dospely' | 'dieta' | 'zariadenie';
    readonly bezZlucenia?: boolean;
  }): Promise<void>;
  zrus(): Promise<void>;
}

export interface Ucet {
  readonly profil: Sledovane<Profil>;
  upravProfil(zmena: Partial<Profil>): Promise<void>;
  readonly zariadenia: Sledovane<readonly Zariadenie[]>;
  premenujZariadenie(id: IdZariadenia, nazov: string): Promise<void>;
  /** Potrebuje server. */
  zablokujZariadenie(id: IdZariadenia): Promise<void>;

  /** Ukáže QR kód na tejto strane (pridanie môjho zariadenia alebo člena rodiny). */
  ukazQr(ucel: UcelParovania): Promise<Parovanie>;
  /**
   * Spracuje QR kód nasnímaný fotoaparátom v aplikácii. `ocakavanyUcel` určuje obrazovka,
   * z ktorej sa sníma; ak sa líši od účelu v kóde, skončí `neplatne`.
   * Nikdy nevolaj s textom z odkazu, schránky alebo systémového fotoaparátu.
   */
  prijmiQr(text: string, ocakavanyUcel: UcelParovania): Promise<Parovanie>;
  /**
   * Toto zariadenie už účet má a používateľ ho chce pripojiť k inému svojmu účtu
   * alebo ako člena k rodine (0003 §5.3). Ak je doterajší účet v rodine → `bez_prava`.
   * Po dokončení príde udalosť `ucet_zmeneny` a obal zavolá `OtvorJadro` znova.
   */
  pripojInam(): Zaciatok;

  /** 32 znakov v skupinách po štyroch. `offline`, keď sa kód musí najprv overiť na serveri. */
  zachrannyKod(): Promise<string>;
  readonly kodJeOdlozeny: Sledovane<boolean>;
  potvrdOdlozenieKodu(): Promise<void>;
  /** Vygeneruje nový kód a starý zneplatní. Potrebuje server. */
  novyZachrannyKod(): Promise<string>;

  readonly ochrana: Sledovane<StavOchrany>;
  /** Prevedie účet na ochranu 2 (0026 §4.1). Nevratné, údaje sa nemenia. Potrebuje server. */
  prejdiNaOchranu2(): Promise<void>;

  /** Zmaže účet na serveri aj v zariadení. Nevratné. */
  zmazUcet(): Promise<void>;
}

export interface Rodina {
  /** `undefined`, kým účet nie je v rodine. */
  readonly priestor: Sledovane<Priestor | undefined>;
  readonly clenovia: Sledovane<readonly Clen[]>;
  readonly ja: Sledovane<Clen | undefined>;
  zaloz(nazov: string): Promise<Priestor>;
  premenuj(nazov: string): Promise<void>;
  /** `zviera: null` obrázok odoberie. */
  upravClena(id: IdClena, zmena: ZmenaClena): Promise<void>;
  /**
   * Len hlavný účet. Zmena NA `dieta` vymení kľúč okruhu `dospeli`; zmena Z `dieta` kľúč
   * nemení, člen dostane celý okruh aj so starými dátami. Posledný hlavný účet sa znížiť nedá.
   */
  zmenRolu(id: IdClena, rola: 'hlavny' | 'dospely' | 'dieta'): Promise<void>;
  /** Len hlavný účet. Vymení kľúče. */
  odober(id: IdClena): Promise<void>;
  /**
   * Odíde z rodiny. `kopia` skopíruje spoločné dáta okruhu `vsetci` do súkromného priestoru.
   * Posledný hlavný účet odísť nemôže (`bez_prava`), kým sú v rodine iní členovia.
   */
  opusti(moznosti: { readonly kopia: boolean }): Promise<void>;
  /** Zmaže rodinu na serveri. Len keď som jej jediný člen. Nevratné. */
  zmazRodinu(): Promise<void>;
}

// ───────────────────────── Synchronizácia ─────────────────────────

export type StavSpojenia =
  | 'synchronizovane'
  | 'synchronizuje'
  | 'offline'
  /** Denný limit služby; pokračuje po polnoci UTC. */
  | 'pozastavene'
  /** Treba aktualizovať aplikáciu. */
  | 'stara_verzia'
  | 'chyba';

export interface StavSynchronizacie {
  readonly stav: StavSpojenia;
  /** Počet zmien, ktoré ešte neodišli. */
  readonly caka: number;
  /** Prílohy čakajúce na nahratie. */
  readonly cakajucePrilohy: number;
  readonly naposledy?: Cas;
  /** Niektoré prijaté zmeny sa nedajú zobraziť bez aktualizácie. */
  readonly nezobrazitelneZmeny: boolean;
  /** Kvóta priestoru je plná. */
  readonly plne: boolean;
  /** Fotky, ktoré sa na server nezmestia a ostávajú v tomto zariadení; v `caka` nie sú. Texty a nákupy na ne nečakajú. */
  readonly fotkyBezMiesta: number;
  /** Server prijíma prílohy. Ak nie, fotky ostávajú len v zariadení, kde vznikli. */
  readonly prilohyNaServeri: boolean;
  /** Niektorému priestoru chýba kľúč (čaká sa na hlavný účet). */
  readonly cakaNaKluc: boolean;
  /** Prečo zmeny z tohto zariadenia neodchádzajú; chýba, keď odísť môžu alebo keď niet čo poslať (0008). */
  readonly kod?: KodPredzvesti;
}

/**
 * Prečo zmeny ešte neprišli (0008): 0 zariadenie príčinu nepozná (povie sa len, že neprišli), 1 pomalé pripojenie, 2 zariadenie sa odpojilo skôr, než všetko odoslalo,
 * 3 server dnes viac neprijme, 4 stará verzia aplikácie, 5 v zariadení došlo miesto, 6 čaká sa na kľúč rodiny,
 * 7 server zmeny odmietol. Novšia aplikácia môže poslať aj číslo, ktoré tu nie je.
 */
export type KodPredzvesti = number;

/** Iné zariadenie má zmeny, ktoré sem ešte neprišli. Je to len informácia od servera, nič sa podľa nej nemení. */
export interface Predzvest {
  readonly zariadenie: Id;
  /** Názov môjho zariadenia; pri zariadení iného člena chýba, jeho názov nepoznám. */
  readonly nazov?: string;
  readonly clen: IdClena;
  readonly moje: boolean;
  /** Dokumenty, ktorých sa to týka (najviac desať na okruh); výstraha patrí len nad ne, inak stačí stav pri obláčiku. */
  readonly dokumenty: readonly Id[];
  /** Koľko dokumentov čaká. */
  readonly pocet: number;
  readonly od: Cas;
  readonly kod: KodPredzvesti;
  /** Zariadenie sa neozvalo už 14 dní; stačí jeden riadok v časti Rodina. */
  readonly ticha: boolean;
}

export type UdalostJadra =
  | { readonly druh: 'nove_zariadenie'; readonly zariadenie: Zariadenie }
  | { readonly druh: 'novy_clen'; readonly clen: Clen }
  | { readonly druh: 'clen_odobrany'; readonly clen: Clen }
  /**
   * Hlavný účet ma odobral. Spoločné dáta v zariadení ostávajú len na čítanie; rozhranie ponúkne
   * `Rodina.opusti({ kopia: true })` (skopírovať k sebe a zavrieť) alebo `opusti({ kopia: false })`.
   */
  | { readonly druh: 'odobrali_ma' }
  | { readonly druh: 'zablokovane' } // toto zariadenie bolo zablokované; miestne dáta sú zmazané
  | { readonly druh: 'pridelene_mne'; readonly co: DruhCiela | 'pripomienka' | 'jedlo'; readonly id: Id; readonly pridelil: IdClena }
  | { readonly druh: 'obnovene_po_zmazani'; readonly novaKopia: Id }
  /** Účet v zariadení sa zmenil (pripojenie k inému účtu); treba znova zavolať `OtvorJadro`. */
  | { readonly druh: 'ucet_zmeneny' }
  /** Zdravotné obmedzenia člena zmenilo iné zariadenie (len dospelým). */
  | { readonly druh: 'obmedzenia_zmenene'; readonly clen: IdClena }
  /** Server tvrdí niečo, čo sa nedá overiť (členstvo, blokovanie, zmazanie); nič sa nezmazalo. */
  | { readonly druh: 'podozrivy_server'; readonly dovod: string }
  /**
   * Priestor bol zmazaný vlastníkom; rozhranie sa má spýtať, či zmazať aj miestne dáta (`Jadro.zmazMiestne`).
   * Kým ich používateľ nezmaže, príde znova po každom štarte.
   */
  | { readonly druh: 'priestor_zmazany'; readonly priestor: IdPriestoru };

export interface Cerstvost {
  /** Rad je overene celý prečítaný a spojenie trvá. */
  readonly aktualne: boolean;
  /** Keď aktuálne nie je: z kedy je to, čo v zariadení je. Chýba, ak sa ešte nikdy nedočítalo. */
  readonly k?: Cas;
  /** Dokumenty (poznámky, zoznamy) so zmenou, ktorá ešte neodišla. */
  readonly caka: readonly Id[];
}

export interface Synchronizacia {
  readonly stav: Sledovane<StavSynchronizacie>;
  /** Skúsi sa pripojiť a odoslať hneď (návrat do popredia, tlačidlo). */
  teraz(): void;
  /** Odošle, čo čaká na spoločnú dávku (okno na počítači stratilo zameranie). Nič nové neoveruje. */
  odosli(): void;
  /** Či zariadenie z priestoru naozaj má všetko, čo je na serveri. Obrazovka nesmie tvrdiť viac než toto. */
  cerstvost(priestor: IdPriestoru): Sledovane<Cerstvost>;
  /**
   * Iné zariadenia, ktoré majú zmeny, čo sem ešte neprišli a už meškajú (0008); každé raz. Prázdny zoznam neznamená,
   * že je všetko zosynchronizované: zariadenie bez internetu o sebe povedať nevie nič.
   */
  readonly predzvesti: Sledovane<readonly Predzvest[]>;
  /**
   * „Ísť nakupovať“: dotiahne novinky. Splní sa `true`, len čo je priestor overene aktuálny, inak `false`
   * najneskôr po `najviac` ms (predvolene 2 s); dovtedy sa ukazuje uložený stav.
   */
  dotiahni(priestor: IdPriestoru, najviac?: number): Promise<boolean>;
  /**
   * Volá obal pred odchodom do pozadia; splní sa po zápise a pokuse o odoslanie (najviac 3 s), chybou, ak sa
   * niečo nepodarilo uložiť. Potom spojenie zavrie: `zavriPo` ms (predvolene 0 na telefóne, 5 minút inde).
   * Návrat ohlási `teraz()`.
   */
  predPozadim(moznosti?: { readonly zavriPo?: number }): Promise<void>;
  /** Udalosti na jednorazové oznámenie v rozhraní. */
  udalosti(prijemca: (udalost: UdalostJadra) => void): Zrus;
}

// ───────────────────────── Hľadanie ─────────────────────────

export type DruhVysledku = 'poznamka' | 'zoznam' | 'polozka' | 'pripomienka' | 'termin' | 'osoba' | 'napad' | 'recept';

export interface VysledokHladania {
  readonly druh: DruhVysledku;
  readonly id: Id;
  readonly priestor: IdPriestoru;
  /** Id zoznamu pri položke. */
  readonly rodic?: Id;
  readonly nazov: string;
  /** Úryvok s nájdeným miestom. */
  readonly uryvok: string;
  /** Začiatky a dĺžky zhôd v `uryvok`. */
  readonly zhody: readonly (readonly [number, number])[];
  readonly upravene: Cas;
}

export interface FilterHladania {
  readonly druhy?: readonly DruhVysledku[];
  readonly priestor?: IdPriestoru;
  readonly zosit?: Id;
  readonly stitok?: Id;
  readonly od?: Cas;
  readonly maPrilohu?: boolean;
  /** Predvolene 50. */
  readonly najviac?: number;
}

/** Prvé hľadanie po otvorení číta texty zo zariadenia a pri tisícke poznámok trvá sekundy. */
export interface PriebehHladania {
  /** Dotaz sa medzitým zmenil. Hľadanie prestane čítať a skončí kódom `zrusene`. */
  readonly signal?: AbortSignal;
  /**
   * Hneď to, čo sa našlo v názvoch a na začiatku textov, potom priebežne ďalšie. `hotove` zo `spolu`
   * dokumentov je prehľadaných celých. Nezavolá sa, ak netreba nič čítať; konečný výsledok vráti `hladaj`.
   */
  readonly priebezne?: (stav: { readonly vysledky: readonly VysledokHladania[]; readonly hotove: number; readonly spolu: number }) => void;
}

export interface Hladanie {
  /**
   * Bez diakritiky a veľkosti písmen; ß = ss, ё = е, ale й nie je и. Zdravotné údaje a rozpočet
   * sa nehľadajú.
   */
  hladaj(dotaz: string, filter?: FilterHladania, priebeh?: PriebehHladania): Promise<readonly VysledokHladania[]>;
  /**
   * Prečíta texty vopred, aby bolo aj prvé hľadanie rýchle. Pred každým dokumentom počká na
   * `pokracuj()` (obal ho splní, keď zariadenie nič nerobí); `false` prípravu skončí.
   */
  priprav(pokracuj: () => Promise<boolean>): Promise<void>;
  /** Najpodobnejšie poznámky k textu (M4 „Doplniť do“). */
  podobnePoznamky(text: string, najviac: number): Promise<readonly Poznamka[]>;
}

// ───────────────────────── Nastavenia ─────────────────────────

/** Synchronizované s účtom. */
/** Interval tichých hodín. `dni`: 1 = pondelok … 7 = nedeľa; interval cez polnoc patrí dňu, v ktorom sa začína. */
export interface TichyInterval {
  readonly od: CasDna;
  readonly do: CasDna;
  readonly dni: readonly number[];
}

export interface NastaveniaUctu {
  readonly mena: Mena;
  /** Mení sa vždy celý zoznam. Predvolene jeden interval 22:00–07:00 na všetky dni. */
  readonly tiche_hodiny: readonly TichyInterval[];
  /** M9 „Pamätáš si?“ na Prehľade. Predvolene zapnuté. */
  readonly pamatas_si: boolean;
  /** Zoznam pre rýchle zachytenie (M4, M5); `undefined` = predvolený zoznam súkromného priestoru alebo rodiny. */
  readonly predvoleny_zoznam?: { readonly priestor: IdPriestoru; readonly zoznam: Id };
  readonly rezim_fotiek: 'usporne' | 'vyvazene';
  /** Deň v týždni (1 = pondelok … 7 = nedeľa) a čas týždenného prehľadu nápadov. */
  readonly tyzdenny_prehlad: { readonly den: number; readonly cas: CasDna };
  readonly skryt_text_upozorneni: boolean;
  /** Koľko dní pred narodeninami a výročiami upozorniť, ak to človek nemá pri osobe inak. Predvolene 14, 1 a 0. */
  readonly kroky_narodenin: readonly number[];
  /** To isté pre meniny; predvolene len v ten deň. */
  readonly kroky_menin: readonly number[];
  /** Kraj alebo okres školy, podľa ktorého sú jarné prázdniny (0016): `SK/BA`, `CZ/Kladno`; `undefined` = ešte nezvolený. */
  readonly oblast_skoly?: string;
  /** Id modulu → zapnutý. Chýbajúci modul je zapnutý, okrem toho, ktorý je v registri aplikácie predvolene vypnutý. */
  readonly moduly: Readonly<Record<string, boolean>>;
  /** Id modulu → úvod videný. */
  readonly uvody: Readonly<Record<string, boolean>>;
}

export interface Nastavenia {
  readonly ucet: Sledovane<NastaveniaUctu>;
  /** `null` vráti predvolenú hodnotu, pri nepovinnom poli žiadnu. */
  upravUcet(zmena: { readonly [K in Exclude<keyof NastaveniaUctu, 'moduly' | 'uvody'>]?: NastaveniaUctu[K] | null }): Promise<void>;
  nastavModul(modul: string, zapnuty: boolean): Promise<void>;
  oznacUvod(modul: string): Promise<void>;
  /**
   * Nastavenia tohto zariadenia (jazyk, farba, rozloženie Prehľadu, stav upozornení…).
   * Kľúč začína Id modulu, napr. "m15.rozlozenie". Hodnota musí byť serializovateľná do JSON.
   * Zmenu vidno hneď, sľub sa splní až po zápise; keď sa zápis nepodarí, vráti sa predošlá hodnota.
   */
  zariadenie<T>(kluc: string, predvolene: T): Sledovane<T>;
  /**
   * Uložená hodnota, alebo chyba, keď sa prečítať nedá; `zariadenie` vtedy ticho ukáže predvolenú. Pre toho, kto podľa starej
   * hodnoty zapisuje novú alebo niečo maže.
   */
  nacitajZariadenie<T>(kluc: string, predvolene: T): Promise<T>;
  nastavZariadenie<T>(kluc: string, hodnota: T): Promise<void>;
}

// ───────────────────────── Export a import ─────────────────────────

export interface VysledokImportu {
  readonly pridane: number;
  readonly preskocene: number;
  readonly chyby: readonly string[];
}

/** Ako sa v súbore exportu volajú priečinky a veci bez vlastného mena. Chýbajúce sú po slovensky. */
export interface NazvyExportu {
  /** Priečinok s poznámkami. */
  readonly poznamky: string;
  /** Priečinok s nákupnými zoznamami. */
  readonly zoznamy: string;
  /** Môj priestor. */
  readonly moje: string;
  /** Rodina, ktorá nemá názov. */
  readonly rodina: string;
  /** Zoznam bez vlastného názvu. */
  readonly nakup: string;
  /** Priečinok s receptami. */
  readonly recepty: string;
  /** Poznámka bez názvu aj bez textu. */
  readonly bezNazvu: string;
}

export interface MoznostiImportu {
  /** Čitateľná zmenšenina fotky do 100 kB pre ostatné zariadenia; bez nej ostane veľká fotka len v tomto. */
  readonly zmensi?: (fotka: Blob) => Promise<Blob>;
}
export interface Zaloha {
  /**
   * Ručný export. ZIP: poznámky v Markdowne, všetko v JSON, prílohy. Nešifrovaný.
   * Zdravotné obmedzenia obsahuje, len ak `zdravie` je `true` (používateľ to výslovne zaškrtol).
   * `nazvy` sú priečinky a súbory v jazyku aplikácie; dovoz sa nimi neriadi, číta len JSON a prílohy.
   */
  exportuj(moznosti?: { readonly priestory?: readonly IdPriestoru[]; readonly zdravie?: boolean; readonly nazvy?: Partial<NazvyExportu> }): Promise<Blob>;
  /**
   * Automatická denná záloha pre obal (Windows, Android). Rovnaký tvar ako export,
   * ale dokument `zdravie` NIKDY neobsahuje a nemá na to voľbu. Súbor ukladá obal.
   */
  automatickaZaloha(): Promise<Blob>;
  /** Pridá záznamy zo zálohy do súkromného priestoru; existujúce Id preskočí. */
  importuj(zip: Blob, moznosti?: MoznostiImportu): Promise<VysledokImportu>;
}

// ───────────────────────── Odkazy autorovi (0005) ─────────────────────────

export type DruhOdkazu = 'napad' | 'chyba' | 'pochvala' | 'doplnit';

/** Najviac znakov odkazu aj odpovede. */
export const NAJDLHSI_ODKAZ = 2_000;
export const NAJDLHSIE_UDAJE = 1_000;

export interface NovyOdkaz {
  readonly druh: DruhOdkazu;
  /** Prázdny smie byť len pri pochvale. */
  readonly text: string;
  /** Presne ten text o zariadení, ktorý človek vidí pred odoslaním. */
  readonly udaje?: string;
}

/** Odkaz poslaný z tohto zariadenia. */
export interface MojOdkaz extends NovyOdkaz {
  readonly id: string;
  readonly vytvorene: Cas;
  /** Chýba, kým odkaz čaká na odoslanie. */
  readonly odoslane?: Cas;
  readonly odpoved?: { readonly text: string; readonly prislo: Cas; readonly videna: boolean };
}

/** Odkaz v účte autora. Text je cudzí vstup: zobrazuje sa len ako obyčajný text. */
export interface OdkazOdCloveka {
  readonly id: string;
  readonly prislo: Cas;
  /** Chýba spolu s textom, ak sa odkaz nedá otvoriť (poškodený alebo z novšej verzie). */
  readonly druh?: DruhOdkazu;
  readonly text?: string;
  readonly udaje?: string;
  readonly precitane: boolean;
  readonly odpovedane: boolean;
  /** Čo som odpovedal z tohto zariadenia. */
  readonly odpoved?: string;
  /** Na serveri už nie je: vybavil som ho, alebo uplynulo 90 dní. */
  readonly vybavene: boolean;
}

export interface AutorOdkazov {
  /** Najnovšie prvé. */
  readonly zoznam: Sledovane<readonly OdkazOdCloveka[]>;
  /** Opýta sa servera hneď. Bez internetu `offline`. */
  obnov(): Promise<void>;
  precitaj(id: string): Promise<void>;
  /** Človek dostane jednu odpoveď; kým si ju neprevzal, dá sa opraviť, potom `neplatne`. */
  odpovedz(id: string, text: string): Promise<void>;
  /** Zmizne zo servera, v zariadení ostane medzi vybavenými. */
  vybav(id: string): Promise<void>;
  /** Zmizne zo servera aj zo zariadenia. */
  zmaz(ids: readonly string[]): Promise<void>;
}

export interface Odkazy {
  /** `false`, kým autor nemá kľúč v odkazy.json; rozhranie vtedy „Napíš nám“ neukáže. */
  readonly dostupne: boolean;
  /** Najnovšie prvé. Ostávajú len v tomto zariadení. */
  readonly moje: Sledovane<readonly MojOdkaz[]>;
  /** Splní sa po uložení a prvom pokuse o odoslanie; `caka` = odíde samo neskôr. */
  posli(odkaz: NovyOdkaz): Promise<'odoslane' | 'caka'>;
  /** Zmaže odkaz zo zoznamu v zariadení; ak ešte neodišiel, už neodíde. */
  zmaz(id: string): Promise<void>;
  /** Človek otvoril zoznam s odpoveďami. */
  oznacVidene(): Promise<void>;
  /** Je tu odpoveď alebo (u autora) odkaz, ktorý ešte nikto nevidel. */
  readonly novinky: Sledovane<boolean>;
  /** Verejný kľúč tohto účtu pre odkazy.json; na spoločnom zariadení chýba. */
  readonly klucAutora: string | undefined;
  /** Len v účte, ktorého kľúč je v odkazy.json. */
  readonly autor: AutorOdkazov | undefined;
}

/** Odoslanie z chybovej obrazovky, keď sa jadro neotvorilo. Pred novým pokusom o otvorenie treba zavolať `zatvor`. */
export interface OdkazyBezJadra {
  /** `false`: odkaz, ktorý hneď neodíde, sa so zatvorením stránky stratí. */
  readonly ulozi: boolean;
  posli(odkaz: NovyOdkaz): Promise<'odoslane' | 'caka'>;
  zatvor(): void;
}

// ───────────────────────── Jadro ─────────────────────────

export interface Jadro {
  /** Verzia rozhrania; zvyšuje sa pri každom pridaní. */
  readonly verziaRozhrania: number;
  readonly ucet: Ucet;
  /** `undefined` na spoločnom zariadení rodiny, ktoré súkromný priestor nemá. */
  readonly sukromny: Priestor | undefined;
  readonly rodina: Rodina;
  /** Všetky priestory, ku ktorým má zariadenie kľúč. */
  readonly priestory: Sledovane<readonly Priestor[]>;
  priestor(id: IdPriestoru): Priestor | undefined;
  /** Môj Id člena v danom priestore (v súkromnom je to Id účtu). */
  ja(priestor: IdPriestoru): IdClena;
  readonly prilohy: Prilohy;
  readonly synchronizacia: Synchronizacia;
  readonly hladanie: Hladanie;
  readonly nastavenia: Nastavenia;
  readonly upozornenia: Upozornenia;
  readonly nakup: ZvoncekNakupu;
  readonly pridelene: ZvoncekPridelenych;
  readonly zaloha: Zaloha;
  readonly odkazy: Odkazy;
  /**
   * Po udalosti `priestor_zmazany`, keď používateľ súhlasí: zmaže zo zariadenia miestne dáta priestoru,
   * ktorý jeho vlastník zmazal na serveri. Pri rodine zmizne rodina; pri súkromnom priestore (zmazaný účet)
   * sa zmaže celé zariadenie, jadro sa zatvorí a obal zavolá `OtvorJadro` znova. Priestor, ktorý
   * zmazaný nie je, odmietne kódom `neplatne`.
   */
  zmazMiestne(priestor: IdPriestoru): Promise<void>;
  /** Uloží všetko a uvoľní zdroje. */
  zatvor(): Promise<void>;
}

// ───────────────────────── Štart a napojenie na platformu ─────────────────────────

/** Bezpečné uloženie malých tajomstiev; tri implementácie (0003 §8). */
export interface Uschova {
  uloz(nazov: string, bajty: Uint8Array): Promise<void>;
  nacitaj(nazov: string): Promise<Uint8Array | undefined>;
  zmaz(nazov: string): Promise<void>;
}

export interface MoznostiJadra {
  /** Napr. "https://sync.example.sk". */
  readonly server: string;
  readonly platforma: Platforma;
  /** Semver aplikácie, napr. "1.0.0". */
  readonly verziaAplikacie: string;
  /** Názov zariadenia na zobrazenie ostatným, napr. "Samsung A54". */
  readonly nazovZariadenia: string;
  readonly uschova: Uschova;
  /** Android a Windows. */
  readonly telefon?: BudikyTelefonu;
  /** Verejný kľúč autora z odkazy.json, stačí prvá polovica zápisu; prázdny alebo chýbajúci = odkazy sa neposielajú. */
  readonly autor?: string;
  /** Len testy: náhrada hodín. */
  readonly teraz?: () => Cas;
  /** Knižnica dokumentov, ak sa sťahuje zvlášť. Bez nej jadro počíta s tým, že je pripravená. */
  readonly kniznica?: Kniznica;
}

/** Knižnica dokumentov (Loro, WebAssembly). Treba ju na otvorenie dokumentu, nie na založenie účtu. */
export interface Kniznica {
  pripravena(): boolean;
  /** Splní sa, keď sa dokumenty dajú otvárať. Po neúspechu (výpadok internetu) sa dá zavolať znova. */
  priprav(): Promise<unknown>;
}

/** Účet v zariadení je a dá sa písať, ale knižnica dokumentov sa ešte len sťahuje. */
export interface Rozbeh {
  /** Nastavenia tohto zariadenia; sú to tie isté, ktoré potom ukáže jadro. */
  readonly nastavenia: Pick<Nastavenia, 'zariadenie' | 'nastavZariadenie'>;
  /** Stiahne, čo ešte chýba. Po neúspechu sa dá zavolať znova, účet ani nastavenia sa nemenia. */
  pripravZvysok(): Promise<void>;
  /** Otvorí jadro. Keď zlyhá, zariadenie je zatvorené a treba znova zavolať `OtvorJadro`. */
  dokonci(): Promise<Jadro>;
}

export type StavZariadenia =
  /** Účet v zariadení je; jadro je pripravené. */
  | { readonly stav: 'pripravene'; readonly jadro: Jadro }
  /** Účet v zariadení je, ale knižnica dokumentov (`MoznostiJadra.kniznica`) ešte nie je pripravená. */
  | { readonly stav: 'rozbehnute'; readonly rozbeh: Rozbeh }
  /**
   * Čisté zariadenie. Rozhranie rozhodne: nový účet, QR kód, alebo záchranný kód. Keď sa v tomto okne začínať nemá,
   * `zavri` zariadenie pustí, aby ho mohlo otvoriť iné okno; `zaciatok` sa potom nepoužije.
   */
  | { readonly stav: 'prazdne'; readonly zaciatok: Zaciatok; zavri(): void }
  /** Jadro už beží v inom okne alebo záložke tohto zariadenia. */
  | { readonly stav: 'uz_otvorene' };

export interface Zaciatok {
  /** Prvé spustenie bez otázok (0003 §5.1). Funguje aj offline. */
  novyUcet(): Promise<Jadro>;
  /**
   * To isté bez čakania na knižnicu dokumentov: splní sa, keď je účet trvalo uložený. Ďalšie volanie vráti ten istý účet.
   * Pád pred splnením nechá čisté zariadenie, po splnení ho `OtvorJadro` nájde hotový.
   */
  rozbehni(): Promise<Rozbeh>;
  /** Toto zariadenie ukáže QR kód; po dokončení `dokoncene` vráti jadro. */
  ukazQr(kto: CieZariadenie): Promise<{ readonly parovanie: Parovanie; readonly dokoncene: Promise<Jadro> }>;
  /** Toto zariadenie nasnímalo QR kód iného. `ocakavanyUcel` určuje obrazovka (pozri `Ucet.prijmiQr`). */
  prijmiQr(text: string, ocakavanyUcel: UcelParovania, kto: CieZariadenie): Promise<{ readonly parovanie: Parovanie; readonly dokoncene: Promise<Jadro> }>;
  /**
   * Obnova záchranným kódom. Potrebuje server. Chybný kód → `neplatne`.
   * Pri `Ucet.pripojInam()` vráti toto aj `dokoncene` doterajšie jadro: po vstupe do rodiny beží ďalej,
   * po prechode na iný účet je už zatvorené (udalosť `ucet_zmeneny`) a obal zavolá `OtvorJadro`.
   */
  obnovZKodu(kod: string): Promise<Jadro>;
}

/** Jediná funkcia, ktorú implementácia jadra vyváža. */
export type OtvorJadro = (moznosti: MoznostiJadra) => Promise<StavZariadenia>;
