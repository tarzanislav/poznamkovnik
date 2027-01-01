<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Jedna vec Historika na farebnom podklade: na karte udalosti, v zbierke, na dlaždici. -->
<script lang="ts">
  import { pripojPlatno } from './platno'
  import { type MenoVeci, vec } from './predmety'
  import { Stetec, sv } from './stetec'

  let { meno, farba = '#a8c8dc', tien = false }: { meno: MenoVeci; farba?: string; /** Ešte neobjavená vec je len obrys. */ tien?: boolean } = $props()
  const kresli = (p: HTMLCanvasElement) => {
    const [v, f, t] = [vec(meno), farba, tien]
    return pripojPlatno(p, (c, w, h) => {
      const s = new Stetec(c)
      const svetlo = (x: number) => (t ? '#c9cdd2' : sv(f, x))
      s.obd(0, 0, w, h, s.dole(0, h, svetlo(0.55), svetlo(0.12)))
      const zem = h * 0.76
      s.oval(w * 0.5, h * 1.42, w * 1.05, h * 0.72, s.dole(zem, h, svetlo(0.2), svetlo(-0.24)))
      s.oval(w * 0.3, h * 0.24, w * 0.5, h * 0.4, 'rgb(255 255 255 / 0.22)')
      const vo_vzduchu = ['dvojplosnik', 'padak', 'druzica', 'raketa'].includes(meno)
      const k = Math.min((w * 0.84) / v.w, (h * 0.8) / v.h)
      const y = vo_vzduchu ? h / 2 + (v.h * k) / 2 : Math.max(zem + h * 0.1, h * 0.06 + v.h * k)
      if (t) {
        const q = new OffscreenCanvas(c.canvas.width, c.canvas.height)
        const qc = q.getContext('2d') as unknown as CanvasRenderingContext2D
        qc.setTransform(c.getTransform())
        const z = new Stetec(qc)
        z.sk(w / 2, y, () => (v.k(z), v.z?.(z, 1.1)), k)
        qc.setTransform(1, 0, 0, 1, 0, 0)
        qc.globalCompositeOperation = 'source-in'
        qc.fillStyle = '#7d868f'
        qc.fillRect(0, 0, q.width, q.height)
        c.save()
        c.setTransform(1, 0, 0, 1, 0, 0)
        c.globalAlpha = 0.55
        c.drawImage(q, 0, 0)
        c.restore()
      } else s.sk(w / 2, y, () => (v.k(s), v.z?.(s, 1.1)), k)
    }).zrus
  }
</script>

<canvas {@attach kresli} aria-hidden="true"></canvas>

<style>
  canvas {
    display: block;
    width: 100%;
    height: 100%;
    filter: var(--cf);
  }
</style>
