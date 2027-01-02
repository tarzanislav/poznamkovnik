<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Jama s nálezom. Skala sa rozbíja kladivkom, piesok sa odmetá štetcom; kto neťahá prstom, čistí tlačidlom Po kúskoch. -->
<script lang="ts">
  import { onDestroy, onMount, tick, untrack } from 'svelte'
  import { vybuchZ } from '../iskry'
  import { nahodaZo, novyZarodok } from '../nahoda'
  import { rozrobene } from '../objavy/rozrobene'
  import { zbierka } from '../objavy/zbierka.svelte'
  import { animuj, pockaj, zavibruj } from '../pohyb'
  import { htxt } from '../texty.svelte'
  import { zahraj, zahrajSilno } from '../zvuky.svelte'
  import { nalezId, obdobie, type ObsahVykopavok } from './data'
  import type { IdKostry } from './kosti'
  import type { B } from './kresba'
  import { HOTOVO, type Jama, novaJama, odkryte, omet, podSkalou, poKusku, udri } from './logika'
  import type { IdNalezu } from './nalezy'
  import Nastroj from './Nastroj.svelte'
  import Obraz from './Obraz.svelte'
  import { PlatnoJamy } from './platno'
  import { kresliVrstvu } from './vrstva'
  import { buchnutie, suchot } from './zvuk'

  let { id, obsah, hotovo, poskladat }: { id: IdNalezu; obsah: ObsahVykopavok; hotovo: () => void; poskladat: (id: IdKostry) => void } = $props()
  const t = $derived(htxt().vykopavky)
  const n = untrack(() => nalezId(id)!)
  const o = obdobie(n.obdobie)
  const kluc = untrack(() => `jama-${id}`)
  const jama = rozrobene.vezmi<Jama>(kluc) ?? novaJama(n.skala, nahodaZo(novyZarodok()))
  const text = $derived(obsah.nalezy[id])

  let pole = $state<HTMLDivElement>()
  let platno = $state<HTMLCanvasElement>()
  let sprite = $state<HTMLSpanElement>()
  let velkost = $state(0)
  let nastroj = $state<'kladivko' | 'stetec'>(jama.platne.some((p) => p.zdravie > 0) ? 'kladivko' : 'stetec')
  let rada = $state('')
  let percent = $state(Math.min(99, Math.round((odkryte(jama) / HOTOVO) * 100)))
  let najdene = $state(false)
  let karta = $state(false)
  let novy = $state(false)
  let kresba: PlatnoJamy | undefined
  onDestroy(() => rozrobene.nechaj(kluc, najdene ? undefined : jama))

  onMount(() => {
    const k = (kresba = new PlatnoJamy(platno!, jama, o))
    const s = new ResizeObserver(() => {
      const v = Math.floor(Math.min(pole!.clientWidth, pole!.clientHeight) - 20)
      if (v < 60) return
      velkost = v
      k.rozmery(v - 18)
    })
    s.observe(pole!)
    return () => (s.disconnect(), k.zrus())
  })
  /** Zem okolo jamy. */
  const zem = (p: HTMLCanvasElement) => {
    const s = new ResizeObserver(() => {
      const [w, h, d] = [p.clientWidth, p.clientHeight, Math.min(2, devicePixelRatio || 1)]
      if (!w || !h) return
      p.width = Math.round(w * d)
      p.height = Math.round(h * d)
      const k = p.getContext('2d')!
      k.scale(d, d)
      kresliVrstvu(k, w, h, o.f, o.textura === 'lava' ? 'zula' : o.textura, 41)
    })
    s.observe(p)
    return () => s.disconnect()
  }

  const chyba = $derived(nastroj === 'kladivko' ? t.radaSkala : t.radaPiesok)
  function skontroluj() {
    percent = Math.min(100, Math.round((odkryte(jama) / HOTOVO) * 100))
    if (nastroj === 'kladivko' && !jama.platne.some((p) => p.zdravie > 0)) {
      nastroj = 'stetec'
      rada = ''
    }
    if (percent >= 100 && !najdene) void koniec()
  }
  async function koniec() {
    najdene = true
    rada = ''
    kresba?.dokonci()
    novy = zbierka.objav('vykopavky', id)
    await pockaj(520)
    zahrajSilno('hviezda', [20, 40, 30])
    vybuchZ(platno, { pocet: 26, sila: 300 })
    await pockaj(700)
    karta = true
  }

  function buchni(b: B) {
    const u = udri(jama, b)
    if (u.druh === 'jemne') {
      rada = t.jemne
      zahraj('zle')
      return
    }
    rada = ''
    kresba?.uder(b, u.platna, u.odpadli)
    buchnutie(u.odpadli.length > 0)
    zavibruj(u.odpadli.length > 0 ? 22 : 10)
    skontroluj()
  }
  function zamet(a: B, b: B) {
    const prec = omet(jama, a, b)
    if (prec > 0.02) {
      kresba?.zamet(a, b, 0.12, prec)
      suchot(prec)
      rada = ''
      skontroluj()
    } else if (podSkalou(jama, b)) rada = t.tvrde
  }

  let predtym: B | undefined
  const bod = (e: PointerEvent): B => {
    const r = platno!.getBoundingClientRect()
    return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]
  }
  function ukazNastroj(b: B) {
    if (sprite) sprite.style.transform = `translate(${b[0] * (velkost - 18)}px, ${b[1] * (velkost - 18)}px)`
  }
  const mavni = () => animuj(sprite?.firstElementChild, [{ transform: 'rotate(34deg)' }, { transform: 'rotate(-9deg)', offset: 0.55 }, { transform: 'rotate(0)' }], { duration: 190 })
  function dole(e: PointerEvent) {
    if (e.button !== 0 || najdene) return
    platno!.setPointerCapture(e.pointerId)
    const b = bod(e)
    ukazNastroj(b)
    if (nastroj === 'kladivko') {
      void mavni()
      buchni(b)
    } else {
      predtym = b
      zamet([b[0] - 0.01, b[1]], b)
    }
  }
  function pohyb(e: PointerEvent) {
    const b = bod(e)
    ukazNastroj(b)
    if (!predtym || najdene) return
    if (Math.hypot(b[0] - predtym[0], b[1] - predtym[1]) < 0.012) return
    zamet(predtym, b)
    predtym = b
  }
  const hore = () => (predtym = undefined)

  /** Tlačidlo pre klávesnicu: jeden úder alebo jeden ťah tam, kde ho najviac treba. */
  function kusok() {
    if (najdene) return
    const k = poKusku(jama)
    nastroj = k.druh
    ukazNastroj(k.kam)
    rada = ''
    if (k.druh === 'kladivko') {
      void mavni()
      if (k.uder.druh !== 'jemne') {
        kresba?.uder(k.kam, k.uder.platna, k.uder.odpadli)
        buchnutie(k.uder.odpadli.length > 0)
      }
    } else {
      for (let i = 0; i < 3; i++) kresba?.zamet(i % 2 ? k.kam : k.od, i % 2 ? k.od : k.kam, 0.26, 4)
      suchot(2)
    }
    skontroluj()
  }
  const zameraj = (b: HTMLElement) => void tick().then(() => b.focus({ preventScroll: true }))
</script>

<div class="kopanie" class:s-kartou={karta}>
  <div class="harok stav">
    <span class="draha" role="progressbar" aria-valuenow={percent} aria-valuemin="0" aria-valuemax="100" aria-label={t.odkryte(percent)}><i style:width="{percent}%"></i></span>
    <p role="status">{najdene ? text.nazov : rada || chyba}</p>
  </div>
  <p class="len-citacka">{t.jama}</p>
  <div class="pole" bind:this={pole}>
    <canvas class="zem" {@attach zem} aria-hidden="true"></canvas>
    <div class="jama" style:width="{velkost}px" style:height="{velkost}px" style:--f0={o.f[0]} style:--f1={o.f[1]} style:--f2={o.f[2]} class:najdene>
      <div class="dno">
        <span class="lesk" aria-hidden="true"></span>
        <div class="nalez"><Obraz {id} /></div>
        <canvas bind:this={platno} aria-hidden="true" onpointerdown={dole} onpointermove={pohyb} onpointerup={hore} onpointercancel={hore}></canvas>
      </div>
      <svg class="snura" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="M1.500 1.500H98.500V98.500H1.500Z" /></svg>
      {#each [[0, 0], [1, 0], [0, 1], [1, 1]] as const as [x, y] (`${x}${y}`)}<span class="kolik" style:left="{x * 100}%" style:top="{y * 100}%" aria-hidden="true"></span>{/each}
      <span class="naradie {nastroj}" class:skry={najdene} bind:this={sprite} aria-hidden="true"><span><Nastroj druh={nastroj} /></span></span>
    </div>
  </div>

  {#if !karta}
    <div class="nastroje">
      {#each ['kladivko', 'stetec'] as const as d (d)}
        <button type="button" class:vybrany={nastroj === d} aria-pressed={nastroj === d} disabled={najdene} onclick={() => ((nastroj = d), (rada = ''), zahraj('vyber'))}><span class="znak"><Nastroj druh={d} /></span>{t[d]}</button>
      {/each}
      <button type="button" disabled={najdene} onclick={kusok}><span class="znak"><Nastroj druh="lopatka" /></span>{t.kusok}</button>
    </div>
  {:else}
    <section class="harok vysledok" aria-live="polite">
      {#if novy}<span class="novy">{htxt().objavy.novy}</span>{/if}
      <h2>{text.nazov}</h2>
      <p>{text.fakt}</p>
      <div class="tlacidla">
        {#if n.kostra}<button type="button" class="tl" onclick={hotovo}>{t.spatVrstvy}</button><button type="button" class="tl hlavne" {@attach zameraj} onclick={() => poskladat(n.kostra!)}>{t.poskladat}</button>
        {:else}<button type="button" class="tl hlavne" {@attach zameraj} onclick={hotovo}>{t.spatVrstvy}</button>{/if}
      </div>
    </section>
  {/if}
</div>

<style>
  .kopanie {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .stav {
    display: grid;
    flex: none;
    gap: 7px;
    padding: 10px 16px 11px;
    border-radius: 18px;
  }
  .stav p {
    margin: 0;
    min-height: 1.3em;
    font-weight: 600;
    line-height: 1.3;
    text-align: center;
  }
  .draha {
    height: 10px;
    overflow: hidden;
    border-radius: 99px;
    background: var(--papier-2);
    box-shadow: var(--vtlacene);
  }
  .draha i {
    display: block;
    height: 100%;
    border-radius: 99px;
    background: linear-gradient(oklch(84% calc(0.14 * var(--cs)) 85), oklch(70% calc(0.15 * var(--cs)) 65));
    transition: width calc(var(--pohyb) * 0.8);
  }
  .pole {
    position: relative;
    display: grid;
    flex: 1;
    place-items: center;
    min-height: 0;
    overflow: hidden;
    border-radius: 24px;
    box-shadow: var(--tien-2);
    filter: var(--cf);
  }
  .zem {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
  }
  .jama {
    position: relative;
    flex: none;
  }
  .dno {
    position: absolute;
    inset: 9px;
    overflow: hidden;
    border-radius: 16px;
    background: radial-gradient(80% 80% at 50% 50%, color-mix(in oklab, var(--f2) 82%, #000), color-mix(in oklab, var(--f2) 52%, #000));
    box-shadow:
      1px 2px 0 1px color-mix(in oklab, var(--f0) 70%, #fff),
      0 0 0 5px rgb(20 9 2 / 0.35);
  }
  .dno::after {
    position: absolute;
    inset: 0;
    border-radius: inherit;
    box-shadow: inset 9px 13px 22px rgb(12 5 0 / 0.55);
    content: '';
    pointer-events: none;
  }
  .lesk {
    position: absolute;
    inset: 0;
    background: radial-gradient(46% 46% at 50% 48%, rgb(255 226 150 / 0.75), transparent);
    opacity: 0;
    transition: opacity calc(var(--pohyb) * 2.9);
  }
  .najdene .lesk {
    opacity: 1;
  }
  .nalez {
    position: absolute;
    inset: 4%;
    will-change: transform;
    filter: drop-shadow(3px 6px 5px rgb(0 0 0 / 0.6));
    transition: transform calc(var(--pohyb) * 2.9) cubic-bezier(0.3, 1.5, 0.5, 1);
  }
  .najdene .nalez {
    transform: scale(1.04);
  }
  .dno canvas {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    cursor: none;
    touch-action: none;
  }
  .snura {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    overflow: visible;
    filter: drop-shadow(1px 3px 1px rgb(0 0 0 / 0.45));
    pointer-events: none;
  }
  .snura path {
    fill: none;
    stroke: #fff3d6;
    stroke-width: 2;
    vector-effect: non-scaling-stroke;
  }
  .kolik {
    position: absolute;
    width: 14px;
    height: 14px;
    margin: -7px;
    border-radius: 50%;
    background: radial-gradient(circle at 35% 30%, #f2c28a, #a8683a 60%, #6a3c1c);
    box-shadow: 2px 4px 4px rgb(0 0 0 / 0.5);
  }
  .naradie {
    position: absolute;
    top: 9px;
    left: 9px;
    width: 0;
    height: 0;
    transform: translate(120px, 150px);
    pointer-events: none;
  }
  /* Pracovný koniec nástroja je pod prstom: štetec má rúčku vpravo hore, kladivko vpravo dole. */
  .naradie > span {
    --v: 96px;
    position: absolute;
    top: calc(var(--v) * -0.8);
    left: calc(var(--v) * -0.22);
    width: var(--v);
    height: var(--v);
    filter: drop-shadow(3px 7px 5px rgb(0 0 0 / 0.45));
  }
  .kladivko > span {
    top: calc(var(--v) * -0.44);
    left: calc(var(--v) * -0.08);
    transform-origin: 88% 90%;
  }
  /* Obrázok má 240 bodov; na jemnom displeji je menší, aby ostal ostrý. */
  @media (min-resolution: 2.5dppx) {
    .naradie > span {
      --v: 84px;
    }
  }
  .skry {
    opacity: 0;
    transition: opacity calc(var(--pohyb) * 1.2);
  }
  .nastroje {
    display: flex;
    flex: none;
    gap: 8px;
    justify-content: center;
  }
  .nastroje button {
    display: flex;
    flex: 1 1 0;
    flex-direction: column;
    gap: 1px;
    align-items: center;
    min-width: 0;
    max-width: 190px;
    min-height: 74px;
    padding: 5px 4px 7px;
    border: 0;
    border-radius: 18px;
    background: var(--lesk), var(--papier);
    box-shadow: var(--hrana), var(--tien-2);
    color: var(--text);
    font-size: min(0.875rem, 3.9vw);
    font-weight: 620;
    line-height: 1.15;
    cursor: pointer;
  }
  .nastroje button:active {
    transform: translateY(1px);
  }
  .nastroje .vybrany {
    background: var(--lesk-pera), var(--pero);
    color: var(--na-pere);
  }
  .znak {
    display: grid;
    place-items: center;
    width: 44px;
    height: 44px;
    filter: var(--cf);
  }
  .vysledok {
    display: grid;
    flex: none;
    gap: 6px;
    width: min(100%, 620px);
    margin-inline: auto;
    padding: 14px 16px;
    border-radius: 22px;
    animation: vyjdi var(--pohyb) var(--krivka);
  }
  .novy {
    justify-self: start;
    padding: 3px 10px 4px;
    border-radius: 99px;
    background: oklch(86% calc(0.13 * var(--cs)) 88);
    color: #3a2608;
    font-size: 0.8125rem;
    font-weight: 680;
  }
  .vysledok h2 {
    margin: 0;
    font-size: var(--p-4);
    line-height: 1.15;
  }
  .vysledok p {
    margin: 0;
    line-height: 1.4;
  }
  .tlacidla {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin-top: 4px;
  }
  .tlacidla .tl {
    flex: 1 1 140px;
  }
  @keyframes vyjdi {
    from {
      opacity: 0;
      transform: translateY(24px);
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .vysledok {
      animation-name: none;
    }
    .nalez,
    .lesk {
      transition-property: none;
    }
  }
  /* Naležato: jama vľavo, nástroje vpravo. */
  @media (max-height: 560px) and (min-width: 600px) {
    .kopanie {
      display: grid;
      grid-template: 'pole stav' auto 'pole nastroje' 1fr / 1fr minmax(210px, 32%);
    }
    .pole {
      grid-area: pole;
    }
    .stav {
      grid-area: stav;
    }
    .nastroje {
      grid-area: nastroje;
      flex-direction: column;
      justify-content: start;
    }
    .nastroje button {
      flex: 0 1 auto;
      flex-direction: row;
      justify-content: center;
      max-width: none;
      min-height: 46px;
    }
    /* Karta hovorí názov tiež, preto dostane aj miesto po ňom a zmestí sa s tlačidlami. */
    .s-kartou {
      grid-template: 'pole vysledok' minmax(0, 1fr) / 1fr minmax(260px, 42%);
    }
    .s-kartou .stav {
      display: none;
    }
    .vysledok {
      grid-area: vysledok;
      gap: 4px;
      align-self: start;
      max-height: 100%;
      padding: 10px 14px;
      overflow-y: auto;
    }
  }
</style>
