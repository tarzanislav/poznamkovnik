<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Vnútro kartičky s pochvalou: obrázok, koho chváli, pár slov a kto ju poslal. To isté na nástenke, na tabuli aj na Prehľade. -->
<script lang="ts">
  import type { Karticka } from '@poznamkovnik/jadro'
  import { jadro, najdiClena } from '../../lib/app.svelte'
  import { sleduj } from '../../lib/sleduj.svelte'
  import Znak from '../../prvky/Znak.svelte'
  import ObrazokPochvaly from './ObrazokPochvaly.svelte'
  import { natxt } from './texty.svelte'

  let { karticka: k, velka = false, preMna = false }: { karticka: Karticka; /** Na celej obrazovke. */ velka?: boolean; /** Blok na Prehľade toho, koho chváli. */ preMna?: boolean } = $props()

  const clenovia = sleduj(() => jadro().rodina.clenovia)
  /** Po odchode z rodiny ho už nepoznám; vtedy hovorí názov kartičky. */
  const komu = $derived(najdiClena(clenovia.hodnota, k.komu))
  const od = $derived(najdiClena(clenovia.hodnota, k.vytvoril))
</script>

<span class="pochvala" class:velka class:vedla={preMna}>
  <span class="obrazok"><ObrazokPochvaly id={k.pochvala} /></span>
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
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px 14px;
  }
  .vedla .slova {
    flex: 1 1 9rem;
  }
  .obrazok {
    flex: none;
    width: 72px;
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
    gap: 3vmin;
  }
  .velka .obrazok {
    width: 34vmin;
  }
  :global([data-tabula]) .pochvala:not(.velka) .obrazok {
    width: 6em;
  }
  :global([data-tabula]) .pochvala:not(.velka) .od {
    font-size: 0.75em;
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
