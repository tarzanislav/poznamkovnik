<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Kam odkaz vedie: „minedu.sk“. Dlhá adresa sa pri veľkom písme zalomí za bodkou, nie uprostred slova. -->
<script lang="ts">
  import { kdeVedie } from './udaje'

  let { url }: { url: string } = $props()
  const casti = $derived(kdeVedie(url).split('.'))
</script>

{#each casti as cast, i (i)}{#if i > 0}.<wbr />{/if}{cast}{/each}
