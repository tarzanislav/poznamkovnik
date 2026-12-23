<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Obraz vzhľadu Abstrakcia (kľúč „pastel“): vlastná kompozícia v duchu geometrickej abstrakcie 20. rokov, namaľovaná
     vlastným programom (app/zostavenie/abstrakcia.py). Nie je to kópia ani úprava existujúceho obrazu.
     Obrázky sa stiahnu, až keď si človek vzhľad vyberie. Len ozdoba, text nad ňou má vždy nepriehľadnú plochu. -->
<script lang="ts"></script>

<div class="netlacit" aria-hidden="true"></div>

<style>
  div {
    position: fixed;
    inset: 0;
    z-index: -1;
    background: var(--stol) url('../obrazky/abstrakcia-vyska-den.webp') center top / cover no-repeat;
    pointer-events: none;
  }
  :global([data-rezim='noc']) div {
    background-image: url('../obrazky/abstrakcia-vyska-noc.webp');
  }
  @media (min-width: 700px) {
    div {
      background-image: url('../obrazky/abstrakcia-sirka-den.webp');
      background-position: center;
    }
    :global([data-rezim='noc']) div {
      background-image: url('../obrazky/abstrakcia-sirka-noc.webp');
    }
  }
</style>
