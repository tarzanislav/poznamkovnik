<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Nastavenia a obrazovky, ktoré sa z nich otvárajú: #/nastavenia/napis a #/nastavenia/odkazy. -->
<script lang="ts">
  import { jadro } from '../../lib/app.svelte'
  import NapisNam from '../odkazy/NapisNam.svelte'
  import { DRUHY } from '../odkazy/logika'
  import OdLudi from '../odkazy/OdLudi.svelte'
  import Nastavenia from './Nastavenia.svelte'

  let { casti }: { casti: readonly string[] } = $props()
  const { dostupne, autor } = jadro().odkazy
</script>

{#if casti[0] === 'napis' && dostupne}
  <NapisNam druh={DRUHY.find((d) => d === casti[1])} />
{:else if casti[0] === 'odkazy' && autor}
  <OdLudi {autor} />
{:else}
  <Nastavenia {casti} />
{/if}
