<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Bežiace časovače, najbližší prvý. -->
<script lang="ts">
  import { chod } from '../../lib/cesta.svelte'
  import Ikona from '../../prvky/Ikona.svelte'
  import { odpocet } from './cas'
  import { casovace, zrus } from './casovace.svelte'
  import { rtxt } from './texty.svelte'
  import { zmenVarenie } from './varenie.svelte'

  let { otvor = true }: { /** Ťuknutie prejde na krok, ktorému časovač patrí. */ otvor?: boolean } = $props()
</script>

{#if casovace.vsetky.length > 0}
  <ul aria-label={rtxt().varenie.casovace}>
    {#each casovace.vsetky as c (c.id)}
      <li>
        <button class="co" disabled={!otvor} onclick={() => (zmenVarenie(c.recept, { krok: c.krok }), chod('recepty', c.recept, 'varit'))}>
          <Ikona meno="hodiny" velkost={22} />
          <b class="cisla" role="timer">{odpocet(casovace.ostava(c))}</b>
          <span>{c.co}</span>
        </button>
        <button class="tl-ikona" aria-label={rtxt().varenie.zrusit(c.co)} onclick={() => zrus(c.id)}><Ikona meno="zavriet" velkost={20} /></button>
      </li>
    {/each}
  </ul>
{/if}

<style>
  ul {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 15rem), 1fr));
    gap: 6px;
    margin-bottom: var(--pod-casovacmi, var(--m-3));
  }
  li {
    display: flex;
    align-items: center;
    min-width: 0;
    border-radius: var(--r-ovladac);
    background: var(--papier);
    box-shadow: inset 0 0 0 2px var(--pero), var(--tien-1);
  }
  .co {
    display: flex;
    flex: 1;
    flex-wrap: wrap;
    align-items: center;
    gap: 0 8px;
    min-width: 0;
    min-height: 48px;
    padding: 4px 4px 4px 12px;
    border: 0;
    background: none;
    text-align: left;
  }
  .co:disabled {
    cursor: default;
  }
  .co > :global(svg) {
    color: var(--pero);
  }
  b {
    font-size: var(--p-4);
  }
  /* Pri veľkom písme ide meno kroku pod čas, skôr než by sa zlomilo slovo. */
  span {
    flex: 1 1 0;
    min-width: min-content;
    max-width: 100%;
    line-height: 1.25;
    overflow-wrap: break-word;
  }
</style>
