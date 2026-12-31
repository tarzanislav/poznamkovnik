<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Pravidelné platby podľa toho, kedy sú na rade. -->
<script lang="ts">
  import type { Datum, PravidelnaPlatba } from '@poznamkovnik/jadro'
  import { spat } from '../../lib/cesta.svelte'
  import Ikona from '../../prvky/Ikona.svelte'
  import Prazdne from '../../prvky/Prazdne.svelte'
  import Obrazovka from '../dni/Obrazovka.svelte'
  import { naZaplatenie, podlaSplatnosti } from './logika'
  import RiadokPlatby from './RiadokPlatby.svelte'
  import { btxt } from './texty.svelte'
  import type { ZdrojRozpoctu } from './zdroje.svelte'

  let { zdroj, dnes, otvor }: { zdroj: ZdrojRozpoctu; dnes: Datum; /** Bez platby otvorí novú. */ otvor: (p?: PravidelnaPlatba) => void } = $props()
  const naRade = $derived(new Set(naZaplatenie(zdroj.platby, dnes)))
</script>

<Obrazovka nadpis={btxt().platby.nadpis} dozadu={() => spat('rozpocet')}>
  {#if zdroj.platby.length === 0}
    <Prazdne obraz="rozpocet" nadpis={btxt().platby.prazdneNadpis} text={btxt().platby.prazdneText} />
  {:else}
    <section class="harok">
      <ul>{#each zdroj.platby.toSorted(podlaSplatnosti) as p (p.id)}<li><RiadokPlatby platba={p} {zdroj} {dnes} naRade={naRade.has(p)} otvor={() => otvor(p)} /></li>{/each}</ul>
    </section>
  {/if}
  <button class="tl hlavne" onclick={() => otvor()}><Ikona meno="plus" velkost={22} />{btxt().platby.nova}</button>
</Obrazovka>
