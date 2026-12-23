<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Text kroku; čas v ňom je tlačidlo, ktoré spustí časovač. -->
<script lang="ts">
  import Ikona from '../../prvky/Ikona.svelte'
  import { useky } from './cas'
  import { spusti } from './casovace.svelte'
  import { rtxt } from './texty.svelte'

  let { text, recept, cislo }: { text: string; recept: { readonly id: string; readonly nazov: string }; /** Od nuly. */ cislo: number } = $props()
</script>

{#each useky(text) as u, i (i)}{#if u.sekund === undefined}{u.text}{:else}{@const { sekund } = u}<button
      class="cas"
      aria-label={rtxt().varenie.spusti(u.text)}
      onclick={() => spusti({ co: `${recept.nazov}, ${rtxt().varenie.vKroku(cislo + 1).toLocaleLowerCase()}`, recept: recept.id, krok: cislo }, sekund)}><Ikona meno="hodiny" velkost={18} />{u.text}</button>{/if}{/each}

<style>
  .cas {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    /* Riadky textu sa pre tlačidlo nerozostúpia, dotyková plocha je aj tak väčšia. */
    margin: -4px 0;
    padding: 5px 10px 5px 8px;
    border: 0;
    border-radius: 999px;
    background: var(--pero-jemne);
    color: var(--pero);
    font: inherit;
    font-weight: 620;
    line-height: 1.3;
    vertical-align: baseline;
  }
  .cas > :global(svg) {
    align-self: center;
  }
  .cas:active {
    background: var(--stlacene);
  }
</style>
