// SPDX-License-Identifier: MPL-2.0
// Pohľad na mapu: posúva sa ťahom, približuje dvoma prstami, kolieskom alebo tlačidlom. Mapa sa prekreslí až po priblížení.

import { SIRKA, VYSKA_SVETA } from './kresli'

const NAJVIAC = 190
export interface Ohlasy {
  /** Ťuknutie; súradnice sú v šírkach políčka. */
  readonly klik: (x: number, y: number) => void
  readonly nad: (x?: number, y?: number) => void
}

export class Kamera {
  private sirka = $state(0)
  private vyska = $state(0)
  private x = $state(0)
  private y = $state(0)
  /** Šírka políčka na obrazovke a tá, v ktorej je mapa nakreslená. */
  private p = $state(0)
  private nakreslene = $state(0)
  private casovac: ReturnType<typeof setTimeout> | undefined
  private ostrost = 1

  /** Šírka políčka v bodoch plátna. */
  get m(): number {
    return Math.min(NAJVIAC, Math.round(this.nakreslene * this.ostrost))
  }
  get styl(): string {
    const n = this.nakreslene || 1
    return `width:${SIRKA * n}px;height:${VYSKA_SVETA * n}px;transform:translate(${this.x}px,${this.y}px) scale(${this.p / n})`
  }
  private get cele(): number {
    return Math.min(this.sirka / SIRKA, this.vyska / VYSKA_SVETA)
  }
  private zarovnaj(): void {
    const drz = (v: number, obal: number, svet: number, naviac: number) => (svet <= obal ? (obal - svet) / 2 : Math.min(naviac, Math.max(obal - svet - naviac, v)))
    this.x = drz(this.x, this.sirka, SIRKA * this.p, this.p)
    this.y = drz(this.y, this.vyska, VYSKA_SVETA * this.p, this.p)
  }
  private priblizKu(k: number, sx: number, sy: number): void {
    const p = Math.min(Math.max(this.cele * 2.6, 84), Math.max(this.cele, this.p * k))
    this.x = sx - ((sx - this.x) * p) / this.p
    this.y = sy - ((sy - this.y) * p) / this.p
    this.p = p
    this.zarovnaj()
    clearTimeout(this.casovac)
    this.casovac = setTimeout(() => (this.nakreslene = this.p), 140)
  }
  priblizOk(k: number): void {
    this.priblizKu(k, this.sirka / 2, this.vyska / 2)
  }
  pripoj({ klik, nad }: Ohlasy): (c: HTMLElement) => () => void {
    return (c) => {
      this.ostrost = Math.min(2, devicePixelRatio || 1)
      const merac = new ResizeObserver(() => {
        const prvy = this.p === 0
        // Po otočení telefónu ostane v strede to isté miesto.
        const stred = [(this.sirka / 2 - this.x) / this.p, (this.vyska / 2 - this.y) / this.p] as const
        ;[this.sirka, this.vyska] = [c.clientWidth, c.clientHeight]
        if (!this.sirka || !this.vyska) return
        // Na telefóne začína bližšie, aby sa políčko dalo trafiť prstom.
        if (prvy) {
          this.p = Math.max(this.cele, Math.min(47, this.cele * 1.7))
          this.x = this.sirka / 2 - (SIRKA / 2) * this.p
          this.y = this.vyska / 2 - VYSKA_SVETA * 0.52 * this.p
        } else {
          this.p = Math.max(this.cele, this.p)
          this.x = this.sirka / 2 - stred[0] * this.p
          this.y = this.vyska / 2 - stred[1] * this.p
        }
        this.zarovnaj()
        this.nakreslene = this.p
      })
      merac.observe(c)
      const prsty = new Map<number, { x: number; y: number }>()
      let tuk: { id: number; x: number; y: number } | undefined
      const miesto = (e: PointerEvent | WheelEvent): { x: number; y: number } => {
        const r = c.getBoundingClientRect()
        return { x: e.clientX - r.left, y: e.clientY - r.top }
      }
      const svet = (b: { x: number; y: number }): [number, number] => [(b.x - this.x) / this.p, (b.y - this.y) / this.p]
      const dole = (e: PointerEvent) => {
        if ((e.target as Element).closest('button') || e.button !== 0) return
        const b = miesto(e)
        prsty.set(e.pointerId, b)
        tuk = prsty.size === 1 ? { id: e.pointerId, ...b } : undefined
      }
      const pohyb = (e: PointerEvent) => {
        const b = miesto(e)
        const pred = prsty.get(e.pointerId)
        if (!pred) {
          if (e.pointerType === 'mouse') (e.target as Element).closest('button') ? nad() : nad(...svet(b))
          return
        }
        if (tuk && Math.hypot(b.x - tuk.x, b.y - tuk.y) < 9) return
        if (tuk) ((tuk = undefined), nad(), c.setPointerCapture(e.pointerId))
        if (prsty.size === 1) ((this.x += b.x - pred.x), (this.y += b.y - pred.y), this.zarovnaj())
        else {
          const [druhy] = [...prsty].filter(([id]) => id !== e.pointerId).map(([, q]) => q)
          const dlzka = (q: { x: number; y: number }) => Math.hypot(q.x - druhy!.x, q.y - druhy!.y) || 1
          ;((this.x += (b.x - pred.x) / 2), (this.y += (b.y - pred.y) / 2))
          this.priblizKu(dlzka(b) / dlzka(pred), (b.x + druhy!.x) / 2, (b.y + druhy!.y) / 2)
        }
        prsty.set(e.pointerId, b)
      }
      const hore = (e: PointerEvent) => {
        if (!prsty.delete(e.pointerId)) return
        if (tuk?.id === e.pointerId && e.type === 'pointerup') klik(...svet(tuk))
        tuk = undefined
      }
      const koliesko = (e: WheelEvent) => {
        e.preventDefault()
        const b = miesto(e)
        this.priblizKu(Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0016)), b.x, b.y)
      }
      const prec = () => nad()
      c.addEventListener('pointerdown', dole)
      c.addEventListener('pointermove', pohyb)
      c.addEventListener('pointerup', hore)
      c.addEventListener('pointercancel', hore)
      c.addEventListener('pointerleave', prec)
      c.addEventListener('wheel', koliesko, { passive: false })
      return () => {
        merac.disconnect()
        clearTimeout(this.casovac)
        for (const [n, f] of [['pointerdown', dole], ['pointermove', pohyb], ['pointerup', hore], ['pointercancel', hore], ['pointerleave', prec], ['wheel', koliesko]] as const) c.removeEventListener(n, f as EventListener)
      }
    }
  }
}
