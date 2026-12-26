<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Vypínač „Pamätáš si?“; platí pre celý účet. -->
<script lang="ts">
  import { txt } from '../../lib/vzhlad.svelte'
  import Okno from '../../prvky/Okno.svelte'
  import Prepinac from '../../prvky/Prepinac.svelte'
  import { ntxt } from './texty.svelte'

  let { zapnute, zmena, zavri }: { zapnute: boolean; zmena: (ano: boolean) => void; zavri: () => void } = $props()
</script>

<Okno nadpis={ntxt().spomienka.nadpis} {zavri}>
  <Prepinac nazov={ntxt().spomienka.prepinac} popis={ntxt().spomienka.prepinacPopis} {zapnute} {zmena} />
  <button class="tl hlavne siroke" onclick={zavri}>{txt().spolocne.hotovo}</button>
</Okno>

<style>
  .hlavne {
    margin-top: var(--m-4);
  }
</style>
