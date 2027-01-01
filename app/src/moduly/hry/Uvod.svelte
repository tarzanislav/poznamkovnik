<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Úvod časti Oddych: rozrobené navrchu, potom tvorenie a záhradka a pod nimi hry s výberom kategórie. Prázdna kategória sa neukazuje. -->
<script lang="ts" module>
  import type { KategoriaHry } from './rozhranie'

  /** Ostane, kým je aplikácia otvorená: po hre je človek späť pri tej istej kategórii. */
  const vyber = $state<{ kategoria: KategoriaHry | undefined }>({ kategoria: undefined })
</script>

<script lang="ts">
  import { chod, zloz } from '../../lib/cesta.svelte'
  import { sleduj } from '../../lib/sleduj.svelte'
  import { txt } from '../../lib/vzhlad.svelte'
  import ZnakCasti from '../../prvky/ZnakCasti.svelte'
  import IkonaHry from './IkonaHry.svelte'
  import { type Hra, KATEGORIE_HIER, KATEGORIE_MIMO } from './rozhranie'
  import { htxt } from './texty.svelte'
  import Titulok from './Titulok.svelte'
  import { casom, overZaznam, type Rozohrana, zdrojZaznamu } from './zaznam'
  import { HRY, hryKategorie } from './zoznam'

  const zaznamy = HRY.map((hra) => ({ hra, zaznam: sleduj(() => zdrojZaznamu(hra)) }))
  const rozohrane = $derived(
    zaznamy
      .flatMap(({ hra, zaznam }) => {
        const r = overZaznam(hra, zaznam.hodnota).rozohrana
        return r ? [{ hra, r }] : []
      })
      .sort((a, b) => b.r.kedy - a.r.kedy)
      .slice(0, 3),
  )

  const kategorie = KATEGORIE_HIER.filter((k) => hryKategorie(k).length > 0)

  /** „Ťažké · 4:32“; pri mahjongu aj meno stavby. */
  function podrobne(hra: Hra, r: Rozohrana): string {
    const t = htxt().hry[hra.id]!
    return [t.obtaznosti?.[r.obtaznost], ...(hra.volby ?? []).filter((v) => v.meniVysledok).map((v) => t.volby?.[v.id]?.[r.volby[v.id] ?? '']), casom(r.sekund)].filter(Boolean).join(' · ')
  }

  function prejdi(e: MouseEvent, id: string) {
    if (e.ctrlKey || e.metaKey || e.shiftKey || e.button !== 0) return
    e.preventDefault()
    chod('hry', id)
  }
</script>

{#snippet karty(hry: readonly Hra[])}
  <ul class="mriezka">
    {#each hry as hra (hra.id)}
      <li>
        <a class="harok karta" href={zloz('hry', hra.id)} onclick={(e) => prejdi(e, hra.id)}>
          <Titulok {hra} />
          <span class="text"><b>{htxt().hry[hra.id]!.nazov}</b><span class="male">{htxt().hry[hra.id]!.veta}</span></span>
        </a>
      </li>
    {/each}
  </ul>
{/snippet}

<div class="stranka hry">
  <header><ZnakCasti cast="hry" hlava /><h1>{txt().moduly.hry}</h1></header>

  {#if rozohrane.length > 0}
    <section>
      <h2>{htxt().uvod.rozohrate}</h2>
      <ul class="pasy">
        {#each rozohrane as { hra, r } (hra.id)}
          <li>
            <a class="harok pas" href={zloz('hry', hra.id)} onclick={(e) => prejdi(e, hra.id)}>
              <span class="maly"><Titulok {hra} siroky /></span>
              <span class="popis"><b>{htxt().hry[hra.id]!.nazov}</b><span class="male tlmene cisla">{podrobne(hra, r)}</span></span>
              <span class="hrat"><IkonaHry meno="hrat" velkost={22} /></span>
            </a>
          </li>
        {/each}
      </ul>
    </section>
  {/if}

  <div class="mimo">
    {#each KATEGORIE_MIMO as k (k)}
      {#if hryKategorie(k).length > 0}
        <section style:--kusov={hryKategorie(k).length}>
          <h2 class="nadpis-casti">{htxt().kategorie[k]}</h2>
          {@render karty(hryKategorie(k))}
        </section>
      {/if}
    {/each}
  </div>

  <section>
    <h2>{htxt().uvod.hry}</h2>
    <div class="vyber" role="group" aria-label={htxt().uvod.druh}>
      {#each [undefined, ...kategorie] as k (k)}<button aria-pressed={vyber.kategoria === k} onclick={() => (vyber.kategoria = k)}>{k ? htxt().kategorie[k] : htxt().uvod.vsetky}</button>{/each}
    </div>
    {#each kategorie as k (k)}
      {#if vyber.kategoria === undefined || vyber.kategoria === k}
        {#if vyber.kategoria === undefined}<h3 class="nadpis-casti">{htxt().kategorie[k]}</h3>{/if}
        {@render karty(hryKategorie(k))}
      {/if}
    {/each}
  </section>
</div>

<style>
  .hry {
    --stlpec: 9.6rem;
  }
  /* Na telefóne jeden riadok, ktorý sa posúva, ako pri receptoch. */
  .vyber {
    display: flex;
    gap: 8px;
    margin: 0 calc(-16px - var(--vpravo)) 0 calc(-16px - var(--vlavo));
    padding: 4px calc(16px + var(--vpravo)) 12px calc(16px + var(--vlavo));
    overflow-x: auto;
    scrollbar-width: none;
  }
  .vyber button {
    flex: none;
    min-height: var(--dotyk);
    padding: 6px 14px;
    border: 0;
    border-radius: 999px;
    background: var(--papier);
    font-weight: 550;
    line-height: 1.2;
    box-shadow: var(--hrana), var(--tien-2);
  }
  .vyber [aria-pressed='true'] {
    background: var(--pero);
    color: var(--na-pere);
  }
  .mimo section + section {
    margin-top: var(--m-5);
  }
  .mimo h2 {
    margin-bottom: var(--m-3);
  }
  h3 {
    margin: var(--m-4) 0 var(--m-2);
    font-size: var(--p-3);
    font-weight: 620;
  }
  .vyber + h3 {
    margin-top: 0;
  }
  .mriezka {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(100%, var(--stlpec)), 1fr));
    gap: var(--m-3);
  }
  .mriezka li {
    display: grid;
    min-width: 0;
  }
  .karta,
  .pas {
    display: flex;
    overflow: hidden;
    color: var(--text);
    text-decoration: none;
    transition: transform var(--rychlo) var(--krivka);
  }
  .karta {
    flex-direction: column;
    border-radius: 20px;
    box-shadow: var(--hrana), var(--tien-2);
  }
  .karta:active,
  .pas:active {
    transform: scale(0.98);
  }
  .text {
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: 2px;
    padding: 10px 14px 14px;
  }
  /* Jediná hra kategórie na telefóne: obrázok vedľa textu, aby pol riadka neostalo prázdnych. */
  @media (max-width: 899px) {
    @container (width > 21rem) and (width < 36rem) {
      .mriezka:has(> li:only-child) {
        grid-template-columns: minmax(0, 1fr);
      }
      li:only-child > .karta {
        flex-direction: row;
        align-items: stretch;
      }
      li:only-child > .karta > :global(.scena) {
        flex: none;
        width: 48%;
      }
      li:only-child .text {
        justify-content: center;
      }
    }
  }
  .hry section {
    container-type: inline-size;
  }
  .text b {
    font-size: min(var(--p-4), 9vw);
    font-weight: 660;
    line-height: 1.25;
    letter-spacing: -0.01em;
  }
  .text .male {
    color: var(--text-2);
    text-wrap: pretty;
  }
  .pasy {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 17rem), 1fr));
    gap: var(--m-3);
  }
  .pas {
    align-items: center;
    gap: var(--m-3);
    min-height: 72px;
    padding-right: var(--m-4);
    border-radius: 20px;
    box-shadow: var(--hrana), var(--tien-2);
  }
  .maly {
    flex: none;
    align-self: stretch;
    width: 92px;
  }
  /* Pri veľkom písme patrí celé miesto názvu. */
  @container (width < 17rem) {
    .maly {
      display: none;
    }
    .pas {
      padding-left: var(--m-4);
    }
  }
  .popis {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-width: 0;
    padding: 8px 0;
  }
  .popis b {
    font-size: min(var(--p-3), 9vw);
  }
  .hrat {
    display: grid;
    flex: none;
    place-items: center;
    width: 44px;
    height: 44px;
    border-radius: 50%;
    background: var(--lesk-pera), var(--pero);
    box-shadow: var(--tien-2);
    color: var(--na-pere);
  }
  @media (min-width: 900px) {
    .hry {
      --stlpec: 13rem;
    }
    /* Hry potrebujú viac miesta než nastavenia. */
    .hry > :global(*) {
      max-width: 1080px;
    }
    .mriezka,
    .pasy {
      gap: var(--m-4);
    }
    /* Tvorenie a záhradka vedľa seba, kartičky ostanú rovnako široké ako pri hrách. */
    .mimo {
      display: flex;
      flex-wrap: wrap;
      gap: var(--m-5) var(--m-4);
    }
    .mimo section {
      flex: 0 1 min(100%, calc(var(--kusov) * 16.1rem + (var(--kusov) - 1) * var(--m-4)));
    }
    .mimo section + section {
      margin-top: 0;
    }
    .vyber {
      flex-wrap: wrap;
      margin: 0;
      padding: 4px 0 12px;
      overflow: visible;
    }
  }
</style>
