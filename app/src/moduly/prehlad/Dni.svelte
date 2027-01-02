<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Kto má dnes a zajtra narodeniny, meniny alebo výročie. Pamätný deň je tu potichu, bez zvýraznenia. -->
<script lang="ts">
  import type { VyskytDna } from '@poznamkovnik/jadro'
  import { chod } from '../../lib/cesta.svelte'
  import Ikona from '../../prvky/Ikona.svelte'
  import { ikonaDna } from '../dni/logika'
  import { ptxt } from '../pripomienky/texty.svelte'
  import { vetaDna } from '../pripomienky/upozornenie'
  import type { ZdrojPanelu } from './zdroje.svelte'
  import ZnakCasti from '../../prvky/ZnakCasti.svelte'

  let { zdroj, nazov }: { zdroj: ZdrojPanelu & { readonly dni: readonly VyskytDna[] }; nazov: string } = $props()
</script>

<section class="harok" aria-label={nazov}>
  <h2><ZnakCasti cast="dni" velkost={30} />{nazov}</h2>
  <ul>
    {#each zdroj.dni as v (v.den.id)}
      <li>
        <button class="den" class:dnes={v.o === 0 && !v.den.ticho} data-druh={v.den.druh} onclick={() => chod('dni', v.den.osoba ?? v.den.id)}>
          <Ikona meno={ikonaDna(v.den)} velkost={24} />
          <span><b>{v.den.nazov}</b><span class="veta">{vetaDna(v.den, v.datum, v.o, ptxt())}</span></span>
        </button>
      </li>
    {/each}
  </ul>
</section>

<style>
  .den {
    display: grid;
    grid-template-columns: var(--okraj) minmax(0, 1fr);
    align-items: center;
    width: 100%;
    min-height: var(--riadok-2);
    padding: var(--rv) var(--m-3) var(--rv) 0;
    border: 0;
    background: none;
    color: var(--text-2);
    text-align: left;
  }
  .den:focus-visible {
    outline-offset: -3px;
  }
  .den > :global(svg) {
    margin-left: calc(var(--vnutro) + 2px);
  }
  .dnes > :global(svg) {
    color: var(--pero);
  }
  .den > span {
    display: grid;
    min-width: 0;
    line-height: 1.25;
    overflow-wrap: anywhere;
  }
  b {
    color: var(--text);
    font-size: 1.0625rem;
  }
  .veta {
    font-size: var(--p-2);
  }
</style>
