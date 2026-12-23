<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Zoznam receptov ako kartičky. Kto ešte nemá žiadny, vidí krátky príklad, ako recept zapísať. -->
<script lang="ts">
  import StavOdosielania from '../../kostra/StavOdosielania.svelte'
  import { chod } from '../../lib/cesta.svelte'
  import { postupne } from '../../lib/postupne.svelte'
  import { obsahuje } from '../../lib/text'
  import { txt, vzhlad } from '../../lib/vzhlad.svelte'
  import Ikona from '../../prvky/Ikona.svelte'
  import Prazdne from '../../prvky/Prazdne.svelte'
  import Casovace from './Casovace.svelte'
  import Casti from './Casti.svelte'
  import { rtxt } from './texty.svelte'
  import type { ZdrojReceptov } from './zdroje.svelte'

  let { zdroj }: { zdroj: ZdrojReceptov } = $props()

  /** Pri pár receptoch by hľadanie len zavadzalo. */
  const HLADANIE_OD = 6
  let hladane = $state('')
  const najdene = $derived(
    zdroj.vsetky
      .filter((r) => hladane.trim() === '' || obsahuje([r.nazov, ...r.suroviny.map((s) => s.nazov)].join(' '), hladane))
      .sort((a, b) => a.nazov.localeCompare(b.nazov, vzhlad.teraz.jazyk)),
  )
  const riadky = postupne(24)
  const idRodiny = $derived(zdroj.rodina?.info.hodnota().id)
</script>

<div class="posun">
  <header>
    <h1>{rtxt().recepty}</h1>
    <span class="len-telefon"><StavOdosielania /></span>
  </header>
  <Casti teraz="recepty" />
  <Casovace />
  {#if zdroj.nacitane}
    <div class="hore">
      {#if zdroj.vsetky.length >= HLADANIE_OD || hladane}
        <input class="pole" type="search" bind:value={hladane} oninput={riadky.odZaciatku} placeholder={rtxt().zoznam.hladat} aria-label={rtxt().zoznam.hladat} autocomplete="off" />
      {/if}
      <button class="tl hlavne" onclick={() => chod('recepty', 'novy')}><Ikona meno="plus" velkost={22} />{rtxt().zoznam.novy}</button>
    </div>
    {#if najdene.length > 0}
      <ul class="karty">
        {#each najdene.slice(0, riadky.kolko) as r (r.id)}
          <li>
            <button class="harok karta" onclick={() => chod('recepty', r.id)}>
              <b>{r.nazov}</b>
              {#if r.suroviny.length > 0}<span class="z">{r.suroviny.map((s) => s.nazov).join(', ')}</span>{/if}
              <span class="male">
                {#if idRodiny && r.priestor !== idRodiny}<span class="len-ja"><Ikona meno="clovek" velkost={17} />{txt().nakupy.lenJa}</span>{/if}
                {[rtxt().porcie(r.porcie), rtxt().surovin(r.suroviny.length)].join(' · ')}
              </span>
            </button>
          </li>
        {/each}
      </ul>
      {#if najdene.length > riadky.kolko}<div class="este" use:riadky.koniec></div>{/if}
    {:else if hladane}
      <p class="nic" aria-live="polite">{rtxt().zoznam.nic}</p>
    {:else}
      {@const p = rtxt().zoznam.priklad}
      <Prazdne nadpis={rtxt().zoznam.prazdnyNadpis} text={rtxt().zoznam.prazdnyText} />
      <figure class="harok">
        <figcaption class="male">{rtxt().zoznam.napriklad}</figcaption>
        <h2>{p.nazov}</h2>
        <pre>{p.suroviny}</pre>
        <pre>{p.postup}</pre>
      </figure>
    {/if}
  {/if}
</div>

<style>
  .posun {
    --kraj: 16px;
    flex: 1;
    min-height: 0;
    padding: calc(var(--hore) + 10px + var(--obraz, 0px)) calc(var(--kraj) + var(--vpravo)) max(var(--m-5), var(--pod-oznamom, 0px)) calc(var(--kraj) + var(--vlavo));
    overflow-y: auto;
  }
  header {
    display: flex;
    align-items: center;
    min-height: var(--dotyk);
    padding-bottom: 8px;
  }
  h1 {
    flex: 1;
    min-width: 0;
  }
  .hore {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
    margin: var(--m-3) 0;
  }
  .hore .pole {
    flex: 1 1 14rem;
    width: auto;
  }
  .hore .tl {
    flex: 1 1 auto;
  }
  .karty {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(100%, 17rem), 1fr));
    gap: 10px;
  }
  li {
    display: grid;
  }
  .karta {
    display: flex;
    flex-direction: column;
    gap: 5px;
    width: 100%;
    padding: 14px var(--m-4);
    border: 0;
    line-height: 1.35;
    text-align: left;
    overflow-wrap: anywhere;
    transition: background-color var(--rychlo);
  }
  .karta:active {
    background: var(--papier-2);
  }
  @media (hover: hover) {
    .karta:hover {
      background: var(--papier-2);
    }
  }
  .karta b {
    font-size: min(var(--p-4), 10.4vw);
    line-height: 1.25;
  }
  .z {
    display: -webkit-box;
    overflow: hidden;
    color: var(--text-2);
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    line-clamp: 2;
  }
  .male {
    margin-top: auto;
    color: var(--text-3);
  }
  .len-ja {
    display: inline-flex;
    gap: 4px;
    align-items: center;
    margin-right: 6px;
    vertical-align: bottom;
  }
  .nic {
    padding: var(--m-5) 0;
    color: var(--text-2);
    text-align: center;
  }
  figure {
    display: grid;
    gap: 8px;
    max-width: 24rem;
    margin: 0 auto;
    padding: var(--m-4) var(--m-5) var(--m-5);
  }
  pre {
    margin: 0;
    color: var(--text-2);
    font: inherit;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }
  @media (min-width: 900px) {
    .len-telefon {
      display: none;
    }
    .posun {
      padding: 18px 28px max(var(--m-6), var(--pod-oznamom, 0px)) 8px;
    }
    .posun > :global(*) {
      max-width: 1080px;
    }
    .hore .tl {
      flex: none;
    }
  }
</style>
