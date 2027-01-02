<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Počet porcií s mínusom a plusom. -->
<script lang="ts">
  import Ikona from '../../prvky/Ikona.svelte'
  import { rtxt } from './texty.svelte'

  let { porcie, zmen }: { porcie: number; zmen: (n: number) => void } = $props()

  const NAJVIAC = 99
</script>

<div class="porcie" role="group" aria-label={rtxt().zapis.porcie}>
  <button type="button" class="tl-ikona" aria-label={rtxt().zapis.menej} disabled={porcie <= 1} onclick={() => zmen(Math.max(1, Math.ceil(porcie) - 1))}><Ikona meno="minus" /></button>
  <span class="cisla" aria-live="polite">{rtxt().porcie(porcie)}</span>
  <button type="button" class="tl-ikona" aria-label={rtxt().zapis.viac} disabled={porcie >= NAJVIAC} onclick={() => zmen(Math.min(NAJVIAC, Math.floor(porcie) + 1))}><Ikona meno="plus" /></button>
</div>

<style>
  .porcie {
    display: inline-flex;
    align-items: center;
    max-width: 100%;
    border-radius: var(--r-ovladac);
    background: var(--papier);
    box-shadow: inset 0 0 0 1px var(--obrys), var(--tien-2);
  }
  span {
    min-width: 5.4em;
    font-weight: 620;
    text-align: center;
  }
</style>
