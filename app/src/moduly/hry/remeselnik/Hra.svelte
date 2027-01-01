<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Remeselník: hrnčiar, tkáč, kováč, hra s nástrojmi a kvíz. Čo človek vyrobí, ostane na polici v zariadení. -->
<script lang="ts">
  import { onMount } from 'svelte'
  import { jadro } from '../../../lib/app.svelte'
  import Kviz from '../objavy/Kviz.svelte'
  import MapaUloh from '../objavy/MapaUloh.svelte'
  import { Obsah } from '../objavy/obsah.svelte'
  import Obrazovka from '../objavy/Obrazovka.svelte'
  import { htxt } from '../texty.svelte'
  import { pripravZvuky, zahraj } from '../zvuky.svelte'
  import Hrnciar from './Hrnciar.svelte'
  import { MENA_VYROBKOV } from './kovanie'
  import Kovac from './Kovac.svelte'
  import KresbaNastroja from './KresbaNastroja.svelte'
  import Nadoba from './Nadoba.svelte'
  import Nastroje from './Nastroje.svelte'
  import { kresliLatku, MENA_PREDLOH, PREDLOHY } from './tkanie'
  import Tkac from './Tkac.svelte'
  import { GLAZURY, MENA_VZOROV, type Nadoba as TNadoba, overNadobu, VZORY, type Zdobenie } from './tocenie'
  import type { ObsahRemesiel } from './typy'

  const obsah = new Obsah<ObsahRemesiel>('remeselnik')
  const t = $derived(htxt().remeselnik)
  const POSTUP = 'm17.remeselnik'
  type Kde = 'uvod' | 'hrnciar' | 'tkac' | 'kovac' | 'nastroje' | 'kviz' | 'polica'
  let kde = $state<Kde>('uvod')
  /** Poradie úlohy v dielni; −1 je voľná dielňa, `undefined` zoznam úloh. */
  let uloha = $state<number>()
  let pokus = $state(0)
  let stav = $state<'caka' | 'je' | 'zlyhalo'>('caka')
  let hotove = $state.raw<readonly string[]>([])
  interface Kusok {
    readonly n: TNadoba
    readonly g: number
    readonly z: readonly Zdobenie[]
  }
  let polica = $state.raw<readonly Kusok[]>([])
  const NA_POLICI = 12

  const DRUHY = ['pas', 'vlna', 'bodky', 'listky']
  function overKusok(x: unknown): Kusok[] {
    const k = x as { n?: unknown; g?: unknown; z?: unknown }
    const n = overNadobu(k?.n)
    if (!n) return []
    const farba = (f: unknown) => (typeof f === 'number' && GLAZURY[f] ? f : 0)
    return [{ n, g: farba(k.g), z: (Array.isArray(k.z) ? k.z : []).filter((q) => q && DRUHY.includes(q.druh) && typeof q.y === 'number').slice(0, 12).map((q) => ({ druh: q.druh, farba: farba(q.farba), y: Math.min(1, Math.max(0, q.y)) })) }]
  }
  const uloz = () => void jadro().nastavenia.nastavZariadenie(POSTUP, { hotove, polica }).catch(() => {})
  onMount(() => {
    pripravZvuky()
    obsah.priprav().then(() => (stav = 'je'), (chyba: unknown) => (console.error(chyba), (stav = 'zlyhalo')))
    void jadro().nastavenia.nacitajZariadenie<{ hotove?: unknown; polica?: unknown }>(POSTUP, {}).catch(() => ({}) as { hotove?: unknown; polica?: unknown }).then((x) => {
      if (Array.isArray(x?.hotove)) hotove = [...new Set([...hotove, ...x.hotove.filter((i): i is string => typeof i === 'string' && i.length < 40)])]
      if (Array.isArray(x?.polica)) polica = [...x.polica.flatMap(overKusok), ...polica].slice(-NA_POLICI)
    })
  })
  function splnil(id: string) {
    if (!hotove.includes(id)) hotove = [...hotove, id]
    uloz()
  }
  const otvor = (k: Kde, u?: number) => ((kde = k), (uloha = u), pokus++, zahraj('vyber'))
  const spat = () => {
    if ((kde === 'hrnciar' || kde === 'tkac' || kde === 'kovac') && uloha !== undefined) uloha = undefined
    else kde = 'uvod'
  }
  const dalsia = (n: number) => () => {
    if (uloha !== undefined && uloha >= 0) uloha = uloha + 1 < n ? uloha + 1 : undefined
    pokus++
  }
  const titulok = $derived(({ uvod: undefined, hrnciar: t.hrnciar, tkac: t.tkac, kovac: t.kovac, nastroje: t.nastroje, kviz: htxt().objavy.kviz, polica: t.polica } as const)[kde])
  const podnadpis = $derived(uloha === undefined ? undefined : uloha < 0 ? t.volne : kde === 'hrnciar' ? t.nadoby[MENA_VZOROV[uloha]!] : kde === 'tkac' ? t.latky[MENA_PREDLOH[uloha]!].nazov : kde === 'kovac' ? t.vyrobky[MENA_VYROBKOV[uloha]!].nazov : undefined)
  const pocet = (pred: string, n: number) => `${hotove.filter((h) => h.startsWith(pred)).length}/${n}`
  const latka = (p: HTMLCanvasElement) => {
    p.width = 200
    p.height = 150
    kresliLatku(p.getContext('2d')!, PREDLOHY.skotska, 0, 0, 24, 18, 200 / 24)
  }
</script>

<Obrazovka id="remeselnik" spat={kde === 'uvod' ? undefined : spat} nazov={titulok} {podnadpis} pevna={kde === 'hrnciar' || kde === 'tkac' || kde === 'kovac'}>
  {#if kde === 'uvod'}
    <section class="harok hlavna">
      <div class="dielne">
        <button type="button" class="dielna" onclick={() => otvor('hrnciar')}><span class="obraz hlina"><Nadoba nadoba={VZORY.dzban} vzhlad={{ stav: 'glazura', glazura: 4, zdobenia: [{ druh: 'pas', farba: 0, y: 0.56 }, { druh: 'vlna', farba: 0, y: 0.42 }, { druh: 'pas', farba: 0, y: 0.28 }] }} /></span><span class="popis"><b>{t.hrnciar}</b><span>{t.hrnciarVeta}</span><span class="cisla">{pocet('h-', MENA_VZOROV.length)}</span></span></button>
        <button type="button" class="dielna" onclick={() => otvor('tkac')}><span class="obraz"><canvas {@attach latka} aria-hidden="true"></canvas></span><span class="popis"><b>{t.tkac}</b><span>{t.tkacVeta}</span><span class="cisla">{pocet('t-', MENA_PREDLOH.length)}</span></span></button>
        <button type="button" class="dielna" onclick={() => otvor('kovac')}><span class="obraz vyhna"><KresbaNastroja co="kovac" /></span><span class="popis"><b>{t.kovac}</b><span>{t.kovacVeta}</span><span class="cisla">{pocet('k-', MENA_VYROBKOV.length)}</span></span></button>
      </div>
    </section>
    <div class="rad">
      <button type="button" class="harok dlazdica" disabled={stav !== 'je'} onclick={() => otvor('nastroje')}><span class="mala"><KresbaNastroja co="stolar" /></span><span><b>{t.nastroje}</b><span>{t.nastrojeVeta}</span></span></button>
      <button type="button" class="harok dlazdica" disabled={polica.length === 0} onclick={() => otvor('polica')}><span class="mala"><Nadoba nadoba={polica.at(-1)?.n ?? VZORY.miska} vzhlad={{ stav: 'glazura', glazura: polica.at(-1)?.g ?? 2, zdobenia: polica.at(-1)?.z ?? [] }} /></span><span><b>{t.polica}</b><span>{polica.length ? t.policaVeta(polica.length) : t.policaPrazdna}</span></span></button>
      <button type="button" class="harok dlazdica" disabled={stav !== 'je'} onclick={() => otvor('kviz')}><span class="mala otaznik" aria-hidden="true">?</span><span><b>{htxt().objavy.kviz}</b><span>{t.kvizVeta}</span></span></button>
    </div>
    {#if stav === 'zlyhalo'}<p class="harok sprava" role="alert">{htxt().objavy.nestiahlo}</p>{/if}
  {:else if kde === 'hrnciar'}
    {#if uloha === undefined}<MapaUloh nadpis={t.podlaVzoru} hotovych={pocet('h-', MENA_VZOROV.length)} ulohy={MENA_VZOROV.map((v) => ({ id: `h-${v}`, nazov: t.nadoby[v] }))} {hotove} otvor={(i) => otvor('hrnciar', i)} volny={{ nazov: t.volne, veta: t.hrnciarVolne, otvor: () => otvor('hrnciar', -1) }} />
    {:else}{#key `${uloha}-${pokus}`}<Hrnciar vzor={MENA_VZOROV[uloha]} uloz={(n, g, z) => ((polica = [...polica, { n, g, z }].slice(-NA_POLICI)), uloz())} splnil={(v) => splnil(`h-${v}`)} dalej={dalsia(MENA_VZOROV.length)} polica={() => otvor('polica')} />{/key}{/if}
  {:else if kde === 'tkac'}
    {#if uloha === undefined}<MapaUloh nadpis={t.podlaVzoru} hotovych={pocet('t-', MENA_PREDLOH.length)} ulohy={MENA_PREDLOH.map((v) => ({ id: `t-${v}`, nazov: t.latky[v].nazov }))} {hotove} otvor={(i) => otvor('tkac', i)} volny={{ nazov: t.volne, veta: t.tkacVolne, otvor: () => otvor('tkac', -1) }} />
    {:else}{#key `${uloha}-${pokus}`}<Tkac predloha={MENA_PREDLOH[uloha]} splnil={(v) => splnil(`t-${v}`)} dalej={dalsia(MENA_PREDLOH.length)} />{/key}{/if}
  {:else if kde === 'kovac'}
    {#if uloha === undefined}<MapaUloh nadpis={t.coUkut} hotovych={pocet('k-', MENA_VYROBKOV.length)} ulohy={MENA_VYROBKOV.map((v) => ({ id: `k-${v}`, nazov: t.vyrobky[v].nazov }))} {hotove} otvor={(i) => otvor('kovac', i)} />
    {:else}{#key `${uloha}-${pokus}`}<Kovac co={MENA_VYROBKOV[uloha]!} splnil={(v) => splnil(`k-${v}`)} dalej={dalsia(MENA_VYROBKOV.length)} />{/key}{/if}
  {:else if kde === 'polica'}
    <ul class="policka">{#each polica as k, i (i)}<li><Nadoba nadoba={k.n} vzhlad={{ stav: 'glazura', glazura: k.g, zdobenia: k.z }} /></li>{/each}</ul>
  {:else if stav === 'je'}
    {#if kde === 'nastroje'}<Nastroje obsah={obsah.teraz} hotovo={() => (kde = 'uvod')} />{:else}<Kviz otazky={obsah.teraz.kviz} hotovo={() => (kde = 'uvod')} />{/if}
  {/if}
</Obrazovka>

<style>
  .hlavna {
    padding: 10px;
    border-radius: 26px;
  }
  .dielne {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 15rem), 1fr));
    gap: 10px;
  }
  .dielna {
    display: grid;
    gap: 4px;
    padding: 0 0 10px;
    border: 0;
    border-radius: 20px;
    background: var(--papier-2);
    color: var(--text);
    text-align: left;
    overflow: hidden;
  }
  .obraz {
    display: grid;
    place-items: center;
    height: clamp(128px, 21vh, 220px);
    background:
      radial-gradient(80% 80% at 20% 0%, #fffbe8, transparent),
      linear-gradient(#f0d9b4, #c0905a 78%, #94623a 78.5%, #7a4e2c);
    overflow: hidden;
  }
  .obraz canvas {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
  .hlina :global(canvas) {
    width: auto;
    height: 100%;
    max-height: 100%;
    min-height: 0;
  }
  .vyhna {
    background:
      radial-gradient(70% 90% at 20% 90%, #ff8a2ecc, transparent),
      linear-gradient(#2a1e1e, #5a3526);
  }
  .popis {
    display: grid;
    padding: 4px 14px 0;
    line-height: 1.3;
  }
  .popis b {
    font-size: 1.125rem;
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
    min-height: 92px;
    padding: 10px 16px 10px 10px;
    border: 0;
    border-radius: 22px;
    color: var(--text);
    text-align: left;
  }
  .dlazdica:disabled {
    opacity: 0.72;
  }
  .dlazdica > span:last-child {
    display: grid;
    line-height: 1.3;
  }
  .mala {
    display: grid;
    flex: none;
    place-items: center;
    width: 96px;
    height: 72px;
    border-radius: 16px;
    background: linear-gradient(#f6e6cb, #cfa675);
    filter: var(--cf);
    overflow: hidden;
  }
  .mala :global(canvas) {
    width: 72px;
  }
  .otaznik {
    color: #6a3f16;
    font-size: 2.25rem;
    font-weight: 800;
  }
  .policka {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(104px, 1fr));
    gap: 22px 0;
    margin: 0;
    padding: 18px 10px 22px;
    border-radius: 24px;
    background:
      radial-gradient(60% 40% at 20% 0%, #fff6dc, transparent),
      linear-gradient(#ecd3ac, #c9a06c);
    box-shadow: inset 0 0 30px #5a341240, var(--tien-2);
    list-style: none;
  }
  .policka li {
    border-bottom: 12px solid #8d5c34;
    box-shadow: 0 8px 8px -4px #3a1e0a80;
  }
  .sprava {
    margin: 0;
    padding: 14px;
    border-radius: 18px;
  }
</style>
