<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Mesiac alebo planéta na malom plátne. -->
<script lang="ts">
  import { kresliMesiac, kresliTeleso, pripojPlatno } from './kresli'
  import type { Planeta } from './obloha'

  let { faza, teleso, popis }: { faza?: number | undefined; teleso?: Planeta | 'slnko' | 'mesiac' | undefined; popis?: string | undefined } = $props()
  const pripoj = (p: HTMLCanvasElement) => {
    const x = pripojPlatno(p, (c, w, h) => {
      const r = Math.min(w, h)
      if (teleso) kresliTeleso(c, teleso, w / 2, h / 2, r * (teleso === 'saturn' ? 0.22 : teleso === 'slnko' ? 0.24 : 0.42))
      else kresliMesiac(c, w / 2, h / 2, r * 0.34, faza ?? 180)
    })
    $effect(() => {
      void [faza, teleso]
      x.znova()
    })
    return x.zrus
  }
</script>

<span role="img" aria-label={popis} aria-hidden={popis ? undefined : 'true'}><canvas {@attach pripoj}></canvas></span>

<style>
  span,
  canvas {
    display: block;
    width: 100%;
    height: 100%;
  }
</style>
