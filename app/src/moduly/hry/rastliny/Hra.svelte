<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Rastliny a huby: prechádzka krajinou, herbár, spoznávanie stromov, život slnečnice, atlas húb a kvíz. -->
<script lang="ts">
  import { untrack } from 'svelte'
  import Kviz from '../objavy/Kviz.svelte'
  import { Obsah } from '../objavy/obsah.svelte'
  import Obrazovka from '../objavy/Obrazovka.svelte'
  import { pripravZbierku, zbierka } from '../objavy/zbierka.svelte'
  import { obrazokHry } from '../obrazky'
  import { htxt } from '../texty.svelte'
  import { pripravZvuky, zahraj } from '../zvuky.svelte'
  import { HERBAR, type IdDruhu, KDE, type ObsahRastlin } from './data'
  import Herbar from './Herbar.svelte'
  import { HUBY } from './huby'
  import Huby from './Huby.svelte'
  import type { Miesto, Obdobie } from './krajina'
  import { obraz } from './obrazy'
  import PozorHuby from './PozorHuby.svelte'
  import Prechadzka from './Prechadzka.svelte'
  import Stromy from './Stromy.svelte'
  import Zivot from './Zivot.svelte'

  const KAM = ['herbar', 'stromy', 'zivot', 'huby', 'kviz'] as const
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
        {#if k === 'herbar'}<img src={obrazokHry('rastliny') ?? obraz('druh', 'mak')} alt="" />
        {:else if k === 'stromy'}<img src={obraz('list', 'dub')} alt="" />
        {:else if k === 'huby'}<img src={obrazokHry('huby') ?? obraz('druh', 'cervena')} alt="" />
        {:else if k === 'zivot'}<svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="30" cy="9" r="6" fill="#ffc933" /><path d="M5 34C13 29 27 29 35 34v3H5Z" fill="#8a5a34" /><path d="M20 33C20 26 19 22 20 16" fill="none" stroke="#4f8f36" stroke-width="2.600" stroke-linecap="round" /><path d="M20 19C12 20 7 16 6 9 14 8 20 12 20 19Z" fill="#7cc04a" stroke="#3f7a2c" stroke-width="0.800" /><path d="M20 22c6 0 11-3 12-9-7-1-12 3-12 9Z" fill="#9fd65c" stroke="#3f7a2c" stroke-width="0.800" /></svg>
        {:else}<svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="16" fill="#6a7fe0" /><circle cx="15" cy="13" r="6" fill="#fff" opacity="0.25" /><path d="M14.500 15.500c.5-7 11.500-7 11.500 0 0 5-6 4.500-6 9.500M20 29.700v.2" fill="none" stroke="#fff" stroke-width="3.600" stroke-linecap="round" /></svg>{/if}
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
    min-width: 0;
    max-width: 130px;
    min-height: 58px;
    padding: 4px 0 3px;
    border: 0;
    border-radius: 16px;
    background: none;
    color: var(--text);
    cursor: pointer;
  }
  /* Na najužšom telefóne dostane dlhšie slovo viac miesta, aby sa nezlomilo. */
  @media (max-width: 359px) {
    nav button {
      flex-basis: auto;
    }
  }
  nav img,
  nav svg {
    width: 36px;
    height: 36px;
    object-fit: contain;
    filter: var(--cf);
    transition: transform var(--pohyb) var(--krivka);
  }
  nav span {
    max-width: 100%;
    overflow: hidden;
    font-size: min(0.8125rem, 3.5vw);
    font-weight: 600;
    line-height: 1.15;
    text-overflow: ellipsis;
  }
  @media (hover: hover) {
    nav button:hover {
      background: var(--papier-2);
    }
    nav button:hover :is(img, svg) {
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
    nav :is(img, svg) {
      width: 26px;
      height: 26px;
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
