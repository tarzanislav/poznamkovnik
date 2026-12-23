<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Čo mešká a čo mi niekto pridelil: tie isté riadky ako v Pripomienkach, takže sa dá hneď vybaviť, odložiť aj prevziať. -->
<script lang="ts">
  import { chod } from '../../lib/cesta.svelte'
  import { htxt } from './texty.svelte'
  import Uloha from './Uloha.svelte'
  import type { Uloha as TypUlohy } from '../pripomienky/ukony'
  import type { Spolocne, ZdrojPanelu } from './zdroje.svelte'

  let { zdroj, spolocne, nazov }: { zdroj: ZdrojPanelu & { readonly veci: readonly TypUlohy[] }; spolocne: Spolocne; nazov: string } = $props()

  /** Viac by dnešné veci odsunulo z prvej obrazovky telefónu. */
  const NAJVIAC = 3
  const veci = $derived(zdroj.veci.slice(0, NAJVIAC))
</script>

<section class="harok" aria-label={nazov}>
  <h2>{nazov}</h2>
  <ul>
    {#each veci as u (u.id)}<li><Uloha uloha={u} {spolocne} /></li>{/each}
  </ul>
  {#if zdroj.veci.length > NAJVIAC}<button class="tl tiche siroke" onclick={() => chod('pripomienky')}>{htxt().este(zdroj.veci.length - NAJVIAC)}</button>{/if}
</section>
