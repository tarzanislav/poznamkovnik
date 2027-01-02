<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Cvičná predajňa: úvod, smena a pokladnica. Rovnaká v Oddychu aj v samostatnej aplikácii (docs/rozhodnutia/0034). Vlastné
     farby má schválne: pokladnica má vyzerať ako pracovný stroj a na tabuli musí byť čitateľná vo dne aj v noci. -->
<script lang="ts">
  import { flushSync, onDestroy, untrack } from 'svelte'
  import { type Doklad, type NastavenieUlohy, zadanie } from '@poznamkovnik/predajna'
  import Ikona from '../../../prvky/Ikona.svelte'
  import Klaves from './Klaves.svelte'
  import NovaUloha from './NovaUloha.svelte'
  import { obchod, otvorPredajnu } from './obsah'
  import type { Okolie } from './pamat'
  import Pokladna from './Pokladna.svelte'
  import Prihlasenie from './Prihlasenie.svelte'
  import PultView from './Pult.svelte'
  import { KLUC_SMENY, Stanica } from './stanica.svelte'
  import { ptxt } from './texty.svelte'
  import Tlac from './Tlac.svelte'
  import { Uloha } from './uloha.svelte'
  import Uzavierka from './Uzavierka.svelte'
  import VysledokUlohy from './VysledokUlohy.svelte'

  let { okolie }: { okolie: Okolie } = $props()

  const t = $derived(ptxt())
  const o = otvorPredajnu()
  const d = obchod(o)
  /** Voľná pokladnica; smena v nej prežije zatvorenie aplikácie. */
  const volna = untrack(() => new Stanica(o, okolie.pamat, KLUC_SMENY))
  let uloha = $state.raw<Uloha>()
  const s = $derived(uloha?.s ?? volna)
  let pripravene = $state(false)
  void volna.nacitaj().finally(() => (pripravene = true))

  let kde = $state<'uvod' | 'nova' | 'prihlasenie' | 'pokladna' | 'uzavierka' | 'vysledok'>('uvod')
  const bezi = $derived(volna.p.smena !== null)

  let posledna: readonly [number, NastavenieUlohy] | undefined
  function zacni(cislo: number, n: NastavenieUlohy): void {
    posledna = [cislo, n]
    const z = zadanie(cislo, n, d)
    if (z.stanica !== 'pokladna') return
    const stanica = new Stanica(o, okolie.pamat)
    stanica.zvuk = s.zvuk
    uloha = new Uloha(z, stanica)
    kde = 'pokladna'
  }
  function dalsi(): void {
    uloha?.dalsi()
    if (uloha?.hotovo) kde = 'vysledok'
  }
  function domov(): void {
    uloha = undefined
    kde = 'uvod'
  }

  let hodiny = $state(new Date())
  const casovac = setInterval(() => (hodiny = new Date()), 10_000)
  onDestroy(() => clearInterval(casovac))
  const cas = $derived(`${hodiny.getHours()}:${String(hodiny.getMinutes()).padStart(2, '0')}`)

  // Pri práci obrazovka nemá zhasnúť, najmä na tabuli.
  $effect(() => {
    if (kde !== 'pokladna') return
    const zhasni = okolie.nechajSvietit()
    return () => void zhasni.then((f) => f())
  })

  let koren: HTMLElement
  const daSaCela = document.fullscreenEnabled
  function cela(): void {
    void (document.fullscreenElement ? document.exitFullscreen() : koren.requestFullscreen()).catch(() => {})
  }

  let tlaci = $state.raw<Doklad | 'karticky'>()
  function vytlac(co: Doklad | 'karticky' | undefined): void {
    if (!co) return
    // Papier musí byť nakreslený skôr, než sa tlač spýta, čo je na stránke.
    flushSync(() => (tlaci = co))
    okolie.vytlac()
  }
</script>

<div class="predajna" bind:this={koren}>
  <header>
    {#if kde === 'uvod' && okolie.spat}<button class="ik" aria-label={t.spat} onclick={okolie.spat}><Ikona meno="dozadu" /></button>
    {:else if kde !== 'uvod' && kde !== 'uzavierka'}<button class="ik" aria-label={t.spat} onclick={domov}><Ikona meno="dozadu" /></button>{/if}
    <b class="znacka">{o.nastavenie.nazov}</b>
    {#if kde === 'pokladna' && s.p.smena}
      <span class="udaj">{t.hlavicka.pokladnica}</span>
      <span class="udaj">{uloha ? `${t.uloha.cislo} ${uloha.z.cislo}` : t.hlavicka.pokladnik(s.p.smena.pokladnik)}</span>
      <button class="papier" class:malo={s.p.papier <= 10} onclick={() => s.urob({ co: 'papier' })} title={t.hlavicka.papierNovy}>{t.hlavicka.papier(s.p.papier)}</button>
    {/if}
    <span class="medzera"></span>
    <time>{cas}</time>
    <button class="ik" aria-label={t.zvuk} aria-pressed={s.zvuk} class:vypnute={!s.zvuk} onclick={() => s.prepniZvuk()}><Ikona meno="hlas" /></button>
    {#if daSaCela}<button class="ik" aria-label={t.celaObrazovka} onclick={cela}><Ikona meno="premietat" /></button>{/if}
    {#if kde === 'pokladna' && !uloha}<div class="koniec"><Klaves farba="cervena" vypnuty={s.p.stav !== 'nakup'} stlac={() => (kde = 'uzavierka')}>{t.hlavicka.koniec}</Klaves></div>{/if}
  </header>

  {#if !pripravene}
    <span></span>
  {:else if kde === 'uvod'}
    <main class="uvod">
      <h1>{t.nazov}</h1>
      <div class="volby">
        <button class="volba hlavna" onclick={() => (kde = 'nova')}><b>{t.uvod.uloha}</b><span>{t.uvod.ulohaOpis}</span></button>
        <button class="volba" onclick={() => (kde = bezi ? 'pokladna' : 'prihlasenie')}>
          <b>{bezi ? t.uvod.pokracovat : t.uvod.volna}</b><span>{t.uvod.volnaOpis}</span>
        </button>
        <button class="volba" onclick={() => vytlac('karticky')}><b>{t.uvod.karticky}</b><span>{t.uvod.kartickyOpis}</span></button>
      </div>
      <p>{t.uvod.vymyslene}</p>
      {#if !okolie.pamat.trvala}<p class="pozor">{t.nezapamata}</p>{/if}
    </main>
  {:else if kde === 'nova'}
    <div class="posuvne"><NovaUloha {zacni} /></div>
  {:else if kde === 'vysledok' && uloha}
    <div class="posuvne"><VysledokUlohy {uloha} znova={() => posledna && zacni(...posledna)} {domov} nova={() => ((uloha = undefined), (kde = 'nova'))} /></div>
  {:else if kde === 'prihlasenie'}
    <div class="posuvne"><Prihlasenie {s} hotovo={() => (kde = 'pokladna')} /></div>
  {:else if kde === 'uzavierka'}
    <div class="posuvne"><Uzavierka {s} spat={() => (kde = 'pokladna')} nova={() => (kde = 'prihlasenie')} /></div>
  {:else}
    {#if uloha && s.pult}<PultView {s} pult={s.pult} poradie={uloha.kolky + 1} vsetkych={uloha.z.zakaznici.length} />{/if}
    {#key s}<Pokladna {s} vytlac={(cislo) => vytlac(s.p.doklady.find((x) => x.cislo === cislo))} {...uloha ? { dalsi } : {}} />{/key}
  {/if}
</div>

{#if tlaci}<Tlac co={tlaci} {o} />{/if}

<style>
  .predajna {
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: 0.6em;
    width: 100%;
    height: 100%;
    min-height: 0;
    padding: calc(var(--hore) + 0.5em) calc(0.6em + var(--vpravo)) calc(var(--dole) + 0.6em) calc(0.6em + var(--vlavo));
    background: #18211d;
    color: #f1f7f3;
    font-size: clamp(0.82rem, min(1.32vw, 2.15vh), 2.1rem);
    user-select: none;
    -webkit-user-select: none;
  }
  header {
    display: flex;
    align-items: center;
    gap: 0.9em;
    min-height: 2.9em;
  }
  .znacka {
    color: #ffc987;
    font-size: 1.35em;
    font-weight: 760;
    letter-spacing: -0.01em;
  }
  .udaj,
  time {
    color: #c9d7cf;
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }
  time {
    color: #f1f7f3;
    font-size: 1.15em;
    font-weight: 650;
  }
  .papier {
    min-height: 2.3em;
    padding: 0 0.8em;
    border: 1px solid #5c6e65;
    border-radius: 2em;
    background: none;
    color: #c9d7cf;
    font: inherit;
    cursor: pointer;
  }
  .papier.malo {
    border-color: #ffb4ab;
    color: #ffb4ab;
  }
  .medzera {
    flex: 1;
  }
  .ik {
    display: grid;
    place-items: center;
    width: 2.9em;
    height: 2.9em;
    border: 0;
    border-radius: 50%;
    background: #2b3531;
    color: #f1f7f3;
    font: inherit;
    cursor: pointer;
  }
  .vypnute {
    opacity: 0.5;
  }
  button:focus-visible {
    outline: 3px solid #ffd58a;
    outline-offset: 2px;
  }
  .posuvne {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
  }
  .uvod {
    display: grid;
    flex: 1;
    align-content: center;
    justify-items: center;
    gap: 1.4em;
    min-height: 0;
    overflow-y: auto;
    text-align: center;
  }
  h1 {
    font-size: 2.6em;
  }
  .volby {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(16em, 1fr));
    gap: 0.9em;
    width: min(100%, 48em);
  }
  .volba {
    display: grid;
    align-content: center;
    gap: 0.4em;
    min-height: 8em;
    padding: 1.2em;
    border: 1px solid #47574f;
    border-radius: 0.9em;
    background: #26312c;
    color: inherit;
    font: inherit;
    line-height: 1.3;
    cursor: pointer;
  }
  .volba b {
    font-size: 1.4em;
  }
  .volba span,
  .uvod p {
    color: #c9d7cf;
  }
  .hlavna {
    border-color: #ffc987;
    background: #1f4d3a;
  }
  .uvod .pozor {
    color: #ffb4ab;
  }
  @media (max-width: 759px) {
    .predajna {
      font-size: 0.94rem;
    }
    header {
      gap: 0.5em;
    }
    .udaj,
    .papier:not(.malo) {
      display: none;
    }
    .koniec {
      font-size: 0.85em;
    }
  }
</style>
