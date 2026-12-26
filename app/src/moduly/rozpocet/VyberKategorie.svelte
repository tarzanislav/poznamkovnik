<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Výber kategórie; navrchu tri naposledy použité. -->
<script lang="ts">
  import type { Id, KategoriaRozpoctu, Transakcia } from '@poznamkovnik/jadro'
  import { txt } from '../../lib/vzhlad.svelte'
  import { ptxt } from '../pripomienky/texty.svelte'
  import { naposledyPouzite, nazovKategorie, zoradKategorie } from './logika'
  import { btxt } from './texty.svelte'

  let { kategoria = $bindable(), kategorie, zapisy, druh }: { kategoria: Id; kategorie: readonly KategoriaRozpoctu[]; zapisy: readonly Transakcia[]; druh: KategoriaRozpoctu['druh'] } = $props()
  const mozne = $derived(zoradKategorie(kategorie.filter((k) => k.druh === druh), ptxt(), txt().kod))
  const naposledy = $derived(naposledyPouzite(zapisy, kategorie).filter((k) => k.druh === druh))
</script>

{#snippet moznost(k: KategoriaRozpoctu)}<option value={k.id}>{nazovKategorie(k, ptxt())}</option>{/snippet}

<label>
  <span class="popis-pola">{btxt().okno.kategoria}</span>
  <select class="pole" bind:value={kategoria}>
    {#if naposledy.length > 0}
      <optgroup label={btxt().okno.naposledy}>{#each naposledy as k (k.id)}{@render moznost(k)}{/each}</optgroup>
      <optgroup label={btxt().kategorie.nadpis}>{#each mozne.filter((k) => !naposledy.includes(k)) as k (k.id)}{@render moznost(k)}{/each}</optgroup>
    {:else}
      {#each mozne as k (k.id)}{@render moznost(k)}{/each}
    {/if}
  </select>
</label>
