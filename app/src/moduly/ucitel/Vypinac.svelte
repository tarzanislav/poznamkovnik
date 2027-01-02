<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Zapnutie modulu v Nastaveniach. Aplikácia je pre rodiny, preto je vypnutý, kým si ho učiteľ nezapne; platí pre celý účet. -->
<script lang="ts">
  import { jadro, skus } from '../../lib/app.svelte'
  import { chod } from '../../lib/cesta.svelte'
  import { sledujListu } from '../../lib/lista.svelte'
  import { txt } from '../../lib/vzhlad.svelte'
  import Ikona from '../../prvky/Ikona.svelte'
  import Prepinac from '../../prvky/Prepinac.svelte'
  import { utxt } from './texty.svelte'
  import ZnakCasti from '../../prvky/ZnakCasti.svelte'

  const lista = sledujListu()
</script>

<!-- V iných jazykoch, na spoločnom zariadení a dieťaťu sa neponúka. -->
{#if lista.nacitane && lista.poradie.includes('ucitel')}
  <section class="harok" aria-label={txt().moduly.ucitel}>
    <Prepinac nazov={txt().moduly.ucitel} popis={utxt().vypinac} zapnute={lista.zapnuty('ucitel')} zmena={(ano) => void skus(() => jadro().nastavenia.nastavModul('ucitel', ano))}>{#snippet znak()}<ZnakCasti cast="ucitel" velkost={36} />{/snippet}</Prepinac>
    {#if lista.zapnuty('ucitel')}<button class="tl" onclick={() => chod('ucitel')}><Ikona meno="skola" velkost={22} />{utxt().otvorit}</button>{/if}
  </section>
{/if}

<style>
  section {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--m-2);
    justify-items: start;
    padding: var(--m-3) var(--m-4);
  }
</style>
