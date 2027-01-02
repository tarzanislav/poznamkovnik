<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Historik: Rieka času od Keltov po dnešok, Zoraď dejiny, Čo sem nepatrí, zbierka a kvíz. -->
<script lang="ts">
  import { onMount } from 'svelte'
  import Kviz from '../objavy/Kviz.svelte'
  import MapaUloh from '../objavy/MapaUloh.svelte'
  import { Obsah } from '../objavy/obsah.svelte'
  import Obrazovka from '../objavy/Obrazovka.svelte'
  import { zbierka } from '../objavy/zbierka.svelte'
  import { malyPohyb } from '../pohyb'
  import { obrazokHry } from '../obrazky'
  import { htxt } from '../texty.svelte'
  import { pripravZvuky, zahraj } from '../zvuky.svelte'
  import { kresliRieku, ROZSTUP } from './krajina'
  import { KOLA, OBJAVY, VYJAVY, ZASTAVKY } from './logika'
  import { pripojPlatno } from './platno'
  import { postup } from './postup.svelte'
  import Rieka from './Rieka.svelte'
  import type { ObsahHistorika } from './typy'
  import Vyjavy from './Vyjavy.svelte'
  import Zbierka from './Zbierka.svelte'
  import Zorad from './Zorad.svelte'

  const obsah = new Obsah<ObsahHistorika>('historik')
  const t = $derived(htxt().historik)
  type Kde = 'uvod' | 'rieka' | 'kola' | 'zorad' | 'vyjavy' | 'zbierka' | 'kviz'
  let kde = $state<Kde>('uvod')
  let stav = $state<'caka' | 'je' | 'zlyhalo'>('caka')
  let poloha = $state(0)
  let kolo = $state<number>()
  let vyjav = $state<number>()

  onMount(() => {
    pripravZvuky()
    void postup.priprav()
    obsah.priprav().then(() => (stav = 'je'), (chyba: unknown) => (console.error(chyba), (stav = 'zlyhalo')))
  })
  const otvor = (k: Kde) => ((kde = k), zahraj('vyber'))
  function spat() {
    if (kde === 'zorad') kde = 'kola'
    else if (kde === 'vyjavy' && vyjav !== undefined) vyjav = undefined
    else kde = 'uvod'
  }
  const objavenych = $derived(zbierka.objavene('historik').filter((x) => OBJAVY.includes(x)).length)
  const titulok = $derived(({ uvod: undefined, rieka: t.rieka, kola: t.zorad, zorad: t.zorad, vyjavy: t.nepatri, zbierka: t.zbierka, kviz: htxt().objavy.kviz } as const)[kde])
  const podnadpis = $derived(kde === 'zorad' ? (kolo === undefined ? t.bezKonca : t.kola[KOLA[kolo]!.id as keyof typeof t.kola]) : kde === 'vyjavy' && vyjav !== undefined && stav === 'je' ? obsah.teraz.vyjavy[VYJAVY[vyjav]!.id]!.nazov : undefined)

  // Na úvode krajina pomaly plynie sama od seba.
  const uvodne = (p: HTMLCanvasElement) => {
    const od = performance.now() / 1000
    const dlzka = (ZASTAVKY.length - 1) * ROZSTUP
    return pripojPlatno(p, (c, w, h, cas, ostrost) => {
      const q = (((cas - od) * 16 + 2 * ROZSTUP) % (dlzka * 2))
      kresliRieku(c, w, h, { x: malyPohyb() ? 3 * ROZSTUP : q < dlzka ? q : 2 * dlzka - q, cas, pohyb: !malyPohyb(), objavene: () => true, ostrost: Math.min(2, ostrost) })
    }, true).zrus
  }
</script>

<Obrazovka id="historik" spat={kde === 'uvod' ? undefined : spat} nazov={titulok} {podnadpis} pevna={kde === 'rieka' || kde === 'kola' || kde === 'zorad' || (kde === 'vyjavy' && vyjav !== undefined)}>
  {#if stav === 'zlyhalo'}
    <p class="harok sprava" role="alert">{htxt().objavy.nestiahlo}</p>
  {:else if stav === 'je'}
    {@const o = obsah.teraz}
    {#if kde === 'uvod'}
      <section class="harok hlavna">
        <div class="obraz"><canvas {@attach uvodne} aria-hidden="true"></canvas></div>
        <div class="popis"><h2>{t.rieka}</h2><p>{t.riekaVeta}</p></div>
        <button type="button" class="tl hlavne" onclick={() => otvor('rieka')}>{poloha > 0.3 ? t.plavatDalej : t.vyplavat}</button>
      </section>
      <div class="rad">
        <button type="button" class="harok dlazdica" onclick={() => otvor('kola')}><span class="mala" style:background-color="#e0b4bc"><img src={obrazokHry('titul-zorad')} alt="" loading="lazy" draggable="false" /></span><span><b>{t.zorad}</b><span>{t.zoradVeta}</span></span></button>
        <button type="button" class="harok dlazdica" onclick={() => ((vyjav = undefined), otvor('vyjavy'))}><span class="mala" style:background-color="#d8c08a"><img src={obrazokHry('titul-nepatri')} alt="" loading="lazy" draggable="false" /></span><span><b>{t.nepatri}</b><span>{t.nepatriVeta}</span></span></button>
        <button type="button" class="harok dlazdica" onclick={() => otvor('zbierka')}><span class="mala" style:background-color="#8fa8bc"><img src={obrazokHry('titul-zbierka')} alt="" loading="lazy" draggable="false" /></span><span><b>{t.zbierka}</b><span>{t.objavenych(objavenych, OBJAVY.length)}</span></span></button>
        <button type="button" class="harok dlazdica" onclick={() => otvor('kviz')}><span class="mala" style:background-color="#b8d0a0"><img src={obrazokHry('titul-kviz')} alt="" loading="lazy" draggable="false" /></span><span><b>{htxt().objavy.kviz}</b><span>{t.kvizVeta}</span></span></button>
      </div>
    {:else if kde === 'rieka'}<Rieka obsah={o} bind:poloha />
    {:else if kde === 'kola'}
      <MapaUloh nadpis={t.kolaNadpis} hotovych={t.hotovych(Object.keys(postup.kola).length, KOLA.length)} ulohy={KOLA.map((k) => ({ id: k.id, nazov: t.kola[k.id as keyof typeof t.kola] }))} hotove={Object.keys(postup.kola)} otvor={(i) => ((kolo = i), otvor('zorad'))} volny={{ nazov: t.bezKonca, veta: postup.rekord > 0 ? t.rekord(postup.rekord) : t.bezKoncaVeta, otvor: () => ((kolo = undefined), otvor('zorad')) }} />
    {:else if kde === 'zorad'}
      {#key kolo}<Zorad obsah={o} kolo={kolo === undefined ? undefined : KOLA[kolo]} dalsie={kolo !== undefined && kolo + 1 < KOLA.length ? () => ((kolo = kolo! + 1), zahraj('zamiesaj')) : undefined} spat={() => (kde = 'kola')} />{/key}
    {:else if kde === 'vyjavy'}<Vyjavy obsah={o} bind:kde={vyjav} />
    {:else if kde === 'zbierka'}<Zbierka obsah={o} naRieku={(i) => ((poloha = i), otvor('rieka'))} />
    {:else}<Kviz otazky={o.kviz} hotovo={() => (kde = 'uvod')} />{/if}
  {/if}
</Obrazovka>

<style>
  h2,
  p {
    margin: 0;
  }
  h2 {
    font-size: var(--p-4);
  }
  .sprava {
    padding: 16px;
    border-radius: 20px;
  }
  .hlavna {
    display: grid;
    gap: 12px;
    padding: 10px 10px 16px;
    border-radius: 26px;
    text-align: center;
  }
  .obraz {
    position: relative;
    height: clamp(190px, 34vh, 340px);
    border-radius: 18px;
    background: #9cc8dc;
    overflow: hidden;
  }
  .obraz canvas {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    filter: var(--cf);
  }
  :global([data-rezim='noc']) .obraz canvas {
    filter: var(--cf) brightness(0.84);
  }
  .popis {
    display: grid;
    gap: 4px;
    line-height: 1.35;
  }
  .hlavna .tl {
    justify-self: center;
    min-width: min(100%, 260px);
  }
  .rad {
    display: grid;
    gap: 12px;
  }
  @media (min-width: 620px) {
    .rad {
      grid-template-columns: 1fr 1fr;
    }
  }
  .dlazdica {
    display: flex;
    gap: 14px;
    align-items: center;
    min-height: 96px;
    padding: 10px 16px 10px 10px;
    border: 0;
    border-radius: 22px;
    color: var(--text);
    text-align: left;
  }
  .dlazdica > span:last-child {
    display: grid;
    line-height: 1.3;
  }
  .mala {
    flex: none;
    width: 100px;
    height: 78px;
    border-radius: 16px;
    overflow: hidden;
  }
  .mala img {
    display: block;
    width: 100%;
    height: 100%;
    padding: 5px;
    object-fit: contain;
    filter: var(--cf);
  }
  :global([data-rezim='noc']) .mala {
    filter: brightness(0.84);
  }
</style>
