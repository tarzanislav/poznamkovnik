<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Prvá pomoc: volanie, situácie po krokoch a kvíz. Texty sú len z overených odporúčaní (docs/rozhodnutia/0031). -->
<script lang="ts">
  import { untrack } from 'svelte'
  import { txt, vzhlad } from '../../../lib/vzhlad.svelte'
  import IkonaHry from '../IkonaHry.svelte'
  import type { Otazka } from '../objavy/kviz'
  import Kviz from '../objavy/Kviz.svelte'
  import { Obsah } from '../objavy/obsah.svelte'
  import Obrazovka from '../objavy/Obrazovka.svelte'
  import { zbierka } from '../objavy/zbierka.svelte'
  import Krokovanie from '../kroky/Krokovanie.svelte'
  import Minutka from '../kroky/Minutka.svelte'
  import Tvary from '../kroky/Tvary.svelte'
  import { htxt } from '../texty.svelte'
  import { pripravZvuky, zahraj } from '../zvuky.svelte'
  import { KRESBY, ZNAKY } from './kresby'
  import { cislaVolania, MINUTY, NA_OZIVOVANIE, type Situacia } from './logika'
  import Metronom from './Metronom.svelte'
  import { Rytmus } from './rytmus.svelte'
  import Volanie from './Volanie.svelte'

  interface Texty {
    readonly povedzNadpis: string
    readonly kedyNadpis: string
    readonly upozornenie: string
    readonly povedz: readonly { readonly id: string; readonly nazov: string; readonly text: string }[]
    readonly kedy: readonly string[]
    readonly situacie: readonly Situacia[]
    readonly kviz: readonly Otazka[]
  }
  const obsah = new Obsah<Texty>('prvapomoc')
  let slub = $state(obsah.priprav())
  const ODTIENE: Readonly<Record<string, number>> = { ozivovanie: 20, stabilizovana: 235, dusenie: 62, dojca: 95, krvacanie: 8, popalenina: 45, mrtvica: 300, infarkt: 350, odpadnutie: 150, nos: 330 }

  const t = $derived(htxt().prvapomoc)
  const cislo = $derived(cislaVolania(vzhlad.teraz.jazyk).at(-1)!)
  let kde = $state<string>()
  let krok = $state(0)
  const rytmus = new Rytmus()
  $effect(() => () => rytmus.zastav())

  function domov() {
    kde = undefined
    rytmus.zastav()
  }
  function otvor(id: string, od = 0) {
    pripravZvuky()
    zahraj('vyber')
    rytmus.zastav()
    krok = od
    kde = id
  }
  /** Z iných situácií sa ide rovno na stláčanie; kontrola aj volanie už boli. */
  const ozivuj = (s: readonly Situacia[]) => otvor('ozivovanie', Math.max(0, s.find((x) => x.id === 'ozivovanie')!.kroky.findIndex((k) => k.id === 'ruky')))
  // Rytmus sa pustí sám, keď človek príde na jeho krok; ďalej beží, kým ho nezastaví.
  $effect(() => {
    const k = kde === 'ozivovanie' ? obsah.teraz.situacie.find((x) => x.id === kde)?.kroky[krok]?.id : undefined
    untrack(() => {
      if (k === 'rytmus' && !rytmus.bezi) rytmus.spusti()
      else if (k !== 'rytmus' && k !== 'aed' && k !== 'striedaj' && rytmus.bezi) rytmus.zastav()
    })
  })
</script>

{#snippet metronom()}<Metronom {rytmus} />{/snippet}

{#await slub}
  <Obrazovka id="prvapomoc"><Volanie velke /></Obrazovka>
{:then}
  {@const o = obsah.teraz}
  {@const s = o.situacie.find((x) => x.id === kde)}
  {#if s}
    {@const k = s.kroky[krok]!}
    {@const id = `${s.id}-${k.id}`}
    <Obrazovka id="prvapomoc" nazov={s.kratko} spat={domov} pevna>
      {#key s.id}
        <Krokovanie spolu={s.kroky.length} bind:krok text={k.text} pozn={k.pozn} tvary={KRESBY[id]?.(cislo) ?? []} odtien={ODTIENE[s.id] ?? 210} scena={k.id === 'rytmus' ? metronom : undefined} koniec={() => (zbierka.objav('prvapomoc', s.id), domov())}>
          {#snippet pod()}
            {#if MINUTY[id]}{#key id}<Minutka minut={MINUTY[id]} {id} />{/key}{/if}
            {#if NA_OZIVOVANIE.includes(id)}<button type="button" class="tl siroke" onclick={() => ozivuj(o.situacie)}>{t.ozivovat}<IkonaHry meno="vpravo" /></button>{/if}
            {#if rytmus.bezi && k.id !== 'rytmus'}<button type="button" class="tl siroke rytmus" aria-label={t.zastavit} onclick={() => rytmus.zastav()}><b class="cisla">{rytmus.teraz.cislo}</b>{rytmus.teraz.faza === 'vdych' ? t.vdych : t.stlac}<IkonaHry meno="zastavit" velkost={20} /></button>{/if}
          {/snippet}
          {#snippet lista()}
            <div class="lista"><Volanie /><p class="male">{o.upozornenie}</p></div>
          {/snippet}
        </Krokovanie>
      {/key}
    </Obrazovka>
  {:else if kde === 'kviz'}
    <Obrazovka id="prvapomoc" nazov={htxt().objavy.kviz} spat={domov}>
      <Kviz otazky={o.kviz} pocet={o.kviz.length} hotovo={() => (zbierka.objav('prvapomoc', 'kviz'), domov())} />
      <p class="harok poznamka male">{o.upozornenie}</p>
    </Obrazovka>
  {:else}
    <Obrazovka id="prvapomoc">
      <section class="harok volaj">
        <Volanie velke />
        <h2>{o.povedzNadpis}</h2>
        <ol>{#each o.povedz as p, i (p.id)}<li><span class="cislo" aria-hidden="true">{i + 1}</span><span><b>{p.nazov}</b> <span class="male">{p.text}</span></span></li>{/each}</ol>
        <details><summary>{o.kedyNadpis}</summary><ul>{#each o.kedy as x (x)}<li>{x}</li>{/each}</ul></details>
      </section>
      <p class="harok poznamka male">{o.upozornenie}</p>
      <h2 class="nadpis-casti">{t.situacie}</h2>
      <div class="situacie">
        {#each o.situacie as x (x.id)}
          <button type="button" class="harok" onclick={() => otvor(x.id)}>
            <span class="obr" style:--o={ODTIENE[x.id]}><Tvary tvary={KRESBY[ZNAKY[x.id]!]!(cislo)} zive={false} /></span>
            <span class="popis"><b>{x.kratko}</b><span class="male">{x.nazov}</span></span>
            {#if zbierka.ma('prvapomoc', x.id)}<span class="ma" role="img" aria-label={t.prejdene}><IkonaHry meno="kontrola" velkost={18} /></span>{/if}
          </button>
        {/each}
      </div>
      <button type="button" class="harok kviz" onclick={() => otvor('kviz')}><span class="hviezda"><IkonaHry meno="pomoc" velkost={28} /></span><span class="popis"><b>{htxt().objavy.kviz}</b><span class="male">{t.kvizVeta}</span></span><IkonaHry meno="vpravo" /></button>
    </Obrazovka>
  {/if}
{:catch}
  <Obrazovka id="prvapomoc">
    <Volanie velke />
    <p class="harok poznamka" role="alert">{htxt().objavy.nestiahlo}</p>
    <button class="tl hlavne" onclick={() => (slub = obsah.priprav())}>{txt().spolocne.obnovit}</button>
  </Obrazovka>
{/await}

<style>
  .volaj {
    display: grid;
    gap: 12px;
    padding: 14px;
    border-radius: 24px;
  }
  h2 {
    margin: 0;
    font-size: var(--p-4);
  }
  ol,
  ul {
    display: grid;
    gap: 8px;
    margin: 0;
    padding: 0;
    list-style: none;
  }
  ol li {
    display: flex;
    gap: 10px;
    align-items: start;
    line-height: 1.35;
  }
  .cislo {
    display: grid;
    flex: none;
    place-items: center;
    width: 30px;
    height: 30px;
    border-radius: 50%;
    background: #c9212f;
    color: #fff;
    font-weight: 750;
  }
  ol b {
    display: block;
    font-size: var(--p-3);
  }
  details ul {
    padding: 4px 4px 4px 1.3em;
    list-style: disc;
  }
  details li {
    display: list-item;
  }
  summary {
    min-height: 44px;
    padding: 11px 4px;
    color: var(--pero);
    font-weight: 620;
    cursor: pointer;
  }
  .poznamka {
    margin: 0;
    padding: 10px 14px;
    border-left: 5px solid #e9a91c;
    border-radius: 14px;
    line-height: 1.4;
  }
  .situacie {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(100%, 300px), 1fr));
    gap: 10px;
  }
  .situacie button,
  .kviz {
    position: relative;
    display: flex;
    gap: 12px;
    align-items: center;
    width: 100%;
    min-height: 96px;
    padding: 8px 12px 8px 8px;
    border: 0;
    border-radius: 20px;
    color: var(--text);
    font: inherit;
    text-align: left;
  }
  /* Pri veľkom písme ide text pod kresbu, aby mal celú šírku. */
  .situacie button {
    flex-wrap: wrap;
  }
  .situacie .popis {
    flex-basis: 8.5rem;
  }
  .situacie button:active,
  .kviz:active {
    transform: translateY(1px);
  }
  .obr {
    --s1: 95%;
    --s2: 84%;
    flex: none;
    width: 124px;
    aspect-ratio: 320 / 220;
    overflow: hidden;
    border-radius: 14px;
    background: linear-gradient(165deg, oklch(var(--s1) calc(0.04 * var(--cs)) var(--o)), oklch(var(--s2) calc(0.08 * var(--cs)) var(--o)));
  }
  :global([data-rezim='noc']) .obr {
    --s1: 80%;
    --s2: 66%;
  }
  .popis {
    display: grid;
    flex: 1;
    gap: 2px;
    min-width: 0;
    line-height: 1.25;
  }
  .popis b {
    font-size: min(var(--p-4), 8vw);
    overflow-wrap: break-word;
    hyphens: auto;
  }
  .ma {
    position: absolute;
    top: 6px;
    left: 6px;
    display: grid;
    place-items: center;
    width: 28px;
    height: 28px;
    border-radius: 50%;
    background: #2c8a56;
    color: #fff;
  }
  .hviezda {
    display: grid;
    flex: none;
    place-items: center;
    width: 56px;
    height: 56px;
    border-radius: 18px;
    background: #ffcf4a;
    color: #4a3200;
  }
  .kviz {
    min-height: 76px;
  }
  .lista {
    display: grid;
    flex: none;
    gap: 6px;
    padding: 8px;
    border-radius: 18px;
    background: var(--papier);
    box-shadow: var(--hrana), var(--tien-1);
  }
  .lista p {
    margin: 0;
    padding: 0 4px;
    font-size: 0.82rem;
    line-height: 1.3;
  }
  .rytmus b {
    min-width: 2ch;
    font-size: 1.3em;
  }
  @media (orientation: landscape) and (max-height: 560px) {
    .lista {
      gap: 3px;
      padding: 6px;
    }
    .lista p {
      font-size: 0.74rem;
      line-height: 1.2;
    }
  }
  @media (max-width: 359px) {
    .obr {
      width: 96px;
    }
  }
</style>
