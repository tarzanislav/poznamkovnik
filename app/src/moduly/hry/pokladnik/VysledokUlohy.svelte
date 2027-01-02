<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Lístok na konci úlohy: po činnostiach, nikdy jedným číslom. Najprv čo sa nepodarilo a ako to malo byť. -->
<script lang="ts">
  import { CINNOSTI, ohodnot, type RiadokListka, trvanieZaznamu } from '@poznamkovnik/predajna'
  import Klaves from './Klaves.svelte'
  import { nazovTovaru, vetaKontroly, vetaCinnosti } from './obsah'
  import { eur, ptxt } from './texty.svelte'
  import type { Uloha } from './uloha.svelte'

  let { uloha, znova, nova, domov }: { uloha: Uloha; znova: () => void; nova: () => void; domov: () => void } = $props()

  const t = $derived(ptxt().uloha)
  const h = $derived(ohodnot(uloha.z, { stanica: 'pokladna', pokladnica: uloha.s.p, zaznam: uloha.s.zaznam, trvanie: trvanieZaznamu(uloha.s.zaznam) }, uloha.s.o))
  const zle = $derived(h.listok.filter((r) => !r.dobre))
  const dobre = $derived(h.listok.filter((r) => r.dobre))
  const SUMY = new Set(['vydavok', 'platba'])
  const pri = (r: RiadokListka): string => (r.pri === undefined ? '' : uloha.s.o.tovar.has(r.pri) ? nazovTovaru(uloha.s.o, r.pri) : r.pri)
  const malo = (r: RiadokListka): string => (r.malo === undefined ? '' : typeof r.malo === 'number' && SUMY.has(r.kontrola) ? eur(r.malo) : String(r.malo))
</script>

{#snippet riadok(r: RiadokListka)}
  <li class:dobre={r.dobre}>
    {#if r.zakaznik}<small>{t.zakaznik(r.zakaznik)}</small>{/if}
    <span>{vetaKontroly(r.kontrola, r.dobre)}{#if pri(r)}{' '}<b>{pri(r)}</b>{/if}</span>
    {#if malo(r)}<em>{t.malo(malo(r))}</em>{/if}
  </li>
{/snippet}

<div class="vysledok">
  <h2>{t.hotovo}</h2>
  <div class="cinnosti">
    {#each CINNOSTI as c (c)}
      {@const x = h.cinnosti[c]}
      {#if x}<div class:plne={x.spravne === x.spolu}><b>{t.vSmene(x.spravne, x.spolu)}</b><span>{vetaCinnosti(c)}</span></div>{/if}
    {/each}
  </div>
  {#if zle.length === 0}<p class="super">{t.bezChyby}</p>{:else}<ul>{#each zle as r, i (i)}{@render riadok(r)}{/each}</ul>{/if}
  {#if dobre.length > 0}<details><summary>{t.ukazDobre} ({dobre.length})</summary><ul>{#each dobre as r, i (i)}{@render riadok(r)}{/each}</ul></details>{/if}
  <div class="tlacidla">
    <Klaves stlac={znova}>{t.znova}</Klaves>
    <Klaves farba="zelena" velky stlac={nova}>{t.nova}</Klaves>
    <Klaves stlac={domov}>{ptxt().spat}</Klaves>
  </div>
</div>

<style>
  .vysledok {
    display: grid;
    gap: 0.9em;
    width: min(100%, 46em);
    margin: auto;
    padding: 1em;
  }
  h2 {
    font-size: 1.8em;
  }
  .cinnosti {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(9em, 1fr));
    gap: 0.6em;
  }
  .cinnosti div {
    display: grid;
    gap: 0.1em;
    padding: 0.8em;
    border-radius: 0.6em;
    background: #4a3a22;
    text-align: center;
  }
  .cinnosti .plne {
    background: #1f4d3a;
  }
  .cinnosti b {
    font-size: 1.6em;
  }
  ul {
    display: grid;
    gap: 0.4em;
    margin: 0;
    padding: 0;
    list-style: none;
  }
  li {
    display: grid;
    gap: 0.1em;
    padding: 0.6em 0.9em;
    border-left: 0.35em solid #ff9d8e;
    border-radius: 0.4em;
    background: #2b3531;
  }
  li.dobre {
    border-color: #6fd19c;
  }
  small {
    color: #c9d7cf;
  }
  em {
    color: #ffd58a;
    font-style: normal;
  }
  .super {
    padding: 1em;
    border-radius: 0.6em;
    background: #c9f2da;
    color: #0e3d25;
    font-size: 1.3em;
    text-align: center;
  }
  summary {
    padding: 0.5em 0;
    cursor: pointer;
  }
  .tlacidla {
    display: grid;
    grid-template-columns: 1fr 1.6fr 1fr;
    gap: 0.5em;
  }
</style>
