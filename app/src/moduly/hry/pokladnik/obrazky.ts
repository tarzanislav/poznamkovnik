// SPDX-License-Identifier: MPL-2.0
// Realistické obrázky predajne. Kým niektorý nie je hotový, obrazovka ukáže menovku; nič sa preto nerozbije.
const SUBORY = import.meta.glob<string>('../../../obrazky/predajna-*.webp', { query: '?url', import: 'default', eager: true })

/** Adresa obrázka `predajna-<meno>.webp`, ak už je. */
export const obrazokPredajne = (meno: string): string | undefined => SUBORY[`../../../obrazky/predajna-${meno}.webp`]
