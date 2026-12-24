// SPDX-License-Identifier: MPL-2.0
// Fotka strany → čiernobiely obraz s vyrovnaným svetlom. Tieň ruky a tmavý kraj papiera by inak rozpoznanie pomýlili.

/** Šírka okolia, z ktorého sa zisťuje svetlosť papiera, ako podiel dlhšej strany. */
const OKOLIE = 1 / 40

/** `body` sú po štyroch (červená, zelená, modrá, priehľadnosť), ako ich dáva plátno. */
export function naSedu(body: Uint8ClampedArray, pocet: number): Uint8Array {
  const v = new Uint8Array(pocet)
  for (let i = 0, j = 0; i < pocet; i++, j += 4) v[i] = (body[j]! * 77 + body[j + 1]! * 150 + body[j + 2]! * 29) >> 8
  return v
}

/**
 * Každý bod vydelí svetlosťou papiera okolo neho. Tá je najsvetlejší bod v malom štvorci, rozmazaný po okolí, takže ju tenké
 * písmená neovplyvnia a papier v tieni aj na svetle vyjde rovnako biely.
 */
export function vyrovnajSvetlo(seda: Uint8Array, sirka: number, vyska: number): Uint8Array {
  const krok = Math.max(4, Math.round((Math.max(sirka, vyska) * OKOLIE) / 6))
  const [ms, mv] = [Math.ceil(sirka / krok), Math.ceil(vyska / krok)]
  let papier = new Float32Array(ms * mv)
  for (let y = 0; y < vyska; y++) {
    const riadok = Math.floor(y / krok) * ms
    for (let x = 0; x < sirka; x++) {
      const m = riadok + Math.floor(x / krok)
      if (seda[y * sirka + x]! > papier[m]!) papier[m] = seda[y * sirka + x]!
    }
  }
  for (const [dx, dy] of [[1, 0], [0, 1], [1, 0], [0, 1]] as const) papier = rozmaz(papier, ms, mv, dx, dy)
  const v = new Uint8Array(seda.length)
  for (let y = 0; y < vyska; y++) {
    const my = Math.min(mv - 1.001, Math.max(0, y / krok - 0.5))
    const [y0, fy] = [Math.floor(my), my % 1]
    for (let x = 0; x < sirka; x++) {
      const mx = Math.min(ms - 1.001, Math.max(0, x / krok - 0.5))
      const [x0, fx] = [Math.floor(mx), mx % 1]
      const a = y0 * ms + x0
      const b = mv > 1 ? a + ms : a
      const p = ms > 1 ? 1 : 0
      const hore = papier[a]! * (1 - fx) + papier[a + p]! * fx
      const dole = papier[b]! * (1 - fx) + papier[b + p]! * fx
      v[y * sirka + x] = Math.min(255, (seda[y * sirka + x]! * 255) / Math.max(1, hore * (1 - fy) + dole * fy))
    }
  }
  return v
}

/** Priemer z piatich susedov v jednom smere. */
function rozmaz(co: Float32Array, sirka: number, vyska: number, dx: number, dy: number): Float32Array<ArrayBuffer> {
  const v = new Float32Array(co.length)
  for (let y = 0; y < vyska; y++) {
    for (let x = 0; x < sirka; x++) {
      let [sucet, pocet] = [0, 0]
      for (let k = -2; k <= 2; k++) {
        const [xx, yy] = [x + k * dx, y + k * dy]
        if (xx < 0 || yy < 0 || xx >= sirka || yy >= vyska) continue
        sucet += co[yy * sirka + xx]!
        pocet++
      }
      v[y * sirka + x] = sucet / pocet
    }
  }
  return v
}

/** Najjednoduchší obrázkový súbor, aký rozpoznanie prečíta: hlavička a potom bod za bodom. */
export function akoPgm(seda: Uint8Array, sirka: number, vyska: number): Uint8Array {
  const hlavicka = new TextEncoder().encode(`P5\n${sirka} ${vyska}\n255\n`)
  const v = new Uint8Array(hlavicka.length + seda.length)
  v.set(hlavicka)
  v.set(seda, hlavicka.length)
  return v
}

/** Otočí obraz hore nohami. */
export const naruby = (seda: Uint8Array): Uint8Array => seda.slice().reverse()
