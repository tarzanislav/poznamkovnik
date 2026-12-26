<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Recept v zozname: názov, z čoho je a riadok pod tým. -->
<script lang="ts">
  import type { Recept } from '@poznamkovnik/jadro'
  import type { Snippet } from 'svelte'
  import { chod } from '../../lib/cesta.svelte'

  let { recept, children }: { recept: Pick<Recept, 'id' | 'nazov' | 'suroviny'>; children: Snippet } = $props()
</script>

<button class="harok karta" onclick={() => chod('recepty', recept.id)}>
  <b>{recept.nazov}</b>
  {#if recept.suroviny.length > 0}<span class="z">{recept.suroviny.map((s) => s.nazov).join(', ')}</span>{/if}
  <span class="male">{@render children()}</span>
</button>

<style>
  .karta {
    display: flex;
    flex-direction: column;
    gap: 5px;
    width: 100%;
    padding: 14px var(--m-4);
    border: 0;
    line-height: 1.35;
    text-align: left;
    overflow-wrap: anywhere;
    transition: background-color var(--rychlo);
  }
  .karta:active {
    background: var(--papier-2);
  }
  @media (hover: hover) {
    .karta:hover {
      background: var(--papier-2);
    }
  }
  .karta b {
    font-size: min(var(--p-4), 10.4vw);
    line-height: 1.25;
  }
  .z {
    display: -webkit-box;
    overflow: hidden;
    color: var(--text-2);
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    line-clamp: 2;
  }
  .male {
    margin-top: auto;
    color: var(--text-3);
  }
</style>
