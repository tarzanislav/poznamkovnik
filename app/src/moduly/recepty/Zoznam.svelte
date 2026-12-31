<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Recepty ako kartičky: najprv vlastné, pod nimi hotová zbierka. Kde zbierka nie je (iné jazyky), vidí nový človek krátky
     príklad, ako recept zapísať. -->
<script lang="ts">
  import type { Recept } from '@poznamkovnik/jadro'
  import StavOdosielania from '../../kostra/StavOdosielania.svelte'
  import { chod } from '../../lib/cesta.svelte'
  import { postupne } from '../../lib/postupne.svelte'
  import { txt, vzhlad } from '../../lib/vzhlad.svelte'
  import Ikona from '../../prvky/Ikona.svelte'
  import Prazdne from '../../prvky/Prazdne.svelte'
  import { dlzka } from './cas'
  import Casovace from './Casovace.svelte'
  import Casti from './Casti.svelte'
  import Karta from './Karta.svelte'
  import { najdeRecept } from './krok'
  import { rtxt } from './texty.svelte'
  import { maStitok, type ReceptZbierky, STITKY } from './zbierka'
  import { filter, ztxt } from './zbierka.svelte'
  import type { ZdrojReceptov } from './zdroje.svelte'

  let { zdroj, zbierka }: { zdroj: ZdrojReceptov; /** Chýba, kým sa nenačítala a v jazykoch, ktoré ju nemajú. */ zbierka: readonly ReceptZbierky[] | undefined } = $props()

  /** Pri pár receptoch by hľadanie len zavadzalo. */
  const HLADANIE_OD = 6
  const t = $derived(ztxt())
  const stitok = $derived(t && filter.stitok)
  const zorad = <T extends Pick<Recept, 'nazov' | 'suroviny'>>(recepty: readonly T[]) => recepty.filter((r) => najdeRecept(r, filter.hladane)).sort((a, b) => a.nazov.localeCompare(b.nazov, vzhlad.teraz.jazyk))
  /** Vlastný recept štítky nemá, kópia zo zbierky má tie, čo jej predloha. */
  const sediVlastny = (r: Recept) => {
    if (stitok === undefined || stitok === 'moje') return true
    const predloha = r.kopia_z && zbierka?.find((x) => x.id === r.kopia_z)
    return !!predloha && maStitok(predloha, stitok)
  }
  const moje = $derived(zorad(zdroj.vsetky.filter(sediVlastny)))
  /** Čo už má človek medzi svojimi, druhý raz v zbierke neukazuje. */
  const zoZbierky = $derived.by(() => {
    if (!zbierka || stitok === 'moje') return []
    const mam = new Set(zdroj.vsetky.map((r) => r.kopia_z))
    return zorad(zbierka.filter((r) => !mam.has(r.id) && (stitok === undefined || maStitok(r, stitok))))
  })
  const riadky = postupne(24)
  const idRodiny = $derived(zdroj.rodina?.info.hodnota().id)
  function vyber(s: typeof filter.stitok) {
    filter.stitok = s
    riadky.odZaciatku()
  }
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
      {#if t || zdroj.vsetky.length >= HLADANIE_OD || filter.hladane}
        <input class="pole" type="search" bind:value={filter.hladane} oninput={riadky.odZaciatku} placeholder={rtxt().zoznam.hladat} aria-label={rtxt().zoznam.hladat} autocomplete="off" />
      {/if}
      <button class="tl hlavne" onclick={() => chod('recepty', 'novy')}><Ikona meno="plus" velkost={22} />{rtxt().zoznam.novy}</button>
    </div>
    {#if t}
      <div class="stitky">
        <button aria-pressed={stitok === undefined} onclick={() => vyber(undefined)}>{t.vsetko}</button>
        {#if zdroj.vsetky.length > 0}<button aria-pressed={stitok === 'moje'} onclick={() => vyber('moje')}>{t.moje}</button>{/if}
        {#each STITKY as s (s)}<button aria-pressed={stitok === s} onclick={() => vyber(s)}>{t.stitky[s]}</button>{/each}
      </div>
    {/if}
    {#if moje.length > 0}
      {#if t}<h2>{t.mojeRecepty}</h2>{/if}
      <ul class="karty">
        {#each moje.slice(0, riadky.kolko) as r (r.id)}
          <li>
            <Karta recept={r}>
              {#if idRodiny && r.priestor !== idRodiny}<span class="len-ja"><Ikona meno="clovek" velkost={17} />{txt().nakupy.lenJa}</span>{/if}
              {[rtxt().porcie(r.porcie), rtxt().surovin(r.suroviny.length)].join(' · ')}
            </Karta>
          </li>
        {/each}
      </ul>
    {/if}
    {#if t && zoZbierky.length > 0}
      <h2>{t.nadpis}</h2>
      <ul class="karty zo-zbierky">
        {#each zoZbierky.slice(0, Math.max(0, riadky.kolko - moje.length)) as r (r.id)}
          <li><Karta recept={r}>{[dlzka(r.udaje.minut), r.udaje.den_vopred && t.denVopred, rtxt().porcie(r.porcie)].filter(Boolean).join(' · ')}</Karta></li>
        {/each}
      </ul>
    {/if}
    {#if moje.length + zoZbierky.length > riadky.kolko}<div class="este" use:riadky.koniec></div>{/if}
    {#if moje.length + zoZbierky.length === 0 && (!t || zbierka)}
      {#if t || filter.hladane}
        <p class="nic" aria-live="polite">{rtxt().zoznam.nic}</p>
      {:else}
        {@const p = rtxt().zoznam.priklad}
        <Prazdne obraz="recepty" nadpis={rtxt().zoznam.prazdnyNadpis} text={rtxt().zoznam.prazdnyText} />
        <figure class="harok">
          <figcaption class="male">{rtxt().zoznam.napriklad}</figcaption>
          <h2>{p.nazov}</h2>
          <pre>{p.suroviny}</pre>
          <pre>{p.postup}</pre>
        </figure>
      {/if}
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
    flex: 1 1 min(100%, 14rem);
    min-width: 0;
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
  .stitky {
    display: flex;
    gap: 8px;
    margin: var(--m-3) calc(-1 * var(--kraj) - var(--vpravo)) var(--m-3) calc(-1 * var(--kraj) - var(--vlavo));
    padding: 4px calc(var(--kraj) + var(--vpravo)) 4px calc(var(--kraj) + var(--vlavo));
    overflow-x: auto;
    scrollbar-width: none;
  }
  /* Na telefóne sú v jednom riadku, ktorý sa posúva; recepty tak nezačínajú až v polovici obrazovky. */
  .stitky button {
    flex: none;
    min-height: var(--dotyk);
    padding: 6px 14px;
    border: 0;
    border-radius: 999px;
    background: var(--papier);
    font-weight: 550;
    line-height: 1.2;
  }
  .stitky [aria-pressed='true'] {
    background: var(--pero);
    color: var(--na-pere);
  }
  .posun > h2 {
    margin: var(--m-4) 0 var(--m-2);
    font-size: var(--p-4);
  }
  figcaption {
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
    .hore .pole {
      max-width: 30rem;
    }
    .stitky {
      flex-wrap: wrap;
      margin: var(--m-3) 0;
      padding: 0;
      overflow: visible;
    }
  }
</style>
