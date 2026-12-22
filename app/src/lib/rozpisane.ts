// SPDX-License-Identifier: MPL-2.0
// Čo je práve rozpísané na obrazovke a musí sa uložiť skôr, než sa stránka obnoví alebo odíde do pozadia.

const ulohy = new Set<() => Promise<unknown>>()

/** Obrazovka prihlási svoje uloženie; vrátená funkcia ho odhlási. */
export function strazRozpisane(uloz: () => Promise<unknown>): () => void {
  ulohy.add(uloz)
  return () => ulohy.delete(uloz)
}

export async function ulozRozpisane(): Promise<boolean> {
  const vysledky = await Promise.allSettled([...ulohy].map((u) => u()))
  return vysledky.every((v) => v.status === 'fulfilled')
}
