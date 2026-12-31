<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Pochvaly pre mňa na Prehľade. Každú si človek zavrie; na nástenke ostane, kým jej neuplynie týždeň. -->
<script lang="ts">
  import type { Karticka } from '@poznamkovnik/jadro'
  import Ikona from '../../prvky/Ikona.svelte'
  import Pochvala from './Pochvala.svelte'
  import { natxt } from './texty.svelte'

  let { pochvaly, zavri }: { pochvaly: readonly Karticka[]; zavri: (id: string) => void } = $props()
</script>

<section class="harok" aria-label={natxt().pochvala.preTeba} data-pochvaly>
  <ul>
    {#each pochvaly as k (k.id)}
      <li><Pochvala karticka={k} preMna /><button class="tl-ikona" aria-label={natxt().pochvala.zavriet} onclick={() => zavri(k.id)}><Ikona meno="zavriet" velkost={22} /></button></li>
    {/each}
  </ul>
</section>

<style>
  ul {
    margin: 0;
    padding: 0;
    list-style: none;
  }
  li {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    align-items: start;
    gap: 4px;
    padding: 12px 6px 12px var(--vnutro);
  }
</style>
