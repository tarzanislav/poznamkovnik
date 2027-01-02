<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Rieka času: dlhá krajina od Keltov po dnešok. Posúva sa prstom, kolieskom, šípkami aj posúvačom; kreslí ju krajina.ts. -->
<script lang="ts">
  import { onMount, untrack } from 'svelte'
  import { txt } from '../../../lib/vzhlad.svelte'
  import Ikona from '../../../prvky/Ikona.svelte'
  import IkonaHry from '../IkonaHry.svelte'
  import { konfety, vybuch } from '../iskry'
  import { zbierka } from '../objavy/zbierka.svelte'
  import { malyPohyb } from '../pohyb'
  import { htxt } from '../texty.svelte'
  import { zahraj, zahrajSilno } from '../zvuky.svelte'
  import { kresliRieku, mierkaSveta, ROZSTUP, zahodZasobu } from './krajina'
  import { kluc, OBJAVY, rokNaRieke, type Umiestnenie, type Zastavka, ZASTAVKY } from './logika'
  import { pripojPlatno } from './platno'
  import { vec } from './predmety'
  import type { ObsahHistorika } from './typy'

  let { obsah, poloha = $bindable(0) }: { obsah: ObsahHistorika; /** Kde človek naposledy bol. */ poloha?: number } = $props()
  const t = $derived(htxt().historik)

  let sirka = $state(360)
  let vyska = $state(500)
  const m = $derived(mierkaSveta(sirka, vyska))
  const DLZKA = (ZASTAVKY.length - 1) * ROZSTUP
  let pas = $state<HTMLElement>()
  let okno = $state<HTMLElement>()
  let p = $state(untrack(() => poloha))
  let posunul = $state(untrack(() => poloha > 0 || zbierka.objavene('historik').length > 0))
  const i = $derived(Math.round(p))
  const zastavka = $derived(ZASTAVKY[i]!)
  const text = $derived(obsah.zastavky[zastavka.id]!)
  const pri = $derived(Math.abs(p - i) < 0.24)
  const veciTu = $derived(zastavka.veci.filter((v) => v.id))

  let vybrane = $state.raw<{ readonly z: Zastavka; readonly v: Umiestnenie; readonly kedy: number; readonly nove: boolean; /** Na ktorej strane je vec; karta ide na druhú. */ readonly vpravo: boolean }>()
  const karta = $derived(vybrane && obsah.zastavky[vybrane.z.id]!.veci[vybrane.v.id!]!)

  let prekresli: (() => void) | undefined
  const pripoj = (platno: HTMLCanvasElement) => {
    const x = pripojPlatno(platno, (c, w, h, cas, ostrost) =>
      kresliRieku(c, w, h, { x: (pas?.scrollLeft ?? 0) / mierkaSveta(w, h), cas, pohyb: !malyPohyb(), objavene: (k) => zbierka.ma('historik', k), vybrane: vybrane && kluc(vybrane.z, vybrane.v), vybraneOd: vybrane ? (performance.now() - vybrane.kedy) / 1000 : 9, ostrost }), true)
    prekresli = x.znova
    return () => ((prekresli = undefined), x.zrus(), zahodZasobu())
  }
  $effect(() => {
    void [vybrane, zbierka.objavene('historik'), m]
    untrack(() => prekresli?.())
  })
  // Po otočení telefónu sa ostane pri tej istej zastávke.
  $effect(() => {
    void m
    untrack(() => pas && (pas.scrollLeft = p * ROZSTUP * m))
  })
  onMount(() => () => (cancelAnimationFrame(let_), (poloha = p)))

  function posun() {
    if (!pas) return
    p = Math.max(0, Math.min(ZASTAVKY.length - 1, pas.scrollLeft / (ROZSTUP * m)))
    if (p > 0.25) posunul = true
    if (vybrane && Math.abs(p - ZASTAVKY.indexOf(vybrane.z)) > 0.45) vybrane = undefined
    prekresli?.()
  }
  let let_ = 0
  function chod(kam: number) {
    if (!pas) return
    cancelAnimationFrame(let_)
    const ciel = Math.max(0, Math.min(ZASTAVKY.length - 1, kam)) * ROZSTUP * m
    const od = pas.scrollLeft
    const zaciatok = performance.now()
    const dlho = Math.min(1900, 700 + Math.abs(ciel - od) * 0.35)
    const krok = (teraz: number) => {
      const k = malyPohyb() ? 1 : Math.min(1, (teraz - zaciatok) / dlho)
      pas!.scrollLeft = od + (ciel - od) * (k * k * (3 - 2 * k))
      if (k < 1) let_ = requestAnimationFrame(krok)
    }
    let_ = requestAnimationFrame(krok)
  }
  function tukni(z: Zastavka, v: Umiestnenie, e: MouseEvent) {
    if (tahane > 6) return
    const k = kluc(z, v)
    const nove = zbierka.objav('historik', k)
    const b = (e.currentTarget as Element).getBoundingClientRect()
    const o = okno!.getBoundingClientRect()
    vybrane = { z, v, kedy: performance.now(), nove, vpravo: b.left + b.width / 2 > o.left + o.width / 2 }
    if (z.ticha || !nove) {
      zahraj('vyber')
      return
    }
    zahraj('bod', zastavka.veci.filter((x) => x.id && zbierka.ma('historik', kluc(z, x))).length)
    vybuch(b.left + b.width / 2, b.top + Math.min(b.height / 2, 60), { pocet: 18, sila: 200, tvar: 'hviezda', velkost: 5 })
    if (zbierka.objavene('historik').filter((x) => OBJAVY.includes(x)).length === OBJAVY.length) {
      zahrajSilno('vyhra')
      konfety()
    }
  }
  // Myšou sa krajina ťahá ako prstom; dotyk si rieši prehliadač sám.
  let mys: number | undefined
  let tahane = 0
  const dole = (e: PointerEvent) => {
    cancelAnimationFrame(let_)
    tahane = 0
    if (e.pointerType === 'mouse' && e.button === 0) mys = e.clientX
  }
  const pohyb = (e: PointerEvent) => {
    if (mys === undefined || !pas) return
    const d = e.clientX - mys
    tahane += Math.abs(d)
    mys = e.clientX
    pas.scrollLeft -= d
  }
  const hore = () => void (mys = undefined)
  function koliesko(e: WheelEvent) {
    if (!pas || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return
    e.preventDefault()
    cancelAnimationFrame(let_)
    pas.scrollLeft += e.deltaY * (e.deltaMode === 1 ? 30 : 1)
  }
  function klaves(e: KeyboardEvent) {
    if (e.key === 'Escape' && vybrane) vybrane = undefined
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault()
      chod(Math.round(p) + (e.key === 'ArrowRight' ? 1 : -1))
    }
  }
  const rok = (r: number) => (r < 0 ? t.predKr(-r) : String(r))
</script>

<svelte:window onpointermove={pohyb} onpointerup={hore} onpointercancel={hore} />

{#snippet kdeSom()}
  <b class="cisla">{pri ? text.kedy : rok(rokNaRieke(p))}</b>
  <span class="meno">{pri ? text.nazov : t.plynie}</span>
  <span class="body" class:skryte={!pri} role="img" aria-label={t.objavenych(veciTu.filter((v) => zbierka.ma('historik', kluc(zastavka, v))).length, veciTu.length)}>{#each veciTu as v (v)}<i class:ma={zbierka.ma('historik', kluc(zastavka, v))}></i>{/each}</span>
{/snippet}

<div class="rieka">
  <div class="okno" bind:this={okno} bind:clientWidth={sirka} bind:clientHeight={vyska}>
    <canvas {@attach pripoj} aria-hidden="true"></canvas>
    <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
    <div class="pas" role="group" aria-label={t.rieka} bind:this={pas} onscroll={posun} onpointerdown={dole} onwheel={koliesko} onkeydown={klaves}>
      <div class="svet" style:width="{DLZKA * m + sirka}px">
        {#each ZASTAVKY as z, j (z.id)}
          {#if Math.abs(j - p) < 1.6}
            {#each z.veci as v (v)}
              {#if v.id}
                {@const q = vec(v.vec)}
                {@const w = Math.max(48, q.w * 0.92 * (v.k ?? 1) * m)}
                {@const h = Math.max(48, (q.h + 14) * (v.k ?? 1) * m)}
                <button
                  type="button"
                  aria-label={obsah.zastavky[z.id]!.veci[v.id]!.nazov}
                  aria-pressed={vybrane?.v === v}
                  style:left="{(j * ROZSTUP + v.x) * m + sirka / 2 - w / 2}px"
                  style:top="{vyska + ((v.y ?? 0) - 110) * m - h + 4}px"
                  style:width="{w}px"
                  style:height="{h}px"
                  style:z-index={300 - Math.round((q.w * (v.k ?? 1)) / 2) + Math.round((v.y ?? 0) / 10)}
                  onclick={(e) => tukni(z, v, e)}
                  onfocus={(e) => e.currentTarget.matches(':focus-visible') && Math.abs(j - p) > 0.3 && chod(j)}
                ></button>
              {/if}
            {/each}
          {/if}
        {/each}
      </div>
    </div>
    <div class="hore">
    <div class="harok stitok" aria-live="polite">{@render kdeSom()}</div>
    {#if vybrane && karta}
      {#key vybrane.v}
        <section class="harok karta" class:nalavo={vybrane.vpravo} role="status">
          <h2>{karta.nazov}{#if vybrane.nove && !vybrane.z.ticha}<small>{t.nove}</small>{/if}</h2>
          <p>{karta.text}</p>
          <button type="button" class="tl-ikona" aria-label={txt().spolocne.zavriet} onclick={() => (vybrane = undefined)}><Ikona meno="zavriet" /></button>
        </section>
      {/key}
    {:else if !posunul}
      <p class="harok rada">{t.posuvaj}<svg viewBox="0 0 44 14" aria-hidden="true"><path d="M2 7H40M34 2l6 5-6 5" /></svg></p>
    {/if}
    </div>
  </div>
  <div class="harok ovladanie">
    <button type="button" class="tl-ikona" aria-label={t.skor} disabled={i === 0} onclick={() => chod(i - 1)}><IkonaHry meno="vlavo" /></button>
    <div class="maly" aria-hidden="true">{@render kdeSom()}</div>
    <input type="range" min="0" max={ZASTAVKY.length - 1} step="0.01" value={p} aria-label={t.casovaOs} aria-valuetext="{text.kedy}, {text.nazov}" oninput={(e) => pas && (cancelAnimationFrame(let_), (pas.scrollLeft = Number(e.currentTarget.value) * ROZSTUP * m))} onchange={() => chod(Math.round(p))} onkeydown={(e) => e.key.startsWith('Arrow') && (e.preventDefault(), chod(Math.round(p) + (e.key === 'ArrowRight' || e.key === 'ArrowUp' ? 1 : -1)))} />
    <button type="button" class="tl-ikona" aria-label={t.neskor} disabled={i === ZASTAVKY.length - 1} onclick={() => chod(i + 1)}><IkonaHry meno="vpravo" /></button>
  </div>
</div>

<style>
  .rieka {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .okno {
    position: relative;
    flex: 1;
    min-height: 200px;
    border-radius: 24px;
    background: #9cc8dc;
    box-shadow: var(--tien-2);
    overflow: hidden;
  }
  canvas {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    filter: var(--cf);
  }
  .pas {
    position: absolute;
    inset: 0;
    overflow: auto hidden;
    scrollbar-width: none;
    cursor: grab;
    touch-action: pan-x;
  }
  .pas:active {
    cursor: grabbing;
  }
  .pas::-webkit-scrollbar {
    display: none;
  }
  .svet {
    position: relative;
    height: 100%;
    overflow: clip;
  }
  .svet button {
    position: absolute;
    border: 0;
    border-radius: 18px;
    background: none;
    cursor: pointer;
  }
  .svet button:focus-visible {
    outline: 3px solid #fff;
    outline-offset: -2px;
    box-shadow: 0 0 0 3px #1c2450;
  }
  .stitok,
  .maly {
    display: grid;
    grid-template-columns: auto auto;
    gap: 0 12px;
    align-items: center;
  }
  .maly {
    display: none;
  }
  .hore {
    position: absolute;
    top: 10px;
    right: 10px;
    left: 10px;
    z-index: 2;
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 8px;
    justify-items: center;
    pointer-events: none;
  }
  .stitok {
    max-width: 100%;
    padding: 7px 16px 8px;
    border-radius: 18px;
  }
  b {
    font-size: min(1.1875rem, 5.4vw);
    font-weight: 760;
    line-height: 1.15;
    white-space: nowrap;
  }
  .meno {
    grid-row: 2;
    grid-column: 1 / -1;
    color: var(--text-2);
    font-size: 0.9375rem;
    font-weight: 580;
    line-height: 1.2;
    text-wrap: balance;
  }
  .body {
    display: flex;
    gap: 4px;
    justify-self: end;
  }
  .skryte {
    visibility: hidden;
  }
  .body i {
    width: 12px;
    height: 12px;
    border: 2px solid var(--text-3);
    border-radius: 50%;
  }
  .body .ma {
    border-color: #c98a0b;
    background: radial-gradient(circle at 35% 30%, #fff3b4, #ffc93d 60%);
  }
  .karta {
    position: relative;
    display: grid;
    gap: 4px;
    width: min(100%, 440px);
    pointer-events: auto;
    padding: 12px 50px 14px 16px;
    border-radius: 20px;
    line-height: 1.38;
  }
  @media (prefers-reduced-motion: no-preference) {
    .karta {
      animation: prilet var(--pohyb) cubic-bezier(0.2, 0.9, 0.3, 1.2);
    }
    .rada svg {
      animation: ukaz calc(var(--pohyb) * 6) ease-in-out infinite;
    }
  }
  @keyframes prilet {
    from {
      opacity: 0;
      translate: 0 14px;
      scale: 0.96;
    }
  }
  @keyframes ukaz {
    50% {
      translate: 8px 0;
    }
  }
  .karta h2 {
    display: flex;
    flex-wrap: wrap;
    gap: 2px 10px;
    align-items: center;
    margin: 0;
    font-size: 1.125rem;
    line-height: 1.2;
  }
  small {
    padding: 2px 9px;
    border-radius: 99px;
    background: #ffd75e;
    color: #4a3408;
    font-size: 0.75rem;
    font-weight: 720;
  }
  .karta p {
    margin: 0;
    text-wrap: pretty;
  }
  .karta button {
    position: absolute;
    top: 4px;
    right: 4px;
  }
  .rada {
    display: flex;
    gap: 12px;
    align-items: center;
    max-width: 100%;
    margin: 0;
    padding: 9px 16px;
    border-radius: 16px;
    font-weight: 600;
    line-height: 1.25;
  }
  .rada svg {
    flex: none;
    width: 44px;
    fill: none;
    stroke: var(--pero);
    stroke-width: 2.4;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  .ovladanie {
    display: flex;
    flex: none;
    gap: 4px;
    align-items: center;
    padding: 4px;
    border-radius: 18px;
  }
  input {
    flex: 1;
    min-width: 0;
    min-height: 44px;
    accent-color: var(--pero);
  }
  /* Na šírku je karta na opačnej strane, než vec, na ktorú človek ťukol. */
  @media (min-width: 700px) {
    .karta {
      position: absolute;
      top: 2px;
      right: 2px;
      width: min(40%, 400px);
    }
    .nalavo {
      right: auto;
      left: 2px;
    }
  }
  @media (max-height: 480px) {
    .rieka {
      gap: 6px;
    }
    .stitok {
      display: none;
    }
    .maly {
      display: grid;
      flex: none;
      width: min(290px, 42vw);
      padding: 0 16px 0 4px;
    }
    .maly b {
      font-size: min(1.0625rem, 2.5vw);
    }
    .hore {
      top: 8px;
    }
    .karta {
      font-size: 0.9375rem;
      line-height: 1.3;
    }
  }
</style>
