<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Koľko tento mesiac ostáva. Kto príjmy nezapisuje, vidí, koľko sa minulo. Panel je vypnutý, kým si ho človek nezapne. -->
<script lang="ts">
  import { chod } from '../../lib/cesta.svelte'
  import { txt } from '../../lib/vzhlad.svelte'
  import Ikona from '../../prvky/Ikona.svelte'
  import { sumaSoZnamienkom } from '../rozpocet/logika'
  import { htxt } from './texty.svelte'
  import type { sledujPeniaze } from './zdroje.svelte'
  import ZnakCasti from '../../prvky/ZnakCasti.svelte'

  let { zdroj, nazov }: { zdroj: ReturnType<typeof sledujPeniaze>; nazov: string } = $props()
  const p = $derived(zdroj.prehlad)
</script>

<section class="harok" aria-label={nazov}>
  <h2><ZnakCasti cast="rozpocet" velkost={30} />{nazov}</h2>
  <ul>
    <li>
      <button class="riadok" onclick={() => chod('rozpocet')}>
        <Ikona meno="rozpocet" />
        <span class="obsah"><span>{p.ostava === undefined ? htxt().rozpocet.minute : htxt().rozpocet.ostava}</span><b class="cisla">{sumaSoZnamienkom(p.ostava ?? p.minute, zdroj.mena, txt().kod)}</b></span>
      </button>
    </li>
  </ul>
</section>

<style>
  .riadok > :global(svg) {
    color: var(--pero);
  }
  .riadok > .obsah {
    flex-wrap: wrap;
    justify-content: space-between;
    gap: 0 var(--m-3);
  }
  b {
    font-size: 1.125rem;
  }
</style>
