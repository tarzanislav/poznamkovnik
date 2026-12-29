<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Jeden darček: ťuknutím sa otvorí, tlačidlo vpravo ho posunie o krok ďalej, košík ho dá do môjho nákupu. -->
<script lang="ts">
  import type { Darcek } from '@poznamkovnik/jadro'
  import { sledujListu } from '../../lib/lista.svelte'
  import { txt } from '../../lib/vzhlad.svelte'
  import Ikona from '../../prvky/Ikona.svelte'
  import { sumaSlovom } from './logika'
  import { dtxt } from './texty.svelte'
  import { doNakupu, posun } from './ukony'

  let { darcek: d, plan, otvor }: { darcek: Darcek; /** Názov plánu, keď ho nevidno inde. */ plan?: string; otvor: () => void } = $props()

  const lista = sledujListu()
  const popis = $derived([dtxt().darceky.stavy[d.stav], ...(d.cena === undefined ? [] : [sumaSlovom(d.cena, d.mena ?? 'EUR', txt().kod)]), ...(plan ? [plan] : d.stav === 'odovzdane' && d.rok ? [String(d.rok)] : [])].join(' · '))
  const dalsi = $derived(d.stav === 'odovzdane' ? undefined : dtxt().darceky.dalsi[d.stav])
</script>

<div class="darcek" data-stav={d.stav}>
  <button class="otvor" onclick={otvor}>
    <span class="nazov">{d.nazov}</span>
    <span class="popis">{popis}</span>
  </button>
  {#if dalsi}
    <span class="tlacidla">
      {#if d.stav === 'napad' && lista.zapnuty('nakupy')}<button class="tl-ikona" aria-label={dtxt().darceky.doNakupu(d.nazov)} onclick={() => void doNakupu(d)}><Ikona meno="nakupy" velkost={22} /></button>{/if}
      <button class="tl" aria-label={`${dalsi}: ${d.nazov}`} onclick={() => void posun(d)}>{dalsi}</button>
    </span>
  {/if}
</div>

<style>
  .darcek {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: flex-end;
    gap: 0 8px;
    padding: 0 var(--m-3) 0 var(--m-4);
  }
  .otvor {
    display: flex;
    flex: 1 1 8rem;
    flex-direction: column;
    justify-content: center;
    min-width: 0;
    min-height: var(--riadok-2);
    padding: var(--rv) 0;
    border: 0;
    background: none;
    line-height: 1.25;
    text-align: left;
    overflow-wrap: anywhere;
  }
  .nazov {
    font-weight: 550;
  }
  .popis {
    color: var(--text-2);
    font-size: var(--p-2);
  }
  .tlacidla {
    display: flex;
    align-items: center;
    gap: 2px;
  }
  .tl {
    padding: 8px 14px;
    font-size: var(--p-2);
  }
</style>
