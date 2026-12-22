// SPDX-License-Identifier: MPL-2.0
// Adresa obrazovky je za mriežkou (#/poznamky/…), takže sa nikdy neposiela na server
// a tlačidlo Späť v telefóne funguje samo.

export interface Cesta {
  readonly modul: string
  readonly casti: readonly string[]
}

export function rozober(adresa: string): Cesta {
  const casti = adresa
    .replace(/^#?\/?/, '')
    .split('/')
    .filter(Boolean)
    .map((c) => {
      try {
        return decodeURIComponent(c)
      } catch {
        return c
      }
    })
  return { modul: casti[0] ?? '', casti: casti.slice(1) }
}

export function zloz(...casti: readonly string[]): string {
  return '#/' + casti.map(encodeURIComponent).join('/')
}

let aktualna = $state.raw<Cesta>(rozober(typeof location === 'undefined' ? '' : location.hash))

/** Koľko obrazoviek sme otvorili sami; podľa toho vieme, či má krok späť kam ísť. */
const hlbka = (): number => (history.state as { hlbka?: number } | null)?.hlbka ?? 0

if (typeof addEventListener === 'function') {
  const precitaj = () => {
    aktualna = rozober(location.hash)
  }
  addEventListener('popstate', precitaj)
  addEventListener('hashchange', precitaj)
}

export const cesta = {
  get teraz(): Cesta {
    return aktualna
  },
}

export function chod(...casti: readonly string[]): void {
  const ciel = zloz(...casti)
  if (ciel === location.hash) return
  history.pushState({ hlbka: hlbka() + 1 }, '', ciel)
  aktualna = rozober(ciel)
}

/** Výmena bez záznamu v histórii (napr. po zmazaní otvorenej veci). */
export function vymen(...casti: readonly string[]): void {
  const ciel = zloz(...casti)
  history.replaceState(history.state, '', ciel)
  aktualna = rozober(ciel)
}

/** O krok späť; ak sme prišli priamo sem, prejde na zadanú obrazovku. */
export function spat(...zaloha: readonly string[]): void {
  if (hlbka() > 0) history.back()
  else vymen(...zaloha)
}
