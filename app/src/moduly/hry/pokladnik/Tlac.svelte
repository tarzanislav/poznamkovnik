<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Čo ide na papier: doklad, alebo hárok kartičiek s kódmi. Na obrazovke to nevidno. -->
<script lang="ts">
  import { daSaPredat, type Doklad, jednotkovaCena, type Predajna } from '@poznamkovnik/predajna'
  import Prenos from '../../../lib/Prenos.svelte'
  import { ean13, pasy } from './ciarovy'
  import { nazovTovaru } from './obsah'
  import Paragon from './Paragon.svelte'
  import { eur, ptxt } from './texty.svelte'

  let { co, o }: { co: Doklad | 'karticky'; o: Predajna } = $props()

  const sKodom = $derived([...o.tovar.values()].filter((t) => t.ean !== undefined && daSaPredat(o, t).ok))
</script>

<Prenos>
  <div class="na-tlac" aria-hidden="true">
    {#if co === 'karticky'}
      <div class="harok">
        {#each sKodom as t (t.id)}
          {@const jednotkova = jednotkovaCena(t)}
          <div class="karticka">
            <b>{nazovTovaru(o, t.id)}</b>
            <span class="cena">{eur(t.cena)}</span>
            <small>{eur(jednotkova.cena)}/{jednotkova.za}</small>
            <svg viewBox="0 0 113 40" shape-rendering="crispEdges">
              <path d={pasy(ean13(t.ean!)).map(([od, sirka]) => `M${od + 11} 0h${sirka}v32h-${sirka}z`).join('')} />
              <text x="56.5" y="39.5" text-anchor="middle" font-size="7.5">{t.ean}</text>
            </svg>
          </div>
        {/each}
      </div>
      <p>{ptxt().karticky.veta}</p>
    {:else}
      <Paragon d={co} {o} />
    {/if}
  </div>
</Prenos>

<style>
  .na-tlac {
    display: none;
  }
  @page karticky {
    size: A4 portrait;
    margin: 10mm;
  }
  @media print {
    :global(#app),
    :global(dialog) {
      display: none !important;
    }
    .na-tlac {
      page: karticky;
      display: block;
      color: #000;
      font: 9pt/1.25 var(--pismo);
    }
    .harok {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 0;
    }
    .karticka {
      display: grid;
      grid-template-columns: 1fr auto;
      align-content: space-between;
      gap: 0 2mm;
      height: 38mm;
      padding: 2.5mm;
      border: 0.2mm dashed #888;
      break-inside: avoid;
    }
    .karticka b {
      grid-column: 1 / -1;
      font-size: 10pt;
    }
    .cena {
      font-size: 13pt;
      font-weight: 700;
    }
    small {
      align-self: end;
    }
    /* Modul 0,33 mm je veľkosť, ktorú prečíta každá čítačka. */
    svg {
      grid-column: 1 / -1;
      justify-self: center;
      width: 37.3mm;
      fill: #000;
    }
    p {
      margin-top: 4mm;
    }
  }
</style>
