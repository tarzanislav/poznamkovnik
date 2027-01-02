<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Malý obrázok prostredia na rozcestníku, aj s vtákmi, ktorí tam práve sú. -->
<script lang="ts">
  import { nahodaZo } from '../nahoda'
  import { bidla, malujKrajinu } from './krajina'
  import { kresliZiveho } from './miesto'
  import { zarad } from './rad'
  import { rozsad } from './scena'
  import type { Obdobie, Prostredie } from './vtaky'

  let { kde, obdobie }: { kde: Prostredie; obdobie: Obdobie } = $props()

  function nakresli(c: HTMLCanvasElement) {
    let zive = true
    let hotove = 0
    const r = new ResizeObserver(() => {
      const [w, h] = [c.clientWidth, c.clientHeight]
      if (!w || w === hotove) return
      hotove = w
      zarad(() => {
        if (!zive) return
        const d = Math.min(2, devicePixelRatio || 1)
        ;[c.width, c.height] = [Math.round(w * d), Math.round(h * d)]
        const k = c.getContext('2d')!
        // Bližší pohľad než pri pozorovaní, aby bolo vidno, kto tam je.
        const u = Math.sqrt(w * h) / 470
        k.scale(u * d, u * d)
        malujKrajinu(k, kde, obdobie, w / u, h / u)
        for (const z of rozsad(kde, obdobie, bidla(kde, w / u, h / u), 4, () => false, nahodaZo(kde.length * 3 + obdobie.length))) {
          if (z.cinnost === 'kruzi') z.mach = z.v.id === 'skovranok' || z.v.id === 'lastovicka' ? 0.8 : 0.1
          z.plachti = z.v.cm > 40
          kresliZiveho(k, z, u * d, false)
        }
      })
    })
    r.observe(c)
    return () => {
      zive = false
      r.disconnect()
    }
  }
</script>

{#key `${kde}${obdobie}`}<canvas {@attach nakresli} aria-hidden="true"></canvas>{/key}

<style>
  canvas {
    display: block;
    width: 100%;
    height: 100%;
    filter: var(--cf);
  }
  :global([data-rezim='noc']) canvas {
    filter: var(--cf) brightness(0.84);
  }
</style>
