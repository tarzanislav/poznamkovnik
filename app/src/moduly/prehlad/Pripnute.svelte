<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Pripnuté poznámky: názov a začiatok textu, ťuknutím sa otvoria. -->
<script lang="ts">
  import { chod } from '../../lib/cesta.svelte'
  import { txt } from '../../lib/vzhlad.svelte'
  import Ikona from '../../prvky/Ikona.svelte'
  import { nahlad } from '../poznamky/logika'
  import { htxt } from './texty.svelte'
  import type { sledujPripnute } from './zdroje.svelte'
  import ZnakCasti from '../../prvky/ZnakCasti.svelte'

  let { zdroj, nazov }: { zdroj: ReturnType<typeof sledujPripnute>; nazov: string } = $props()

  const NAJVIAC = 5
</script>

<section class="harok" aria-label={nazov}>
  <h2><ZnakCasti cast="poznamky" velkost={30} />{nazov}</h2>
  <ul>
    {#each zdroj.poznamky.slice(0, NAJVIAC) as p (p.id)}
      {@const n = nahlad(p, txt())}
      <li>
        <button class="riadok" onclick={() => chod('poznamky', p.id)}>
          <span class="ikona"><Ikona meno="pripnute" velkost={22} /></span>
          <span class="obsah"><b>{n.nazov}</b>{#if n.riadky.length > 0}<span class="ukazka">{n.riadky.map((r) => r.text).join(', ')}</span>{/if}</span>
        </button>
      </li>
    {/each}
  </ul>
  {#if zdroj.poznamky.length > NAJVIAC}<button class="tl tiche siroke" onclick={() => chod('poznamky')}>{htxt().este(zdroj.poznamky.length - NAJVIAC)}</button>{/if}
</section>

<style>
  .ikona {
    padding-left: 3px;
    color: var(--pero);
  }
  .riadok > .obsah {
    flex-direction: column;
    align-items: stretch;
    justify-content: center;
    gap: 1px;
  }
  b,
  .ukazka {
    display: -webkit-box;
    overflow: hidden;
    line-height: 1.32;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    line-clamp: 2;
    overflow-wrap: anywhere;
  }
  .ukazka {
    color: var(--text-2);
    font-size: var(--p-2);
  }
</style>
