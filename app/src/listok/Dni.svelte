<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Dôležité dni na lístku: kto má čo a o koľko dní. Mení sa v Poznámkovníku. -->
<script lang="ts">
  import type { DruhDna } from '@poznamkovnik/jadro'
  import meniny from '../obrazky/kresba-den-meniny.webp?url'
  import narodeniny from '../obrazky/kresba-den-narodeniny.webp?url'
  import pamiatka from '../obrazky/kresba-den-pamiatka.webp?url'
  import vlastna from '../obrazky/kresba-den-vlastna.webp?url'
  import vyrocie from '../obrazky/kresba-den-vyrocie.webp?url'
  import { wtxt } from '../moduly/windows/texty.svelte'
  import Obrazok from './Obrazok.svelte'
  import { stav } from './stav.svelte'

  const OBRAZKY: Readonly<Record<DruhDna, string>> = { meniny, narodeniny, pamiatka, vlastna, vyrocie }
</script>

<div class="posun">
  <ul>
    {#each stav.dni ?? [] as d (d.id)}
      <li>
        <img src={OBRAZKY[d.druh]} alt="" draggable="false" />
        <span class="kto"><b>{d.nazov}</b><span class="popis">{d.popis}</span></span>
        <span class="ostava">{d.ostava}</span>
      </li>
    {:else}
      <li class="prazdny">{wtxt().listok.ziadneDni}</li>
    {/each}
  </ul>
  <Obrazok />
</div>

<style>
  .posun {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-height: 0;
    overflow-y: auto;
  }
  ul {
    flex: none;
  }
  li {
    display: grid;
    grid-template-columns: 32px minmax(0, 1fr) auto;
    align-items: center;
    gap: 0 9px;
    min-height: 40px;
    padding: 2px 14px 2px 12px;
  }
  img {
    width: 32px;
    height: 32px;
    object-fit: contain;
  }
  .kto {
    display: grid;
    line-height: 1.18;
    overflow-wrap: anywhere;
  }
  b {
    font-size: var(--p-3);
    font-weight: 600;
  }
  .popis,
  .ostava {
    color: var(--text-2);
  }
  .ostava {
    font-weight: 600;
  }
  .prazdny {
    display: block;
    color: var(--text-2);
  }
</style>
