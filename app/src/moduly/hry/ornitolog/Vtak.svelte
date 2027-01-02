<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Obrázok vtáka do karty: kresba z kódu. Maľovaný hra-vtak-<id>.webp ju nahradí na tom istom mieste, až keď ho budú mať
     všetky vtáky; v denníku a pri hádaní by inak boli vedľa seba dva štýly. -->
<script lang="ts" module>
  import { obrazokHry } from '../obrazky'
  import { type IdVtaka, VTAKY } from './vtaky'

  export const VSETCI = VTAKY.every((v) => obrazokHry(`vtak-${v.id}`))
</script>

<script lang="ts">
  import { kresliPodstavec } from './podstavec'
  import { zarad } from './rad'
  import { PLOCHA } from './stetec'
  import { kresliSediaceho } from './vtak'

  let { id, tien = false, popis = '' }: { id: IdVtaka; /** Len obrys: ešte ho nikto nenašiel. */ tien?: boolean; popis?: string } = $props()
  const maluj = $derived(VSETCI ? obrazokHry(`vtak-${id}`) : undefined)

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
  /* Maľovaný vták vypĺňa celý štvorec a má okolo 220 bodov; kresba má okraj už v sebe. */
  img {
    box-sizing: border-box;
    max-width: 124px;
    margin: auto;
    padding: 5px;
  }
  @media (min-resolution: 2.5dppx) {
    img {
      max-width: 90px;
    }
  }
  .tien {
    filter: brightness(0) opacity(0.22);
  }
  :global([data-rezim='noc']) .tien {
    filter: brightness(0) invert(1) opacity(0.22);
  }
</style>
