// SPDX-License-Identifier: MPL-2.0
// Farby pre Mandaly a Omaľovánky. Ukladá sa číslo farby, nie odtieň: na papieri aj v noci má tá istá pastelka iný jas,
// takže kresba žiari na svetlom aj na tmavom a dá sa kedykoľvek prepnúť.

export const SADY = ['ziarive', 'jemne', 'zemite'] as const
export type Sada = (typeof SADY)[number]
/** Koľko pastelek je v jednej sade. */
export const V_SADE = 12
/** Číslo dúhového štetca; farby sú 1 až 36, nula je nevyfarbené. */
export const DUHA = 37
/** Dúha má toľkoto odtieňov; vyfarbená plôška má číslo DUHA + 0 až 23. */
export const ODTIENOV_DUHY = 24
export const POSLEDNA = DUHA + ODTIENOV_DUHY - 1

/** Jas vo dne, jas v noci, sýtosť, odtieň (OKLCH). Poradie je v každej sade rovnaké, aby mená sedeli. */
type Pastelka = readonly [den: number, noc: number, sytost: number, odtien: number]
const PASTELKY: readonly Pastelka[] = [
  // Žiarivé
  [0.6, 0.68, 0.23, 22], [0.69, 0.75, 0.2, 42], [0.77, 0.81, 0.175, 66], [0.87, 0.89, 0.18, 94], [0.79, 0.86, 0.2, 125], [0.63, 0.76, 0.18, 148],
  [0.7, 0.82, 0.125, 190], [0.7, 0.79, 0.15, 235], [0.52, 0.68, 0.21, 262], [0.54, 0.7, 0.24, 300], [0.66, 0.74, 0.24, 350], [0.31, 0.96, 0.05, 275],
  // Jemné
  [0.78, 0.8, 0.11, 18], [0.84, 0.85, 0.09, 45], [0.88, 0.88, 0.085, 72], [0.93, 0.93, 0.1, 98], [0.89, 0.9, 0.1, 124], [0.83, 0.86, 0.09, 152],
  [0.86, 0.88, 0.07, 190], [0.83, 0.86, 0.075, 232], [0.74, 0.79, 0.095, 268], [0.79, 0.82, 0.1, 305], [0.85, 0.86, 0.095, 348], [0.68, 0.84, 0.02, 280],
  // Zemité
  [0.5, 0.62, 0.14, 27], [0.64, 0.7, 0.13, 42], [0.7, 0.75, 0.13, 65], [0.81, 0.84, 0.12, 86], [0.66, 0.75, 0.1, 115], [0.49, 0.64, 0.085, 145],
  [0.55, 0.68, 0.075, 195], [0.62, 0.72, 0.08, 235], [0.41, 0.6, 0.1, 262], [0.46, 0.62, 0.11, 325], [0.69, 0.76, 0.1, 5], [0.43, 0.6, 0.065, 52],
]

const dve = (x: number) => Math.round(Math.min(1, Math.max(0, x)) * 255).toString(16).padStart(2, '0')
const krivka = (x: number) => (x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055)

/** OKLCH → #rrggbb. Čo displej nevie ukázať, stratí sýtosť, nie odtieň. */
export function hex(l: number, c: number, h: number): string {
  for (let s = c; ; s -= 0.005) {
    const [a, b] = [s * Math.cos((h * Math.PI) / 180), s * Math.sin((h * Math.PI) / 180)]
    const [x, y, z] = [(l + 0.3963377774 * a + 0.2158037573 * b) ** 3, (l - 0.1055613458 * a - 0.0638541728 * b) ** 3, (l - 0.0894841775 * a - 1.291485548 * b) ** 3]
    const rgb = [4.0767416621 * x - 3.3077115913 * y + 0.2309699292 * z, -1.2684380046 * x + 2.6097574011 * y - 0.3413193965 * z, -0.0041960863 * x - 0.7034186147 * y + 1.707614701 * z]
    if (s <= 0 || rgb.every((v) => v > -0.0005 && v < 1.0005)) return `#${rgb.map((v) => dve(krivka(Math.max(0, v)))).join('')}`
  }
}

/** Dúha ide cez prvých jedenásť žiarivých pasteliek a späť na začiatok: žltá je v nej svetlá a modrá tmavá, ako ich čaká oko. */
const DUHOVE = [0, 1].map((noc) =>
  Array.from({ length: 96 }, (_, i) => {
    const [kde, zvysok] = [Math.floor((i * 11) / 96), ((i * 11) / 96) % 1]
    const [a, b] = [PASTELKY[kde]!, PASTELKY[(kde + 1) % 11]!]
    const medzi = (x: number, y: number) => x + (y - x) * zvysok
    return hex(medzi(a[noc as 0 | 1], b[noc as 0 | 1]), medzi(a[2], b[2]), medzi(a[3], b[3] < a[3] ? b[3] + 360 : b[3]))
  }),
)
/** Farba dúhy; `t` je otočenie v celých dúhach. */
export const duha = (t: number, noc: boolean): string => DUHOVE[Number(noc)]![Math.floor((t - Math.floor(t)) * 96) % 96]!

const HOTOVE = [false, true].map((noc) => PASTELKY.map(([d, n, c, h]) => hex(noc ? n : d, c, h)))
/** Farba podľa čísla 1 až 60. */
export const farba = (cislo: number, noc: boolean): string => (cislo >= DUHA ? duha((cislo - DUHA) / ODTIENOV_DUHY, noc) : HOTOVE[Number(noc)]![cislo - 1]!)

/** Papier a čiary omaľovánky. */
export const PAPIER = { den: '#fffdf8', noc: '#191630' } as const
export const papier = (noc: boolean): string => (noc ? PAPIER.noc : PAPIER.den)
