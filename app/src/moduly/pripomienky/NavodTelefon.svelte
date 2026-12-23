<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Android: čo robiť, keď telefón kvôli batérii budíky ruší. Len to, čo platí na každom telefóne; vedie rovno na stránku
     aplikácie v nastaveniach, lebo cesty k nej má každý výrobca iné. -->
<script lang="ts">
  import { platforma } from '../../platforma'
  import Ikona from '../../prvky/Ikona.svelte'
  import Okno from '../../prvky/Okno.svelte'
  import { ptxt } from './texty.svelte'

  let { zavri }: { zavri: () => void } = $props()
</script>

<Okno nadpis={ptxt().dorucenie.navod.nadpis} {zavri}>
  <div class="navod">
    <p>{ptxt().dorucenie.navod.uvod}</p>
    <p>{ptxt().dorucenie.navod.bateria}</p>
    {#await platforma.telefon?.jeSamsung() then samsung}{#if samsung}<p>{ptxt().dorucenie.navod.samsung}</p>{/if}{/await}
    <button class="tl hlavne" onclick={() => void platforma.telefon?.nastavenia('aplikacia')}><Ikona meno="nastavenia" velkost={20} />{ptxt().dorucenie.nastaveniaTelefonu}</button>
    <p class="male tlmene">{ptxt().dorucenie.navod.zastavenie}</p>
    <p class="male tlmene">{ptxt().dorucenie.navod.zapnutie}</p>
  </div>
</Okno>

<style>
  .navod {
    display: grid;
    gap: var(--m-3);
    justify-items: start;
  }
</style>
