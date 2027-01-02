<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Maľovaný obrázok kroku v ploche 3 : 2 a na ňom značky z kódu (počet, šípka, čas). Dva obrázky sú vedľa seba; `diely` sa
     kladú na presné miesto (tanier, vidlička, žehlička na košeli). -->
<script lang="ts">
  import type { ObsahMalby } from './malba'
  import Tvary from './Tvary.svelte'

  let { obrazky, dole = false, diely = [], znacky = [], zive = true }: Partial<ObsahMalby> & Pick<ObsahMalby, 'obrazky'> & { zive?: boolean } = $props()
</script>

<div class="malba" class:dole>
  <div class="platno" class:dva={obrazky.length > 1}>
    {#each obrazky as o (o)}<img src={o} alt="" decoding="async" draggable="false" />{/each}
    {#if znacky.length}<div class="znacky"><Tvary tvary={znacky} {zive} vyrez="0 0 300 200" /></div>{/if}
    {#each diely as d, i (i)}<img class="diel" src={d.src} alt="" decoding="async" draggable="false" style:left="{d.x / 3}%" style:top="{d.y / 2}%" style:width="{d.w / 3}%" style:rotate="{d.uhol ?? 0}deg" />{/each}
  </div>
</div>

<style>
  .malba {
    display: grid;
    place-items: center;
    width: 100%;
    height: 100%;
    min-height: 0;
    container-type: size;
    filter: var(--cf);
  }
  .dole {
    align-items: end;
  }
  .platno {
    position: relative;
    display: grid;
    width: min(100cqw, 150cqh);
    aspect-ratio: 3 / 2;
  }
  .dva {
    grid-template-columns: 1fr 1fr;
    align-items: center;
  }
  img {
    display: block;
    width: 100%;
    height: 100%;
    min-width: 0;
    min-height: 0;
    object-fit: contain;
    filter: drop-shadow(0 6px 7px rgb(38 30 66 / 0.24));
  }
  .diel {
    position: absolute;
    height: auto;
    translate: -50% -50%;
  }
  .znacky {
    position: absolute;
    inset: 0;
  }
</style>
