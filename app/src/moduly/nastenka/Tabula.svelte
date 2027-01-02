<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Nástenka na tabuli alebo projektore: celá obrazovka, len jej kartičky, žiadna ponuka ani oznámenia (0025). Jedna kartička
     má veľký QR kód, ktorý si žiaci odfotia; účet ani aplikáciu na to nepotrebujú. Pripnutá aktivita alebo časť aplikácie sa
     z nej otvorí a premieta sa ďalej (0033). -->
<script lang="ts">
  import type { Datum, Karticka } from '@poznamkovnik/jadro'
  import { kamVedieOdkaz } from '@poznamkovnik/jadro/nastenka'
  import { untrack } from 'svelte'
  import { jadro } from '../../lib/app.svelte'
  import { chod, hlbkaTeraz, spat, vymen } from '../../lib/cesta.svelte'
  import { premietanie } from '../../lib/premietanie.svelte'
  import { sleduj } from '../../lib/sleduj.svelte'
  import { platforma } from '../../platforma'
  import Ikona from '../../prvky/Ikona.svelte'
  import Otazka from '../../prvky/Otazka.svelte'
  import Symbol from '../../prvky/Symbol.svelte'
  import { nacitajKartickuCasti, nacitajKatalog } from '../casti/nacitaj'
  import Kod from './Kod.svelte'
  import { dalsiaNaTabuli, KLUC_STRIEDANIA, menoWifi, POKOJ_PO_DOTYKU, striedanie } from './logika'
  import Odpocet from './Odpocet.svelte'
  import Pochvala from './Pochvala.svelte'
  import PripnutaVec from './PripnutaVec.svelte'
  import { natxt } from './texty.svelte'
  import type { VidenaNastenka } from './zdroje.svelte'
  import Kresba from '../../prvky/Kresba.svelte'

  let { videna, nadpis, karticky, dnes, jedna }: { videna: VidenaNastenka; nadpis: string; /** Platné, v poradí. */ karticky: readonly Karticka[]; dnes: Datum; /** Id kartičky na celej obrazovke. */ jedna: string | undefined } = $props()

  const k = $derived(karticky.find((x) => x.id === jedna))
  const i = $derived(k ? karticky.indexOf(k) : -1)
  const nazov = (x: Karticka) => x.nazov || (x.fotka ? natxt().fotka : x.druh === 'kod' ? (menoWifi(x.text ?? '') ?? natxt().druhy.kod) : x.adresa ? kamVedieOdkaz(x.adresa) : '')
  const ukaz = (x: Karticka | undefined) => (x ? vymen('nastenka', videna.kluc, 'tabula', x.id) : vymen('nastenka', videna.kluc, 'tabula'))
  const skonci = () => spat('nastenka', videna.kluc)
  /** Kto z nástenky otvoril rovno jednu kartičku (karta v obchode), späť ide na nástenku, nie na jej premietanie. */
  const priamo = untrack(() => jedna !== undefined)
  const zJednej = () => (priamo ? skonci() : ukaz(undefined))
  // Kartička medzitým zmizla: ostatné z nástenky si človek ukázať nechcel.
  $effect(() => {
    if (jedna !== undefined && !k) zJednej()
  })
  /** Čím menej kartičiek, tým sú väčšie; z poslednej lavice ich musí byť vidno. */
  const velkost = $derived(karticky.length <= 3 ? 44 : karticky.length <= 8 ? 35 : karticky.length <= 15 ? 27 : 21)

  $effect(() => {
    premietanie.zacni(() => {
      let vypni: (() => void) | undefined
      let koniec = false
      void platforma.nechajSvietit().then((v) => (koniec ? v() : (vypni = v)), () => {})
      // Bez ťuknutia to prehliadač nedovolí a iPhone vôbec; nástenka je potom na celé okno.
      void document.documentElement.requestFullscreen?.().catch(() => {})
      return () => {
        koniec = true
        vypni?.()
        if (document.fullscreenElement) void document.exitFullscreen().catch(() => {})
      }
    })
    return () => premietanie.odisla()
  })

  /** Časť, v ktorej má človek svoje veci; než ju uvidí celá trieda, opýta sa. Oddych a recepty sú pre všetkých rovnaké. */
  let pyta = $state.raw<{ readonly kam: string; readonly nazov: string }>()
  async function otvorCast(x: Karticka) {
    const { nazovCasti, poznaCast } = await nacitajKatalog()
    const kam = x.cast!
    if (!poznaCast(kam)) return
    if (/^(?:hry|recepty\/cast)(?:\/|$)/u.test(kam)) otvorTeraz(kam)
    else pyta = { kam, nazov: nazovCasti(kam, x.nazov) }
  }
  function otvorTeraz(kam: string) {
    premietanie.otvor({ kluc: videna.kluc, hlbka: hlbkaTeraz() })
    chod(...kam.split('/'))
  }

  // Na televízore v obývačke alebo na chodbe sa kartičky striedajú samy. Kto sa tabule dotkne, má minútu pokoj.
  const ulozene = sleduj(() => jadro().nastavenia.zariadenie<unknown>(KLUC_STRIEDANIA, 0))
  const sekund = $derived(striedanie(ulozene.hodnota))
  let dotyk = $state(0)
  const dotkolSa = () => void (dotyk = Date.now())
  $effect(() => {
    if (sekund === 0 || priamo || vybera || pyta || karticky.length === 0) return
    const dalsia = dalsiaNaTabuli(karticky, jedna)
    if (dalsia === undefined && jedna === undefined) return
    const pokoj = dotyk === 0 ? 0 : dotyk + POKOJ_PO_DOTYKU * 1000 - Date.now()
    const casovac = setTimeout(() => ukaz(karticky.find((x) => x.id === dalsia)), Math.max(sekund * 1000, pokoj))
    return () => clearTimeout(casovac)
  })

  /** Je otvorený výber, koľko minút sa bude odpočítavať? */
  let vybera = $state(false)
  function klaves(e: KeyboardEvent) {
    if (e.key === 'Escape') return vybera ? void (vybera = false) : k ? zJednej() : skonci()
    if (!k || e.target instanceof HTMLInputElement) return
    if (e.key === 'ArrowRight' || e.key === 'PageDown') ukaz(karticky[i + 1] ?? k)
    if (e.key === 'ArrowLeft' || e.key === 'PageUp') ukaz(karticky[i - 1] ?? k)
  }
</script>

<svelte:window onkeydown={(e) => (dotkolSa(), klaves(e))} onpointerdown={dotkolSa} />

<main class="tabula" data-tabula>
  <header>
    <h1>{nadpis}</h1>
    <button class="tl-ikona" aria-label={natxt().odpocet.nadpis} title={natxt().odpocet.nadpis} aria-expanded={vybera} onclick={() => (vybera = !vybera)}><Ikona meno="hodiny" velkost={30} /></button>
    <button class="tl-ikona" aria-label={natxt().kroky.zavriet} title={natxt().kroky.zavriet} onclick={skonci}><Ikona meno="zavriet" velkost={30} /></button>
  </header>
  <Odpocet bind:vybera />
  {#if k}
    {#key k.id}<section class="jedna pastel{k.farba ?? 7}" class:sfotkou={k.fotka !== undefined} aria-label={nazov(k)}>
      {#if k.druh === 'odkaz' || k.druh === 'kod'}
        <div class="kod"><Kod text={k.druh === 'odkaz' ? k.adresa! : k.text!} typ={k.druh === 'odkaz' ? 'qr' : k.typ_kodu!} popis={nazov(k)} /></div>
      {/if}
      <div class="slova">
        {#if k.druh === 'vec'}
          <div class="vec"><PripnutaVec karticka={k} priestor={videna.priestor} {dnes} naTabuli velka /></div>
        {:else if k.druh === 'cast'}
          <button class="dlazdica" onclick={() => void otvorCast(k)}>{@render vnutro(k)}</button>
        {:else}
          {#if k.druh === 'pochvala'}<Pochvala karticka={k} velka />{:else}
          {#if k.symbol}<span class="znak"><Symbol meno={k.symbol} farba={k.farba} /></span>{/if}
          <h2>{nazov(k)}</h2>
          {#if k.druh === 'odkaz'}<p>{kamVedieOdkaz(k.adresa!)}</p>{:else if k.druh === 'oznam' && k.text}<p class="oznam">{k.text}</p>{/if}
          {/if}
        {/if}
        <div class="tlacidla">
          {#if k.druh === 'odkaz'}<a class="tl hlavne" href={k.adresa} target="_blank" rel="noopener noreferrer"><Ikona meno="von" velkost={26} />{natxt().kroky.otvorit}</a>{/if}
          <button class="tl" onclick={zJednej}>{natxt().kroky.spat}</button>
        </div>
      </div>
    </section>{/key}
  {:else if karticky.length === 0}
    <div class="nic"><Kresba meno="zaciatok-tabula" velkost={220} scena /><p>{natxt().prazdnaTabula}</p></div>
  {:else}
    <ul style:--v="{velkost}vmin">
      {#each karticky as x (x.id)}
        <li class="pastel{x.farba ?? 7}" class:siroka={x.druh === 'vec' && x.fotka === undefined}>
          <span class="paska" aria-hidden="true"></span>
          {#if x.druh === 'vec'}
            <div class="vec"><PripnutaVec karticka={x} priestor={videna.priestor} {dnes} naTabuli otvor={() => ukaz(x)} /></div>
          {:else}
            {#if x.druh === 'odkaz'}<a class="dlazdica" href={x.adresa} target="_blank" rel="noopener noreferrer">{@render vnutro(x)}</a>{:else}<button class="dlazdica" onclick={() => (x.druh === 'cast' ? void otvorCast(x) : ukaz(x))}>{@render vnutro(x)}</button>{/if}
            {#if x.druh === 'odkaz'}<button class="tl-ikona qr" aria-label="{natxt().ukazatKod}: {nazov(x)}" title={natxt().ukazatKod} onclick={() => ukaz(x)}><Ikona meno="qr" velkost={30} /></button>{/if}
          {/if}
        </li>
      {/each}
    </ul>
  {/if}
</main>
{#if pyta}
  {@const { kam, nazov } = pyta}
  <Otazka nadpis={nazov} text={natxt().casti.naTabuli} tlacidlo={natxt().kroky.otvorit} nebezpecna={false} ano={() => otvorTeraz(kam)} zavri={() => (pyta = undefined)} />
{/if}

{#snippet vnutro(x: Karticka)}
  {#if x.druh === 'pochvala'}<Pochvala karticka={x} />{:else if x.druh === 'cast'}{#await nacitajKartickuCasti()}<b>{nazov(x)}</b>{:then KartickaCasti}<KartickaCasti karticka={x} velka />{:catch}<b>{nazov(x)}</b>{/await}{:else}
  {#if x.symbol}<span class="znak"><Symbol meno={x.symbol} farba={x.farba} /></span>{/if}
  <b>{nazov(x)}</b>
  {#if x.druh === 'odkaz'}<small>{kamVedieOdkaz(x.adresa!)}</small>{:else if x.druh === 'oznam' && x.text}<span class="uryvok">{x.text}</span>{/if}
  {/if}
{/snippet}

<style>
  .tabula {
    position: fixed;
    inset: 0;
    z-index: 40;
    display: flex;
    flex-direction: column;
    overflow-y: auto;
    padding: calc(var(--hore) + 2.4vmin) calc(3vmin + var(--vpravo)) 3vmin calc(3vmin + var(--vlavo));
    background: var(--plocha);
  }
  header {
    display: flex;
    align-items: center;
    gap: 16px;
    margin-bottom: 2.4vmin;
  }
  h1 {
    flex: 1;
    min-width: 0;
    /* Dvojnásobné písmo na úzkom telefóne: vedľa dvoch tlačidiel sa slovo „Nástenka“ musí zmestiť celé. */
    font-size: min(clamp(1.6rem, 4.6vmin, 4rem), 10.5vw);
    overflow-wrap: anywhere;
  }
  ul {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(100%, max(10rem, var(--v))), 1fr));
    align-content: start;
    gap: 2.6vmin 2vmin;
    margin: 0;
    padding: 0;
    list-style: none;
  }
  li {
    --papier: var(--f-listok);
    position: relative;
    display: grid;
    min-width: 0;
    border-radius: 14px;
    background: var(--f-listok);
    box-shadow: 0 2px 5px oklch(0% 0 0 / 0.14);
    font-size: clamp(1.05rem, calc(var(--v) * 0.085), 2.6rem);
  }
  .siroka {
    grid-column: 1 / -1;
  }
  @media (min-width: 700px) {
    .siroka {
      grid-column: span 2;
    }
  }
  .paska {
    position: absolute;
    top: -8px;
    left: calc(50% - 5vmin);
    width: 10vmin;
    height: 17px;
    border-radius: 2px;
    background: color-mix(in oklab, var(--f-paska) 78%, var(--f-listok));
    transform: rotate(-1.6deg);
    pointer-events: none;
  }
  .dlazdica {
    display: grid;
    justify-items: center;
    align-content: center;
    gap: 0.35em;
    min-width: 0;
    min-height: calc(var(--v) * 0.94);
    padding: 1.4em 0.8em 1em;
    border: 0;
    border-radius: 14px;
    background: none;
    color: var(--text);
    text-align: center;
    text-decoration: none;
    overflow-wrap: anywhere;
  }
  .dlazdica .znak {
    width: calc(var(--v) * 0.46);
    min-width: 64px;
  }
  b {
    font-weight: 700;
    line-height: 1.15;
  }
  small,
  .uryvok {
    color: var(--text-2);
    font-size: 0.8em;
    white-space: pre-line;
  }
  .qr {
    position: absolute;
    top: 6px;
    right: 6px;
    width: 52px;
    height: 52px;
    background: var(--papier);
  }
  .vec {
    padding: 1em;
  }
  @keyframes prichod {
    from {
      opacity: 0;
      transform: translateY(1.2vmin);
    }
  }
  .jedna {
    display: flex;
    animation: prichod calc(var(--pohyb) * 2) ease-out;
    flex: 1;
    flex-wrap: wrap;
    align-items: center;
    align-content: center;
    justify-content: center;
    gap: 5vmin;
    padding: 4vmin;
    border-radius: 20px;
    background: var(--f-listok);
  }
  .kod {
    flex: 0 1 auto;
    width: min(66vh, 44vw, 100%);
    min-width: min(100%, 260px);
    padding: 2vmin;
    border-radius: 16px;
    background: #fff;
  }
  .kod :global(svg) {
    width: 100%;
  }
  .slova {
    display: grid;
    flex: 1 1 320px;
    align-content: center;
    gap: 1.6vmin;
    min-width: 0;
    max-width: 90ch;
    overflow-wrap: anywhere;
  }
  .slova .znak {
    width: 16vmin;
    min-width: 80px;
  }
  .slova .vec {
    font-size: clamp(1.1rem, 3vmin, 2.4rem);
  }
  /* Fotka vyplní celú kartičku, názov a tlačidlo sú pod ňou. */
  .sfotkou {
    flex-wrap: nowrap;
    align-items: stretch;
    padding: 2vmin;
  }
  .sfotkou .slova,
  .sfotkou .vec {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-width: 0;
    max-width: none;
    padding: 0;
  }
  .sfotkou .tlacidla {
    justify-content: center;
    margin-top: 0;
  }
  h2 {
    font-size: clamp(1.8rem, 8vmin, 7rem);
    font-weight: 750;
    line-height: 1.08;
  }
  .slova p {
    margin: 0;
    color: var(--text-2);
    font-size: clamp(1.1rem, 4vmin, 3.2rem);
  }
  .slova .oznam {
    color: var(--text);
    white-space: pre-line;
  }
  .tlacidla {
    display: flex;
    flex-wrap: wrap;
    gap: 14px;
    margin-top: 1.4vmin;
  }
  .tlacidla .tl {
    min-height: 60px;
    padding: 10px 26px;
    font-size: 1.15rem;
  }
  .nic {
    margin: auto;
    font-size: 1.4rem;
    display: grid;
    gap: 24px;
    justify-items: center;
  }
</style>
