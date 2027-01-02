// SPDX-License-Identifier: MPL-2.0
// Plátno voľnej mandaly. Pri kreslení sa pridávajú len nové úseky, všetky kópie jedného úseku naraz. Na tmavom papieri je
// pod čiarami druhé, malé plátno s tým istým; rozmazané dáva žiaru. Späť nekreslí všetko odznova, pomáhajú mu zastávky.

import { duha, farba, papier, DUHA } from '../tvorive/farby'
import { DLZKA_DUHY, HRUBKY, kopie, STRANA, type Tah, type Usek, useky } from './kreslenie'

type Vlastnosti = Omit<Tah, 'body'>
/** Strana malého plátna so žiarou v bodoch. */
const ZIARA = 320
/** Zastávka je odložený stav papiera. Nová príde, keď by sa od poslednej muselo prekresliť priveľa bodov alebo ťahov. */
const [PO_BODOCH, PO_TAHOCH] = [90, 10]
/** Koľko bajtov smú zastávky zabrať; podľa veľkosti papiera ich je dve až osem. */
const MIESTA_NA_ZASTAVKY = 40_000_000

/** Nakreslí úseky vo všetkých kópiách. `m` je mierka plátna. */
export function kresliUseky(c: CanvasRenderingContext2D, m: number, t: Vlastnosti, co: readonly Usek[], noc: boolean): void {
  const k = kopie(t.lucov, t.zrkadlo)
  const stred = c.canvas.width / 2
  c.lineCap = c.lineJoin = 'round'
  c.lineWidth = HRUBKY[t.hrubka]! * m
  const ciara = (useky: readonly Usek[]) => {
    c.beginPath()
    for (const [a, b, cc, d] of k) {
      const X = (x: number, y: number) => stred + (a * x + cc * y) * m
      const Y = (x: number, y: number) => stred + (b * x + d * y) * m
      for (const [i, u] of useky.entries()) {
        if (i === 0) c.moveTo(X(u.x0, u.y0), Y(u.x0, u.y0))
        // Kúsok navyše: ťuknutie bez pohybu by prehliadač nenakreslil vôbec.
        c.quadraticCurveTo(X(u.rx, u.ry), Y(u.rx, u.ry), X(u.x1, u.y1) + 0.01, Y(u.x1, u.y1))
      }
    }
    c.stroke()
  }
  if (t.farba === DUHA) {
    for (const u of co) {
      c.strokeStyle = duha(u.cesta / DLZKA_DUHY, noc)
      ciara([u])
    }
  } else if (co.length > 0) {
    c.strokeStyle = farba(t.farba, noc)
    ciara(co)
  }
}

const nove = (strana: number): CanvasRenderingContext2D => {
  const p = document.createElement('canvas')
  p.width = p.height = strana
  return p.getContext('2d')!
}
const zmaz = (c: CanvasRenderingContext2D) => c.clearRect(0, 0, c.canvas.width, c.canvas.height)

interface Zastavka { readonly tahov: number; readonly platna: readonly CanvasRenderingContext2D[] }

export class Platno {
  readonly #vrstvy: readonly CanvasRenderingContext2D[]
  #tahy: readonly Tah[] = []
  #zastavky: Zastavka[] = []
  #noc = false
  // Práve kreslený ťah: koľko úsekov už je na papieri a aká je dlhý.
  #hotovych = 0
  #cesta = 0

  constructor(hlavne: HTMLCanvasElement, ziara: HTMLCanvasElement) {
    ziara.width = ziara.height = ZIARA
    this.#vrstvy = [hlavne, ziara].map((p) => p.getContext('2d')!)
  }

  #useky(t: Vlastnosti, co: readonly Usek[]): void {
    for (const c of this.#vrstvy) kresliUseky(c, c.canvas.width / (2 * STRANA), t, co, this.#noc)
  }

  /** Všetko nanovo: po otvorení, zmene veľkosti alebo papiera. */
  nastav(strana: number, noc: boolean, tahy: readonly Tah[]): void {
    const hlavne = this.#vrstvy[0]!.canvas
    if (hlavne.width !== strana) hlavne.width = hlavne.height = strana
    this.#noc = noc
    this.#zastavky = []
    this.#tahy = []
    this.#vrstvy.forEach(zmaz)
    this.ukaz(tahy)
  }

  /** Ukáže tieto ťahy. Nadväzujú na to, čo na papieri je, inak sa začne od najbližšej zastávky. */
  ukaz(tahy: readonly Tah[]): void {
    const nadvazuje = (kolko: number) => kolko <= tahy.length && (kolko === 0 || this.#tahy[kolko - 1] === tahy[kolko - 1])
    let od = this.#tahy.length
    if (!nadvazuje(od)) {
      this.#zastavky = this.#zastavky.filter((z) => nadvazuje(z.tahov))
      const z = this.#zastavky.at(-1)
      od = z?.tahov ?? 0
      for (const [i, c] of this.#vrstvy.entries()) {
        zmaz(c)
        if (z) c.drawImage(z.platna[i]!.canvas, 0, 0)
      }
    }
    for (let i = od; i < tahy.length; i++) {
      this.#useky(tahy[i]!, useky(tahy[i]!.body))
      this.#odloz(tahy, i + 1)
    }
    this.#tahy = tahy
  }

  #odloz(tahy: readonly Tah[], tahov: number): void {
    const od = this.#zastavky.at(-1)?.tahov ?? 0
    const body = tahy.slice(od, tahov).reduce((n, t) => n + t.body.length / 2, 0)
    if (tahov <= od || (body < PO_BODOCH && tahov - od < PO_TAHOCH)) return
    const najviac = Math.max(2, Math.min(8, Math.floor(MIESTA_NA_ZASTAVKY / (4 * this.#vrstvy[0]!.canvas.width ** 2))))
    const stara = this.#zastavky.length >= najviac ? this.#zastavky.shift() : undefined
    const platna = this.#vrstvy.map((c, i) => {
      const p = stara?.platna[i] ?? nove(c.canvas.width)
      zmaz(p)
      p.drawImage(c.canvas, 0, 0)
      return p
    })
    this.#zastavky.push({ tahov, platna })
  }

  zacni(): void {
    this.#hotovych = 0
    this.#cesta = 0
  }
  /** Dokreslí, čo v ťahu pribudlo. */
  pridaj(t: Tah): void {
    this.#kus(t, useky(t.body, this.#hotovych, false, this.#cesta))
  }
  /** Ťah je hotový a patrí do kresby. */
  ukonci(t: Tah, tahy: readonly Tah[]): void {
    this.#kus(t, useky(t.body, this.#hotovych, true, this.#cesta))
    this.#tahy = tahy
    this.#odloz(tahy, tahy.length)
  }
  #kus(t: Tah, co: readonly Usek[]): void {
    this.#useky(t, co)
    this.#hotovych += co.length
    this.#cesta = co.at(-1)?.cesta ?? this.#cesta
  }
}

/** Kresba ako obrázok. Safari nevie v plátne rozmazávať, preto žiara vznikne zmenšením a zväčšením. */
export function obrazMandaly(tahy: readonly Tah[], noc: boolean, strana = 2048): HTMLCanvasElement {
  const [von, ciary] = [nove(strana), nove(strana)]
  von.fillStyle = papier(noc)
  von.fillRect(0, 0, strana, strana)
  for (const t of tahy) kresliUseky(ciary, strana / (2 * STRANA), t, useky(t.body), noc)
  if (noc) {
    for (const [mala, sila] of [[128, 0.5], [44, 0.35]] as const) {
      const m = nove(mala)
      m.imageSmoothingQuality = 'high'
      m.drawImage(ciary.canvas, 0, 0, mala, mala)
      von.globalAlpha = sila
      von.imageSmoothingQuality = 'high'
      von.drawImage(m.canvas, 0, 0, strana, strana)
    }
    von.globalAlpha = 1
  }
  von.drawImage(ciary.canvas, 0, 0)
  return von.canvas
}
