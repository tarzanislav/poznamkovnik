// SPDX-License-Identifier: MPL-2.0
//
// Kódy na fotke alebo snímke obrazovky. Číta sa v zariadení, obrázok sa nikam neposiela a nič z kódu sa samo neotvorí.
// Merané na snímkach 1 080 × 2 400 (docs/rozhodnutia/0025): bežný kód s 250 bodmi sa prečíta z celej snímky, hustý alebo
// menší až po dvojnásobnom zväčšení, preto druhý prechod po pásoch.

import type { TypKodu } from '@poznamkovnik/jadro'
import type { DecodeOpts, Image } from 'qr/decode.js'

export interface Kod {
  readonly text: string
  readonly typ: TypKodu
}
interface Najdeny extends Kod {
  /** Vzdialenosť zhora; prvý kód je ten najvyššie. */
  readonly y: number
}

/** Viac kódov na jednom obrázku je plagát s reklamami, nie to, čo si človek chcel uložiť. */
export const NAJVIAC_KODOV = 5
/** Potom sa fotka ponúkne bez kódu; čakať dlhšie by bolo horšie než kód naskenovať. */
const CAS = 2500
/** Dlhšia strana prvého prechodu a šírka jedného pásu po zväčšení. */
const CELY = 2400
const PAS = 2160

type Citaj = (obraz: Image, volby: DecodeOpts) => string
interface Obraz {
  readonly width: number
  readonly height: number
  readonly data: Uint8ClampedArray
}

/** Všetky QR kódy v obraze. Nájdený sa zamaľuje a hľadá sa ďalej, lebo čítanie vráti vždy len jeden. */
export function qrVObraze(obraz: Obraz, citaj: Citaj, najviac = NAJVIAC_KODOV): readonly Najdeny[] {
  const { width, height, data } = obraz
  const kody: Najdeny[] = []
  for (let i = 0; i < najviac; i++) {
    let kde: { readonly x: number; readonly y: number; readonly width: number; readonly height: number } | undefined
    let text: string
    try {
      text = citaj(obraz, { timeLimit: 300, pointsOnDetect: (body, vysledok) => (kde = typeof vysledok === 'string' ? body.boundingBox : undefined) })
    } catch {
      break
    }
    kody.push({ text, typ: 'qr', y: kde?.y ?? 0 })
    if (!kde) break
    const okraj = Math.max(kde.width, kde.height) * 0.05
    const [x1, x2] = [Math.max(0, Math.floor(kde.x - okraj)), Math.min(width, Math.ceil(kde.x + kde.width + okraj))]
    for (let y = Math.max(0, Math.floor(kde.y - okraj)); y < Math.min(height, kde.y + kde.height + okraj); y++) data.fill(128, (y * width + x1) * 4, (y * width + x2) * 4)
  }
  return kody
}

/** Pásy cez celú šírku s tretinovým prekrytím, aby kód na hranici ostal aspoň v jednom celý. */
export function pasy(sirka: number, vyska: number): readonly { readonly y: number; readonly vyska: number; readonly mierka: number }[] {
  const mierka = Math.min(2, PAS / sirka)
  const pas = Math.min(vyska, sirka)
  const krok = pas * (2 / 3)
  const pocet = Math.min(8, Math.ceil((vyska - pas) / krok) + 1)
  return Array.from({ length: pocet }, (_, i) => ({ y: pocet === 1 ? 0 : Math.round(((vyska - pas) * i) / (pocet - 1)), vyska: pas, mierka }))
}

interface Vstavany {
  detect(zdroj: ImageBitmap): Promise<readonly { readonly rawValue: string; readonly format: string; readonly boundingBox: { readonly y: number } }[]>
}
const FORMATY: Readonly<Record<string, TypKodu>> = { qr_code: 'qr', ean_13: 'ean13', ean_8: 'ean8', code_128: 'code128' }

/** Čítanie, ktoré má zariadenie v sebe (Chrome v Androide a na Macu); vie aj čiarové kódy. */
async function vstavane(obraz: ImageBitmap): Promise<readonly Najdeny[]> {
  const Citac = (globalThis as { BarcodeDetector?: { new (o: { formats: readonly string[] }): Vstavany; getSupportedFormats(): Promise<readonly string[]> } }).BarcodeDetector
  if (!Citac) return []
  try {
    const formats = (await Citac.getSupportedFormats()).filter((f) => f in FORMATY)
    if (formats.length === 0) return []
    return (await new Citac({ formats }).detect(obraz)).map((k) => ({ text: k.rawValue, typ: FORMATY[k.format] ?? 'qr', y: k.boundingBox.y }))
  } catch {
    // Zariadenie ho má len naoko (chýbajú služby Google); ostáva vlastné čítanie.
    return []
  }
}

/** Kódy zhora nadol; prázdne, keď tam žiaden nie je. `undefined`: obrázok sa vôbec nedá otvoriť. */
export async function kodyZObrazka(subor: Blob): Promise<readonly Kod[] | undefined> {
  const koniec = Date.now() + CAS
  let obraz: ImageBitmap
  try {
    obraz = await createImageBitmap(subor)
  } catch {
    return undefined
  }
  try {
    let kody = await vstavane(obraz)
    if (kody.length === 0) {
      const { decodeQR } = await import('qr/decode.js')
      const platno = document.createElement('canvas')
      const kresli = platno.getContext('2d', { willReadFrequently: true })
      if (!kresli) return []
      const vyrez = (y: number, vyska: number, mierka: number): Obraz => {
        platno.width = Math.max(1, Math.round(obraz.width * mierka))
        platno.height = Math.max(1, Math.round(vyska * mierka))
        kresli.fillStyle = '#fff'
        kresli.fillRect(0, 0, platno.width, platno.height)
        kresli.drawImage(obraz, 0, y, obraz.width, vyska, 0, 0, platno.width, platno.height)
        return kresli.getImageData(0, 0, platno.width, platno.height)
      }
      kody = qrVObraze(vyrez(0, obraz.height, Math.min(1, CELY / Math.max(obraz.width, obraz.height))), decodeQR)
      if (kody.length === 0) {
        const najdene: Najdeny[] = []
        for (const p of pasy(obraz.width, obraz.height)) {
          if (Date.now() > koniec) break
          // Medzi pásmi sa obrazovka stihne prekresliť.
          await new Promise((s) => setTimeout(s))
          najdene.push(...qrVObraze(vyrez(p.y, p.vyska, p.mierka), decodeQR).map((k) => ({ ...k, y: p.y + k.y / p.mierka })))
        }
        kody = najdene
      }
      platno.width = platno.height = 0
    }
    const poradie = [...kody].sort((a, b) => a.y - b.y)
    return poradie.filter((k, i) => poradie.findIndex((x) => x.text === k.text) === i).slice(0, NAJVIAC_KODOV).map(({ text, typ }) => ({ text, typ }))
  } catch {
    return []
  } finally {
    obraz.close()
  }
}
