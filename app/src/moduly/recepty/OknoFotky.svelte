<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Recept z fotky: návod, ako text skopírovať funkciou zariadenia. Aplikácia sama fotku nečíta (0012). -->
<script lang="ts">
  import Ikona from '../../prvky/Ikona.svelte'
  import Okno from '../../prvky/Okno.svelte'
  import { MENA, navody } from './navod'
  import { rtxt } from './texty.svelte'

  let { vlozText, zavri }: { /** Otvorí okno na skopírovaný text. */ vlozText: () => void; zavri: () => void } = $props()

  const navod = navody(navigator.userAgent, navigator.maxTouchPoints)
</script>

<Okno nadpis={rtxt().fotka.nadpis} {zavri}>
  <p>{rtxt().fotka.uvod}</p>
  {#each navod as n (n)}
    <p>{#if navod.length > 1}<b>{MENA[n]}:</b>{' '}{/if}{rtxt().fotka[n]}</p>
  {/each}
  <p>{rtxt().fotka.potom}</p>
  <p>{rtxt().fotka.odlozit}</p>
  <button class="tl hlavne siroke" onclick={vlozText}><Ikona meno="poznamky" velkost={22} />{rtxt().zapis.vlozit}</button>
</Okno>

<style>
  p {
    margin: 0 0 var(--m-3);
  }
</style>
