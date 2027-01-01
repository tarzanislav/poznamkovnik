<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Meteorológ: dielňa počasia, atlas oblakov, predpovedanie, bezpečie v búrke a kvíz. -->
<script lang="ts">
  import { onMount } from 'svelte'
  import { type Otazka } from '../objavy/kviz'
  import Kviz from '../objavy/Kviz.svelte'
  import MapaUloh from '../objavy/MapaUloh.svelte'
  import { Obsah } from '../objavy/obsah.svelte'
  import Obrazovka from '../objavy/Obrazovka.svelte'
  import { zbierka } from '../objavy/zbierka.svelte'
  import { zivaSlucka } from '../pohyb'
  import { htxt } from '../texty.svelte'
  import { uklad } from '../ulozene'
  import { pripravZvuky, zahraj } from '../zvuky.svelte'
  import CoPride from './CoPride.svelte'
  import Dielna from './Dielna.svelte'
  import { OBLAKY } from './mraky'
  import Oblaky from './Oblaky.svelte'
  import ObrazOblaku from './ObrazOblaku.svelte'
  import { jav, JAVY, MENO_ULOH, type Nastavenie, ULOHY_M } from './pocasie'
  import { Scena } from './scena'
  import type { ObsahMeteorologa } from './typy'

  const obsah = new Obsah<ObsahMeteorologa>('meteorolog')
  const t = $derived(htxt().meteorolog)
  type Kde = 'uvod' | 'ulohy' | 'dielna' | 'oblaky' | 'pride' | 'burka' | 'kviz'
  let kde = $state<Kde>('uvod')
  let stav = $state<'caka' | 'je' | 'zlyhalo'>('caka')
  let uloha = $state<number>()
  let hadanie = $state(false)
  let hotove = $state.raw<readonly string[]>([])
  const postup = uklad('m17.meteorolog', (x) => {
    if (Array.isArray(x)) hotove = [...new Set([...hotove, ...MENO_ULOH.filter((i) => x.includes(i))])]
  })

  onMount(() => {
    pripravZvuky()
    obsah.priprav().then(() => (stav = 'je'), (chyba: unknown) => (console.error(chyba), (stav = 'zlyhalo')))
    void postup.nacitaj()
  })
  function splnil(id: string) {
    if (hotove.includes(id)) return
    hotove = [...hotove, id]
    void postup.uloz(() => hotove)
  }
  /** Obrázok je len pri otázke, ktorej odpoveď neprezradí (nie: vločka má šesť cípov). */
  const OBRAZKY_KVIZU: Readonly<Record<string, string>> = { q1: 'oblak-kopa', q2: 'pocasie-blesk', q4: 'pocasie-duha', q7: 'pocasie-rukav', q8: 'pocasie-teplomer', q9: 'pocasie-zrazkomer', q11: 'oblak-burkovy' }
  const sObrazkami = (otazky: readonly Otazka[]) => otazky.map((q) => (OBRAZKY_KVIZU[q.id] ? { ...q, obrazok: OBRAZKY_KVIZU[q.id] } : q))
  const otvor = (k: Kde) => ((kde = k), zahraj('vyber'))
  const otvorDielnu = (i: number | undefined) => ((uloha = i), otvor('dielna'))
  const spat = () => {
    if (kde === 'dielna' && uloha !== undefined) kde = 'ulohy'
    else if (kde === 'oblaky' && hadanie) hadanie = false
    else kde = 'uvod'
  }
  const titulok = $derived(({ uvod: undefined, ulohy: t.dielna, dielna: t.dielna, oblaky: t.oblaky, pride: t.predpoved, burka: t.burka, kviz: htxt().objavy.kviz } as const)[kde])
  const objavene = $derived(JAVY.filter((j) => zbierka.ma('meteorolog', j)).length)
  const oblakov = $derived(OBLAKY.filter((o) => zbierka.ma('meteorolog', `oblak-${o}`)).length)

  // Na úvode sa počasie samo strieda.
  const PREHLIADKA: readonly Nastavenie[] = [
    { teplota: 24, vlhkost: 50, stupa: 2, vietor: 1, noc: false },
    { teplota: 27, vlhkost: 72, stupa: 2, vietor: 2, noc: false },
    { teplota: 12, vlhkost: 70, stupa: 2, vietor: 1, noc: false },
    { teplota: -6, vlhkost: 90, stupa: 1, vietor: 1, noc: false },
  ]
  const ukazka = (p: HTMLCanvasElement) => {
    const s = new Scena(() => {}, true)
    let i = 0
    const daj = (hned: boolean) => s.nastav(PREHLIADKA[i]!, jav(PREHLIADKA[i]!), hned)
    daj(true)
    const c = p.getContext('2d')!
    const cas = setInterval(() => ((i = (i + 1) % PREHLIADKA.length), daj(false)), 6500)
    let pred = performance.now()
    const stoj = zivaSlucka((ted) => {
      const dt = (ted - pred) / 1000
      if (dt < 0.033) return
      pred = ted
      const [w, h, m] = [p.clientWidth, p.clientHeight, Math.min(2, devicePixelRatio || 1)]
      if (!w || !h) return
      if (p.width !== Math.round(w * m) || p.height !== Math.round(h * m)) ((p.width = Math.round(w * m)), (p.height = Math.round(h * m)))
      c.setTransform(m, 0, 0, m, 0, 0)
      s.krok(Math.min(0.12, dt))
      s.kresli(c, w, h)
    })
    return () => (clearInterval(cas), stoj())
  }
</script>

<Obrazovka id="meteorolog" spat={kde === 'uvod' ? undefined : spat} nazov={titulok} podnadpis={kde === 'dielna' && uloha === undefined ? t.volne : undefined} pevna={kde === 'dielna' || kde === 'ulohy'}>
  {#if stav === 'zlyhalo'}
    <p class="harok sprava" role="alert">{htxt().objavy.nestiahlo}</p>
  {:else if stav === 'je'}
    {@const o = obsah.teraz}
    {#if kde === 'uvod'}
      <section class="harok hlavna">
        <div class="obraz"><canvas {@attach ukazka} aria-hidden="true"></canvas></div>
        <div class="popis"><h2>{t.dielna}</h2><p>{t.dielnaVeta}</p><p class="male tlmene">{t.objavene(objavene, JAVY.length)}</p></div>
        <div class="dvojica"><button type="button" class="tl hlavne" onclick={() => otvor('ulohy')}>{t.ulohy}</button><button type="button" class="tl" onclick={() => otvorDielnu(undefined)}>{t.volne}</button></div>
      </section>
      <div class="rad">
        <button type="button" class="harok dlazdica" onclick={() => ((hadanie = false), otvor('oblaky'))}><span class="mala"><ObrazOblaku oblak="cumulus" sirka={200} /></span><span><b>{t.oblaky}</b><span>{t.oblakyVeta}</span><span class="cisla">{oblakov}/{OBLAKY.length}</span></span></button>
        <button type="button" class="harok dlazdica" onclick={() => otvor('pride')}><span class="mala"><ObrazOblaku oblak="cirrus" sirka={200} /></span><span><b>{t.predpoved}</b><span>{t.predpovedVeta}</span></span></button>
        <button type="button" class="harok dlazdica" onclick={() => otvor('burka')}><span class="mala"><ObrazOblaku oblak="cumulonimbus" sirka={200} /></span><span><b>{t.burka}</b><span>{t.burkaVeta}</span></span></button>
        <button type="button" class="harok dlazdica" onclick={() => otvor('kviz')}><span class="mala otaznik" aria-hidden="true">?</span><span><b>{htxt().objavy.kviz}</b><span>{t.kvizVeta}</span></span></button>
      </div>
    {:else if kde === 'ulohy'}
      <MapaUloh nadpis={t.ulohy} hotovych="{hotove.length}/{ULOHY_M.length}" ulohy={ULOHY_M.map((u) => ({ id: u.id, nazov: o.javy[u.id].nazov }))} {hotove} otvor={otvorDielnu} volny={{ nazov: t.volne, veta: t.volneVeta, otvor: () => otvorDielnu(undefined) }} />
    {:else if kde === 'dielna'}
      {#key uloha}<Dielna obsah={o} {uloha} {splnil} dalej={uloha !== undefined && uloha + 1 < ULOHY_M.length ? () => otvorDielnu(uloha! + 1) : undefined} volne={() => otvorDielnu(undefined)} />{/key}
    {:else if kde === 'oblaky'}<Oblaky obsah={o} bind:hra={hadanie} />
    {:else if kde === 'pride'}<CoPride obsah={o} hotovo={() => (kde = 'uvod')} />
    {:else if kde === 'burka'}
      <div class="obraz velky"><ObrazOblaku oblak="cumulonimbus" sirka={480} /></div>
      <ol class="harok rady">{#each o.burka as r, i (i)}<li><b class="cisla">{i + 1}</b><span>{r}</span></li>{/each}</ol>
    {:else}<div class="s-obrazkami"><Kviz otazky={sObrazkami(o.kviz)} hotovo={() => (kde = 'uvod')} /></div>{/if}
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
    justify-items: center;
    padding: 12px 12px 16px;
    border-radius: 26px;
    text-align: center;
  }
  .obraz {
    position: relative;
    width: 100%;
    height: clamp(180px, 32vh, 330px);
    border-radius: 18px;
    overflow: hidden;
  }
  .velky {
    max-width: 760px;
    margin: 0 auto;
    border-radius: 24px;
    box-shadow: var(--tien-2);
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
  .dvojica {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
    width: min(100%, 420px);
  }
  .dvojica .tl {
    flex: 1 1 130px;
  }
  .rad {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 17rem), 1fr));
    gap: 12px;
  }
  .dlazdica {
    display: flex;
    gap: 14px;
    align-items: center;
    min-height: 96px;
    padding: 12px 16px 12px 12px;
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
    height: 72px;
    border-radius: 16px;
    filter: var(--cf);
    overflow: hidden;
  }
  :global([data-rezim='noc']) .mala {
    filter: var(--cf) brightness(0.84);
  }
  .otaznik {
    display: grid;
    place-items: center;
    background: linear-gradient(#2b6cb0, #4a8cc4);
    color: #fff;
    font-size: 2.25rem;
    font-weight: 800;
  }
  .rady {
    display: grid;
    gap: 12px;
    width: 100%;
    max-width: 760px;
    margin: 0 auto;
    padding: 18px;
    border-radius: 24px;
    line-height: 1.4;
    list-style: none;
  }
  .rady li {
    display: grid;
    grid-template-columns: 38px 1fr;
    gap: 12px;
    align-items: center;
  }
  .rady b {
    display: grid;
    place-items: center;
    width: 38px;
    height: 38px;
    border-radius: 14px;
    background: var(--pero);
    color: var(--na-pere);
  }
  /* Obrázky k otázkam majú 256 bodov, väčšie by sa na telefóne rozmazali. */
  .s-obrazkami {
    display: contents;
  }
  .s-obrazkami :global(section > img) {
    width: min(36%, 112px);
    filter: var(--cf);
  }
  @media (max-height: 520px) {
    .s-obrazkami :global(section > img) {
      width: 64px;
    }
  }
</style>
