<!-- SPDX-License-Identifier: MPL-2.0 -->
<script lang="ts">
  import type { Tovar } from '@poznamkovnik/predajna'
  import { obrazokPredajne } from './obrazky'

  let { t, nazov }: { t: Tovar; nazov: string } = $props()

  const url = $derived(obrazokPredajne(t.id))
  /** Odtieň menovky podľa oddelenia, aby sa tovar dal nájsť aj bez obrázka. */
  const ODTIEN: Readonly<Record<string, number>> = {
    pecivo: 70, mliecne: 230, 'ovocie-zelenina': 140, maso: 20, lahodky: 35, mrazene: 210, trvanlive: 90, 'sladke-slane': 320, napoje: 195, alkohol: 5,
    drogeria: 280, domacnost: 255, deti: 340, dieta: 160, zvierata: 300, 'tlac-tabak': 110, sezonne: 50,
  }
</script>

{#if url}
  <img src={url} alt="" draggable="false" />
{:else}
  <span class="menovka" style:--o={ODTIEN[t.oddelenie]} aria-hidden="true">{nazov.slice(0, 2)}</span>
{/if}

<style>
  img {
    width: 100%;
    height: 100%;
    object-fit: contain;
    pointer-events: none;
  }
  .menovka {
    display: grid;
    place-items: center;
    width: 2.6em;
    aspect-ratio: 1;
    border-radius: 0.5em;
    background: oklch(88% 0.07 var(--o));
    color: oklch(33% 0.08 var(--o));
    font-weight: 700;
  }
</style>
