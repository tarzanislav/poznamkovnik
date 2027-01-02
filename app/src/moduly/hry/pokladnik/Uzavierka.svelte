<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Koniec smeny: najprv prepočet naslepo, až potom čo malo byť v zásuvke a kde vznikol rozdiel. -->
<script lang="ts">
  import { type Hotovost, zleVydane } from '@poznamkovnik/predajna'
  import Klaves from './Klaves.svelte'
  import { vetaPreco } from './obsah'
  import Prepocet from './Prepocet.svelte'
  import type { Stanica } from './stanica.svelte'
  import { eur, ptxt } from './texty.svelte'

  let { s, spat, nova }: { s: Stanica; spat: () => void; nova: () => void } = $props()

  const t = $derived(ptxt().uzavierka)
  let napocitane = $state.raw<Hotovost>({})
  const u = $derived(s.uzavierka)
  let koren: HTMLElement
  // Výsledok je hore; žiak bol dole pri poslednej minci.
  $effect(() => {
    if (u) koren.scrollIntoView({ block: 'start' })
  })
  const zle = $derived(zleVydane(s.p.predosle))
  const vysvetlene = $derived(zle.reduce((n, x) => n + x.rozdiel, 0))
  const riadky = $derived<readonly (readonly [string, string])[]>(
    u
      ? [
          [t.dokladov, String(u.dokladov)], [t.vrateni, String(u.vrateni)], [t.stornovanych, String(u.stornovanych)], [t.trzba, eur(u.spolu + u.zaokruhlenie)],
          [ptxt().paragon.hotovost, eur(u.trzba.hotovost)], [ptxt().paragon.karta, eur(u.trzba.karta)], [ptxt().paragon.qr, eur(u.trzba.qr)], [ptxt().paragon.poukaz, eur(u.trzba.poukaz)],
          [t.pociatok, eur(u.pociatok)], [t.vklady, eur(u.vklady)], [t.odvody, eur(u.odvody)], [t.ocakavane, eur(u.ocakavane)], [t.napocitane, eur(u.napocitane)],
        ]
      : [],
  )
</script>

<div class="uzavierka" bind:this={koren}>
  <h2>{t.nadpis}</h2>
  {#if !u}
    <p>{t.spocitaj}</p>
    <p class="tichy">{t.vKuse}</p>
    <Prepocet zasuvka={s.p.zasuvka} bind:napocitane />
    {#if s.chyba}<p class="chyba" role="alert">{vetaPreco(s.chyba.dovod)}</p>{/if}
    <div class="tlacidla">
      <Klaves velky stlac={spat}>{ptxt().spat}</Klaves>
      <Klaves farba="zelena" velky stlac={() => s.uzavri(napocitane)}>{t.uzavriet}</Klaves>
    </div>
  {:else}
    <div class="vysledok" class:sedi={u.rozdiel === 0}>
      {#if u.rozdiel === 0}<b>{t.sedi}</b>{:else}<b>{u.rozdiel < 0 ? t.manko : t.prebytok} {eur(Math.abs(u.rozdiel))}</b>{/if}
    </div>
    {#if u.rozdiel !== 0}
      <section>
        <h3>{t.preco}</h3>
        {#each zle as x (x.cislo)}<p>{t.zle(x.cislo, eur(Math.abs(x.rozdiel)), x.rozdiel < 0)}</p>{/each}
        {#if vysvetlene !== u.rozdiel}<p>{t.hladaj}</p>{/if}
      </section>
    {/if}
    <dl>{#each riadky as [co, kolko] (co)}<dt>{co}</dt><dd>{kolko}</dd>{/each}</dl>
    <Klaves farba="zelena" velky stlac={nova}>{t.nova}</Klaves>
  {/if}
</div>

<style>
  .uzavierka {
    display: grid;
    gap: 0.8em;
    width: min(100%, 44em);
    margin: auto;
    padding: 1em;
  }
  h2 {
    font-size: 1.7em;
  }
  .tichy {
    color: #b6c5bd;
  }
  .chyba {
    color: #ffb4ab;
  }
  .tlacidla {
    display: grid;
    grid-template-columns: 1fr 2fr;
    gap: 0.6em;
  }
  .vysledok {
    padding: 0.8em;
    border-radius: 0.6em;
    background: #ffd9d3;
    color: #5f120b;
    font-size: 1.5em;
    text-align: center;
  }
  .sedi {
    background: #c9f2da;
    color: #0e3d25;
  }
  section {
    display: grid;
    gap: 0.4em;
    padding: 0.8em 1em;
    border-radius: 0.6em;
    background: #2b3531;
  }
  dl {
    display: grid;
    grid-template-columns: 1fr auto;
    gap: 0.35em 1em;
    margin: 0;
    padding: 0.8em 1em;
    border-radius: 0.6em;
    background: #fbfbf8;
    color: #17201c;
  }
  dd {
    margin: 0;
    font-weight: 650;
    font-variant-numeric: tabular-nums;
    text-align: right;
  }
</style>
