<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Obrázok vtáka do karty: maľovaný hra-<id>.webp, kým nie je, kresba z kódu na tom istom mieste a v tej istej veľkosti. -->
<script lang="ts" module>
  /** Kresby sa robia po jednej na snímku, aby sa denník otvoril hneď a nezasekol sa. */
  const rad: (() => void)[] = []
  let bezi = false
  function zarad(co: () => void): void {
    rad.push(co)
    if (bezi) return
    bezi = true
    const dalsi = () => {
      const od = performance.now()
      while (rad.length && performance.now() - od < 10) rad.shift()!()
      if (rad.length) requestAnimationFrame(dalsi)
      else bezi = false
    }
    requestAnimationFrame(dalsi)
  }
</script>

<script lang="ts">
  import { obrazokHry } from '../obrazky'
  import { kresliPodstavec } from './podstavec'
  import { PLOCHA } from './stetec'
  import { kresliSediaceho } from './vtak'
  import type { IdVtaka } from './vtaky'

  let { id, tien = false, popis = '' }: { id: IdVtaka; /** Len obrys: ešte ho nikto nenašiel. */ tien?: boolean; popis?: string } = $props()
  const maluj = $derived(obrazokHry(id) ?? obrazokHry(`vtak-${id}`))

  function nakresli(c: HTMLCanvasElement) {
    let zive = true
    let hotove = 0
    const kresli = () => {
      const s = c.clientWidth
      if (!zive || !s || s === hotove) return
      hotove = s
      const d = Math.min(3, devicePixelRatio || 1)
      c.width = c.height = Math.round(s * d)
      const k = c.getContext('2d')!
      const m = c.width / (PLOCHA + 12)
      k.scale(m, m)
      k.translate(6, 4)
      if (!tien) kresliPodstavec(k, id)
      kresliSediaceho(k, id, m, { raz: true })
    }
    const r = new IntersectionObserver((z) => z.some((x) => x.isIntersecting) && zarad(kresli), { rootMargin: '200px' })
    r.observe(c)
    const v = new ResizeObserver(() => hotove && zarad(kresli))
    v.observe(c)
    return () => {
      zive = false
      r.disconnect()
      v.disconnect()
    }
  }
</script>

{#if maluj}<img src={maluj} alt={popis} class:tien loading="lazy" decoding="async" draggable="false" />
{:else}{#key `${id}${tien}`}<canvas class:tien {@attach nakresli} role={popis ? 'img' : 'presentation'} aria-label={popis || undefined}></canvas>{/key}{/if}

<style>
  img,
  canvas {
    display: block;
    width: 100%;
    aspect-ratio: 1;
    object-fit: contain;
  }
  .tien {
    filter: brightness(0) opacity(0.22);
  }
  :global([data-rezim='noc']) .tien {
    filter: brightness(0) invert(1) opacity(0.22);
  }
</style>
