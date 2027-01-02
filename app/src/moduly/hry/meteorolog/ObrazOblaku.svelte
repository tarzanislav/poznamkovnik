<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Oblak nad kopcami ako fotografia. Pri riasovej slohe je okolo slnka kruh, cez vysokú slohu slnko len presvitá. -->
<script lang="ts">
  import { namalujOblak, type Oblak } from './mraky'

  /** `sirka` je len pre oblak: počíta sa bod po bode a mäkký znesie zväčšenie. Kopce a dážď sú v rozlíšení displeja. */
  let { oblak, sirka = 360 }: { oblak: Oblak; sirka?: number } = $props()
  const maluj = (p: HTMLCanvasElement) => {
    const w = Math.round(Math.max(sirka, Math.min(1600, p.clientWidth * Math.min(3, devicePixelRatio))))
    const h = Math.round(w * 0.66)
    const k = w / sirka
    p.width = w
    p.height = h
    const c = p.getContext('2d')!
    const sero = oblak === 'nimbostratus' || oblak === 'cumulonimbus' ? 0.5 : oblak === 'stratus' || oblak === 'altostratus' ? 0.7 : 0
    const g = c.createLinearGradient(0, 0, 0, h)
    g.addColorStop(0, sero ? '#7f95b0' : '#2f7dd0')
    g.addColorStop(1, sero ? '#ccd6e0' : '#c6e6f8')
    c.fillStyle = g
    c.fillRect(0, 0, w, h)
    const [x, y] = [w * 0.5, h * 0.4]
    const slnko = (r: number, a: number) => {
      const z = c.createRadialGradient(x, y, 0, x, y, r * 4)
      z.addColorStop(0, `rgb(255 252 232 / ${a})`)
      z.addColorStop(0.22, `rgb(255 246 212 / ${a * 0.7})`)
      z.addColorStop(1, 'rgb(255 240 200 / 0)')
      c.fillStyle = z
      c.fillRect(0, 0, w, h)
    }
    // Veľké obrázky sa maľujú až po prvom vykreslení, aby sa obrazovka otvorila hneď.
    const cas = setTimeout(() => {
      if (oblak === 'cirrostratus') slnko(h * 0.07, 1)
      c.drawImage(namalujOblak(oblak, sirka, Math.round(sirka * 0.66)), 0, 0, w, h)
      if (oblak === 'cirrostratus') {
        slnko(h * 0.05, 0.9)
        for (const [r, f] of [[0.315, 'rgb(255 214 190 / 0.5)'], [0.33, 'rgb(255 255 255 / 0.75)'], [0.35, 'rgb(200 222 255 / 0.4)']] as const) ((c.strokeStyle = f), (c.lineWidth = h * 0.018), c.beginPath(), c.arc(x, y, h * r, 0, 7), c.stroke())
      }
      if (oblak === 'altostratus') slnko(h * 0.045, 0.85)
      if (oblak === 'nimbostratus' || oblak === 'cumulonimbus') {
        c.strokeStyle = 'rgb(226 236 250 / 0.3)'
        c.lineWidth = k
        for (let i = 0; i < 130; i++) {
          const [q, z] = [((i * 61.8) % 100) / 100, 0.68 + (((i * 37) % 100) / 100) * 0.2]
          if (oblak === 'cumulonimbus' && (q < 0.3 || q > 0.78)) continue
          c.beginPath()
          c.moveTo(q * w, z * h)
          c.lineTo(q * w - 3 * k, z * h + h * 0.07)
          c.stroke()
        }
      }
      kopce()
    })
    const kopce = () => {
      for (const [v, a, f, d, e] of [[0.86, 0.03, 1.2, '#7fae8c', '#5f8f72'], [0.92, 0.022, 3.4, '#4f8a56', '#3a6b44']] as const) {
        const z = c.createLinearGradient(0, h * (v - a), 0, h)
        z.addColorStop(0, sero ? '#6f8b7c' : d)
        z.addColorStop(1, sero ? '#47604f' : e)
        c.fillStyle = z
        c.beginPath()
        c.moveTo(0, h)
        for (let q = 0; q <= w + 4; q += 4) c.lineTo(q, h * v + Math.sin((q / w) * 7 + f) * h * a)
        c.lineTo(w, h)
        c.fill()
      }
    }
    kopce()
    return () => clearTimeout(cas)
  }
</script>

<canvas {@attach maluj} aria-hidden="true"></canvas>

<style>
  canvas {
    display: block;
    width: 100%;
    height: 100%;
    filter: var(--cf);
    object-fit: cover;
    object-position: 50% 86%;
  }
</style>
