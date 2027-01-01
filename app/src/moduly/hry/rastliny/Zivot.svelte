<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Ako žije slnečnica: slnko sa ťahá po oblohe, zem sa polieva, oxid uhličitý sa pridáva páčkou a rastlina hneď odpovie. -->
<script lang="ts">
  import { onDestroy } from 'svelte'
  import { konfety, vybuch } from '../iskry'
  import { malyPohyb } from '../pohyb'
  import { rozrobene } from '../objavy/rozrobene'
  import { zbierka } from '../objavy/zbierka.svelte'
  import { htxt } from '../texty.svelte'
  import { pripravZvuky, zahraj, zahrajSilno } from '../zvuky.svelte'
  import type { ObsahRastlin } from './data'
  import { Kvetina } from './slnecnica'
  import { type Faza, FAZY, fotosynteza, krok, NOVA, opel, polej, type Rastlina, svetlo } from './zivot'

  let { obsah }: { obsah: ObsahRastlin } = $props()
  const t = $derived(htxt().rastliny)
  interface Zahon {
    readonly r: Rastlina
    readonly slnko: number
    readonly vzduch: number
    readonly fakt: Faza | undefined
  }
  const minule = rozrobene.vezmi<Zahon>('slnecnica')
  let r = $state.raw<Rastlina>(minule?.r ?? NOVA)
  let slnko = $state(minule?.slnko ?? -0.12)
  let vzduch = $state(minule?.vzduch ?? 0.3)
  /** Fáza, ktorá sa práve skončila: rastlina počká, kým si človek prečíta prečo. */
  let fakt = $state<Faza | undefined>(minule?.fakt)
  let koniec = $state(false)
  const vykon = $derived(fotosynteza(r, { slnko, vzduch }))
  const kvetina = new Kvetina()
  if (minule) kvetina.skoc(minule.r)
  onDestroy(() => rozrobene.nechaj('slnecnica', koniec || r === NOVA ? undefined : ({ r, slnko, vzduch, fakt } satisfies Zahon)))
  let platno = $state<HTMLCanvasElement>()
  let plocha = $state<HTMLElement>()
  let bezi = 0
  let naposledy = 0
  let dotyk = performance.now()

  const stav = $derived(r.faza === 'semienko' ? '' : r.pevnost < 0.6 ? t.smadna : svetlo(slnko) < 0.06 ? t.nocou : t.brzdi[vykon.brzda])

  function pripoj(p: HTMLCanvasElement) {
    platno = p
    const m = new ResizeObserver(() => {
      const d = Math.min(3, devicePixelRatio || 1)
      p.width = Math.round(p.clientWidth * d)
      p.height = Math.round(p.clientHeight * d)
      kresli()
      ozyv()
    })
    m.observe(p)
    const zobud = () => document.hidden || ozyv()
    document.addEventListener('visibilitychange', zobud)
    return () => {
      m.disconnect()
      document.removeEventListener('visibilitychange', zobud)
      cancelAnimationFrame(bezi)
      bezi = -1
    }
  }
  const kresli = () => {
    const p = platno
    if (p?.clientWidth) kvetina.kresli(p.getContext('2d')!, p.clientWidth, p.clientHeight, p.width / p.clientWidth, r, { slnko, vzduch }, r.faza === 'kvet')
  }
  function ozyv() {
    dotyk = performance.now()
    if (bezi) return
    naposledy = 0
    bezi = requestAnimationFrame(snimka)
  }
  function snimka(ms: number) {
    if (bezi === -1) return
    bezi = 0
    if (document.hidden) return
    if (!naposledy || ms - naposledy > 30) {
      const dt = naposledy ? Math.min(0.06, (ms - naposledy) / 1000) : 0.016
      naposledy = ms
      if (!fakt && !koniec) pohni(dt)
      kvetina.hyb(malyPohyb() ? 1 : dt, r, { slnko, vzduch })
      kresli()
    }
    // Minútu bez dotyku sa nič nedeje, rastlina počká.
    if (performance.now() - dotyk < 60_000) bezi = requestAnimationFrame(snimka)
  }
  function pohni(dt: number) {
    const pred = r
    r = krok(r, { slnko, vzduch }, dt)
    if (r.faza !== pred.faza) dokoncene(pred.faza)
    else if (r.faza === 'plod' && r.rast >= 1 && pred.rast < 1) dokoncene('plod')
  }
  function dokoncene(f: Faza) {
    fakt = f
    zahraj('rast')
  }
  function dalej() {
    zahraj('vyber')
    if (fakt === 'plod') {
      koniec = true
      if (zbierka.objav('rastliny', 'zivot')) zahrajSilno('vyhra', [30, 50])
      else zahraj('hviezda')
      konfety()
    }
    fakt = undefined
    ozyv()
  }
  function voda() {
    pripravZvuky()
    r = polej(r)
    zahraj('voda')
    ozyv()
  }
  function odznova() {
    ;[r, slnko, vzduch, koniec, fakt] = [NOVA, -0.12, 0.3, false, undefined]
    kvetina.skoc(r)
    zahraj('otoc')
    ozyv()
  }

  // ── Slnko na plátne ──
  let tahaSlnko = false
  const naSlnko = (e: PointerEvent) => {
    const b = platno!.getBoundingClientRect()
    slnko = Math.max(-0.15, Math.min(1.15, ((e.clientX - b.left) / b.width - 0.1) / 0.8))
    ozyv()
  }
  // ── Včela ──
  let vcela = $state.raw<{ readonly x: number; readonly y: number } | undefined>()
  let leti = $state(false)
  let chytena: number | undefined
  const domov = () => ({ x: (plocha?.clientWidth ?? 300) * 0.84, y: (plocha?.clientHeight ?? 400) * 0.3 })
  const miesto = $derived(vcela ?? domov())
  function opeluj() {
    // Kto medzitým odišiel, pošle včelu znova, keď sa vráti.
    if (!plocha) return
    const [x, y] = kvetina.hlava
    const b = plocha.getBoundingClientRect()
    r = opel(r)
    vybuch(b.left + x, b.top + y, { farby: ['#ffd23a', '#ffe98a', '#f5a80f'], pocet: 24 })
    zahrajSilno('hviezda')
    dokoncene('kvet')
    vcela = undefined
    leti = false
    ozyv()
  }
  function pustena(e: PointerEvent) {
    if (chytena !== e.pointerId) return
    chytena = undefined
    const [x, y] = kvetina.hlava
    if (vcela && Math.hypot(vcela.x - x, vcela.y - y) < 76) opeluj()
    else vcela = undefined
  }
  /** Ťuknutie alebo Enter pošle včelu na kvet samu. */
  function posli() {
    if (leti || r.faza !== 'kvet') return
    leti = true
    const [x, y] = kvetina.hlava
    vcela = { x, y }
    setTimeout(opeluj, malyPohyb() ? 0 : 700)
  }
  let tahana = false
</script>

<div class="zivot">
  <section class="harok uloha">
    <p class="kroky" aria-label="{FAZY.indexOf(r.faza) + 1} / {FAZY.length}">{#each FAZY as f, i (f)}{@const teraz = FAZY.indexOf(r.faza)}<i class:hotova={i < teraz || koniec}><span style:width="{i === teraz ? r.rast * 100 : i < teraz || koniec ? 100 : 0}%"></span></i>{/each}</p>
    <div role="status">
      {#if koniec}<p>{t.hotovoRast}</p>
      {:else if fakt}<p>{obsah.zivot[fakt].fakt}</p>
      {:else}<p><b>{t.fazy[r.faza]}.</b> {obsah.zivot[r.faza].uloha}</p>{/if}
    </div>
    {#if fakt}<button type="button" class="tl hlavne" {@attach (b: HTMLElement) => b.focus({ preventScroll: true })} onclick={dalej}>{t.dalej}</button>
    {:else if koniec}<button type="button" class="tl hlavne siroke" onclick={odznova}>{t.odznova}</button>{/if}
  </section>

  <div class="obraz" bind:this={plocha}>
    <canvas {@attach pripoj} aria-hidden="true" onpointerdown={(e) => ((e.currentTarget as HTMLElement).setPointerCapture(e.pointerId), (tahaSlnko = true), naSlnko(e))} onpointermove={(e) => tahaSlnko && naSlnko(e)} onpointerup={() => (tahaSlnko = false)} onpointercancel={() => (tahaSlnko = false)}></canvas>
    {#if r.faza === 'kvet' && !fakt}
      <button type="button" class="vcela" class:leti aria-label={t.vcela} style:left="{miesto.x}px" style:top="{miesto.y}px"
        onpointerdown={(e) => ((e.currentTarget as HTMLElement).setPointerCapture(e.pointerId), (chytena = e.pointerId), (tahana = false), (vcela = domov()))}
        onpointermove={(e) => {
          if (chytena !== e.pointerId) return
          const b = plocha!.getBoundingClientRect()
          tahana = true
          vcela = { x: e.clientX - b.left, y: e.clientY - b.top - (e.pointerType === 'mouse' ? 0 : 20) }
          ozyv()
        }}
        onpointerup={pustena} onpointercancel={() => ((chytena = undefined), (vcela = undefined))} onclick={() => tahana || posli()}>
        <svg viewBox="0 0 64 56" aria-hidden="true"><g class="kridla" fill="#eaf6ff" stroke="#9fb9cc" stroke-width="1"><ellipse cx="27" cy="15" rx="9" ry="14" transform="rotate(-24 27 15)" /><ellipse cx="39" cy="14" rx="8" ry="13" transform="rotate(14 39 14)" /></g><ellipse cx="31" cy="34" rx="20" ry="13.500" fill="#f6b52c" stroke="#7a4a08" stroke-width="1.400" /><path d="M24 21.500c-4 8-4 17 0 25M34 21c-3.500 8-3.500 18 0 26.500M43 24c-2.500 6-2.500 14 0 20" stroke="#3a2412" stroke-width="5" fill="none" /><circle cx="53" cy="33" r="9" fill="#4a2f18" /><circle cx="56" cy="31" r="2.200" fill="#fff" /><path d="M56 25c1-5 4-7 7-7M52 24c0-5 2-8 5-9" stroke="#3a2412" stroke-width="1.800" fill="none" stroke-linecap="round" />{#each [[20, 45], [26, 48], [33, 48.500], [40, 47], [16, 40], [30, 44]] as const as [a, b] (a)}<circle cx={a} cy={b} r="3" fill="#ffe15a" stroke="#c98a0b" stroke-width="0.700" />{/each}</svg>
      </button>
    {/if}
  </div>

  <section class="harok ovladanie">
    <p class="stav" role="status">{stav || ' '}</p>
    <div class="merania">
      <div class="meradlo" style:--f="#2f9be8"><span>{t.voda}</span><i><b style:width="{r.voda * 100}%"></b></i></div>
      <div class="meradlo" style:--f="#f0b41c"><span>{t.cukor}</span><i><b style:width="{(r.faza === 'semienko' ? 0 : r.cukor) * 100}%"></b></i></div>
    </div>
    <div class="paky">
      <label><span>{t.svetlo}</span><input type="range" min="-0.15" max="1.15" step="0.01" bind:value={slnko} aria-label={t.slnko} aria-valuetext={svetlo(slnko) < 0.06 ? t.noc : `${Math.round(svetlo(slnko) * 100)} %`} oninput={ozyv} class="slnko" /></label>
      <label><span>{t.vzduch}</span><input type="range" min="0.05" max="1" step="0.01" bind:value={vzduch} oninput={ozyv} class="co2" /></label>
      <button type="button" class="tl" onclick={voda}><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M12 2.500C16 8 19 11.500 19 15.200a7 7 0 0 1-14 0C5 11.500 8 8 12 2.500Z" fill="#2f9be8" stroke="#14639f" stroke-width="1" /><path d="M8.500 15c0 2 1 3.300 2.600 4" stroke="#d9f1ff" stroke-width="1.700" fill="none" stroke-linecap="round" /></svg>{t.polej}</button>
    </div>
  </section>
</div>

<style>
  .zivot {
    display: flex;
    flex-direction: column;
    gap: 8px;
    min-height: 0;
    overflow-y: auto;
  }
  .uloha {
    display: grid;
    flex: none;
    grid-template-columns: 1fr auto;
    gap: 8px 12px;
    align-content: start;
    align-items: center;
    min-height: 118px;
    width: min(100%, 640px);
    margin: 0 auto;
    padding: 10px 14px 12px;
    border-radius: 20px;
  }
  .uloha p {
    margin: 0;
    line-height: 1.35;
  }
  .uloha .siroke {
    grid-column: 1 / -1;
  }
  .kroky {
    display: flex;
    grid-column: 1 / -1;
    gap: 5px;
  }
  .kroky i {
    flex: 1;
    height: 8px;
    overflow: hidden;
    border-radius: 99px;
    background: color-mix(in oklab, var(--text) 16%, var(--papier));
    box-shadow: inset 0 1px 2px rgb(0 0 0 / 0.2);
  }
  .kroky span {
    display: block;
    height: 100%;
    border-radius: 99px;
    background: linear-gradient(90deg, #7cc04a, #3f9a3c);
  }
  .obraz {
    position: relative;
    flex: 1;
    min-height: 190px;
    overflow: hidden;
    border-radius: 24px;
    box-shadow: var(--hrana), var(--tien-2);
    filter: var(--cf);
  }
  canvas {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    touch-action: none;
    cursor: ew-resize;
  }
  .vcela {
    position: absolute;
    width: 74px;
    height: 66px;
    margin: -33px 0 0 -37px;
    padding: 0;
    border: 0;
    background: none;
    filter: drop-shadow(0 6px 5px rgb(30 20 0 / 0.35));
    touch-action: none;
    cursor: grab;
  }
  .vcela svg {
    width: 100%;
    height: 100%;
    transform: scaleX(-1);
    animation: bzuc calc(var(--pohyb) * 8) ease-in-out infinite;
  }
  .leti {
    transition:
      left calc(var(--pohyb) * 2.7) ease-in-out,
      top calc(var(--pohyb) * 2.7) ease-in-out;
  }
  .kridla {
    transform-box: fill-box;
    transform-origin: 50% 100%;
    animation: kmit calc(var(--pohyb) * 0.4) linear infinite alternate;
  }
  @keyframes kmit {
    to {
      transform: scaleY(0.72);
    }
  }
  @keyframes bzuc {
    50% {
      translate: 0 -6px;
    }
  }
  .ovladanie {
    display: grid;
    flex: none;
    gap: 7px;
    width: min(100%, 760px);
    margin: 0 auto;
    padding: 9px 14px 12px;
    border-radius: 20px;
  }
  .stav {
    min-height: 1.3em;
    margin: 0;
    font-size: 0.9375rem;
    font-weight: 600;
    line-height: 1.3;
    text-align: center;
  }
  .merania,
  .paky {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 6px 14px;
    align-items: center;
  }
  .meradlo {
    display: grid;
    grid-template-columns: auto 1fr;
    gap: 8px;
    align-items: center;
    font-size: 0.875rem;
  }
  .meradlo i {
    height: 13px;
    overflow: hidden;
    border-radius: 99px;
    background: color-mix(in oklab, var(--text) 16%, var(--papier));
    box-shadow: inset 0 1px 3px rgb(0 0 0 / 0.25);
  }
  .meradlo b {
    display: block;
    height: 100%;
    border-radius: 99px;
    background: linear-gradient(rgb(255 255 255 / 0.4), transparent 60%), var(--f);
  }
  label {
    display: grid;
    gap: 0;
    min-width: 0;
    font-size: 0.875rem;
  }
  input {
    --draha: linear-gradient(90deg, #cfd6dd, #5d6875);
    --gombik: #6d7885;
    width: 100%;
    height: 44px;
    margin: 0;
    background: none;
    appearance: none;
    touch-action: pan-y;
    cursor: pointer;
  }
  .slnko {
    --draha: linear-gradient(90deg, #2a3c66, #f4a552 14%, #ffdf5a 50%, #f4a552 86%, #2a3c66);
    --gombik: #f2a10d;
  }
  input::-webkit-slider-runnable-track {
    height: 12px;
    border-radius: 99px;
    background: var(--draha);
    box-shadow: inset 0 1px 3px rgb(0 0 0 / 0.35);
  }
  input::-moz-range-track {
    height: 12px;
    border-radius: 99px;
    background: var(--draha);
    box-shadow: inset 0 1px 3px rgb(0 0 0 / 0.35);
  }
  input::-webkit-slider-thumb {
    width: 28px;
    height: 28px;
    margin-top: -8px;
    border: 3px solid #fff;
    border-radius: 50%;
    background: var(--gombik);
    box-shadow: 0 2px 6px rgb(0 0 0 / 0.45);
    appearance: none;
  }
  input::-moz-range-thumb {
    width: 22px;
    height: 22px;
    border: 3px solid #fff;
    border-radius: 50%;
    background: var(--gombik);
    box-shadow: 0 2px 6px rgb(0 0 0 / 0.45);
  }
  .paky .tl {
    display: flex;
    grid-column: 1 / -1;
    gap: 8px;
    align-items: center;
    justify-content: center;
  }
  @media (max-height: 660px) {
    .uloha {
      min-height: 0;
      padding-block: 8px;
      font-size: 0.9375rem;
    }
  }
  @media (min-width: 620px) {
    .uloha {
      min-height: 92px;
    }
    .paky {
      grid-template-columns: 1fr 1fr auto;
    }
    .paky .tl {
      grid-column: auto;
      padding-inline: 26px;
    }
  }
  @media (orientation: landscape) and (max-height: 520px) {
    .zivot {
      display: grid;
      grid-template-rows: max-content 1fr;
      grid-template-columns: 1fr minmax(260px, 42%);
    }
    .obraz {
      grid-row: 1 / -1;
      grid-column: 1;
    }
    .uloha,
    .ovladanie {
      grid-column: 2;
      align-self: start;
    }
    .uloha {
      min-height: 0;
      padding-block: 8px;
      font-size: 0.9375rem;
    }
    .ovladanie {
      gap: 4px;
      max-height: 100%;
      overflow-y: auto;
    }
    .paky {
      grid-template-columns: 1fr 1fr auto;
      gap: 0 10px;
    }
    .paky .tl {
      grid-column: auto;
      padding-inline: 8px;
    }
    label {
      font-size: 0.775rem;
      line-height: 1.15;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .vcela svg,
    .kridla {
      animation-name: none;
    }
    .leti {
      transition-property: none;
    }
  }
</style>
