<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Čo je dnes v jedálničku. Ťuknutie otvorí recept; jedlo bez receptu jedálniček. -->
<script lang="ts">
  import { najdiClena } from '../../lib/app.svelte'
  import { chod } from '../../lib/cesta.svelte'
  import Ikona from '../../prvky/Ikona.svelte'
  import Znak from '../../prvky/Znak.svelte'
  import { rtxt } from '../recepty/texty.svelte'
  import { nazovJedla, poznamkaJedla } from '../recepty/tyzden'
  import type { sledujVarime, Spolocne } from './zdroje.svelte'
  import ZnakCasti from '../../prvky/ZnakCasti.svelte'

  let { zdroj, spolocne, nazov }: { zdroj: ReturnType<typeof sledujVarime>; spolocne: Spolocne; nazov: string } = $props()
</script>

<section class="harok" aria-label={nazov}>
  <h2><ZnakCasti cast="recepty" velkost={30} />{nazov}</h2>
  <ul class:obrazky={zdroj.jedla.some((j) => j.recept)}>
    {#each zdroj.jedla as { jedlo, recept, priestor } (`${priestor.info.hodnota().id}|${jedlo.jedlo}`)}
      {@const vari = najdiClena(spolocne.clenovia.hodnota, jedlo.komu)}
      <li>
        <button class="riadok" onclick={() => (recept ? chod('recepty', recept.id) : chod('recepty', 'jedalnicek'))}>
          {#if recept}
            <!-- Zoznam obrázkov sa načíta, až keď je dnes čo variť; prvá obrazovka naň nečaká. -->
            {#await import('../recepty/ObrazokJedla.svelte')}<span class="miesto"></span>{:then { default: ObrazokJedla }}<ObrazokJedla {recept} strana={44} />{:catch}<Ikona meno="recepty" />{/await}
          {:else}<Ikona meno="recepty" />{/if}
          <span class="obsah"><b>{nazovJedla(jedlo, recept)}</b><span class="male">{rtxt().jedla[jedlo.jedlo]}{#if vari}{' · '}{#if vari.zviera}<Znak {...vari} vTexte />{/if}{rtxt().plan.vari(vari.meno)}{/if}{#if poznamkaJedla(jedlo)}{' · '}{poznamkaJedla(jedlo)}{/if}</span></span>
        </button>
      </li>
    {/each}
  </ul>
</section>

<style>
  .riadok > :global(svg) {
    color: var(--pero);
  }
  /* Obrázok je väčší než ikona, preto má riadok širší začiatok; jedlo bez receptu sa mu prispôsobí. */
  .obrazky {
    --strana: 44px;
    --okraj: calc(var(--vnutro) + var(--strana) + 12px);
  }
  .miesto {
    width: var(--strana);
    height: var(--strana);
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
