// SPDX-License-Identifier: MPL-2.0
// Realistické obrázky predajne. Kým niektorý nie je hotový, obrazovka ukáže menovku; nič sa preto nerozbije.
const SUBORY = import.meta.glob<string>('../../../kresby/predajna/*.webp', { query: '?url', import: 'default', eager: true })
const podlaMena = new Map(Object.entries(SUBORY).map(([cesta, url]) => [cesta.slice(cesta.lastIndexOf('/') + 1, -5), url]))

export const obrazokPredajne = (meno: string): string | undefined => podlaMena.get(meno)
