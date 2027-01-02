<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Recept v zozname: obrázok, názov, z čoho je a riadok pod tým. -->
<script lang="ts">
  import type { Recept } from '@poznamkovnik/jadro'
  import type { Snippet } from 'svelte'
  import { chod } from '../../lib/cesta.svelte'
  import { vzhlad } from '../../lib/vzhlad.svelte'
  import { zCohoJe } from './nakup'
  import ObrazokJedla from './ObrazokJedla.svelte'

  let { recept, children }: { recept: Pick<Recept, 'id' | 'nazov' | 'suroviny' | 'kopia_z' | 'prilohy'>; children: Snippet } = $props()
  const zCoho = $derived(zCohoJe(recept.suroviny, vzhlad.teraz.jazyk))
</script>

<button class="harok karta" onclick={() => chod('recepty', recept.id)}>
  <span class="vnutri">
    <ObrazokJedla {recept} />
    <span class="text">
      <b>{recept.nazov}</b>
      {#if zCoho}<span class="z">{zCoho}</span>{/if}
      <span class="male">{@render children()}</span>
    </span>
  </span>
</button>

<style>
  .karta {
    width: 100%;
    padding: 12px;
    container: karta / inline-size;
    border: 0;
    line-height: 1.35;
    text-align: left;
    overflow-wrap: anywhere;
    transition: background-color var(--rychlo);
  }
  .vnutri {
    --strana: 80px;
    display: flex;
    gap: 14px;
    align-items: flex-start;
    height: 100%;
  }
  .text {
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: 5px;
    min-width: 0;
    height: 100%;
  }
  /* Pri veľkom písme na malom telefóne potrebuje celú šírku text. */
  @container karta (width < 13rem) {
    .vnutri > :global(.obrazok-jedla) {
      display: none;
    }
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
