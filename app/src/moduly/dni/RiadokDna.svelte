<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Jeden deň na zozname: vľavo dátum ako lístok z kalendára, vpravo koľko dní ostáva. -->
<script lang="ts">
  import type { VyskytDna } from '@poznamkovnik/jadro'
  import { denSlovne, menoMesiaca } from '../../lib/cas'
  import { txt } from '../../lib/vzhlad.svelte'
  import Ikona from '../../prvky/Ikona.svelte'
  import { ptxt } from '../pripomienky/texty.svelte'
  import { popisDna } from './logika'

  let { vyskyt: v, otvor, sam = false }: { vyskyt: VyskytDna; otvor: () => void; /** Na obrazovke človeka jeho meno netreba. */ sam?: boolean } = $props()
</script>

<button class="den" class:dnes={v.o === 0} class:ticho={v.den.ticho} data-druh={v.den.druh} onclick={otvor}>
  <span class="listok" aria-hidden="true"><b>{Number(v.datum.slice(8))}</b><span>{menoMesiaca(Number(v.datum.slice(5, 7)), txt(), true)}</span></span>
  <span class="text">
    {#if !sam}<span class="nazov">{v.den.nazov}</span>{/if}
    <span class={sam ? 'nazov' : 'popis'}>{#if v.jubileum}<Ikona meno="hviezda" velkost={18} />{/if}{popisDna(v, ptxt())}</span>
    <span class="len-citacka">{denSlovne(v.datum, txt())}</span>
  </span>
  <span class="ostava">{ptxt().cas.ostava(v.o)}</span>
</button>

<style>
  .den {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 4px 12px;
    width: 100%;
    min-height: 64px;
    padding: 8px var(--m-3) 8px var(--m-3);
    border: 0;
    background: none;
    text-align: left;
  }
  .listok {
    display: grid;
    flex: none;
    place-items: center;
    align-content: center;
    width: 3.1rem;
    min-height: 3.1rem;
    padding: 3px 2px;
    border-radius: 10px;
    background: var(--papier-2);
    color: var(--text-2);
    font-size: 0.8125rem;
    line-height: 1.15;
  }
  .listok b {
    color: var(--text);
    font-size: 1.25rem;
    font-variant-numeric: tabular-nums;
  }
  .dnes .listok,
  .dnes .listok b {
    background: var(--pero);
    color: var(--na-pere);
  }
  .ticho.dnes .listok,
  .ticho.dnes .listok b {
    background: var(--papier-2);
    color: var(--text);
  }
  .text {
    position: relative;
    display: flex;
    flex: 1 1 7rem;
    flex-direction: column;
    min-width: 0;
    line-height: 1.3;
    overflow-wrap: anywhere;
  }
  .nazov {
    font-size: 1.0625rem;
    font-weight: 600;
  }
  .popis {
    color: var(--text-2);
    font-size: var(--p-2);
  }
  .text :global(svg) {
    display: inline-block;
    margin-right: 4px;
    color: var(--pero);
    vertical-align: -3px;
  }
  .ostava {
    flex: none;
    padding: 4px 11px;
    border-radius: 999px;
    background: var(--papier-2);
    color: var(--text-2);
    font-size: var(--p-2);
    font-weight: 620;
  }
  .den:not(.ticho).dnes .ostava {
    background: var(--pero-jemne);
    color: var(--pero);
  }
</style>
