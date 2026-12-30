// SPDX-License-Identifier: MPL-2.0
//
// Zvonček nákupu (0019): ako sa rodina dozvie o novej veci v spoločnom zozname aj so zavretou aplikáciou. Zariadenie si
// uloží na server vlastný zašifrovaný balík s pevnou vetou; kto do zoznamu pridá, pošle len „zazvoň“.
// Zvonček pridelenej pripomienky (0022) je druhý, rovnakého tvaru, s vlastnými správami: hlavičky sú prísne a verzia 0.3.0
// by nové pole v správe nákupu odmietla.

import { DLZKA_BALIKA_UPOZORNENIA, DLZKA_KLUCA_ODBERU, LISTOK, NAJDLHSIA_ADRESA } from './budiky'
import { DEN, HODINA } from './konstanty'
import { aleboNic, anoNie, bajty, cislo, hex, objekt, type Pole, vzor, zoznam } from './polia'

export const ZVONCEK = {
  /** Lístky na toľko dopredu; potom server na zariadenie zabudne. */
  dopredu: 30 * DEN,
  /** Najdlhšie okno jedného lístka; pri bežných tichých hodinách stačí jedno na deň. */
  okno: 16 * HODINA,
  /** Lístok platí od začiatku okna toľkoto. Služba berie len lístok, ktorému do konca chýba najviac deň. */
  listok: 23 * HODINA,
  okien: 64,
} as const

/** Čas, v ktorom smie server zazvoniť, a lístok pre službu (RFC 8292), ktorý vtedy platí. Na tiché hodiny okno nie je. */
export interface OknoZvonceka {
  readonly od: number
  readonly do: number
  readonly listok: string
}
export interface SpravaZvoncek {
  /** Odtlačok všetkého, od čoho zvonček závisí; podľa neho zariadenie zistí, že na serveri má starý. */
  readonly podpis: string
  /** `null` = zariadenie už zvoniť nemá, server naň zabudne. */
  readonly adresa: string | null
  readonly kluc: Uint8Array | null
  /** Zvoniť znova, kým sa človek na zoznam nepozrie. */
  readonly opakovat: boolean
  readonly okna: readonly OknoZvonceka[]
  /** Jeden balík; pri zrušení žiadny. */
  readonly upozornenia: readonly Uint8Array[]
}
export interface SpravaZvoncekMam {
  /** `null` = server zvonček zariadenia nemá. */
  readonly podpis: string | null
  /** Koniec posledného okna. */
  readonly do: number
  /** Služba odber odmietla; zariadenie si musí vypýtať nový. */
  readonly zruseny: boolean
}

const podpis = hex(8)

export const hlavickaZvonceka: Pole<Omit<SpravaZvoncek, 'upozornenia'>> = objekt({
  podpis,
  adresa: aleboNic(vzor(/^[\x21-\x7e]+$/, NAJDLHSIA_ADRESA)),
  kluc: aleboNic(bajty(DLZKA_KLUCA_ODBERU)),
  opakovat: anoNie,
  okna: zoznam(objekt<OknoZvonceka>({ od: cislo(), do: cislo(), listok: vzor(LISTOK, 600) }), ZVONCEK.okien),
})
export const hlavickaZvoncekMam: Pole<SpravaZvoncekMam> = objekt({ podpis: aleboNic(podpis), do: cislo(), zruseny: anoNie })

/** Zvonček má adresu, kľúč, aspoň jedno okno a jeden celý balík; zrušenie nič z toho. Okná idú za sebou. */
export const jeUplnyZvoncek = (s: SpravaZvoncek): boolean =>
  s.adresa === null
    ? s.kluc === null && s.okna.length === 0 && s.upozornenia.length === 0
    : s.kluc !== null && s.okna.length > 0 && s.upozornenia.length === 1 && s.upozornenia[0]!.length === DLZKA_BALIKA_UPOZORNENIA &&
      s.okna.every((o, i) => o.od < o.do && o.do - o.od <= ZVONCEK.okno && (i === 0 || s.okna[i - 1]!.do <= o.od))
