<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- „Jarné prázdniny o 12 dní“, počas nich „do školy o 3 dni“. Učiteľ ide z panela do svojej časti, rodič na
     celý školský rok, kde si aj vyberie kraj. -->
<script lang="ts">
  import { chod } from '../../lib/cesta.svelte'
  import { sledujListu } from '../../lib/lista.svelte'
  import { txt } from '../../lib/vzhlad.svelte'
  import Ikona from '../../prvky/Ikona.svelte'
  import { ptxt } from '../pripomienky/texty.svelte'
  import { oKolko, trvanie } from '../ucitel/slovom'
  import { utxt } from '../ucitel/texty.svelte'
  import type { sledujSkolu, Spolocne } from './zdroje.svelte'
  import ZnakCasti from '../../prvky/ZnakCasti.svelte'

  let { zdroj, spolocne, nazov }: { zdroj: ReturnType<typeof sledujSkolu>; spolocne: Spolocne; nazov: string } = $props()
  const lista = sledujListu()
  const dalej = () => (lista.zapnuty('ucitel') ? chod('ucitel') : chod('ucitel', 'rok'))
  const o = $derived(zdroj.teraz.prebiehaju ?? zdroj.teraz.dalsie)
</script>

<section class="harok" aria-label={nazov}>
  <h2><ZnakCasti cast="ucitel" velkost={30} />{nazov}</h2>
  <ul>
    {#if o}
      <li>
        <button class="riadok" data-prazdniny={o.druh} onclick={dalej}>
          <Ikona meno="skola" />
          <span class="obsah"><span class="co"><b>{utxt().prazdniny.druhy[o.druh]}</b><span class="male">{trvanie(o, txt())}</span></span><b class="cisla">{zdroj.teraz.prebiehaju ? utxt().prazdniny.doSkoly(oKolko(spolocne.dnes, o.skola, ptxt())) : oKolko(spolocne.dnes, o.od, ptxt())}</b></span>
        </button>
      </li>
    {/if}
    <!-- Bez kraja by panel jarné prázdniny zamlčal. -->
    {#if !zdroj.vybrana}<li><button class="riadok" onclick={dalej}><Ikona meno="pozor" /><span class="obsah">{utxt().rok.bezOblasti}</span></button></li>{/if}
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
  .co {
    display: grid;
    min-width: 0;
  }
  .male {
    color: var(--text-2);
  }
  button:focus-visible {
    outline-offset: -3px;
  }
</style>
