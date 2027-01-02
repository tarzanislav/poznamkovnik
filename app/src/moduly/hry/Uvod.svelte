<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Úvod časti Oddych: výber skupiny, rozrobené a naposledy otvorené, potom všetky skupiny a hry s výberom kategórie. Prázdna skupina sa neukazuje. -->
<script lang="ts" module>
  import { type KategoriaHry, KATEGORIE_HIER as HRY_KATEGORIE, KATEGORIE_MIMO as MIMO } from './rozhranie'

  /** Ostane, kým je aplikácia otvorená: po hre je človek späť pri tej istej skupine a kategórii. */
  const vyber = $state<{ skupina: (typeof MIMO)[number] | 'hry' | undefined; kategoria: KategoriaHry | undefined }>({ skupina: undefined, kategoria: undefined })
  /** Kto prišiel z kartičky na nástenke, chce rovno túto skupinu. Neznáma ukáže všetko. */
  export function ukazSkupinu(k: string | undefined): void {
    const mimo = MIMO.find((x) => x === k)
    vyber.kategoria = HRY_KATEGORIE.find((x) => x === k)
    vyber.skupina = mimo ?? (vyber.kategoria ? 'hry' : undefined)
  }
</script>

<script lang="ts">
  import { onMount } from 'svelte'
  import { chod, zloz } from '../../lib/cesta.svelte'
  import { sleduj } from '../../lib/sleduj.svelte'
  import { nacitajVopred } from '../../lib/vopred'
  import { txt } from '../../lib/vzhlad.svelte'
  import ZnakCasti from '../../prvky/ZnakCasti.svelte'
  import IkonaHry from './IkonaHry.svelte'
  import { hryNaposledy, zdrojNaposledy } from './naposledy'
  import { type Hra, KATEGORIE_HIER, KATEGORIE_MIMO } from './rozhranie'
  import { htxt } from './texty.svelte'
  import Titulok from './Titulok.svelte'
  import { casom, overZaznam, type Rozohrana, zdrojZaznamu } from './zaznam'
  import { HRY, hryKategorie } from './zoznam'

  onMount(() => {
    if (navigator.onLine) void nacitajVopred([() => import('./prvapomoc/vopred').then((m) => m.stiahniPrvuPomoc())])
  })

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

  const otvorene = sleduj(zdrojNaposledy)
  const naposledy = $derived(hryNaposledy(otvorene.hodnota).filter((h) => !rozohrane.some((r) => r.hra.id === h.id)))

  const skupiny = KATEGORIE_MIMO.filter((k) => hryKategorie(k).length > 0)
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

  <div class="vyber" role="group" aria-label={htxt().uvod.skupiny}>
    {#each [undefined, ...skupiny, 'hry'] as const as k (k)}<button aria-pressed={vyber.skupina === k} onclick={() => (vyber.skupina = k)}>{k === undefined ? htxt().uvod.vsetky : k === 'hry' ? htxt().uvod.hry : htxt().kategorie[k]}</button>{/each}
  </div>

  {#if vyber.skupina === undefined && rozohrane.length > 0}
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

  {#if vyber.skupina === undefined && naposledy.length > 0}
    <section>
      <h2>{htxt().uvod.naposledy}</h2>
      <ul class="rad">
        {#each naposledy as hra (hra.id)}
          <li><a href={zloz('hry', hra.id)} onclick={(e) => prejdi(e, hra.id)}><span class="nahlad"><Titulok {hra} /></span><span>{htxt().hry[hra.id]!.nazov}</span></a></li>
        {/each}
      </ul>
    </section>
  {/if}

  {#if vyber.skupina !== 'hry'}
    <div class="mimo" class:jedna={vyber.skupina !== undefined}>
      {#each skupiny as k (k)}
        {#if vyber.skupina === undefined || vyber.skupina === k}
          <section style:--kusov={hryKategorie(k).length}>
            <h2 class="nadpis-casti">{htxt().kategorie[k]}</h2>
            {@render karty(hryKategorie(k))}
          </section>
        {/if}
      {/each}
    </div>
  {/if}

  {#if vyber.skupina === undefined || vyber.skupina === 'hry'}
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
  {/if}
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
  .rad {
    display: flex;
    gap: 10px;
    margin: 0 calc(-16px - var(--vpravo)) 0 calc(-16px - var(--vlavo));
    padding: 4px calc(16px + var(--vpravo)) 10px calc(16px + var(--vlavo));
    overflow-x: auto;
    scrollbar-width: none;
  }
  /* Šírka podľa najdlhšieho slova v názve, aby sa nezlomilo ani pri dvojnásobnom písme. */
  .rad li {
    flex: none;
    width: min-content;
    min-width: 5.75rem;
  }
  .rad a {
    display: grid;
    gap: 6px;
    justify-items: center;
    color: var(--text);
    font-size: var(--p-1);
    font-weight: 600;
    line-height: 1.15;
    text-align: center;
    text-decoration: none;
    overflow-wrap: break-word;
  }
  .rad .nahlad {
    width: 5.75rem;
  }
  .nahlad {
    display: block;
    overflow: hidden;
    border-radius: 18px;
    box-shadow: var(--tien-2);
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
    container-type: inline-size;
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
    padding: 10px 12px 14px;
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
  /* Podľa šírky kartičky, aby sa dlhé slovo (Osemsmerovka, Elektrotechnik) nezlomilo. */
  .text b {
    font-size: min(var(--p-4), 9vw, 10.2cqi);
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
    .rad {
      margin: 0;
      padding: 4px 0 10px;
    }
    .vyber {
      flex-wrap: wrap;
      margin: 0;
      padding: 4px 0 12px;
      overflow: visible;
    }
  }
</style>
