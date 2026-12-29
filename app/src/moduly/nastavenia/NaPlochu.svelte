<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Návod na pridanie na plochu: tri kroky podľa toho, aký je to telefón. -->
<script lang="ts">
  import { txt } from '../../lib/vzhlad.svelte'
  import { platforma } from '../../platforma'
  import Okno from '../../prvky/Okno.svelte'
  import Kroky from './Kroky.svelte'
  import { krokyNaPlochu } from './na-plochu'

  let { zavri }: { zavri: () => void } = $props()
  const iphone = platforma.instalacia() === 'navod_iphone'
  const kroky = $derived(krokyNaPlochu(platforma.instalacia()))
</script>

<Okno nadpis={txt().nastavenia.naPlochu} {zavri}><Kroky {kroky} />{#if iphone}<p>{txt().nastavenia.naPlochuPrazdna}</p>{/if}</Okno>

<style>
  p {
    margin-top: var(--m-4);
  }
</style>
