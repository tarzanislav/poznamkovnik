<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- „Pamätáš si?“ a riadok o nových nápadoch na prezretie. Ukáže sa, len keď je čo; nič neupozorňuje. -->
<script lang="ts">
  import { chod } from '../../lib/cesta.svelte'
  import Ikona from '../../prvky/Ikona.svelte'
  import { ntxt } from '../napady/texty.svelte'
  import { zapisUkazanu } from '../napady/ukony'
  import type { sledujNapadyDna } from './zdroje.svelte'
  import ZnakCasti from '../../prvky/ZnakCasti.svelte'

  let { zdroj, nazov }: { zdroj: ReturnType<typeof sledujNapadyDna>; nazov: string } = $props()

  const id = $derived(zdroj.napad?.id)
  // Od tejto chvíle je dnešný; ten istý sa vráti najskôr o 90 dní.
  $effect(() => {
    if (id) void zapisUkazanu(id, zdroj.dnes).catch(() => {})
  })
</script>

<section class="harok" aria-label={nazov}>
  <h2><ZnakCasti cast="napady" velkost={30} />{nazov}</h2>
  <ul>
    {#if zdroj.cakaju > 0}
      <li>
        <button class="riadok" onclick={() => chod('napady')}><Ikona meno="ziarovka" /><span class="obsah"><b>{ntxt().prezretie.caka(zdroj.cakaju)}</b></span></button>
      </li>
    {/if}
    {#if zdroj.napad}
      {@const n = zdroj.napad}
      <li class="spomienka">
        <button class="riadok" data-spomienka={n.id} onclick={() => chod('napady', n.id)}><Ikona meno="ziarovka" /><span class="obsah stlpec"><span class="male">{ntxt().spomienka.nadpis}</span><b>{n.text}</b></span></button>
        <button class="tl-ikona" aria-label={ntxt().spomienka.zavriet} title={ntxt().spomienka.zavriet} onclick={() => void zapisUkazanu(n.id, zdroj.dnes, true).catch(() => {})}><Ikona meno="zavriet" velkost={20} /></button>
      </li>
    {/if}
  </ul>
</section>

<style>
  .riadok > :global(svg) {
    color: var(--pero);
  }
  .spomienka {
    display: flex;
    align-items: center;
    padding-right: 6px;
  }
  .stlpec.obsah {
    flex-direction: column;
    align-items: flex-start;
    justify-content: center;
    gap: 0;
  }
  .male {
    color: var(--text-2);
  }
  b {
    display: -webkit-box;
    overflow: hidden;
    line-height: 1.35;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 3;
    line-clamp: 3;
    overflow-wrap: anywhere;
  }
  button:focus-visible {
    outline-offset: -3px;
  }
</style>
