<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Vypínač tlačidla s mikrofónom v Nastaveniach; kde tlačidlo nie je, niet čo vypínať. -->
<script lang="ts">
  import { jadro, skus } from '../../lib/app.svelte'
  import { sleduj } from '../../lib/sleduj.svelte'
  import Prepinac from '../../prvky/Prepinac.svelte'
  import { KLUC_DIKTOVANIA } from './Diktovat.svelte'
  import { sposobDiktovania } from './logika'
  import { ntxt } from './texty.svelte'
  import Nastroj from '../../prvky/Nastroj.svelte'

  const zapnute = sleduj(() => jadro().nastavenia.zariadenie(KLUC_DIKTOVANIA, true))
</script>

{#if sposobDiktovania(navigator) && zapnute.nacitane}
  <section class="harok" aria-label={ntxt().diktovanie.prepinac}>
    <Prepinac nazov={ntxt().diktovanie.prepinac} popis={ntxt().diktovanie.prepinacPopis} zapnute={zapnute.hodnota ?? true} zmena={(ano) => void skus(() => jadro().nastavenia.nastavZariadenie(KLUC_DIKTOVANIA, ano))}>{#snippet znak()}<Nastroj meno="hlas" ikona="mikrofon" velkost={36} />{/snippet}</Prepinac>
  </section>
{/if}

<style>
  section {
    padding: var(--m-3) var(--m-4);
  }
</style>
