// SPDX-License-Identifier: MPL-2.0
// Zmenšenie fotky pred uložením (0017). Prekreslenie na plátno zároveň zahodí skryté údaje (miesto, čas, model telefónu).

/** Väčšia verzia, ktorá ostáva v zariadení. */
export const NAJVIAC_BAJTOV = 1_000_000
/** Čitateľná zmenšenina, ktorú dostanú ostatní; jadro pustí najviac 100 kB. */
export const CIEL_NAHLADU = 80_000

/** Dlhšia strana v bodoch a kvalita, od najlepšej; berie sa prvá, ktorá sa zmestí. */
export type Kroky = readonly (readonly [strana: number, kvalita: number])[]
export const KROKY_VELKEJ: Kroky = [[2048, 0.82], [1600, 0.75], [1280, 0.65], [960, 0.6]]
/**
 * Merané na bločku, ozname, hustom texte a rukopise: 1 600 bodov pri kvalite 0,5 má vo WebP 43 až 77 kB a prečíta sa
 * z neho toľko čo z originálu. iPhone vie zapísať len JPEG, ktorý je väčší, preto sú za tým menšie rozmery. Posledné
 * kroky zastupujú najhorší prípad (šum, lístie), nie text; na 480 bodov sa do 50 kB zmestí aj čistý šum.
 */
export const KROKY_NAHLADU: Kroky = [[1600, 0.5], [1600, 0.4], [1400, 0.4], [1280, 0.4], [1280, 0.3], [1024, 0.3], [800, 0.3], [640, 0.2], [480, 0.2]]

/** Naraz a v jednej poznámke. */
export const NARAZ = 5
export const V_POZNAMKE = 10

/** Strany po zmenšení tak, aby dlhšia nepresiahla `najviac`. Malú fotku nezväčšuje. */
export function rozmery(sirka: number, vyska: number, najviac: number): { readonly sirka: number; readonly vyska: number } {
  const pomer = Math.min(1, najviac / Math.max(sirka, vyska))
  return { sirka: Math.max(1, Math.round(sirka * pomer)), vyska: Math.max(1, Math.round(vyska * pomer)) }
}

interface Zdroj {
  readonly obraz: CanvasImageSource
  readonly sirka: number
  readonly vyska: number
}

function platno(z: Zdroj, najviac: number, otocenie = 0): HTMLCanvasElement {
  const r = rozmery(z.sirka, z.vyska, najviac)
  const nabok = otocenie % 180 !== 0
  const p = document.createElement('canvas')
  p.width = nabok ? r.vyska : r.sirka
  p.height = nabok ? r.sirka : r.vyska
  const k = p.getContext('2d')
  if (!k) throw new Error('Plátno nie je k dispozícii')
  // JPEG nemá priehľadnosť; bez podkladu by bola čierna.
  k.fillStyle = '#fff'
  k.fillRect(0, 0, p.width, p.height)
  k.imageSmoothingQuality = 'high'
  k.translate(p.width / 2, p.height / 2)
  k.rotate((otocenie * Math.PI) / 180)
  k.drawImage(z.obraz, -r.sirka / 2, -r.vyska / 2, r.sirka, r.vyska)
  return p
}

async function zapis(p: HTMLCanvasElement, kvalita: number, typ = 'image/webp'): Promise<Blob> {
  const uloz = (t: string) => new Promise<Blob | null>((hotovo) => p.toBlob(hotovo, t, kvalita))
  let blob = await uloz(typ)
  // Safari WebP zapísať nevie a vráti PNG; vtedy JPEG.
  if (blob?.type !== typ) blob = await uloz('image/jpeg')
  if (!blob) throw new Error('Fotku sa nepodarilo uložiť')
  return blob
}

/** Prvý krok, ktorý sa zmestí do `najviac` bajtov. Rovnaký rozmer sa kreslí len raz. */
async function zmesti(z: Zdroj, kroky: Kroky, najviac: number): Promise<{ readonly blob: Blob; readonly sirka: number; readonly vyska: number }> {
  let p: HTMLCanvasElement | undefined
  let posledna = 0
  for (const [strana, kvalita] of kroky) {
    if (!p || strana !== posledna) p = platno(z, strana)
    posledna = strana
    const blob = await zapis(p, kvalita)
    if (blob.size <= najviac) return { blob, sirka: p.width, vyska: p.height }
  }
  throw new Error('Fotka je príliš veľká')
}

async function otvor<T>(subor: Blob, praca: (z: Zdroj) => Promise<T>): Promise<T> {
  // Otočenie, ktoré telefón zapísal do skrytých údajov, sa použije tu; do výsledku už údaje nejdú.
  const obraz = await createImageBitmap(subor)
  try {
    return await praca({ obraz, sirka: obraz.width, vyska: obraz.height })
  } finally {
    obraz.close()
  }
}

export interface PripravenaFotka {
  readonly obsah: Blob
  readonly nahlad: Blob
  readonly sirka: number
  readonly vyska: number
}

export const pripravFotku = (subor: Blob): Promise<PripravenaFotka> =>
  otvor(subor, async (z) => {
    const v = await zmesti(z, KROKY_VELKEJ, NAJVIAC_BAJTOV)
    return { obsah: v.blob, nahlad: (await zmesti(z, KROKY_NAHLADU, CIEL_NAHLADU)).blob, sirka: v.sirka, vyska: v.vyska }
  })

/** Čitateľná zmenšenina fotky, ktorá už v zariadení je. */
export const zmensi = (fotka: Blob): Promise<Blob> => otvor(fotka, async (z) => (await zmesti(z, KROKY_NAHLADU, CIEL_NAHLADU)).blob)

/** Malý štvorec na zoznam. Počíta sa v zariadení a nikam sa neukladá. */
export const stvorec = (fotka: Blob, otocenie: number, strana: number): Promise<Blob> =>
  otvor(fotka, (z) => {
    const kus = Math.min(z.sirka, z.vyska)
    const p = document.createElement('canvas')
    p.width = p.height = strana
    const k = p.getContext('2d')!
    k.fillStyle = '#fff'
    k.fillRect(0, 0, strana, strana)
    k.imageSmoothingQuality = 'high'
    k.translate(strana / 2, strana / 2)
    k.rotate((otocenie * Math.PI) / 180)
    k.drawImage(z.obraz, (z.sirka - kus) / 2, (z.vyska - kus) / 2, kus, kus, -strana / 2, -strana / 2, strana, strana)
    return zapis(p, 0.7)
  })

/** Na uloženie do počítača alebo poslanie ďalej: JPEG otvorí každý program, a už otočený. */
export const doJpeg = (fotka: Blob, otocenie: number): Promise<Blob> => otvor(fotka, (z) => zapis(platno(z, 4096, otocenie), 0.92, 'image/jpeg'))

/** Obrázky zo schránky alebo z pretiahnutia. Prázdny typ má napríklad HEIC vo Windows; či sa dá otvoriť, ukáže až pokus. */
export const obrazky = (subory: Iterable<File> | null | undefined): File[] =>
  [...(subory ?? [])].filter((s) => s.type.startsWith('image/') || (s.type === '' && /\.(hei[cf]|jpe?g|png|webp|avif|gif)$/i.test(s.name)))

/** Text skopírovaný z Wordu alebo tabuľky má v schránke aj svoj obrázok; vtedy chce človek text. */
export function zoSchranky(d: Pick<DataTransfer, 'files' | 'getData'> | null): File[] {
  return d && d.getData('text/plain') === '' ? obrazky(d.files) : []
}
