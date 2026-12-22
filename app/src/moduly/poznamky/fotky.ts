// SPDX-License-Identifier: MPL-2.0
// Zmenšenie fotky pred uložením. Prekreslenie na plátno zároveň zahodí skryté údaje (miesto, čas, model telefónu).

export const NAJVIAC_BAJTOV = 1_000_000

/** Strany po zmenšení tak, aby dlhšia nepresiahla `najviac`. Malú fotku nezväčšuje. */
export function rozmery(sirka: number, vyska: number, najviac: number): { readonly sirka: number; readonly vyska: number } {
  const pomer = Math.min(1, najviac / Math.max(sirka, vyska))
  return { sirka: Math.max(1, Math.round(sirka * pomer)), vyska: Math.max(1, Math.round(vyska * pomer)) }
}

async function nakresli(zdroj: ImageBitmap, najviac: number, kvalita: number): Promise<{ blob: Blob; sirka: number; vyska: number }> {
  const r = rozmery(zdroj.width, zdroj.height, najviac)
  const platno = document.createElement('canvas')
  platno.width = r.sirka
  platno.height = r.vyska
  const kresli = platno.getContext('2d')
  if (!kresli) throw new Error('Plátno nie je k dispozícii')
  // JPEG nemá priehľadnosť; bez podkladu by bola čierna.
  kresli.fillStyle = '#fff'
  kresli.fillRect(0, 0, r.sirka, r.vyska)
  kresli.drawImage(zdroj, 0, 0, r.sirka, r.vyska)
  const uloz = (typ: string) => new Promise<Blob | null>((hotovo) => platno.toBlob(hotovo, typ, kvalita))
  let blob = await uloz('image/webp')
  // Safari WebP zapísať nevie a vráti PNG; vtedy JPEG.
  if (!blob || blob.type !== 'image/webp') blob = await uloz('image/jpeg')
  if (!blob) throw new Error('Fotku sa nepodarilo uložiť')
  return { blob, ...r }
}

export async function pripravFotku(subor: Blob): Promise<{ obsah: Blob; nahlad: Blob; sirka: number; vyska: number }> {
  const zdroj = await createImageBitmap(subor)
  try {
    for (const [najviac, kvalita] of [[2048, 0.82], [1600, 0.75], [1280, 0.65], [960, 0.6]] as const) {
      const v = await nakresli(zdroj, najviac, kvalita)
      if (v.blob.size <= NAJVIAC_BAJTOV) {
        const nahlad = await nakresli(zdroj, 320, 0.6)
        return { obsah: v.blob, nahlad: nahlad.blob, sirka: v.sirka, vyska: v.vyska }
      }
    }
  } finally {
    zdroj.close()
  }
  throw new Error('Fotka je príliš veľká')
}
