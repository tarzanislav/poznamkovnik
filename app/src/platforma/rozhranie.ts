// SPDX-License-Identifier: MPL-2.0
//
// Rozhranie platformy: všetko, čo sa v prehliadači, na Androide a vo Windows robí inak.
// Obrazovky nikdy nevolajú prehliadač ani Tauri priamo, vždy len toto rozhranie.
// Implementácie: web.ts (prehliadač a iPhone), android.ts, windows.ts. Výber: index.ts.

import type { BudikyTelefonu, Platforma, PushPrehliadaca, TextUpozornenia, UkazaneUpozornenie, Uschova } from '@poznamkovnik/jadro'

export type VysledokUkonu = 'hotovo' | 'zrusene' | 'nejde'
/** `treba_tuknut`: systém okno otvorí, len ak oň človek požiada novým ťuknutím. */
export type VysledokUlozenia = VysledokUkonu | 'treba_tuknut'

/** Ako sa dá aplikácia pridať na plochu. */
export type Instalacia =
  /** Už beží ako aplikácia. */
  | 'netreba'
  /** Prehliadač ponúkne vlastné okno; zavolaj `nainstaluj()`. */
  | 'tlacidlo'
  /** iPhone a iPad: človek to urobí ručne cez Zdieľať → Pridať na plochu. */
  | 'navod_iphone'
  /** Android bez vlastnej ponuky: cez ponuku prehliadača. */
  | 'navod_android'
  /** Samsung Internet: šípka v riadku s adresou. */
  | 'navod_samsung'
  /** Chrome alebo Edge v počítači bez vlastnej ponuky: znak v riadku s adresou. */
  | 'navod_pocitac'
  /** Safari na Macu: Súbor → Pridať do Docku. */
  | 'navod_mac'
  /** Tu sa pridať nedá: Firefox v počítači alebo okno vnútri inej aplikácie (Messenger, Instagram). */
  | 'iny_prehliadac'
  /** Práve sa pridala, treba ju otvoriť z plochy. */
  | 'pridana'

/** Novšia verzia, ktorú možno použiť. */
export interface NovaVerzia {
  /** V pokoji sa smie použiť sama (web, Windows). Na Androide nikdy: tam ju potvrdzuje človek v okne systému. */
  readonly sama: boolean
  /** Koľko bajtov sa ešte musí stiahnuť. Chýba, keď je nová verzia už celá v zariadení. */
  readonly stiahnut?: number
}

/** Odpoveď na „Skontrolovať novú verziu“. */
export interface VysledokKontroly {
  /** `rucne`: aplikácia to zistiť nevie, človek sa pozrie na stránku (zostava pre Windows bez podpisového kľúča). */
  readonly stav: 'najnovsia' | 'pripravena' | 'bez_internetu' | 'nezistene' | 'rucne'
  /** Pri „pripravena“: koľko bajtov sa ešte musí stiahnuť. */
  readonly stiahnut?: number
}

/** Upozornenia, ktoré prehliadač ukáže, aj keď je aplikácia zavretá (docs/rozhodnutia/0009 B1). */
export interface WebPush {
  readonly push: PushPrehliadaca & { readonly povod: string }
  /**
   * `ukazane` sa zavolá, keď prehliadač nejaké ukázal; `otvor` dostane adresu za mriežkou z upozornenia, na ktoré
   * človek ťukol. Vracia zrušenie.
   */
  pocuvaj(volaj: { ukazane(): void; otvor(kam: string): void }): () => void
  /** Slová, ktorými pomocný skript vyzve na otvorenie aplikácie, keď prehliadač odber zruší. */
  ulozVyzvu(text: TextUpozornenia): Promise<void>
  /** Zavrie na zamknutej obrazovke upozornenia s touto značkou; človek už videl, čoho sa týkali. */
  zhasni(znacka: string): Promise<void>
}

/** Budíky pripomienok v telefóne s Androidom (docs/rozhodnutia/0009 B3) a vo Windows (0015). */
export interface Telefon {
  /** Pre jadro; čo zaznelo bez aplikácie, si pýta samo. */
  readonly budiky: BudikyTelefonu
  /**
   * `ukazane` sa zavolá, keď sa treba spýtať, čo zaznelo; `otvor` dostane Id veci z upozornenia, na ktoré človek ťukol,
   * prázdne je zoznam. Ťuknutie, ktorým sa aplikácia otvorila, počká na prvé počúvanie. Vracia zrušenie.
   */
  pocuvaj(volaj: { ukazane(): void; otvor(zaznam: string): void }): () => void
  jeSamsung(): Promise<boolean>
  /** Otvorí v nastaveniach telefónu upozornenia Poznámkovníka alebo celú jeho stránku, kde je aj batéria. */
  nastavenia(co: 'upozornenia' | 'aplikacia'): Promise<VysledokUkonu>
}

/** Riadok nákupu na ploche. */
export interface VecNaPloche {
  readonly id: string
  readonly nazov: string
  readonly mnozstvo: string
  /** Podľa čoho sa neskôr spozná, že vec niekto zmenil; zo zápisu sa nedá prečítať, čo na nej je. */
  readonly podoba: number
  /** Čo prečíta čítačka obrazovky, keď je riadok preškrtnutý. */
  readonly kupene: string
}

/** Vec, ktorú človek odškrtol na ploche; `kam` je adresa zoznamu, na ktorom vtedy bola. */
export interface OdskrtnuteNaPloche extends Pick<VecNaPloche, 'id' | 'podoba'> {
  readonly kam: string
}

/** Čo je na ploche telefónu (0020). Rovnaký tvar pozná Plocha.kt. */
export interface ObsahPlochy {
  readonly nadpis: string
  /** Kedy zariadenie naposledy malo všetko zo servera: „30. 12. 17:05“. Prázdne = ešte nikdy. */
  readonly kedy: string
  readonly veci: readonly VecNaPloche[]
  /** Koľko vecí treba kúpiť spolu, aj tých, ktoré v `veci` už nie sú. */
  readonly spolu: number
  /** Jedna veta namiesto vecí: všetko je kúpené, zoznam je prázdny alebo ho človek nechce ukazovať. */
  readonly veta: string
  /** Adresa za mriežkou, ktorá sa otvorí po ťuknutí. */
  readonly kam: string
}

/** Upozornenie, ktoré telefón ukáže hneď po krátkom zobudení. Rovnaký tvar pozná Budiky.kt. */
export interface Hlasenie {
  /** Novšie s tým istým kľúčom nahradí staršie. */
  readonly kluc: 'nakup' | 'pridelene'
  readonly nadpis: string
  readonly text: string
  /** Čo ukáže zamknutá obrazovka, keď v telefóne človek skrýva citlivý obsah. */
  readonly verejny: string
  readonly kam: string
}

/** Čo robí aplikácia pre Android, keď otvorená nie je: nákup na ploche a krátke zobudenie (docs/rozhodnutia/0020). */
export interface PlochaTelefonu {
  /** `daSa`: telefón ho vie pridať z aplikácie; `pridany`: aspoň jeden už na ploche je. */
  stav(): Promise<{ readonly daSa: boolean; readonly pridany: boolean }>
  /** Telefón sa ešte opýta sám; ako sa človek rozhodol, nepovie. */
  pridaj(): Promise<VysledokUkonu>
  /**
   * Kto si ho na plochu nedal, tomu sa nič neuloží ani nenakreslí. Bez obsahu ukáže len „Otvor Poznámkovník“.
   * `prevzate` sú Id odškrtnutých vecí, ktoré už jadro uložilo; telefón na ne zabudne.
   */
  ukaz(obsah: ObsahPlochy | undefined, prevzate?: readonly string[]): Promise<void>
  /**
   * Čo človek odškrtol na ploche a jadro to ešte neuložilo. Odvtedy to na ploche vrátiť nejde. Bez `hned` sa počká, kým
   * človek pár sekúnd neťukne, aby stihol opraviť preklik a riadky sa mu pod prstom neposunuli.
   */
  odskrtnute(hned: boolean): Promise<readonly OdskrtnuteNaPloche[]>
  /** `kanal`: ako sa druh týchto upozornení volá v nastaveniach telefónu. Bez povolenia telefón neukáže nič. */
  ohlas(co: { readonly kanal: string; readonly hlasenia: readonly Hlasenie[] }): Promise<void>
  /** Telefón aplikáciu na pozadí na chvíľu zobudil; po splnení ju zase uspí. Vracia zrušenie. */
  priZobudeni(praca: () => Promise<void>): () => void
}

/** Skratka, ktorá platí v celom systéme; `kod` je číslo klávesu vo Windows (`KeyboardEvent.keyCode`). */
export interface Skratka {
  readonly ctrl: boolean
  readonly alt: boolean
  readonly shift: boolean
  readonly kod: number
}

/** Kde je lístok na ploche: v bodoch bez mierky od ľavého horného rohu monitora, na ktorom ho človek nechal. */
export interface MiestoListka {
  readonly monitor: string
  readonly x: number
  readonly y: number
  readonly sirka: number
  readonly vyska: number
}

export interface VzhladOkna {
  readonly tmavy: boolean
  /** `#rrggbb` */
  readonly farba: string
}

/** Čo sa hlavné okno dozvie o lístku. */
export type UdalostListka =
  /** Text správy pozná len app/src/listok/spravy.ts. */
  | { readonly co: 'sprava'; readonly cislo: number; readonly text: string }
  | { readonly co: 'posunuty'; readonly cislo: number; readonly miesto: MiestoListka }
  /** Človek ho zavrel cez systém (Alt + F4). */
  | { readonly co: 'zavrety'; readonly cislo: number }
  /** Pustil na lístok súbory myšou. `odmietnute`: niektorý sa pridať nedá (program, sieťový priečinok, neznámy druh). */
  | { readonly co: 'subory'; readonly cislo: number; readonly subory: readonly SuborZPocitaca[]; readonly odmietnute: boolean }

/** Súbor, na ktorý má aplikácia odkaz. Kde naozaj je, vie len obal; stránka jeho cestu nikdy nedostane (docs/rozhodnutia/0024). */
export interface SuborZPocitaca {
  readonly id: string
  /** Meno súboru aj s príponou. */
  readonly meno: string
  /** Malými písmenami a bez bodky; prázdna pri priečinku. */
  readonly pripona: string
}

/** Okná lístkov na ploche (docs/rozhodnutia/0023). Obal ich otvára, ukladá na miesto a podáva správy; obsah im posiela táto stránka. */
export interface OknaListkov {
  pocuvaj(prijemca: (u: UdalostListka) => void): Promise<void>
  /**
   * Otvorí okno lístka; kým ho `ukaz` neukáže, nevidno ho. Bez miesta ho vyberie obal. `nadpis` okna vidia aj iné programy,
   * nesmie v ňom byť nič z poznámky.
   */
  otvor(novy: { readonly cislo: number; readonly nadpis: string; readonly miesto?: MiestoListka }, vzhlad: VzhladOkna): Promise<void>
  posli(cislo: number, text: string): Promise<void>
  /** `dopredu`: dá sa doň hneď písať. Inak sa ukáže a nikomu nevezme klávesnicu. */
  ukaz(cislo: number, dopredu: boolean): Promise<void>
  vzhlad(cislo: number, vzhlad: VzhladOkna): Promise<void>
  zavri(cislo: number): Promise<void>
  /** Okno Windows na výber súborov nad lístkom. Prázdny výber: človek ho zavrel. */
  vyberSubory(cislo: number): Promise<{ readonly subory: readonly SuborZPocitaca[]; readonly odmietnute: boolean }>
  /** `niet`: súbor na svojom mieste už nie je. */
  otvorSubor(id: string): Promise<'hotovo' | 'niet' | 'nejde'>
  /** Na ostatné súbory obal zabudne. */
  ponechajSubory(ids: readonly string[]): Promise<void>
  /** Webová stránka, e-mail alebo telefón v programe, ktorý má na to človek zvolený. */
  otvorOdkaz(adresa: string): Promise<VysledokUkonu>
}

/** Čo má navyše aplikácia vo Windows (docs/rozhodnutia/0015). Beží pri hodinách aj so zavretým oknom, kým ju človek neukončí. */
export interface PocitacWindows {
  /**
   * Volaj, kým je otvorený účet; dovtedy zavretie okna aplikáciu ukončí. `slova` má ponuka pri hodinách. Po `koniec` sa
   * aplikácia ukončí. Opakované volanie len zmení slová a prijímateľov.
   */
  pripoj(slova: { readonly otvorit: string; readonly zapisat: string; readonly listky: string; readonly ukoncit: string }, volaj: { zapis(): void; zavrete(): void; koniec(): Promise<unknown> }): void
  odpoj(): void
  /** Ukáže jednu vetu ako oznámenie systému; bez `zvuk` potichu. */
  povedz(nadpis: string, text: string, zvuk?: boolean): Promise<VysledokUkonu>
  /** Smú oznámenia zaznieť? Platí do ukončenia aplikácie, po spustení sú bez zvuku. */
  zvuk(ano: boolean): Promise<void>
  /** Spúšťa sa s Windows? S hodnotou to najprv nastaví. */
  spustanie(zapnut?: boolean): Promise<boolean>
  /** Vie si táto zostava nájsť a nainštalovať novú verziu? Bez podpisového kľúča nie. */
  aktualizujeSa(): Promise<boolean>
  /** Bez skratky ju vypne. Pri „obsadena“ ostala tá doterajšia. */
  skratka(skratka: Skratka | null): Promise<'hotovo' | 'obsadena' | 'nejde'>
  /** Ukáže hlavné okno a dá ho dopredu. */
  ukazOkno(): Promise<void>
  readonly listky: OknaListkov
}

/** Čítanie nahlas. Text pritom neodíde na internet, preto číta len hlas, ktorý beží v zariadení (docs/rozhodnutia/0012). */
export interface HlasZariadenia {
  /**
   * Prečíta text a nahradí, čo sa číta teraz. `koniec` sa zavolá, keď dočíta sám, nie po `zastav`. Vráti `false`, keď
   * zariadenie pre tento jazyk hlas bez internetu nemá.
   */
  citaj(text: string, jazyk: string, koniec: () => void): Promise<boolean>
  zastav(): void
  /** Pripraví zoznam hlasov, aby sa prvé čítanie začalo hneď. Kde netreba, chýba. */
  priprav?(): void
  /** Otvorí v zariadení nastavenia hlasu. Prehliadač to nevie, tam chýba. */
  nastavenia?(): Promise<VysledokUkonu>
}

/** Čo prišlo zvonku: zdieľaním, zo schránky, z fotoaparátu alebo pretiahnutím. Nič z toho nie je dôveryhodné. */
export interface Prijate {
  readonly text: string
  /** Môžu prísť neskôr než text. Čo sa nedalo prečítať, je prázdny súbor. */
  readonly fotky?: readonly File[] | Promise<readonly File[]>
}

export interface ObalPlatformy {
  readonly platforma: Platforma
  /** Verzia aplikácie, napr. "0.1.0". */
  readonly verzia: string
  /** Názov zariadenia, ktorý uvidia ostatní, napr. "Samsung A54" alebo "Chrome, Windows". */
  nazovZariadenia(): Promise<string>

  /** Bezpečné uloženie kľúčov (0003 §8). */
  readonly uschova: Uschova

  /** Dá sa otvoriť systémové okno zdieľania? */
  readonly vieZdielat: boolean
  zdielaj(co: { readonly nazov: string; readonly text: string }): Promise<VysledokUkonu>
  /** Uloží súbor tam, kde ho človek nájde (Stiahnuté, výber priečinka, okno zdieľania). */
  ulozSubor(nazov: string, obsah: Blob): Promise<VysledokUlozenia>
  /** Vytlačí to, čo je práve určené na tlač (`@media print`). */
  vytlac(): Promise<VysledokUkonu>
  skopiruj(text: string): Promise<VysledokUkonu>
  /** Čo je v schránke. Volaj hneď v ťuknutí, inak to prehliadač odmietne; keď schránku prečítať nesmie, skončí chybou. */
  zoSchranky(): Promise<Prijate>

  /**
   * Otvorí zadný fotoaparát a pustí obraz do `video`. Odmietnutie hodí chybu s menom
   * `NotAllowedError`, chýbajúci fotoaparát `NotFoundError`. Vrátená funkcia fotoaparát vypne.
   */
  otvorFotoaparat(video: HTMLVideoElement): Promise<() => void>

  /** Nechá obrazovku svietiť (režim v obchode). Vrátená funkcia to zruší. */
  nechajSvietit(): Promise<() => void>

  /** Otvorí výber televízora v systéme (prenos obrazovky). Prehliadač to nevie, tam chýba (0033). */
  televizor?(): Promise<VysledokUkonu>

  /** Chýba, keď zariadenie čítať nahlas nevie vôbec. */
  readonly hlas?: HlasZariadenia

  /** Prechod do pozadia a späť. Vracia zrušenie. */
  priPozadi(volaj: (vPozadi: boolean) => void): () => void

  instalacia(): Instalacia
  /** Zavolá sa, keď sa zmení odpoveď `instalacia()`. */
  priInstalacii(volaj: () => void): () => void
  nainstaluj(): Promise<VysledokUkonu>

  /** Požiada systém, aby dáta aplikácie sám nemazal. */
  chranUlozisko(): Promise<boolean>

  /** Novšia verzia čaká. Vracia zrušenie. O tom, kedy ju použiť, rozhoduje lib/aktualizacia.ts. */
  priNovejVerzii(volaj: (nova: NovaVerzia) => void): () => void
  /** Zistí to hneď, na pokyn človeka. */
  skontrolujVerziu(): Promise<VysledokKontroly>
  /** Pri štarte prevezme verziu, ktorá sa stiahla naposledy. Stránka sa pritom raz obnoví. */
  dokonciPriStarte?(smie: () => Promise<boolean>): Promise<void>
  /** Návrat na predošlú verziu, keď nová nefunguje. Má ju len web. */
  readonly predosla?: { je(): Promise<boolean>; vrat(): Promise<boolean> }
  /**
   * Stiahne novú verziu a vybaví, čo na jej použitie treba. Trvá aj minúty a aplikácia sa pritom dá používať.
   * `postup` je 0 až 1; po `zrus` skončí chybou s kódom „zrusene“. Má ju len obal, ktorý sťahuje celý súbor.
   */
  pripravNovuVerziu?(postup: (podiel: number) => void, zrus: AbortSignal): Promise<void>
  /**
   * Prejde na čakajúcu verziu; volaj až po uložení rozpísaného. V obale sa splní, len čo systém ukáže svoje okno.
   * Ako sa v ňom človek rozhodol, povie `vysledok`; keď z okna odíde, nemusí prísť nikdy.
   */
  prejdiNaNovuVerziu(): Promise<{ readonly vysledok: Promise<void> } | void>

  /** Číslo na ikone na ploche; 0 ho zruší. Chýba, kde to systém nevie. */
  odznak?(pocet: number): void

  /** Chýba tam, kde upozornenia nejdú cez prehliadač. */
  readonly webPush?: WebPush
  /** Android a Windows. */
  readonly telefon?: Telefon
  /** Len Android. */
  readonly plocha?: PlochaTelefonu
  readonly windows?: PocitacWindows
  /** Ktoré upozornenia ukázal systém sám, bez otvorenej aplikácie; každé vráti raz. Chýba, kde to nevie. */
  ukazane?(): Promise<readonly UkazaneUpozornenie[]>

  /** Text alebo fotky, ktoré človek poslal do Poznámkovníka z inej aplikácie. Bez pomocného skriptu v prehliadači chýba. */
  priZdielanomTexte?(volaj: (co: { readonly nazov?: string; readonly text: string; readonly fotky?: Promise<readonly File[]> }) => void): () => void
}
