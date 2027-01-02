<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Rastliny a huby: prechádzka krajinou, herbár, spoznávanie stromov, život slnečnice, atlas húb a kvíz. -->
<script lang="ts">
  import { untrack } from 'svelte'
  import Kviz from '../objavy/Kviz.svelte'
  import { Obsah } from '../objavy/obsah.svelte'
  import Obrazovka from '../objavy/Obrazovka.svelte'
  import { pripravZbierku, zbierka } from '../objavy/zbierka.svelte'
  import { obrazokHry, pripravObrazky } from '../obrazky'
  import { htxt } from '../texty.svelte'
  import { pripravZvuky, zahraj } from '../zvuky.svelte'
  import { HERBAR, type IdDruhu, KDE, type ObsahRastlin } from './data'
  import Herbar from './Herbar.svelte'
  import { HUBY } from './huby'
  import Huby from './Huby.svelte'
  import type { Miesto, Obdobie } from './krajina'
  import PozorHuby from './PozorHuby.svelte'
  import Prechadzka from './Prechadzka.svelte'
  import Stromy from './Stromy.svelte'
  import Zivot from './Zivot.svelte'

  const KAM = ['herbar', 'stromy', 'zivot', 'huby', 'kviz'] as const
  const OBRAZKY = { herbar: 'titul-rastliny', stromy: 'jablon-4', zivot: 'slnecnica-4', huby: 'titul-huby', kviz: 'titul-kviz' } as const
  void pripravObrazky(KAM.map((k) => obrazokHry(OBRAZKY[k])!))
  type Kde = 'krajina' | (typeof KAM)[number]
  const obsah = new Obsah<ObsahRastlin>('rastliny')
  const t = $derived(htxt().rastliny)
  const pripravVsetko = (): Promise<unknown> => Promise.all([obsah.priprav(), pripravZbierku().then(zacni)])
  let miesto = $state<Miesto>('luka')
  let obdobie = $state<Obdobie>('jar')
  let pripravene = $state(untrack(pripravVsetko))
  let kde = $state<Kde>('krajina')
  let hladany = $state<IdDruhu>()
  /** Hra vnútri časti Stromy má vlastný krok späť. */
  let vnutri = $state<(() => void) | undefined>()

  /** Prvýkrát sa začína na jarnej lúke, potom v tom období, aké je vonku. */
  function zacni() {
    if (zbierka.objavene('rastliny').length === 0) return
    obdobie = (['zima', 'zima', 'jar', 'jar', 'jar', 'leto', 'leto', 'leto', 'jesen', 'jesen', 'jesen', 'zima'] as const)[new Date().getMonth()]!
  }
  function chod(k: Kde) {
    pripravZvuky()
    zahraj('vyber')
    vnutri = undefined
    if (k !== 'krajina') hladany = undefined
    kde = k
  }
  function doKrajiny(id: IdDruhu) {
    const m = KDE(id).find((x) => x.o === obdobie) ?? KDE(id)[0]!
    ;[miesto, obdobie, hladany] = [m.m, m.o, id]
    chod('krajina')
  }
  const pocet = (z: readonly IdDruhu[]): number => z.filter((id) => zbierka.ma('rastliny', id)).length
  const nazov = $derived(kde === 'krajina' ? undefined : kde === 'herbar' ? t.herbar : kde === 'stromy' ? t.stromyDlhe : kde === 'zivot' ? t.zivotDlhy : kde === 'huby' ? t.huby : htxt().objavy.kviz)
  const podnadpis = $derived(kde === 'krajina' ? htxt().objavy.objavene(pocet([...HERBAR, ...HUBY]), HERBAR.length + HUBY.length) : kde === 'herbar' ? htxt().objavy.objavene(pocet(HERBAR), HERBAR.length) : kde === 'huby' ? htxt().objavy.objavene(pocet(HUBY), HUBY.length) : undefined)
</script>

{#snippet dok()}
  <nav aria-label={htxt().hry['rastliny']!.nazov}>
    {#each KAM as k (k)}
      <button type="button" onclick={() => chod(k)}>
        <img src={obrazokHry(OBRAZKY[k])} alt="" draggable="false" />
        <span>{k === 'kviz' ? htxt().objavy.kviz : t[k]}</span>
      </button>
    {/each}
  </nav>
{/snippet}

{#await pripravene}
  <Obrazovka id="rastliny"><span></span></Obrazovka>
{:then}
  {@const o = obsah.teraz}
  <Obrazovka id="rastliny" {nazov} {podnadpis} spat={kde === 'krajina' ? undefined : (vnutri ?? (() => chod('krajina')))} pevna={kde !== 'herbar' && kde !== 'kviz'}>
    {#if kde === 'krajina'}
      <Prechadzka obsah={o} bind:miesto bind:obdobie {hladany} {dok} />
    {:else if kde === 'herbar'}
      <Herbar obsah={o} ist={doKrajiny} />
    {:else if kde === 'stromy'}
      <Stromy obsah={o} bind:vnutri />
    {:else if kde === 'zivot'}
      <Zivot obsah={o} />
    {:else if kde === 'huby'}
      <Huby obsah={o} ist={doKrajiny} />
    {:else}
      <!-- Niektoré otázky sú o hubách, preto je veta aj tu. -->
      <PozorHuby />
      <Kviz otazky={o.kviz} pocet={8} hotovo={() => chod('krajina')} />
    {/if}
  </Obrazovka>
{:catch}
  <Obrazovka id="rastliny">
    <p class="harok chyba" role="alert">{htxt().objavy.nestiahlo}</p>
    <button type="button" class="tl hlavne" onclick={() => (pripravene = pripravVsetko())}>{htxt().objavy.esteRaz}</button>
  </Obrazovka>
{/await}

<style>
  nav {
    display: flex;
    flex: none;
    gap: 2px;
    justify-content: center;
    padding: 4px;
    border-radius: 20px;
    background: var(--papier);
    box-shadow: var(--hrana), var(--tien-1);
  }
  nav button {
    display: grid;
    flex: 1 1 0;
    gap: 1px;
    justify-items: center;
    /* Dlhšie slovo si vezme viac miesta, aby sa nezlomilo. */
    min-width: min-content;
    max-width: 130px;
    min-height: 58px;
    padding: 4px 0 3px;
    border: 0;
    border-radius: 16px;
    background: none;
    color: var(--text);
    cursor: pointer;
  }
  nav img {
    width: 40px;
    height: 40px;
    object-fit: contain;
    filter: var(--cf);
    transition: transform var(--pohyb) var(--krivka);
  }
  nav span {
    font-size: min(0.8125rem, 3.5vw);
    font-weight: 600;
    line-height: 1.15;
  }
  @media (hover: hover) {
    nav button:hover {
      background: var(--papier-2);
    }
    nav button:hover img {
      transform: translateY(-2px) scale(1.06);
    }
  }
  @media (orientation: landscape) and (max-height: 520px) {
    nav {
      flex-direction: column;
      width: 84px;
    }
    nav button {
      min-height: 46px;
      padding: 2px 0;
    }
    nav img {
      width: 28px;
      height: 28px;
    }
    nav span {
      font-size: 0.75rem;
    }
  }
  .chyba {
    margin: 0;
    padding: var(--m-4);
  }
</style>
