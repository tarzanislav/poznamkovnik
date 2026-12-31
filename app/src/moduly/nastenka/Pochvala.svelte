<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Vnútro kartičky s pochvalou: obrázok, koho chváli, pár slov a kto ju poslal. To isté na nástenke, na tabuli aj na Prehľade. -->
<script lang="ts">
  import type { Karticka } from '@poznamkovnik/jadro'
  import { jadro, najdiClena } from '../../lib/app.svelte'
  import { obrazokPochvaly } from '../../lib/pochvaly'
  import { sleduj } from '../../lib/sleduj.svelte'
  import Znak from '../../prvky/Znak.svelte'
  import { natxt } from './texty.svelte'

  let { karticka: k, velka = false, preMna = false }: { karticka: Karticka; /** Na celej obrazovke. */ velka?: boolean; /** Blok na Prehľade toho, koho chváli. */ preMna?: boolean } = $props()

  const clenovia = sleduj(() => jadro().rodina.clenovia)
  /** Po odchode z rodiny ho už nepoznám; vtedy hovorí názov kartičky. */
  const komu = $derived(najdiClena(clenovia.hodnota, k.komu))
  const od = $derived(najdiClena(clenovia.hodnota, k.vytvoril))
</script>

<span class="pochvala" class:velka class:vedla={preMna}>
  <img src={obrazokPochvaly(k.pochvala)} alt="" decoding="async" draggable="false" />
  <span class="slova">
    <b>{preMna ? natxt().pochvala.preTeba : komu ? natxt().pochvala.pre(komu.meno) : k.nazov}</b>
    {#if k.text}<span class="text">{k.text}</span>{/if}
    {#if od}<span class="od">{#if od.zviera}<Znak {...od} vTexte />{/if}{natxt().pochvala.od(od.meno)}</span>{/if}
  </span>
</span>

<style>
  .pochvala {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    justify-items: start;
    gap: 6px;
    min-width: 0;
    text-align: left;
    overflow-wrap: anywhere;
  }
  .vedla {
    grid-template-columns: auto minmax(0, 1fr);
    align-items: center;
    gap: 14px;
  }
  img {
    width: 72px;
    height: 72px;
    object-fit: contain;
    filter: var(--cf);
  }
  .slova {
    display: grid;
    gap: 3px;
    min-width: 0;
  }
  b {
    font-weight: 680;
    line-height: 1.2;
  }
  .text {
    line-height: 1.35;
  }
  .od {
    color: var(--text-2);
    font-size: var(--p-2);
  }
  .velka {
    justify-items: center;
    gap: 3vmin;
    text-align: center;
  }
  .velka img {
    width: 34vmin;
    height: 34vmin;
  }
  .velka b {
    font-size: clamp(1.8rem, 6vmin, 5rem);
  }
  .velka .text {
    font-size: clamp(1.3rem, 4.4vmin, 3.6rem);
  }
  .velka .od {
    font-size: clamp(1rem, 2.8vmin, 2rem);
  }
</style>
