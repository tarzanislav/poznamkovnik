// SPDX-License-Identifier: MPL-2.0
// Čo je na spodnej lište telefónu a čo pod „Viac“. Poradie platí pre zariadenie, vypnuté moduly pre celý účet (0009 C).

import { type Modul, MODULY } from '../moduly/register'
import { jadro, jeSpolocne } from './app.svelte'
import { sleduj } from './sleduj.svelte'
import { start } from './start.svelte'
import { vzhlad } from './vzhlad.svelte'

/** Najviac toľko častí má lišta vedľa „Viac“; piata by sa pri veľkom písme na úzky telefón nezmestila. */
export const NA_LISTE = 4
export const KLUC_LISTY = 'm0.lista'

/** Moduly v poradí, ktoré si človek zvolil. Čo v ňom ešte nie je (pribudlo s novou verziou), ide na koniec. */
export function zoradModuly<T extends Pick<Modul, 'id'>>(moduly: readonly T[], poradie: readonly string[]): readonly T[] {
  const miesto = (m: T) => {
    const i = poradie.indexOf(m.id)
    return i === -1 ? poradie.length : i
  }
  return [...moduly].sort((a, b) => miesto(a) - miesto(b))
}

/** Zapnuté moduly v zvolenom poradí. Volať len pri vzniku komponentu. */
export function sledujListu(): { readonly nacitane: boolean; readonly moduly: readonly Modul[]; /** Všetky, ktoré tento človek môže mať, aj vypnuté. */ readonly poradie: readonly string[]; /** Vypnutý modul sa neponúka ani z iných obrazoviek. */ readonly zapnuty: (id: string) => boolean } {
  const ulozene = sleduj(() => jadro().nastavenia.zariadenie<readonly string[] | null>(KLUC_LISTY, null))
  const ucet = sleduj(() => jadro().nastavenia.ucet)
  // Kto si poradie nezvolil, má Prehľad navrchu, len keď sa ním aplikácia otvára; inak nič nezmení miesto.
  const ja = sleduj(() => jadro().rodina.ja)
  const mozne = $derived(MODULY.filter((m) => (!m.jazyky || m.jazyky.includes(vzhlad.teraz.jazyk)) && (!m.lenSukromne || !jeSpolocne()) && (!m.nieDetom || ja.hodnota?.rola !== 'dieta' || ja.hodnota.odobrany !== undefined)))
  const vsetky = $derived(zoradModuly(mozne, ulozene.hodnota ?? (start.prehladom ? ['prehlad'] : [])))
  return {
    /** Dovtedy sa nevie, čo je vypnuté. */
    get nacitane() {
      return ucet.nacitane
    },
    get moduly() {
      return vsetky.filter((m) => !jeVypnuty(m, ucet.hodnota?.moduly))
    },
    get poradie() {
      return vsetky.map((m) => m.id)
    },
    zapnuty: (id) => vsetky.some((m) => m.id === id && !jeVypnuty(m, ucet.hodnota?.moduly)),
  }
}

export const jeVypnuty = (m: Pick<Modul, 'id' | 'daSaVypnut' | 'predvoleneVypnuty'>, moduly: Readonly<Record<string, boolean>> | undefined): boolean => m.daSaVypnut === true && (m.predvoleneVypnuty ? moduly?.[m.id] !== true : moduly?.[m.id] === false)
