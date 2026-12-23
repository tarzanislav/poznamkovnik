<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Nový človek: jedna karta s tým, z čoho sa Prehľad naplní, namiesto kopy prázdnych panelov. -->
<script lang="ts">
  import { jadro, jeSpolocne } from '../../lib/app.svelte'
  import { chod } from '../../lib/cesta.svelte'
  import { sledujListu } from '../../lib/lista.svelte'
  import { sleduj } from '../../lib/sleduj.svelte'
  import { txt } from '../../lib/vzhlad.svelte'
  import Ikona from '../../prvky/Ikona.svelte'
  import { htxt } from './texty.svelte'

  const lista = sledujListu()
  const rodina = sleduj(() => jadro().rodina.priestor)
  const kam = $derived(
    (['nakupy', 'pripomienky', 'poznamky', 'rodina'] as const).filter((id) => lista.zapnuty(id) && (id !== 'rodina' || (rodina.nacitane && !rodina.hodnota && !jeSpolocne()))),
  )
</script>

<section class="harok" aria-label={htxt().zaciatok.nadpis}>
  <h2>{htxt().zaciatok.nadpis}</h2>
  <p>{htxt().zaciatok.text}</p>
  <ul>
    {#each kam as id (id)}
      <li>
        <button class="riadok" onclick={() => chod(id)}>
          <Ikona meno={id} />
          <span class="obsah"><b>{txt().moduly[id]}</b><span class="male">{htxt().zaciatok[id]}</span></span>
        </button>
      </li>
    {/each}
  </ul>
</section>

<style>
  p {
    padding: 0 var(--m-4) 8px max(var(--vnutro), var(--m-4));
    color: var(--text-2);
  }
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
