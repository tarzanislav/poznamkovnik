<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Obrazovka náučnej aktivity a rád: hlavička, obsah, ktorý sa posúva alebo vypĺňa celú plochu, a okno „Ako na to“ so zdrojmi. -->
<script lang="ts">
  import { onDestroy, onMount, type Snippet, tick, untrack } from 'svelte'
  import { otvorVrstvu, spat as krokSpat } from '../../../lib/cesta.svelte'
  import { txt } from '../../../lib/vzhlad.svelte'
  import { strateny, zameraj } from '../../../lib/zameraj'
  import Ikona from '../../../prvky/Ikona.svelte'
  import Okno from '../../../prvky/Okno.svelte'
  import IkonaHry from '../IkonaHry.svelte'
  import { pripojIskry, zhasni } from '../iskry'
  import { obrazokHry, pripravObrazky } from '../obrazky'
  import { uspavaj } from '../pohyb'
  import { htxt } from '../texty.svelte'
  import { otvorZvuky, zvuk } from '../zvuky.svelte'
  import { nacitajZdroje, type Zdroj } from './obsah.svelte'
  import { pripravZbierku } from './zbierka.svelte'

  let { id, nazov, podnadpis, spat, pevna = false, sZvukom = true, children }: {
    id: string
    /** Nadpis, keď je človek hlbšie; inak názov aktivity. */
    nazov?: string | undefined
    podnadpis?: string | undefined
    /** O úroveň vyššie v aktivite; bez neho sa ide na úvod Oddychu. */
    spat?: (() => void) | undefined
    /** Obsah si výšku delí sám (plátno, doska); inak sa celý posúva. */
    pevna?: boolean
    sZvukom?: boolean
    children: Snippet
  } = $props()

  let ako = $state(false)
  let zdroje = $state.raw<readonly Zdroj[]>([])
  void pripravZbierku()
  // Spoločné obrázky zoznamov úloh, kvízu a výhry, aby boli aj bez internetu.
  void pripravObrazky(['zbierka', 'odznak', 'lupa', 'kviz'].map((m) => obrazokHry(`titul-${m}`)!))
  onDestroy(otvorZvuky())

  // Tlačidlo späť v telefóne a v prehliadači ide o úroveň vyššie ako šípka v hlavičke, nie preč z aktivity. Vrstva vzniká pred
  // obsahom, aby okno otvorené hneď s novou obrazovkou ležalo nad ňou.
  const hlbsie = $derived(spat !== undefined)
  const oUroven = () => (zhasni(), spat?.())
  let krokov = $state(0)
  $effect.pre(() => {
    void krokov
    return hlbsie ? untrack(() => otvorVrstvu(() => (oUroven(), krokov++))) : undefined
  })

  // Nová obrazovka sa začína hore; návrat na úvod aktivity tam, kde ho človek opustil.
  let obsah = $state<HTMLElement>()
  let nadpis: HTMLElement
  // Tlačidlo, na ktorom bol fokus, zmizlo s predošlou obrazovkou; čítačka a klávesnica idú od nového názvu.
  const ohlas = () => void tick().then(() => strateny() && zameraj(nadpis))
  onMount(() => untrack(() => hlbsie) && ohlas())
  let pred = untrack(() => nazov ?? '')
  let uvod = 0
  $effect.pre(() => {
    void nazov
    untrack(() => {
      if (obsah && pred === '') uvod = obsah.scrollTop
    })
  })
  $effect(() => {
    const teraz = nazov ?? ''
    untrack(() => {
      if (obsah && pred !== teraz) obsah.scrollTop = teraz === '' ? uvod : 0
      if (pred !== teraz) {
        zhasni()
        ohlas()
      }
      pred = teraz
    })
  })

  function otvorAko() {
    ako = true
    void nacitajZdroje(id).then((z) => (zdroje = z)).catch(() => {})
  }
</script>

<div class="objavy" {@attach (p: HTMLElement) => uspavaj(p)}>
  <header>
    <button class="tl-ikona" aria-label={txt().spolocne.spat} onclick={() => (spat ? oUroven() : krokSpat('hry'))}><Ikona meno="dozadu" /></button>
    <div class="nazov" class:dvojity={!!podnadpis}><h1 bind:this={nadpis}>{nazov ?? htxt().hry[id]!.nazov}</h1>{#if podnadpis}<span class="male tlmene">{podnadpis}</span>{/if}</div>
    <button class="tl-ikona" aria-label={htxt().objavy.ako} onclick={otvorAko}><Ikona meno="info" /></button>
    {#if sZvukom}<button class="tl-ikona" aria-label={htxt().obal.zvuk} aria-pressed={zvuk.zapnuty} onclick={zvuk.prepni}><IkonaHry meno={zvuk.zapnuty ? 'zvuk' : 'ticho'} /></button>{/if}
  </header>
  <div class="obsah" class:pevna bind:this={obsah}>{@render children()}</div>
  <canvas class="iskry" {@attach pripojIskry} aria-hidden="true"></canvas>
</div>

{#if ako}
  <Okno nadpis={htxt().objavy.ako} zavri={() => (ako = false)}>
    <ol>{#each htxt().hry[id]!.pravidla as p (p)}<li>{p}</li>{/each}</ol>
    {#if zdroje.length > 0}
      <h3>{htxt().objavy.zdroje}</h3>
      <ul>{#each zdroje as z (z.odkaz)}<li><a href={z.odkaz} target="_blank" rel="noopener noreferrer">{z.nazov}</a><span class="male tlmene">{z.citacia ?? z.kto}</span></li>{/each}</ul>
    {/if}
  </Okno>
{/if}

<style>
  .objavy {
    position: relative;
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: 8px;
    min-width: 0;
    min-height: 0;
    padding: calc(var(--hore) + 8px) calc(8px + var(--vpravo)) calc(var(--dole) + 8px) calc(8px + var(--vlavo));
    /* Kde sa slová delia, delia sa len naozaj dlhé. */
    hyphenate-limit-chars: 12 4 4;
  }
  header {
    position: relative;
    z-index: 4;
    display: flex;
    flex: none;
    align-items: center;
    gap: 2px;
    min-height: 52px;
    padding: 4px;
    border-radius: 18px;
    background: var(--papier);
    box-shadow: var(--hrana), var(--tien-1);
  }
  .nazov {
    display: grid;
    flex: 1;
    min-width: 0;
    padding-left: 2px;
  }
  h1 {
    font-size: min(var(--p-4), 6.4vw);
    line-height: 1.15;
  }
  /* S podnadpisom by dlhý názov na úzkom telefóne zabral štyri riadky a hre by nezostalo miesto. */
  @media (max-width: 359px) {
    .dvojity h1 {
      font-size: 5.3vw;
    }
    /* Ani pri najväčšom písme nemá byť podnadpis väčší než názov. */
    .dvojity span {
      font-size: min(var(--p-2), 4.5vw);
    }
  }
  .obsah {
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: var(--m-3);
    width: 100%;
    max-width: 1080px;
    min-height: 0;
    margin-inline: auto;
    padding: 2px 2px var(--m-4);
    overflow-y: auto;
    overscroll-behavior: contain;
  }
  .obsah > :global(*) {
    flex: none;
  }
  .pevna {
    max-width: none;
    padding: 0;
    overflow: hidden;
  }
  .pevna > :global(*) {
    flex: 1;
    min-height: 0;
  }
  .iskry {
    position: absolute;
    inset: 0;
    z-index: 8;
    width: 100%;
    height: 100%;
    filter: var(--cf);
    pointer-events: none;
  }
  ol,
  ul {
    display: grid;
    gap: var(--m-3);
  }
  ol {
    padding-left: 1.4em;
    list-style: decimal;
  }
  ul li {
    display: grid;
  }
  ul a {
    display: grid;
    align-items: center;
    min-height: 44px;
  }
  h3 {
    margin: var(--m-4) 0 var(--m-2);
    font-size: var(--p-3);
    font-weight: 620;
  }
  @media (min-width: 900px) {
    .objavy {
      padding: 14px 20px 16px 8px;
    }
  }
</style>
