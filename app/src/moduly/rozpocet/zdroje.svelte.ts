// SPDX-License-Identifier: MPL-2.0
// Čo obrazovky rozpočtu sledujú. Volať len pri vzniku komponentu.

import type { Datum, IdPriestoru, Mena, OtvorenyRozpocet, PravidelnaPlatba, Rozpocet, Rozpocty, Transakcia } from '@poznamkovnik/jadro'
import { jadro } from '../../lib/app.svelte'
import { sleduj } from '../../lib/sleduj.svelte'
import { vzhlad } from '../../lib/vzhlad.svelte'

/** Ktorý rozpočet mal človek na tomto zariadení otvorený naposledy; nezvolený je súkromný. */
export const KLUC_ROZPOCTU = 'm14.rozpocet'
export type KtoryRozpocet = 'moj' | 'spolocny'

/** Môj rozpočet, spoločný (len dospelým) a ten, ktorý je zvolený. `prave` má prednosť pred naposledy otvoreným a nepamätá sa. */
export function sledujRozpocet(prave: () => KtoryRozpocet | undefined = () => undefined) {
  const zvoleny = sleduj(() => jadro().nastavenia.zariadenie<KtoryRozpocet>(KLUC_ROZPOCTU, 'moj'))
  const rodina = sleduj(() => jadro().rodina.priestor)
  const moj = sleduj(() => jadro().sukromny?.rozpocty.vsetky)
  const spolocny = sleduj(() => rodina.hodnota?.rozpocty.vsetky)
  const jeSpolocny = $derived((prave() ?? zvoleny.hodnota) === 'spolocny' && spolocny.hodnota?.[0] !== undefined)
  const hlavicka = $derived<Rozpocet | undefined>(jeSpolocny ? spolocny.hodnota?.[0] : moj.hodnota?.[0])
  const id = $derived(hlavicka?.id)
  const rozpocty = $derived<Rozpocty | undefined>((jeSpolocny ? rodina.hodnota : jadro().sukromny)?.rozpocty)
  const otvoreny = $derived.by((): OtvorenyRozpocet | undefined => (id === undefined ? undefined : rozpocty?.otvor(id)))
  const kategorie = sleduj(() => otvoreny?.kategorie.vsetky)
  const platby = sleduj<readonly PravidelnaPlatba[]>(() => otvoreny?.pravidelne.vsetky)
  return {
    get hlavicka() {
      return hlavicka
    },
    get otvoreny() {
      return otvoreny
    },
    get rozpocty() {
      return rozpocty
    },
    /** Kým doň nikto nič nezapísal, podľa jazyka: v Česku sa platí korunami, inde eurom. */
    get mena(): Mena {
      return hlavicka?.vytvorene ? hlavicka.mena : vzhlad.teraz.jazyk === 'cs' ? 'CZK' : 'EUR'
    },
    get kategorie() {
      return kategorie.hodnota ?? []
    },
    get platby() {
      return (platby.hodnota ?? []).filter((p) => p.dalsia !== '')
    },
    get jeSpolocny() {
      return jeSpolocny
    },
    /** Priestor druhého rozpočtu, do ktorého sa dá presúvať; `undefined`, keď druhý nie je. */
    get druhyPriestor(): IdPriestoru | undefined {
      return (jeSpolocny ? moj.hodnota?.[0] : spolocny.hodnota?.[0])?.priestor
    },
    zvol: (ktory: KtoryRozpocet) => jadro().nastavenia.nastavZariadenie(KLUC_ROZPOCTU, ktory),
    get nacitane() {
      return zvoleny.nacitane && rodina.nacitane && moj.nacitane && spolocny.nacitane && kategorie.nacitane && platby.nacitane
    },
  }
}
export type ZdrojRozpoctu = ReturnType<typeof sledujRozpocet>

export function sledujZapisy(rozpocet: () => OtvorenyRozpocet | undefined, od: () => Datum, po: () => Datum) {
  return sleduj<readonly Transakcia[]>(() => rozpocet()?.transakcie(od(), po()))
}
