// SPDX-License-Identifier: MPL-2.0
//
// Text na hľadanie. Porovnáva sa bez dĺžňov, mäkčeňov a prehlások, malými písmenami; ß je ss a ё je е.
// Ruské й ostáva samostatným písmenom (мой a мои sú dve rôzne slová). Nie je to kľúč do dát: tým je
// `normalizujNazov`, ktorého tvar sa už nesmie meniť.

/** Text v tvare, v ktorom sa hľadá. */
export function holyText(t: string): string {
  return t
    .normalize('NFD')
    .replace(/[иИ]\u0306/gu, 'й')
    .replace(/\p{M}+/gu, '')
    .toLowerCase()
    .replaceAll('ß', 'ss')
}

export const slovaTextu = (t: string): string[] => holyText(t).split(/[^\p{L}\p{N}]+/u).filter((x) => x !== '')

/** Koreň slova na hrubé porovnanie tvarov: „žiarovka“ aj „žiarovky“ → „ziarovk“. Azbuka ostáva, ako je. */
export const koren = (slovo: string): string => (slovo.length < 5 ? slovo : slovo.replace(/[aeiouy]{1,2}$/u, ''))

/**
 * Ako veľmi sa text podobá vzoru: koľko slov (bez koncoviek) majú spoločných; dlhý text má menšiu váhu. Slová kratšie než
 * `najkratsie` nič nehovoria.
 */
export function podobnost(vzor: string, najkratsie: number): (text: string) => number {
  const chcem = new Set(slovaTextu(vzor).filter((s) => s.length >= najkratsie).map(koren))
  return (text) => {
    if (chcem.size === 0) return 0
    const ma = new Set(slovaTextu(text).map(koren))
    let s = 0
    for (const k of chcem) if (ma.has(k)) s++
    return s === 0 ? 0 : s / Math.sqrt(ma.size)
  }
}

/** Miesto v holom texte: začiatok a dĺžka. */
export type Miesto = readonly [od: number, dlzka: number]

export function presnaZhoda(holy: string, slovo: string): Miesto | undefined {
  const i = holy.indexOf(slovo)
  return i < 0 ? undefined : [i, slovo.length]
}

/** Iný tvar toho istého slova: zhoduje sa koreň, a to na začiatku slova. */
export function zhodaKorena(holy: string, slovo: string): Miesto | undefined {
  const k = koren(slovo)
  if (k === slovo) return undefined
  for (let i = holy.indexOf(k); i >= 0; i = holy.indexOf(k, i + 1)) {
    if (i === 0 || !/[\p{L}\p{N}]/u.test(holy[i - 1]!)) return [i, k.length]
  }
  return undefined
}

/** Úryvok pôvodného textu okolo nájdených miest a ich pozície v ňom. */
export function uryvokOkolo(cely: string, miesta: readonly Miesto[]): { readonly uryvok: string; readonly zhody: readonly Miesto[] } {
  const povodne = doPovodneho(cely, miesta)
  let od = Math.max(0, Math.min(...povodne.map((z) => z[0])) - 40)
  if (/[\udc00-\udfff]/u.test(cely[od] ?? '')) od--
  const uryvok = cely.slice(od, od + 160).replace(/[\ud800-\udbff]$/u, '').replaceAll('\n', ' ')
  return { uryvok, zhody: povodne.map(([a, b]): Miesto => [a - od, b - a]).filter(([a, d]) => a + d <= uryvok.length) }
}

/** [začiatok, koniec) v pôvodnom texte. Písmeno aj so svojimi znamienkami je jeden celok. */
function doPovodneho(cely: string, miesta: readonly Miesto[]): readonly (readonly [number, number])[] {
  const potrebne = Math.max(...miesta.map(([i, d]) => i + d))
  const zaciatky: number[] = []
  const konce: number[] = []
  for (const m of cely.matchAll(/\P{M}\p{M}*|\p{M}+/gu)) {
    const n = holyText(m[0]).length
    for (let j = 0; j < n; j++) {
      zaciatky.push(m.index)
      konce.push(m.index + m[0].length)
    }
    if (zaciatky.length >= potrebne) break
  }
  return miesta.map(([i, d]) => [zaciatky[i]!, konce[i + d - 1]!] as const)
}
