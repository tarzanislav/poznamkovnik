<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Hotová zbierka: hľadanie, pár štítkov a karty. Je len v jazykoch, v ktorých sú aj jej texty. -->
<script lang="ts">
  import { spat } from '../../lib/cesta.svelte'
  import { postupne } from '../../lib/postupne.svelte'
  import { txt, vzhlad } from '../../lib/vzhlad.svelte'
  import Ikona from '../../prvky/Ikona.svelte'
  import { dlzka } from './cas'
  import Karta from './Karta.svelte'
  import { najdeRecept } from './krok'
  import { rtxt } from './texty.svelte'
  import { maStitok, type ReceptZbierky, STITKY, type Stitok } from './zbierka'
  import { filter, ztxt } from './zbierka.svelte'

  let { recepty }: { recepty: readonly ReceptZbierky[] } = $props()

  const t = $derived(ztxt()!)
  const najdene = $derived(
    recepty
      .filter((r) => (filter.stitok === undefined || maStitok(r, filter.stitok)) && najdeRecept(r, filter.hladane))
      .sort((a, b) => a.nazov.localeCompare(b.nazov, vzhlad.teraz.jazyk)),
  )
  const riadky = postupne(24)
  function vyber(s: Stitok | undefined) {
    filter.stitok = s
    riadky.odZaciatku()
  }
</script>

<div class="posun">
  <header>
    <button class="tl-ikona" aria-label={txt().spolocne.spat} onclick={() => spat('recepty')}><Ikona meno="dozadu" /></button>
    <h1>{t.nadpis}</h1>
  </header>
  <input class="pole" type="search" bind:value={filter.hladane} oninput={riadky.odZaciatku} placeholder={t.hladat} aria-label={t.hladat} autocomplete="off" />
  <div class="stitky">
    <button aria-pressed={filter.stitok === undefined} onclick={() => vyber(undefined)}>{t.vsetko}</button>
    {#each STITKY as s (s)}<button aria-pressed={filter.stitok === s} onclick={() => vyber(s)}>{t.stitky[s]}</button>{/each}
  </div>
  {#if najdene.length > 0}
    <ul>
      {#each najdene.slice(0, riadky.kolko) as r (r.id)}
        <li><Karta recept={r}>{[dlzka(r.udaje.minut), r.udaje.den_vopred && t.denVopred, rtxt().porcie(r.porcie)].filter(Boolean).join(' · ')}</Karta></li>
      {/each}
    </ul>
    {#if najdene.length > riadky.kolko}<div use:riadky.koniec></div>{/if}
  {:else}
    <p aria-live="polite">{t.nic}</p>
  {/if}
</div>

<style>
  .posun {
    --kraj: 16px;
    flex: 1;
    min-height: 0;
    padding: calc(var(--hore) + 10px + var(--obraz, 0px)) calc(var(--kraj) + var(--vpravo)) max(var(--m-5), var(--pod-oznamom, 0px)) calc(var(--kraj) + var(--vlavo));
    overflow-y: auto;
  }
  header {
    display: flex;
    align-items: center;
    min-height: var(--dotyk);
    margin-left: -10px;
    padding-bottom: 8px;
  }
  h1 {
    flex: 1;
    min-width: 0;
  }
  .stitky {
    display: flex;
    gap: 8px;
    margin: var(--m-3) calc(-1 * var(--kraj) - var(--vpravo)) var(--m-3) calc(-1 * var(--kraj) - var(--vlavo));
    padding: 4px calc(var(--kraj) + var(--vpravo)) 4px calc(var(--kraj) + var(--vlavo));
    overflow-x: auto;
    scrollbar-width: none;
  }
  /* Na telefóne sú v jednom riadku, ktorý sa posúva; recepty tak nezačínajú až v polovici obrazovky. */
  .stitky button {
    flex: none;
    min-height: var(--dotyk);
    padding: 6px 14px;
    border: 0;
    border-radius: 999px;
    background: var(--papier);
    font-weight: 550;
    line-height: 1.2;
  }
  .stitky [aria-pressed='true'] {
    background: var(--pero);
    color: var(--na-pere);
  }
  ul {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(100%, 17rem), 1fr));
    gap: 10px;
  }
  li {
    display: grid;
  }
  p {
    padding: var(--m-5) 0;
    color: var(--text-2);
    text-align: center;
  }
  @media (min-width: 900px) {
    .posun {
      padding: 18px 28px max(var(--m-6), var(--pod-oznamom, 0px)) 8px;
    }
    .posun > :global(*) {
      max-width: 1080px;
    }
    .stitky {
      flex-wrap: wrap;
      margin: var(--m-3) 0;
      padding: 0;
      overflow: visible;
    }
    .pole {
      max-width: 30rem;
    }
  }
</style>
