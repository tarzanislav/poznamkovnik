<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Kedy upozorniť, ak to človek nemá pri sebe zmenené. Mení sa hneď a platí na všetkých mojich zariadeniach. -->
<script lang="ts">
  import { jadro, skus } from '../../lib/app.svelte'
  import { sleduj } from '../../lib/sleduj.svelte'
  import { txt } from '../../lib/vzhlad.svelte'
  import Okno from '../../prvky/Okno.svelte'
  import { hodinaSlovom } from '../pripomienky/logika'
  import { dtxt } from './texty.svelte'
  import VyberKrokov from './VyberKrokov.svelte'

  let { zavri }: { zavri: () => void } = $props()
  const { nastavenia } = jadro()
  const ucet = sleduj(() => nastavenia.ucet)
</script>

<Okno nadpis={dtxt().kroky.preVsetkych} {zavri}>
  <div class="telo">
    <p class="tlmene">{dtxt().kroky.text(hodinaSlovom('08:00', txt().kod))}</p>
    {#if ucet.hodnota}
      <VyberKrokov nazov={dtxt().kroky.narodeniny} kroky={ucet.hodnota.kroky_narodenin} zmena={(kroky_narodenin) => void skus(() => nastavenia.upravUcet({ kroky_narodenin }))} />
      <VyberKrokov nazov={dtxt().kroky.meniny} kroky={ucet.hodnota.kroky_menin} zmena={(kroky_menin) => void skus(() => nastavenia.upravUcet({ kroky_menin }))} />
    {/if}
    <button class="tl hlavne siroke" onclick={zavri}>{txt().spolocne.hotovo}</button>
  </div>
</Okno>

<style>
  .telo {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--m-4);
  }
</style>
