<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Návod na pridanie na plochu: tri kroky podľa toho, aký je to telefón. -->
<script lang="ts">
  import { txt } from '../../lib/vzhlad.svelte'
  import { platforma } from '../../platforma'
  import Okno from '../../prvky/Okno.svelte'
  import Kroky from './Kroky.svelte'

  let { zavri }: { zavri: () => void } = $props()
  const kroky = $derived(platforma.instalacia() === 'navod_iphone' ? txt().nastavenia.naPlochuIphone : txt().nastavenia.naPlochuAndroid)
</script>

<Okno nadpis={txt().nastavenia.naPlochu} {zavri}><Kroky {kroky} /></Okno>
