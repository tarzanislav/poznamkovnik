<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Maľované pozadie vzhľadu Krajina: kopce v dnešnom ročnom období, vo dne a v noci (lib/krajina.ts). Obrázok sa stiahne,
     až keď si človek vzhľad vyberie. Len ozdoba, text nad ňou má vždy nepriehľadnú plochu. -->
<script lang="ts">
  import { krajina } from '../lib/krajina'
</script>

<div class="netlacit" aria-hidden="true" style:--den={krajina('den')} style:--noc={krajina('noc')}></div>

<style>
  /* Na telefóne sú kopce v páse nad nadpisom a dolu sa strácajú v pozadí, na počítači vypĺňajú celú plochu. */
  div {
    position: fixed;
    inset: 0;
    z-index: -1;
    height: 272px;
    background: var(--den) 100% -74px / 520px auto no-repeat;
    mask-image: linear-gradient(#000 40%, transparent);
    pointer-events: none;
  }
  :global([data-rezim='noc']) div {
    background-image: var(--noc);
  }
  @media (min-width: 700px) {
    div {
      height: auto;
      background-position: center;
      background-size: cover;
      mask-image: none;
    }
  }
</style>
