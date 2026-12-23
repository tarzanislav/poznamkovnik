<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Obraz vzhľadu Východ slnka: slnko nad hmlistým údolím, v noci chvíľa pred svitaním. Vypočítaný vlastným programom
     (app/zostavenie/vychod.c), nie je to fotografia. Obrázky sa stiahnu, až keď si človek vzhľad vyberie. Len ozdoba. -->
<script lang="ts"></script>

<div class="netlacit" aria-hidden="true"></div>

<style>
  div {
    position: fixed;
    inset: 0;
    z-index: -1;
    background: var(--stol) url('../obrazky/vychod-vyska-den.webp') center top / cover no-repeat;
    pointer-events: none;
  }
  :global([data-rezim='noc']) div {
    background-image: url('../obrazky/vychod-vyska-noc.webp');
  }
  @media (min-width: 700px) {
    div {
      background-image: url('../obrazky/vychod-sirka-den.webp');
      background-position: center;
    }
    :global([data-rezim='noc']) div {
      background-image: url('../obrazky/vychod-sirka-noc.webp');
    }
  }
</style>
