<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Kartový stôl pod všetkými kartovými hrami: zelené plátno v drevenom ráme (hra-karty.webp). Rám drží rovnakú hrúbku
     pri každom rozmere, naťahuje sa len plátno; kým obrázok nie je, zastúpi ho farba. -->
<script lang="ts">
  import type { Snippet } from 'svelte'
  import { obrazokHry, obrazokKarty, pripravObrazky } from '../obrazky'

  let { children }: { children: Snippet } = $props()
  const obraz = obrazokHry('karty')
  void pripravObrazky([obraz, obrazokKarty('rub')].flatMap((o) => o ?? []))
</script>

<div class="platno" style:--platno={obraz ? `url("${obraz}")` : undefined}>{@render children()}</div>

<style>
  .platno {
    --ram: 7px;
    position: relative;
    isolation: isolate;
    display: grid;
    flex: 1;
    grid-area: stol;
    grid-template: minmax(0, 1fr) / minmax(0, 1fr);
    min-width: 0;
    min-height: 0;
    /* Rám ide o kúsok do okraja obrazovky, aby kartám neubral miesto. */
    margin-inline: -4px;
    padding: var(--ram);
    border-radius: calc(var(--ram) * 1.7);
    box-shadow: var(--tien-2);
  }
  .platno::before {
    position: absolute;
    inset: 0;
    z-index: -1;
    border: 1px solid transparent;
    border-radius: inherit;
    border-image: var(--platno) 84 fill / calc(var(--ram) * 3.4);
    background: linear-gradient(175deg, oklch(50% calc(0.1 * var(--cs)) 150), oklch(36% calc(0.085 * var(--cs)) 152));
    filter: var(--cf);
    content: '';
  }
  :global([data-rezim='noc']) .platno::before {
    filter: saturate(calc(0.9 * var(--cs))) brightness(0.68);
  }
  @media (min-width: 900px) {
    .platno {
      --ram: 12px;
      margin-inline: 0;
    }
  }
</style>
