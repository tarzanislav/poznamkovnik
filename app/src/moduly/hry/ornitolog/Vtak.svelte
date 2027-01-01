<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Obrázok vtáka do karty: maľovaný hra-<id>.webp, kým nie je, kresba z kódu na tom istom mieste a v tej istej veľkosti. -->
<script lang="ts">
  import { obrazokHry } from '../obrazky'
  import { DRUHY } from './druhy'
  import { PLOCHA } from './stetec'
  import { kresliSediaceho } from './vtak'
  import type { IdVtaka } from './vtaky'

  let { id, tien = false, popis = '', cast }: { id: IdVtaka; /** Len obrys: ešte ho nikto nenašiel. */ tien?: boolean; popis?: string; /** Výrez: hlava alebo nohy. */ cast?: 'hlava' | undefined } = $props()
  /** Maľované obrázky majú v hárku svoje mená. */
  const MENA: Readonly<Partial<Record<IdVtaka, string>>> = { sykorka: 'sykorka', drozd: 'drozd', vrabec: 'vrabec', datel: 'datel', bocian: 'bocian', lastovicka: 'lastovicka', cervienka: 'cervienka', stehlik: 'stehlik', straka: 'straka', sojka: 'sojka', kacica: 'kacica' }
  const maluj = $derived(cast ? undefined : obrazokHry(MENA[id] ?? `vtak-${id}`))

  function nakresli(c: HTMLCanvasElement) {
    const kresli = () => {
      const s = c.clientWidth
      if (!s) return
      const d = Math.min(3, devicePixelRatio || 1)
      c.width = c.height = Math.round(s * d)
      const k = c.getContext('2d')!
      const v = cast ? 118 : PLOCHA + 12
      const m = c.width / v
      k.scale(m, m)
      if (cast) {
        const o = DRUHY[id].oci
        const x = o.reduce((a, q) => a + q.a[0], 0) / o.length
        k.translate(v * (o.length > 1 ? 0.5 : 0.56) - x, v * 0.46 - o[0]!.a[1])
      } else k.translate(6, 4)
      kresliSediaceho(k, id, m)
    }
    const r = new ResizeObserver(kresli)
    r.observe(c)
    return () => r.disconnect()
  }
</script>

{#if maluj}<img src={maluj} alt={popis} class:tien loading="lazy" decoding="async" draggable="false" />
{:else}{#key `${id}${cast}`}<canvas class:tien {@attach nakresli} role={popis ? 'img' : 'presentation'} aria-label={popis || undefined}></canvas>{/key}{/if}

<style>
  img,
  canvas {
    display: block;
    width: 100%;
    aspect-ratio: 1;
    filter: var(--cf);
    object-fit: contain;
  }
  .tien {
    filter: brightness(0) opacity(0.2);
  }
  :global([data-rezim='noc']) .tien {
    filter: brightness(0) invert(1) opacity(0.2);
  }
</style>
