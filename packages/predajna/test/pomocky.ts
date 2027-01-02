// SPDX-License-Identifier: MPL-2.0
import { expect } from 'vitest'
import dodavateliaJson from '../../../obsah/predajna/dodavatelia.json'
import pravidlaJson from '../../../obsah/predajna/pravidla.json'
import tovarJson from '../../../obsah/predajna/tovar.json'
import ulohyJson from '../../../obsah/predajna/ulohy.json'
import {
  citajDodavatelov, citajPravidla, citajTovar, citajUlohy, type Dovod, type Hotovost, krok, type Nastavenie, novaPokladnica, type Obchod, otvorSmenu, type Pokladnica, type Povel,
  type Pravidla, type Predajna, pripravPredajnu, type Tovar, type Vysledok,
} from '../src/index'

export const CAS = '2027-03-08T09:15:00'
export const DNES = CAS.slice(0, 10)

/** Hodnota výsledku; dôvod odmietnutia test ukáže. */
export function mam<T>(v: Vysledok<T>): T {
  if (!v.ok) throw new Error(`odmietnuté: ${v.dovod} ${v.kde ?? ''}`)
  return v.hodnota
}
export const odmietne = (v: Vysledok<unknown>, dovod: Dovod): void => expect(v.ok ? 'prijaté' : v.dovod).toBe(dovod)

export const TOVAR: readonly Tovar[] = mam(citajTovar(tovarJson))
export const PRAVIDLA: Pravidla = mam(citajPravidla(pravidlaJson))
/** Pravidlá, akoby už boli overené aj vek a sklo: automat s nimi musí vedieť pracovať hneď, ako ich niekto overí. */
export const VSETKY_PRAVIDLA: Pravidla = mam(citajPravidla({
  ...pravidlaJson, pravidla: pravidlaJson.pravidla.map((p) => ({ ...p, overene: '2027-01-02', hodnota: p.id === 'zaloha_sklo' ? 13 : p.hodnota })),
}))
const S_VEKOM = ['vek_alkohol_tabak', 'vek_energeticke', 'zaloha_sklo']
/** Pravidlá, akoby vek a sklo ešte overené neboli; skúšky tak nezávisia od toho, čo je overené dnes. */
export const NEOVERENE_PRAVIDLA: Pravidla = mam(citajPravidla({ ...pravidlaJson, pravidla: pravidlaJson.pravidla.map((p) => (S_VEKOM.includes(p.id) ? { ...p, overene: null } : p)) }))
export const predajna = (pravidla: Pravidla = VSETKY_PRAVIDLA, nastavenie: Partial<Nastavenie> = {}): Predajna => mam(pripravPredajnu(TOVAR, pravidla, nastavenie))
export const O = predajna()
/** Predajňa tak, ako ju dnes dostane žiak: čo nie je overené v zákone, sa nepredáva. */
export const DNESNA: Obchod = { predajna: predajna(PRAVIDLA), dodavatelia: mam(citajDodavatelov(dodavateliaJson)), ulohy: mam(citajUlohy(ulohyJson)) }
export const OBCHOD: Obchod = { ...DNESNA, predajna: O }
export const NEOVERENA: Obchod = { ...DNESNA, predajna: predajna(NEOVERENE_PRAVIDLA) }

export const ZASUVKA: Hotovost = { 2000: 2, 1000: 5, 500: 6, 200: 10, 100: 15, 50: 20, 20: 20, 10: 20, 5: 20, 2: 10, 1: 10 }
export const otvorena = (zasuvka: Hotovost = ZASUVKA, o: Predajna = O): Pokladnica => mam(otvorSmenu(novaPokladnica(), { pokladnik: '1', kod: '1111', pociatok: zasuvka }, o, CAS))

/** Povely, ktoré musia všetky prejsť. */
export const urob = (p: Pokladnica, povely: readonly Povel[], o: Predajna = O, cas = CAS): Pokladnica =>
  povely.reduce((x, povel) => {
    const v = krok(x, povel, o, cas)
    if (!v.ok) throw new Error(`${povel.co}: ${v.dovod}`)
    return v.hodnota
  }, p)
/** Povel, ktorý sa nesmie dať. */
export const nedaSa = (p: Pokladnica, povel: Povel, dovod: Dovod, o: Predajna = O): void => odmietne(krok(p, povel, o, CAS), dovod)
export const t = (id: string, mnozstvo?: number): Povel => (mnozstvo === undefined ? { co: 'tovar', id } : { co: 'tovar', id, mnozstvo })
