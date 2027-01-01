// SPDX-License-Identifier: MPL-2.0
// Dohoda medzi obalom a hrou (docs/rozhodnutia/0029). Obal má hlavičku, voľby, čas, ukladanie, prestávku a výsledok; hra
// má len svoj stôl a pravidlá.

import type { Component } from 'svelte'

/** Oddych, ktorý nie je hra: na úvode je nad hrami a výber kategórie hier sa ho netýka. */
export const KATEGORIE_MIMO = ['tvorive', 'staram', 'akonato', 'objavuj'] as const
export const KATEGORIE_HIER = ['klasika', 'logika', 'karty', 'pamat', 'dvaja'] as const
export type KategoriaHry = (typeof KATEGORIE_HIER)[number] | (typeof KATEGORIE_MIMO)[number]

/** Voľba pred hrou okrem obťažnosti. Názvy sú v textoch hry: `volby.<id>.nazov` a `volby.<id>.<možnosť>`. */
export interface VolbaHry {
  readonly id: string
  readonly moznosti: readonly string[]
  /** Maľované obrázky k možnostiam (mená súborov bez prípony). */
  readonly obrazky?: Readonly<Record<string, string>>
  /** Výsledky s rôznou voľbou sa neporovnávajú. */
  readonly meniVysledok?: true
}

export interface Hra {
  /** Časť adresy #/hry/<id> aj kľúča v zariadení. Po vydaní sa nemení. */
  readonly id: string
  readonly kategoria: KategoriaHry
  /** Odtieň scény titulku (OKLCH 0 až 360). */
  readonly odtien: number
  /** Obrázok titulku, kým nie je `hra-titul-<id>.webp`: meno maľovaného obrázka bez prípony. */
  readonly nahrada: string
  readonly nacitaj: () => Promise<KomponentHry>
  /** Stiahne sa už s úvodom, aby išla bez internetu aj tomu, kto na Hrať ešte neťukol. Zoznam sú mená obrázkov, ktoré k nej patria. */
  readonly vopred?: readonly string[]
  /** Od najľahšej; prvá možnosť je predvolená, ak `predvolena` nehovorí iné. */
  readonly obtaznosti?: readonly string[]
  readonly predvolena?: string
  readonly volby?: readonly VolbaHry[]
  /** Koľkí smú hrať pri jednom zariadení; 1 znamená sám alebo proti zariadeniu. Bez tohto hrá jeden. */
  readonly hraci?: readonly number[]
  /** Čo platí len proti počítaču: `obtaznost` a id volieb. Pri viacerých hráčoch sa to neponúka a výber hráčov je prvý. */
  readonly lenSam?: readonly string[]
  /** Čo sa pamätá ako najlepšie. Pri čase a ťahoch je lepšie menej, pri bodoch viac. */
  readonly vysledok?: 'cas' | 'tahy' | 'body'
  /** Nemá voľby, výsledok ani koniec: má vlastnú hlavičku a celú obrazovku, obal ani úvod hry sa neukážu (Samostatna.svelte). */
  readonly samostatna?: true
  /** Beží v skutočnom čase: má tlačidlo Prestávka a po návrate čaká, kým človek ťukne. */
  readonly nazivo?: true
}

export interface Hrac {
  readonly meno: string
  /** Id zvieratka člena, ak hrá člen rodiny (lib/zvierata.ts). */
  readonly zviera?: string
  /** 0–7, trieda f<farba> */
  readonly farba: number
}

export interface Vysledok {
  readonly vyhra: boolean
  /** Body alebo ťahy; pri čase netreba, meria ho obal. */
  readonly hodnota?: number
  /** Koľkokrát si dal človek pomôcť; taký výsledok sa medzi najlepšie neráta a obal to povie. */
  readonly pomoci?: number
  /** Vlastný nadpis, napr. „Vyhrala Zuzka“ alebo „Remíza“. Bez neho povie obal svoje. */
  readonly nadpis?: string
  /** Veta pod nadpisom. */
  readonly text?: string
}

/** Čo dostane hra od obalu. Každá nová hra je nový komponent, preto si stačí všetko prečítať pri vzniku. */
export interface Stol<S = unknown> {
  readonly obtaznost: string
  readonly volby: Readonly<Record<string, string>>
  readonly hraci: readonly Hrac[]
  /** Stav z `uloz`, keď sa pokračuje; pri novej hre `undefined`. Tvar si hra overí sama. */
  readonly ulozene: S | undefined
  /** `false` pri prestávke, otvorenom okne, na pozadí a po skončení. Reaktívne. */
  readonly bezi: boolean
  /** Odohraný čas v sekundách. Reaktívne. */
  readonly sekund: number
  /** Po každom ťahu (hra v skutočnom čase pri prestávke). Volať sa smie často, zapisuje sa po chvíli. */
  readonly uloz: (stav: S) => void
  /** Hra so zoznamom úloh sem v úlohe dá, ako sa ide späť na zoznam, a na zozname `undefined`. Poslúchne šípka v hlavičke aj tlačidlo späť v telefóne. */
  readonly vyssie: (spat: (() => void) | undefined) => void
  /** Koniec hry: obal zmaže rozohranú, porovná najlepší výsledok a po `odklad` ms ukáže výsledok s konfetami. */
  readonly koniec: (v: Vysledok, odklad?: number) => void
}

export type KomponentHry = Component<{ stol: Stol<never> }>
