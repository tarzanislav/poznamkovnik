<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Mesiac alebo planéta na malom plátne. -->
<script lang="ts">
  import { kresliMesiac, kresliPlanetu, najviac, pripojPlatno } from './kresli'
  import type { Planeta } from './obloha'

  let { faza, teleso, popis, malovany = false }: { faza?: number | undefined; /** maľovaný Mesiac k maľovaným planétam */ malovany?: boolean; teleso?: Planeta | 'slnko' | 'mesiac' | undefined; popis?: string | undefined } = $props()
  const pripoj = (p: HTMLCanvasElement) => {
    const x = pripojPlatno(p, (c, w, h) => {
      const r = Math.min(w, h)
      if (teleso) kresliPlanetu(c, teleso, w / 2, h / 2, Math.min(najviac(c, teleso), r * (teleso === 'saturn' ? 0.27 : teleso === 'slnko' ? 0.28 : 0.42)))
      else kresliMesiac(c, w / 2, h / 2, r * 0.34, faza ?? 180, 0, malovany)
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
