// SPDX-License-Identifier: MPL-2.0
//
// Správy medzi klientom a objektom `Priestor` (0002 §4). Binárny rámec:
//   typ (1) | dĺžka hlavičky (4, big-endian) | hlavička JSON | telo
// Telo je buď prázdne, alebo jeden výrok, alebo zoznam položiek s 4-bajtovou dĺžkou pred každou.
// Dekodér nerozoberá obálky, záznamy ani balíky: vráti ich ako bajty, aby jedna chybná alebo
// novšia položka nezhodila celú správu. Rozoberá ich `dekodujObalku`, `dekodujZaznam`, `dekodujBalik`.

import { bajtyNaText, type Bajty, Citac, dekodujZoznam, kodujZoznam, spoj, textNaBajty, Zapisovac } from './bajty'
import { BUDIKY, DLZKA_BALIKA_UPOZORNENIA, hlavickaBudikov, hlavickaBudikyMam, jeUplna, type SpravaBudiky, type SpravaBudikyMam } from './budiky'
import { ChybaProtokolu, poskodene, velke } from './chyba'
import { DEN, LIMITY } from './konstanty'
import { aleboNic, anoNie, bajty, cislo, hex, id, jedno, mapaId, nepovinne, objekt, type Pole, u32, vzor, zoznam } from './polia'
import {
  DLZKA_KARTY, DLZKA_KARTY2, DLZKA_NONCE_VYZVY, DLZKA_OSVEDCENIA, DLZKA_OSVEDCENIA2, DLZKA_PODPISU, DLZKA_PODPISU2,
} from './podpisy'
import type { CisloOkruhu, DruhPriestoruNaSieti, IdHex, RolaClena } from './typy'
import { hlavickaZvonceka, hlavickaZvoncekMam, jeUplnyZvoncek, type SpravaZvoncek, type SpravaZvoncekMam } from './zvoncek'

/** Prvých 8 bajtov SHA-256 uloženej obálky ako hex (0002 §4.3). */
export type Stopa = string
export const DLZKA_STOPY = 8

/**
 * Čo o svojich neodoslaných zmenách hovorí zariadenie (0008). Časy sú trvania, takže nezáležia od jeho hodín.
 * Kód je príčina, ak ju zariadenie vie: 0 nevie, 1 pomalé pripojenie, 3 server dnes viac neprijme, 5 v zariadení došlo
 * miesto, 6 čaká na kľúč, 7 server zmeny odmietol. Kód 2 (odpojilo sa skôr, než odoslalo) dáva len server a 4
 * (stará verzia) sa neposiela, lebo také zariadenie server nepustí. Neznámy kód z novšej aplikácie nie je chyba.
 */
export interface Caka {
  readonly okruh: CisloOkruhu
  /**
   * Dokumenty, ktoré čakajú, bez ohľadu na druh: server sa z nich nesmie dozvedieť, čo je zoznam a čo poznámka. Id
   * vidí aj na obálkach. Prijímateľ podľa nich výstrahu ukáže len pri zozname, ktorého sa týka.
   */
  readonly doky: readonly IdHex[]
  readonly pocet: number
  /** Ako dlho už zmeny čakajú, v ms. */
  readonly vek: number
  /** Za koľko ms majú prísť, ak je všetko v poriadku. Dovtedy sa nikomu nič neukáže. */
  readonly este: number
  readonly kod: number
}
/** Predzvesť iného zariadenia; `od` a `do` sú v hodinách servera. */
export interface PredzvestServera extends Omit<Caka, 'vek' | 'este'> {
  readonly zariadenie: IdHex
  readonly clen: IdHex
  readonly od: number
  readonly do: number
}

// ───────────── Klient → server ─────────────

export interface SpravyKlienta {
  /** Odpoveď na `vyzva`; `podpis` zariadenia nad `textAhoj`. Odpoveď: `vitaj`. */
  ahoj: { readonly protokol: number; readonly aplikacia: string; readonly osvedcenie: Uint8Array; readonly podpis: Uint8Array }
  /**
   * Založenie priestoru, ktorý na serveri nie je (`vyzva.generacia === null`), aj jeho obnova zdola (0002 §11).
   * `karta` je karta zakladateľa, `zaznamy` celá známa reťaz (pri súkromnom priestore prázdny zoznam),
   * `podpis` zariadenia nad `textZaloz`. Spojenie zároveň prihlási. Odpoveď: `vitaj`.
   */
  zaloz: {
    readonly protokol: number
    readonly aplikacia: string
    readonly druh: DruhPriestoruNaSieti
    readonly karta: Uint8Array
    readonly osvedcenie: Uint8Array
    readonly podpis: Uint8Array
    readonly zaznamy: readonly Uint8Array[]
  }
  /**
   * `prilohy`: pri náhrobkoch Id príloh dokumentu. `zostava`: ďalšie zmeny okruhu ešte čakajú, predzvesť preto
   * platí ďalej; bez neho ju prijatá dávka zruší. Odpoveď: `prijate` alebo `chyba`.
   */
  posli: {
    readonly cislo: number
    readonly okruh: CisloOkruhu
    readonly zostava?: boolean | undefined
    readonly prilohy?: Readonly<Record<IdHex, readonly IdHex[]>> | undefined
    readonly obalky: readonly Uint8Array[]
  }
  /** `od` = kurzor (posledné por, ktoré klient má; 0 = nič), `stopa` riadku `od`, pri `od = 0` `null`. Odpoveď: jedna `zmeny`. */
  daj: {
    readonly okruh: CisloOkruhu
    readonly od: number
    readonly stopa: Stopa | null
    /** Najviac toľko bajtov v odpovedi (jedna obálka príde vždy); žiada si to zariadenie na veľmi pomalej sieti. */
    readonly najviac?: number | undefined
  }
  /** Jeden nový záznam reťaze. Odpoveď: `zaznamy` s tým istým záznamom, dostanú ho všetky spojenia. */
  clenstvo: { readonly n: number; readonly zaznam: Uint8Array }
  /** Záznamy od `n = od` vrátane. Odpoveď: `zaznamy`. */
  daj_clenstvo: { readonly od: number }
  /** Nová epocha okruhu; `n` = hlava reťaze. Odpoveď: `nova_epocha`, dostanú ju všetky spojenia s právom na okruh. */
  epocha: { readonly okruh: CisloOkruhu; readonly nova: number; readonly n: number; readonly baliky: readonly Uint8Array[] }
  /** Balíky všetkých epoch okruhu pre jedného člena. Odpoveď: `hotovo`. */
  odovzdaj_okruh: { readonly okruh: CisloOkruhu; readonly pre: IdHex; readonly baliky: readonly Uint8Array[] }
  /** Odpoveď: `kluce`. */
  daj_kluce: { readonly okruh: CisloOkruhu }
  /** `vyrok` podľa `kodujZablokuj`. Odpoveď: `hotovo`. */
  zablokuj: { readonly vyrok: Uint8Array }
  zmaz_prilohu: { readonly id: IdHex }
  /** `vyrok` podľa `kodujZmazPriestor`. Odpoveď: `chyba zmazany_priestor` všetkým spojeniam a zatvorenie. */
  zmaz_priestor: { readonly vyrok: Uint8Array }
  /**
   * Prechod súkromného priestoru na ochranu 2 (0026 §4.1). Platí naveky; rovnaká karta poslaná znova je v poriadku.
   * Odpoveď: `hotovo` a zatvorenie všetkých spojení priestoru, ďalej sa prihlasuje protokolom 2.
   */
  povys: { readonly zaznam: Uint8Array }
  /**
   * Predzvesť: v okruhu mám zmeny, ktoré ešte neodišli; `pocet = 0` ju ruší. Posiela sa len serveru, ktorý poslal
   * `predzvesti`. Je to len informácia; bez odpovede.
   */
  caka: Caka
  /**
   * Zmena zoznamu upozornení mojich zariadení (0009 B1), len v súkromnom priestore a len serveru, ktorý poslal
   * `budiky_mam`. Zmení sa celá alebo vôbec. Odpoveď: `budiky_mam` všetkým spojeniam, alebo `chyba`.
   */
  budiky: SpravaBudiky
  /**
   * Zvonček tohto zariadenia (0019), len v priestore rodiny a len serveru, ktorý poslal `zvoncek_mam`. Odpoveď:
   * `zvoncek_mam` alebo `chyba`.
   */
  zvoncek: SpravaZvoncek
  /** V okruhu pribudla vec do nákupu, zazvoň zvončekom ostatných členov. Bez odpovede. */
  zazvon: { readonly okruh: CisloOkruhu }
  /** Človek nové veci videl; čo čaká na zazvonenie jeho zariadeniam, neplatí. Bez odpovede. */
  videne: object
  /**
   * Zvonček pridelených pripomienok tohto zariadenia (0022); tvar a pravidlá má ako `zvoncek`. Len v priestore rodiny a
   * len serveru, ktorý poslal `zvoncek_pripomienky_mam`. Odpoveď: `zvoncek_pripomienky_mam` alebo `chyba`.
   */
  zvoncek_pripomienky: SpravaZvoncek
  /** Týmto členom som pridelil pripomienku, zazvoň im. Koľko ich bolo a ktoré, server nevie. Bez odpovede. */
  pridelene: { readonly komu: readonly IdHex[] }
  /** Človek videl, čo mu kto pridelil; čo čaká na zazvonenie jeho zariadeniam, neplatí. Bez odpovede. */
  pridelene_videne: object
}

// ───────────── Server → klient ─────────────

export interface StavOkruhu {
  readonly okruh: CisloOkruhu
  readonly por_max: number
  /** `null` = po strate servera ju ešte nenastavil hlavný účet; do okruhu sa nedá posielať (0002 §11). */
  readonly epocha: number | null
}
export interface Kvoty {
  /** Bajty. */
  readonly zmeny: number
  readonly zmeny_max: number
  readonly prilohy: number
  readonly prilohy_max: number
}
/** Zariadenie vlastného účtu, ako ho pozná server. */
export interface ZnameZariadenie {
  readonly zariadenie: IdHex
  /** Posledné spojenie s presnosťou na deň. */
  readonly naposledy: number
  /** Čas z výroku o zablokovaní. */
  readonly zablokovane?: number | undefined
}

export type KodOdmietnutia =
  | 'zmazany' // dokument má trvalý náhrobok
  | 'epocha'
  | 'bez_prava'
  | 'plny'
  | 'preplnene'
  | 'nespravne'
export type VysledokObalky =
  | { readonly dok: IdHex; readonly por: number }
  | { readonly dok: IdHex | null; readonly kod: KodOdmietnutia }

export type KodChybyServera =
  | 'neznamy_clen'
  | 'zablokovane'
  | 'zmazany_priestor'
  | 'stary_protokol'
  | 'stara_aplikacia'
  | 'existuje' // `zaloz` priestoru, ktorý medzitým založil niekto iný; klient sa pripojí znova
  | 'plny'
  | 'preplnene'
  | 'pomalsie'
  | 'generacia'
  | 'epocha'
  | 'clenstvo'
  | 'bez_prava'
  | 'nespravne'

export interface SpravyServera {
  /** Prvá správa na spojení. `generacia = null`: priestor na serveri nie je. */
  vyzva: {
    readonly nonce: Uint8Array
    readonly generacia: IdHex | null
    readonly cas_servera: number
    readonly protokol_min: number
    readonly protokol_max: number
    readonly aplikacia_min: string
  }
  vitaj: {
    readonly generacia: IdHex
    readonly rola: RolaClena
    /** Číslo posledného záznamu reťaze; `null` pri súkromnom priestore, ktorý reťaz nemá. */
    readonly clenstvo_n: number | null
    /** Len okruhy, na ktoré má rola právo. */
    readonly okruhy: readonly StavOkruhu[]
    /** Server prijíma prílohy. */
    readonly prilohy: boolean
    readonly kvoty: Kvoty
    /** Všetky zariadenia tohto účtu; nové spozná klient porovnaním so svojím zoznamom, aj keď bol offline. */
    readonly zariadenia: readonly ZnameZariadenie[]
    /** Len hlavnému účtu: členovia s právom na okruh, ktorým chýba balík niektorej epochy (0003 §7.1). */
    readonly chybaju_kluce?: readonly { readonly clen: IdHex; readonly okruh: CisloOkruhu }[] | undefined
  }
  /**
   * Výsledky v poradí odoslaných obálok; prijaté majú za sebou idúce `por`. `stopa` patrí poslednej
   * prijatej, `null`, ak sa neprijala žiadna. Ak server niektorú odmietol kódom `epocha` alebo
   * `preplnene`, príde hneď za tým aj `chyba` s podrobnosťou.
   */
  prijate: {
    readonly cislo: number
    readonly okruh: CisloOkruhu
    readonly vysledky: readonly VysledokObalky[]
    readonly stopa: Stopa | null
  }
  /** Obálky od iného spojenia. `od` je por prvej, `stopa` poslednej; `por = od + poradie`. */
  nove: { readonly okruh: CisloOkruhu; readonly od: number; readonly stopa: Stopa; readonly obalky: readonly Uint8Array[] }
  /**
   * Odpoveď na `daj`. `od` je por prvej obálky (= žiadané `od` + 1), `do` posledné por po tejto dávke
   * (nový kurzor) a `stopa` jeho stopa. Prázdny rad: `do = od − 1`, bez obálok. Kým `koniec` nie je
   * `true`, klient pošle ďalšie `daj`.
   */
  zmeny: {
    readonly okruh: CisloOkruhu
    readonly od: number
    readonly do: number
    readonly koniec: boolean
    readonly stopa: Stopa | null
    readonly obalky: readonly Uint8Array[]
  }
  /** Záznamy reťaze od čísla `od`: odpoveď na `daj_clenstvo` aj oznámenie nového záznamu. */
  zaznamy: { readonly od: number; readonly zaznamy: readonly Uint8Array[] }
  nova_epocha: { readonly okruh: CisloOkruhu; readonly epocha: number }
  kluce: { readonly okruh: CisloOkruhu; readonly epocha: number | null; readonly baliky: readonly Uint8Array[] }
  /** K účtu sa prvý raz pripojilo zariadenie; posiela sa ostatným spojeniam tej istej identity. */
  nove_zariadenie: { readonly zariadenie: IdHex }
  /**
   * Koľko ďalších zariadení je práve pripojených: moje a ostatných členov. Príde po prihlásení a pri každej
   * zmene. Podľa nej klient volí, ako dlho zbierať zmeny; starší klient ju ako neznámu ignoruje (0006).
   */
  pritomni: { readonly moje: number; readonly ini: number }
  /**
   * Všetky predzvesti, ktoré sa zariadenia týkajú, vrátane jeho vlastných po predošlom spojení. Príde po každom
   * prihlásení, aj prázdna, a pri každej zmene; vždy nahrádza predošlú. Ukázať sa má, až keď je kód aspoň 2 alebo
   * keď uplynie `do`.
   */
  predzvesti: { readonly zoznam: readonly PredzvestServera[] }
  /**
   * Upozornenia, ktoré má server doručiť. Príde po prihlásení do súkromného priestoru, po každej zmene a po doručení.
   * Server, ktorý upozornenia nedoručuje (starší alebo s vypnutým nastavením), ju nepošle nikdy.
   */
  budiky_mam: SpravaBudikyMam
  /** Zvonček tohto zariadenia. Príde po prihlásení do priestoru rodiny a po každej zmene; server, ktorý nedoručuje, ju nepošle. */
  zvoncek_mam: SpravaZvoncekMam
  /** To isté o zvončeku pridelených pripomienok (0022); server, ktorý ho nepozná, ju nepošle. */
  zvoncek_pripomienky_mam: SpravaZvoncekMam
  /** Riadiaca správa bola vykonaná. */
  hotovo: { readonly na: 'odovzdaj_okruh' | 'zablokuj' | 'povys' }
  chyba: {
    readonly kod: KodChybyServera
    /** Na ktorú správu je to odpoveď; chýba, ak sa nedala prečítať. */
    readonly na?: TypSpravyKlienta | undefined
    /** `posli.cislo`, ak ide o odpoveď na `posli`. */
    readonly cislo?: number | undefined
    readonly okruh?: CisloOkruhu | undefined
    /** Čas UTC v ms: pri `preplnene` a `pomalsie`. */
    readonly skus_po?: number | undefined
    /** Pri `epocha`. */
    readonly aktualna?: number | null | undefined
    /** Číslo posledného záznamu pri `clenstvo`. */
    readonly n?: number | undefined
    /** Dôkaz pri `zablokovane` (`dekodujZablokuj`) a `zmazany_priestor` (`dekodujZmazPriestor`). */
    readonly vyrok?: Uint8Array | undefined
  }
}

export type TypSpravyKlienta = keyof SpravyKlienta
export type TypSpravyServera = keyof SpravyServera
export type SpravaKlienta = { [K in TypSpravyKlienta]: { readonly typ: K } & SpravyKlienta[K] }[TypSpravyKlienta]
export type SpravaServera = { [K in TypSpravyServera]: { readonly typ: K } & SpravyServera[K] }[TypSpravyServera]

// ───────────── Popis na sieti ─────────────

type MenoTela = 'obalky' | 'zaznamy' | 'baliky' | 'upozornenia' | 'zaznam' | 'vyrok'
/** Telo, ktoré je zoznam: najviac položiek, najviac bajtov na položku. */
const ZOZNAMY: Partial<Record<MenoTela, readonly [number, number]>> = {
  // Veľkosť jednotlivej obálky posudzuje `dekodujObalku`, aby odmietnutie patrilo len jej.
  obalky: [LIMITY.obalokVDavke, LIMITY.ramec],
  // Koľko smie mať ktorý formát, posudzuje jeho čítanie; tu platí väčší z nich.
  zaznamy: [LIMITY.zaznamovVSprave, LIMITY.zaznam2],
  baliky: [LIMITY.balikovVSprave, LIMITY.balik2],
  upozornenia: [BUDIKY.naZariadenie, DLZKA_BALIKA_UPOZORNENIA],
}

interface Popis {
  readonly cislo: number
  readonly hlavicka: Pole<object>
  readonly telo?: MenoTela
}
const popis = <H extends object>(cisloTypu: number, hlavicka: Pole<H>, telo?: MenoTela): Popis => ({
  cislo: cisloTypu,
  hlavicka: hlavicka as unknown as Pole<object>,
  ...(telo ? { telo } : {}),
})
type Hlavicka<T> = Omit<T, MenoTela>

const okruh: Pole<CisloOkruhu> = jedno(0, 1)
/** Bajty jednej z dvoch pevných dĺžok: formát ochrany 1 alebo 2. Či sedí s `protokol`, posúdi čítanie formátu. */
const jednoZ = (dlzka1: number, dlzka2: number): Pole<Uint8Array> => ({
  doJson: (h) => bajty(h.length === dlzka2 ? dlzka2 : dlzka1).doJson(h),
  zJson: (j) => bajty(typeof j === 'string' && j.length === Math.ceil((dlzka2 * 4) / 3) ? dlzka2 : dlzka1).zJson(j),
})
const stopa = hex(DLZKA_STOPY)
const verziaAplikacie = vzor(/^\d{1,5}\.\d{1,5}\.\d{1,5}(-[0-9A-Za-z.]{1,20})?$/, 40)
const rola: Pole<RolaClena> = jedno('hlavny', 'dospely', 'dieta', 'zariadenie')
const druhPriestoru: Pole<DruhPriestoruNaSieti> = jedno('sukromny', 'rodina')

const typyKlienta = [
  'ahoj', 'zaloz', 'posli', 'daj', 'clenstvo', 'daj_clenstvo', 'epocha', 'odovzdaj_okruh', 'daj_kluce',
  'zablokuj', 'zmaz_prilohu', 'zmaz_priestor', 'caka', 'budiky', 'zvoncek', 'zazvon', 'videne',
  'zvoncek_pripomienky', 'pridelene', 'pridelene_videne', 'povys',
] as const satisfies readonly TypSpravyKlienta[]

const caka = { okruh, doky: zoznam(id, LIMITY.dokumentovVPredzvesti), pocet: u32, kod: cislo(99) }

const KLIENT: Readonly<Record<TypSpravyKlienta, Popis>> = {
  ahoj: popis(1, objekt<SpravyKlienta['ahoj']>({
    protokol: u32, aplikacia: verziaAplikacie, osvedcenie: jednoZ(DLZKA_OSVEDCENIA, DLZKA_OSVEDCENIA2), podpis: jednoZ(DLZKA_PODPISU, DLZKA_PODPISU2),
  })),
  zaloz: popis(2, objekt<Hlavicka<SpravyKlienta['zaloz']>>({
    protokol: u32, aplikacia: verziaAplikacie, druh: druhPriestoru, karta: jednoZ(DLZKA_KARTY, DLZKA_KARTY2),
    osvedcenie: jednoZ(DLZKA_OSVEDCENIA, DLZKA_OSVEDCENIA2), podpis: jednoZ(DLZKA_PODPISU, DLZKA_PODPISU2),
  }), 'zaznamy'),
  posli: popis(3, objekt<Hlavicka<SpravyKlienta['posli']>>({
    cislo: u32, okruh, zostava: nepovinne(anoNie), prilohy: nepovinne(mapaId(zoznam(id, LIMITY.prilohNaDokument), LIMITY.obalokVSprave)),
  }), 'obalky'),
  daj: popis(4, objekt<SpravyKlienta['daj']>({ okruh, od: cislo(), stopa: aleboNic(stopa), najviac: nepovinne(u32) })),
  clenstvo: popis(5, objekt<Hlavicka<SpravyKlienta['clenstvo']>>({ n: u32 }), 'zaznam'),
  daj_clenstvo: popis(6, objekt<SpravyKlienta['daj_clenstvo']>({ od: u32 })),
  epocha: popis(7, objekt<Hlavicka<SpravyKlienta['epocha']>>({ okruh, nova: u32, n: u32 }), 'baliky'),
  odovzdaj_okruh: popis(8, objekt<Hlavicka<SpravyKlienta['odovzdaj_okruh']>>({ okruh, pre: id }), 'baliky'),
  daj_kluce: popis(9, objekt<SpravyKlienta['daj_kluce']>({ okruh })),
  zablokuj: popis(10, objekt<Hlavicka<SpravyKlienta['zablokuj']>>({}), 'vyrok'),
  zmaz_prilohu: popis(11, objekt<SpravyKlienta['zmaz_prilohu']>({ id })),
  zmaz_priestor: popis(12, objekt<Hlavicka<SpravyKlienta['zmaz_priestor']>>({}), 'vyrok'),
  caka: popis(13, objekt<Caka>({ ...caka, vek: cislo(), este: cislo(DEN) })),
  budiky: popis(14, hlavickaBudikov, 'upozornenia'),
  zvoncek: popis(15, hlavickaZvonceka, 'upozornenia'),
  zazvon: popis(16, objekt<SpravyKlienta['zazvon']>({ okruh })),
  videne: popis(17, objekt<SpravyKlienta['videne']>({})),
  zvoncek_pripomienky: popis(18, hlavickaZvonceka, 'upozornenia'),
  pridelene: popis(19, objekt<SpravyKlienta['pridelene']>({ komu: zoznam(id, LIMITY.clenovRodiny) })),
  pridelene_videne: popis(20, objekt<SpravyKlienta['pridelene_videne']>({})),
  povys: popis(21, objekt<Hlavicka<SpravyKlienta['povys']>>({}), 'zaznam'),
}

const vysledok: Pole<VysledokObalky> = (() => {
  const prijata = objekt<{ dok: IdHex; por: number }>({ dok: id, por: cislo() })
  const odmietnuta = objekt<{ dok: IdHex | null; kod: KodOdmietnutia }>({
    dok: aleboNic(id), kod: jedno('zmazany', 'epocha', 'bez_prava', 'plny', 'preplnene', 'nespravne'),
  })
  const jePrijata = (h: unknown): boolean => typeof h === 'object' && h !== null && 'por' in h
  return {
    doJson: (h) => ('por' in h ? prijata.doJson(h) : odmietnuta.doJson(h)),
    zJson: (j) => (jePrijata(j) ? prijata.zJson(j) : odmietnuta.zJson(j)),
  }
})()

const vyrokVChybe: Pole<Uint8Array> = {
  doJson: (h) => bajty(h.length).doJson(h),
  zJson: (j) => {
    if (typeof j !== 'string' || j.length > 5_000) throw poskodene('výrok')
    return bajty(Math.floor((j.length * 3) / 4)).zJson(j)
  },
}

const SERVER: Readonly<Record<TypSpravyServera, Popis>> = {
  vyzva: popis(65, objekt<SpravyServera['vyzva']>({
    nonce: bajty(DLZKA_NONCE_VYZVY), generacia: aleboNic(id), cas_servera: cislo(), protokol_min: u32, protokol_max: u32,
    aplikacia_min: verziaAplikacie,
  })),
  vitaj: popis(66, objekt<SpravyServera['vitaj']>({
    generacia: id, rola, clenstvo_n: aleboNic(u32),
    okruhy: zoznam(objekt<StavOkruhu>({ okruh, por_max: cislo(), epocha: aleboNic(u32) }), 2),
    prilohy: anoNie,
    kvoty: objekt<Kvoty>({ zmeny: cislo(), zmeny_max: cislo(), prilohy: cislo(), prilohy_max: cislo() }),
    zariadenia: zoznam(objekt<ZnameZariadenie>({ zariadenie: id, naposledy: cislo(), zablokovane: nepovinne(cislo()) }), 500),
    chybaju_kluce: nepovinne(zoznam(objekt<{ clen: IdHex; okruh: CisloOkruhu }>({ clen: id, okruh }), LIMITY.clenovRodiny * 2)),
  })),
  prijate: popis(67, objekt<SpravyServera['prijate']>({
    cislo: u32, okruh, vysledky: zoznam(vysledok, LIMITY.obalokVSprave), stopa: aleboNic(stopa),
  })),
  nove: popis(68, objekt<Hlavicka<SpravyServera['nove']>>({ okruh, od: cislo(), stopa }), 'obalky'),
  zmeny: popis(69, objekt<Hlavicka<SpravyServera['zmeny']>>({
    okruh, od: cislo(), do: cislo(), koniec: anoNie, stopa: aleboNic(stopa),
  }), 'obalky'),
  zaznamy: popis(70, objekt<Hlavicka<SpravyServera['zaznamy']>>({ od: u32 }), 'zaznamy'),
  nova_epocha: popis(71, objekt<SpravyServera['nova_epocha']>({ okruh, epocha: u32 })),
  kluce: popis(72, objekt<Hlavicka<SpravyServera['kluce']>>({ okruh, epocha: aleboNic(u32) }), 'baliky'),
  nove_zariadenie: popis(73, objekt<SpravyServera['nove_zariadenie']>({ zariadenie: id })),
  pritomni: popis(75, objekt<SpravyServera['pritomni']>({ moje: u32, ini: u32 })),
  predzvesti: popis(76, objekt<SpravyServera['predzvesti']>({
    zoznam: zoznam(objekt<PredzvestServera>({ ...caka, od: cislo(), do: cislo(), zariadenie: id, clen: id }), LIMITY.predzvesti),
  })),
  budiky_mam: popis(77, hlavickaBudikyMam),
  zvoncek_mam: popis(78, hlavickaZvoncekMam),
  zvoncek_pripomienky_mam: popis(79, hlavickaZvoncekMam),
  hotovo: popis(74, objekt<SpravyServera['hotovo']>({ na: jedno('odovzdaj_okruh', 'zablokuj', 'povys') })),
  chyba: popis(127, objekt<SpravyServera['chyba']>({
    kod: jedno(
      'neznamy_clen', 'zablokovane', 'zmazany_priestor', 'stary_protokol', 'stara_aplikacia', 'existuje', 'plny',
      'preplnene', 'pomalsie', 'generacia', 'epocha', 'clenstvo', 'bez_prava', 'nespravne',
    ),
    na: nepovinne(jedno(...typyKlienta)),
    cislo: nepovinne(u32), okruh: nepovinne(okruh), skus_po: nepovinne(cislo()), aktualna: nepovinne(aleboNic(u32)),
    n: nepovinne(u32), vyrok: nepovinne(vyrokVChybe),
  })),
}

const podlaCisla = (popisy: Readonly<Record<string, Popis>>): ReadonlyMap<number, readonly [string, Popis]> =>
  new Map(Object.entries(popisy).map(([typ, p]) => [p.cislo, [typ, p] as const]))
const KLIENT_CISLA = podlaCisla(KLIENT)
const SERVER_CISLA = podlaCisla(SERVER)

const DLZKA_UVODU = 5

function koduj(p: Popis, sprava: object): Bajty {
  const hlavicka = textNaBajty(JSON.stringify(p.hlavicka.doJson(sprava)))
  if (hlavicka.length > LIMITY.hlavicka) throw velke('hlavička správy')
  let telo: Uint8Array = new Uint8Array()
  if (p.telo) {
    const obsah = (sprava as Record<string, unknown>)[p.telo]
    telo = ZOZNAMY[p.telo] ? kodujZoznam(obsah as readonly Uint8Array[]) : (obsah as Uint8Array)
  }
  const ramec = spoj(new Zapisovac().u8(p.cislo).u32(hlavicka.length).hotovo(), hlavicka, telo)
  if (ramec.length > LIMITY.ramec) throw velke('správa')
  return ramec
}

function dekoduj(cisla: ReadonlyMap<number, readonly [string, Popis]>, ramec: Uint8Array): object {
  if (ramec.length > LIMITY.ramec) throw velke('správa')
  if (ramec.length < DLZKA_UVODU) throw poskodene('rámec je kratší než úvod')
  const c = new Citac(ramec)
  const najdene = cisla.get(c.u8())
  if (!najdene) throw new ChybaProtokolu('neznamy_typ', 'neznámy typ správy')
  const [typ, p] = najdene
  let json: unknown
  const text = bajtyNaText(c.premenne(LIMITY.hlavicka))
  try {
    json = JSON.parse(text)
  } catch {
    throw poskodene('hlavička nie je JSON')
  }
  const von: Record<string, unknown> = { typ, ...p.hlavicka.zJson(json) }
  if (!p.telo) {
    c.koniec()
    return von
  }
  const telo = ramec.subarray(c.pozicia)
  const limit = ZOZNAMY[p.telo]
  if (limit) von[p.telo] = dekodujZoznam(telo, limit[0], limit[1])
  else {
    if (telo.length === 0) throw poskodene('chýba telo správy')
    if (telo.length > LIMITY.zaznam2) throw velke('telo správy')
    von[p.telo] = new Uint8Array(telo)
  }
  return von
}

export const kodujSpravuKlienta = (s: SpravaKlienta): Bajty => koduj(KLIENT[s.typ], s)
export const kodujSpravuServera = (s: SpravaServera): Bajty => koduj(SERVER[s.typ], s)
export const dekodujSpravuKlienta = (ramec: Uint8Array): SpravaKlienta => {
  const s = dekoduj(KLIENT_CISLA, ramec) as SpravaKlienta
  if (s.typ === 'budiky' && !jeUplna(s)) throw poskodene('budíky')
  if ((s.typ === 'zvoncek' || s.typ === 'zvoncek_pripomienky') && !jeUplnyZvoncek(s)) throw poskodene('zvonček')
  return s
}
export const dekodujSpravuServera = (ramec: Uint8Array): SpravaServera => dekoduj(SERVER_CISLA, ramec) as SpravaServera

/** Dĺžka, ktorú obálky zaberú v tele správy `posli`; klient podľa nej delí odosielanie na dávky. */
export const dlzkaVSprave = (obalka: Uint8Array): number => obalka.length + 4
