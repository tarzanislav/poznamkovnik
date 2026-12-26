<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Čo je dnes v jedálničku. Ťuknutie otvorí recept; jedlo bez receptu jedálniček. -->
<script lang="ts">
  import { najdiClena } from '../../lib/app.svelte'
  import { chod } from '../../lib/cesta.svelte'
  import Ikona from '../../prvky/Ikona.svelte'
  import { rtxt } from '../recepty/texty.svelte'
  import { nazovJedla, poznamkaJedla } from '../recepty/tyzden'
  import type { sledujVarime, Spolocne } from './zdroje.svelte'

  let { zdroj, spolocne, nazov }: { zdroj: ReturnType<typeof sledujVarime>; spolocne: Spolocne; nazov: string } = $props()
</script>

<section class="harok" aria-label={nazov}>
  <h2>{nazov}</h2>
  <ul>
    {#each zdroj.jedla as { jedlo, recept, priestor } (`${priestor.info.hodnota().id}|${jedlo.jedlo}`)}
      {@const vari = najdiClena(spolocne.clenovia.hodnota, jedlo.komu)}
      <li>
        <button class="riadok" onclick={() => (recept ? chod('recepty', recept.id) : chod('recepty', 'jedalnicek'))}>
          <Ikona meno="recepty" />
          <span class="obsah"><b>{nazovJedla(jedlo, recept)}</b><span class="male">{[rtxt().jedla[jedlo.jedlo], vari && rtxt().plan.vari(vari.meno), poznamkaJedla(jedlo)].filter(Boolean).join(' · ')}</span></span>
        </button>
      </li>
    {/each}
  </ul>
</section>

<style>
  .riadok > :global(svg) {
    color: var(--pero);
  }
  .riadok > .obsah {
    flex-direction: column;
    align-items: flex-start;
    justify-content: center;
    gap: 0;
  }
  .male {
    color: var(--text-2);
  }
</style>
