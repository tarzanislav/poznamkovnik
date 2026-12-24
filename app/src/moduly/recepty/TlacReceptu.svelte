<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Recept na papier A5: vidno ho, len keď sa tlačí. Množstvá sú tie, ktoré sú práve na obrazovke. -->
<script lang="ts">
  import type { Recept, Surovina } from '@poznamkovnik/jadro'
  import Prenos from '../../lib/Prenos.svelte'
  import { txt } from '../../lib/vzhlad.svelte'
  import { textMiery } from './jednotky'
  import { poCastiach } from './suroviny'
  import { rtxt } from './texty.svelte'
  import type { ReceptZbierky } from './zbierka'
  import { ztxt } from './zbierka.svelte'

  let { recept, suroviny, porcie }: { recept: Recept | ReceptZbierky; suroviny: readonly Surovina[]; porcie: number } = $props()
</script>

<Prenos>
  <article class="na-tlac" aria-hidden="true">
    <h1>{recept.nazov}</h1>
    <p class="porcie">{rtxt().porcie(porcie)}</p>
    {#each poCastiach(suroviny) as c, i (i)}
      {#if c.nadpis}<h2>{c.nadpis}</h2>{/if}
      <ul>
        {#each c.suroviny as s (s.id)}
          {@const miera = textMiery(s, rtxt().jednotky, txt().kod)}
          <li>{#if miera}<b>{miera}</b>{' '}{/if}{s.nazov}{#if s.poznamka}, {s.poznamka}{/if}</li>
        {/each}
      </ul>
    {/each}
    <ol>
      {#each recept.kroky as k (k.id)}<li>{k.text}</li>{/each}
    </ol>
    {#if 'rady' in recept && recept.rady.length > 0}
      <h2>{ztxt()?.rady}</h2>
      <ul>
        {#each recept.rady as r (r)}<li>{r}</li>{/each}
      </ul>
    {/if}
    {#if recept.zdroj_nazov}<p class="zdroj">{[recept.zdroj_nazov, recept.licencia].filter(Boolean).join(', ')}</p>{/if}
    {#if recept.zdroj_odkaz}<p class="zdroj">{rtxt().detail.zdroj}: {recept.zdroj_odkaz}</p>{/if}
  </article>
</Prenos>

<style>
  .na-tlac {
    display: none;
  }
  @page recept {
    size: A5 portrait;
    margin: 12mm;
  }
  @media print {
    :global(#app),
    :global(dialog) {
      display: none !important;
    }
    .na-tlac {
      page: recept;
      display: block;
      font: 10.5pt/1.45 var(--pismo);
      color: #000;
    }
    h1 {
      font-size: 18pt;
    }
    h2 {
      margin-top: 3mm;
      font-size: 10.5pt;
    }
    .porcie {
      margin: 1mm 0 3mm;
    }
    ul {
      padding-bottom: 2mm;
      columns: 2;
      column-gap: 7mm;
    }
    ul li {
      break-inside: avoid;
      padding: 0.6mm 0;
    }
    ol {
      margin-top: 2mm;
      padding: 3mm 0 0 6mm;
      border-top: 0.3mm solid #000;
      list-style: decimal;
    }
    ol li {
      break-inside: avoid;
      padding: 0 0 2mm 1mm;
    }
    ol li::marker {
      font-weight: 700;
    }
    .zdroj {
      margin-top: 3mm;
      font-size: 8.5pt;
      overflow-wrap: anywhere;
    }
  }
</style>
