// SPDX-License-Identifier: MPL-2.0
// Jazyky aplikácie. Nový jazyk = riadok tu, súbor s textami a jeho načítanie v lib/vzhlad.svelte.ts.

export const JAZYKY = ['sk', 'cs', 'en', 'de', 'ru'] as const
export type Jazyk = (typeof JAZYKY)[number]

/** Každý jazyk sa volá svojím menom, aby ho človek našiel, aj keď aplikácii práve nerozumie. */
export const MENA_JAZYKOV: Readonly<Record<Jazyk, string>> = {
  sk: 'Slovenčina',
  cs: 'Čeština',
  en: 'English',
  de: 'Deutsch',
  ru: 'Русский',
}

/** Prvý jazyk zariadenia, ktorý poznáme. Inak angličtina: tej rozumie najviac ľudí. */
export function jazykZariadenia(jazyky: readonly string[]): Jazyk {
  for (const j of jazyky) {
    const zaklad = j.toLowerCase().split(/[-_]/)[0]
    const nas = JAZYKY.find((x) => x === zaklad)
    if (nas) return nas
  }
  return 'en'
}

/**
 * Presná podoba jazyka na dátumy, hodiny a čísla. Zariadenie s „en-US“ ukáže 2:05 PM a „Dec 3“,
 * s „en-GB“ 14:05 a „3 Dec“; ak zariadenie zvolený jazyk nemá, platí `kod` z textov.
 */
export function kodPreZariadenie(jazyk: Jazyk, kod: string, jazyky: readonly string[]): string {
  return jazyky.find((j) => j.toLowerCase().startsWith(`${jazyk}-`)) ?? kod
}

/** Priečinok jazyka na stránke s návodmi (obsah/stranka). */
export const cestaStranky = (jazyk: Jazyk): string => (jazyk === 'sk' ? '/' : `/${jazyk}/`)
