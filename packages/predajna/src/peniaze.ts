// SPDX-License-Identifier: MPL-2.0
// Hotovosť: zaokrúhlenie, nominály a výdavok z toho, čo v zásuvke naozaj je. Všetko v centoch.

import { ano, nadol, nie, podiel, sucetZ, type Vysledok } from './zaklad'

/** Bankovky a mince od najväčšej, v centoch. */
export const NOMINALY = [50_000, 20_000, 10_000, 5000, 2000, 1000, 500, 200, 100, 50, 20, 10, 5, 2, 1] as const
export type Nominal = (typeof NOMINALY)[number]
export const jeBankovka = (n: Nominal): boolean => n >= 500
/** Koľko je ktorých; čo chýba, toho je nula. */
export type Hotovost = { readonly [N in Nominal]?: number }

export const kusov = (h: Hotovost, n: Nominal): number => h[n] ?? 0
export const hodnotaHotovosti = (h: Hotovost): number => sucetZ(NOMINALY, (n) => n * kusov(h, n))
export const pocetKusov = (h: Hotovost): number => sucetZ(NOMINALY, (n) => kusov(h, n))
export const platnaHotovost = (h: Hotovost): boolean => Object.entries(h).every(([n, k]) => (NOMINALY as readonly number[]).includes(Number(n)) && Number.isSafeInteger(k) && k >= 0)

const zloz = (f: (n: Nominal) => number): Hotovost => Object.fromEntries(NOMINALY.flatMap((n) => (f(n) === 0 ? [] : [[n, f(n)]])))
export const pridajHotovost = (a: Hotovost, b: Hotovost): Hotovost => zloz((n) => kusov(a, n) + kusov(b, n))
export const odoberHotovost = (z: Hotovost, co: Hotovost): Vysledok<Hotovost> =>
  NOMINALY.every((n) => kusov(z, n) >= kusov(co, n)) ? ano(zloz((n) => kusov(z, n) - kusov(co, n))) : nie('nie_je_v_zasuvke')

/**
 * Zaokrúhlenie hotovosti na najbližší násobok kroku (5 centov). Suma 1 až 2 centy by zaokrúhlením zmizla, preto je z nej
 * celý krok. Vrátené peniaze sa zaokrúhľujú rovnako, len so znamienkom mínus.
 */
export function zaokruhliHotovost(suma: number, krok: number): number {
  const z = podiel(suma, krok) * krok
  return z === 0 && suma !== 0 ? Math.sign(suma) * krok : z || 0
}

/** Najmenej kusov z neobmedzenej zásuvky: pri eurách stačí brať vždy najväčší nominál, tu najviac `najvacsi`. */
export const najmenejKusov = (suma: number, najvacsi: Nominal = NOMINALY[0]): Hotovost => {
  let zostava = suma
  return Object.fromEntries(NOMINALY.flatMap((n) => {
    const k = n > najvacsi ? 0 : nadol(zostava, n)
    zostava -= k * n
    return k === 0 ? [] : [[n, k]]
  }))
}

/**
 * Najlepší výdavok z toho, čo v zásuvke naozaj je; `undefined`, keď sa vydať nedá. Keď niečo chýba, brať najväčšie nestačí
 * (60 € z jednej päťdesiatky a troch dvadsiatok), preto sa vtedy prejdú všetky možnosti.
 */
export function najlepsiVydavok(suma: number, zasuvka: Hotovost): Hotovost | undefined {
  const priamo = najmenejKusov(suma)
  if (odoberHotovost(zasuvka, priamo).ok) return priamo
  if (suma > hodnotaHotovosti(zasuvka)) return undefined
  // Každý nominál sa rozdelí na kôpky 1, 2, 4…, aby sa dal vybrať ľubovoľný počet.
  const kopky: { readonly n: Nominal; readonly k: number }[] = []
  for (const n of NOMINALY) {
    let ostava = Math.min(kusov(zasuvka, n), nadol(suma, n))
    for (let k = 1; ostava > 0; k *= 2) {
      kopky.push({ n, k: Math.min(k, ostava) })
      ostava -= Math.min(k, ostava)
    }
  }
  const NEDA = 0x7fffffff
  const najmenej = new Int32Array(suma + 1).fill(NEDA)
  najmenej[0] = 0
  const pouzite = kopky.map(({ n, k }) => {
    const [cena, zobrate] = [n * k, new Uint8Array(suma + 1)]
    for (let s = suma; s >= cena; s--) {
      const bez = najmenej[s - cena]!
      if (bez !== NEDA && bez + k < najmenej[s]!) ((najmenej[s] = bez + k), (zobrate[s] = 1))
    }
    return zobrate
  })
  if (najmenej[suma] === NEDA) return undefined
  const von: { [N in Nominal]?: number } = {}
  let s = suma
  for (let i = kopky.length - 1; i >= 0; i--) {
    if (!pouzite[i]![s]) continue
    const { n, k } = kopky[i]!
    von[n] = (von[n] ?? 0) + k
    s -= n * k
  }
  return von
}

export interface PosudokVydavku {
  readonly vysledok: 'spravny' | 'zbytocne_vela' | 'nespravny'
  /** O koľko centov dostal zákazník viac (+) alebo menej (−). */
  readonly rozdiel: number
  readonly najlepsi: Hotovost | undefined
}
/** Posúdi, čo žiak vydal; `zasuvka` je stav pred vydaním. */
export function posudVydavok(treba: number, vydane: Hotovost, zasuvka: Hotovost): PosudokVydavku {
  const [rozdiel, najlepsi] = [hodnotaHotovosti(vydane) - treba, najlepsiVydavok(treba, zasuvka)]
  return { vysledok: rozdiel !== 0 ? 'nespravny' : najlepsi && pocetKusov(vydane) > pocetKusov(najlepsi) ? 'zbytocne_vela' : 'spravny', rozdiel, najlepsi }
}
