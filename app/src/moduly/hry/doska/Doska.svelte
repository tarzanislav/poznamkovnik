<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Drevená šachovnica 8 × 8 pre šach a dámu: kresba, značky políčok, figúrky s plynulým pohybom, ťuknutie, ťahanie aj
     klávesnica. Pravidlá nepozná; hra jej povie, čo kde stojí, a dostane späť len čísla políčok (0 vľavo hore). -->
<script lang="ts" module>
  export interface NaDoske {
    readonly id: number
    readonly pole: number
    /** Zobratá sa zmenší a zmizne. */
    readonly prec?: boolean
  }
  export type Znacka = 'ciel' | 'branie' | 'vybrane' | 'odkial' | 'kam' | 'sach' | 'rada' | 'musi'
</script>

<script lang="ts" generics="F extends NaDoske">
  import type { Snippet } from 'svelte'
  import { drazka, drevo, JAVOR, lak, MORENE, ORECH, platno, ram } from './drevo'

  let {
    figury, figura, znacky, popis, tukni, smieTahat, pusti, chyt, otocena = false, posledna, nedotykat = false, suradnice = true, nazov,
  }: {
    figury: readonly F[]
    figura: Snippet<[F]>
    znacky: Readonly<Record<number, readonly Znacka[]>>
    popis: (pole: number) => string
    tukni: (pole: number) => void
    smieTahat: (pole: number) => boolean
    /** Figúrka sa pustila; `true` = ťah platí a ostáva tam. */
    pusti: (z: number, na: number) => boolean
    /** Figúrka sa začala ťahať: hra ukáže, kam môže. */
    chyt?: (z: number) => void
    otocena?: boolean
    /** Id figúrky, ktorá sa práve pohla; letí nad ostatnými. */
    posledna?: number | undefined
    nedotykat?: boolean
    suradnice?: boolean
    nazov: string
  } = $props()

  /** Hrúbka rámu v podiele strany. */
  const RAM = 0.042
  const vid = (p: number) => (otocena ? 63 - p : p)

  let mriezka: HTMLElement
  let zameriava = $state(60)
  let tahana = $state.raw<{ readonly id: number; readonly x: number; readonly y: number; readonly nad: number | undefined; readonly prst: boolean }>()
  let stlacene: { z: number; x: number; y: number; id: number | undefined; ukazovatel: number; prst: boolean } | undefined

  function kresli(k: CanvasRenderingContext2D, w: number, h: number) {
    const b = w * RAM
    const s = (w - 2 * b) / 8
    ram(k, w, h, b, ORECH)
    for (let i = 0; i < 64; i++) {
      const [x, y] = [b + (i % 8) * s, b + (i >> 3) * s]
      const svetle = ((i % 8) + (i >> 3)) % 2 === 0
      drevo(k, x, y, s + 0.5, s + 0.5, svetle ? JAVOR : MORENE, 900 + i * 7, false, Math.max(3, s * 0.085))
      // Vkladané drevo: tenká svetlá hrana hore a tmavá dole.
      k.fillStyle = 'rgba(255,255,255,0.22)'
      k.fillRect(x, y, s, 0.8)
      k.fillStyle = 'rgba(30,15,0,0.2)'
      k.fillRect(x, y + s - 0.8, s, 0.8)
      k.fillRect(x + s - 0.6, y, 0.6, s)
    }
    drazka(k, b, b, 8 * s, 8 * s, b * 0.5)
    lak(k, w, h)
  }

  const poleZ = (e: PointerEvent): number | undefined => {
    const o = mriezka.getBoundingClientRect()
    const [s, r] = [Math.floor(((e.clientX - o.left) / o.width) * 8), Math.floor(((e.clientY - o.top) / o.height) * 8)]
    return s < 0 || r < 0 || s > 7 || r > 7 ? undefined : vid(r * 8 + s)
  }
  function dole(e: PointerEvent) {
    if (nedotykat || stlacene || e.button > 0) return
    const z = poleZ(e)
    if (z === undefined) return
    const id = smieTahat(z) ? figury.find((f) => f.pole === z && !f.prec)?.id : undefined
    stlacene = { z, x: e.clientX, y: e.clientY, id, ukazovatel: e.pointerId, prst: e.pointerType === 'touch' }
    mriezka.setPointerCapture(e.pointerId)
  }
  function pohyb(e: PointerEvent) {
    const s = stlacene
    if (!s || e.pointerId !== s.ukazovatel || s.id === undefined) return
    if (!tahana && Math.hypot(e.clientX - s.x, e.clientY - s.y) < 7) return
    if (!tahana) chyt?.(s.z)
    const o = mriezka.getBoundingClientRect()
    tahana = { id: s.id, x: ((e.clientX - o.left) / o.width) * 8 - 0.5, y: ((e.clientY - o.top) / o.height) * 8 - 0.5, nad: poleZ(e), prst: s.prst }
  }
  function hore(e: PointerEvent) {
    const s = stlacene
    if (!s || e.pointerId !== s.ukazovatel) return
    stlacene = undefined
    const na = poleZ(e)
    if (tahana) {
      tahana = undefined
      if (na !== undefined && na !== s.z) pusti(s.z, na)
    } else if (na === s.z) {
      zameriava = na
      tukni(na)
    }
  }
  function zrus() {
    stlacene = undefined
    tahana = undefined
  }

  function klaves(e: KeyboardEvent) {
    const krok = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]
    if (!krok) return
    e.preventDefault()
    const v = vid(zameriava)
    const [s, r] = [(v % 8) + krok[0]!, (v >> 3) + krok[1]!]
    if (s < 0 || r < 0 || s > 7 || r > 7) return
    zameriava = vid(r * 8 + s)
    mriezka.querySelector<HTMLElement>(`[data-pole="${zameriava}"]`)?.focus()
  }
</script>

<div class="doska" style:--ram={RAM}>
  <canvas {@attach platno(kresli)} aria-hidden="true"></canvas>
  {#if suradnice}
    <div class="suradnice cisla" aria-hidden="true">
      {#each { length: 8 } as _, i (i)}
        <span style:left="{(RAM + ((1 - 2 * RAM) * (i + 0.5)) / 8) * 100}%" style:bottom="0">{'abcdefgh'[otocena ? 7 - i : i]}</span>
        <span style:top="{(RAM + ((1 - 2 * RAM) * (i + 0.5)) / 8) * 100}%" style:left="0" class="cislo">{otocena ? i + 1 : 8 - i}</span>
      {/each}
    </div>
  {/if}
  <!-- Políčka sú tlačidlá, udalosti prsta patria celej mriežke, aby sa dalo aj ťahať. -->
  <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
  <div class="mriezka" bind:this={mriezka} role="group" aria-label={nazov} onpointerdown={dole} onpointermove={pohyb} onpointerup={hore} onpointercancel={zrus} onkeydown={klaves}>
    {#each { length: 64 } as _, v (v)}
      {@const p = vid(v)}
      {@const z = znacky[p] ?? []}
      <button
        type="button" class="polko {z.join(' ')}" class:nad={tahana?.nad === p && (z.includes('ciel') || z.includes('branie'))}
        data-pole={p} tabindex={p === zameriava ? 0 : -1} aria-label={popis(p)} aria-pressed={z.includes('vybrane') || undefined}
        onclick={(e) => e.detail === 0 && !nedotykat && tukni(p)} onfocus={() => (zameriava = p)}
      ></button>
    {/each}
    {#each figury as f (f.id)}
      {@const v = vid(f.pole)}
      {@const t = tahana?.id === f.id ? tahana : undefined}
      <span
        class="figura" class:prec={f.prec} class:tahana={t} class:prst={t?.prst} class:leti={posledna === f.id}
        style:transform="translate({(t ? t.x : v % 8) * 100}%, {(t ? t.y : v >> 3) * 100}%)" style:z-index={t ? 60 : posledna === f.id ? 40 : 10 + (v >> 3)}
        aria-hidden="true"
      ><i></i><span class="telo">{@render figura(f)}</span></span>
    {/each}
  </div>
</div>

<style>
  .doska {
    position: relative;
    isolation: isolate;
    width: 100%;
    aspect-ratio: 1;
    border-radius: 2.2%;
    box-shadow: 0 1px 0 rgb(255 235 200 / 0.35) inset, 0 2px 3px rgb(30 15 5 / 0.35), 0 14px 26px -8px rgb(30 15 5 / 0.5);
    filter: var(--cf);
    container-type: inline-size;
  }
  canvas {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    border-radius: inherit;
  }
  :global([data-rezim='noc']) canvas {
    filter: brightness(0.8) saturate(0.92);
  }
  .suradnice span {
    position: absolute;
    display: grid;
    place-items: center;
    width: calc(var(--ram) * 100cqw);
    height: calc(var(--ram) * 100cqw);
    color: #f3dcb4;
    font-size: calc(var(--ram) * 66cqw);
    font-weight: 700;
    line-height: 1;
    text-shadow: 0 1px 1px rgb(20 8 0 / 0.8);
    transform: translateX(-50%);
  }
  .suradnice .cislo {
    transform: translateY(-50%);
  }
  .mriezka {
    position: absolute;
    inset: calc(var(--ram) * 100%);
    display: grid;
    grid-template: repeat(8, 1fr) / repeat(8, 1fr);
    cursor: pointer;
    touch-action: none;
  }
  .polko {
    position: relative;
    min-width: 0;
    min-height: 0;
    margin: 0;
    padding: 0;
    border: 0;
    border-radius: 0;
    background: none;
    cursor: inherit;
  }
  .polko::before,
  .polko::after {
    position: absolute;
    inset: 0;
    content: '';
    pointer-events: none;
  }
  .odkial::before {
    background: rgb(255 214 92 / 0.32);
  }
  .kam::before {
    background: rgb(255 208 70 / 0.5);
  }
  .musi::before {
    background: radial-gradient(circle, rgb(255 226 120 / 0.75) 30%, rgb(255 214 92 / 0.2) 72%);
  }
  .vybrane::before {
    background: rgb(255 226 110 / 0.62);
    box-shadow: inset 0 0 0 2.5px rgb(255 247 214 / 0.95);
  }
  .rada::before {
    background: rgb(92 178 255 / 0.5);
    box-shadow: inset 0 0 0 2.5px rgb(220 240 255 / 0.95);
    animation: ziar calc(var(--pohyb) * 3.8) ease-in-out infinite alternate;
  }
  .sach::before {
    background: radial-gradient(circle, rgb(236 40 34 / 0.95) 18%, rgb(230 50 40 / 0.6) 48%, transparent 76%);
    animation: ziar calc(var(--pohyb) * 2.9) ease-in-out infinite alternate;
  }
  /* Kam sa dá: guľôčka, pri braní krúžok okolo figúrky. */
  .ciel::after {
    margin: auto;
    width: 32%;
    height: 32%;
    border-radius: 50%;
    background: radial-gradient(circle at 36% 30%, rgb(255 252 232), rgb(255 219 104) 58%, rgb(222 160 40));
    box-shadow: 0 1px 3px rgb(30 15 0 / 0.5);
    animation: vyrast calc(var(--pohyb) * 0.83) var(--krivka) backwards;
  }
  .branie::after {
    inset: 5%;
    border: max(3px, 0.8cqw) solid rgb(240 78 56);
    border-radius: 50%;
    box-shadow: 0 0 0 1.5px rgb(255 240 220 / 0.85), inset 0 0 0 1.5px rgb(255 240 220 / 0.85);
    animation: vyrast calc(var(--pohyb) * 0.83) var(--krivka) backwards;
  }
  .nad::before {
    background: rgb(255 236 150 / 0.7);
  }
  @media (hover: hover) {
    .ciel:hover::after {
      transform: scale(1.25);
    }
  }
  .polko:focus-visible {
    z-index: 5;
    outline: 3px solid #1d63d8;
    outline-offset: -3px;
    box-shadow: inset 0 0 0 5px #fff;
  }
  .figura {
    position: absolute;
    top: 0;
    left: 0;
    width: 12.5%;
    height: 12.5%;
    pointer-events: none;
    transition: transform calc(var(--pohyb) * 1.2) cubic-bezier(0.3, 0.7, 0.25, 1);
  }
  .figura.tahana {
    transition-duration: 0s;
  }
  .telo {
    position: absolute;
    inset: 0;
    transition: transform calc(var(--pohyb) * 0.67) var(--krivka), opacity calc(var(--pohyb) * 0.75);
  }
  /* Tieň leží na doske, telo sa pri dvihnutí vzdiali. */
  i {
    position: absolute;
    left: 14%;
    bottom: 3%;
    width: 84%;
    height: 34%;
    border-radius: 50%;
    background: radial-gradient(closest-side, rgb(25 12 0 / 0.62), rgb(25 12 0 / 0.3) 55%, transparent);
    transition: transform calc(var(--pohyb) * 0.67) var(--krivka), opacity calc(var(--pohyb) * 0.75);
  }
  .leti .telo {
    animation: let calc(var(--pohyb) * 1.2) ease-in-out;
  }
  .leti i {
    animation: tien-letu calc(var(--pohyb) * 1.2) ease-in-out;
  }
  .tahana .telo {
    transform: translateY(-14%) scale(1.22);
  }
  /* Nad prstom, aby ju ruka nezakryla. */
  .tahana.prst .telo {
    transform: translateY(-62%) scale(1.45);
  }
  .tahana i {
    opacity: 0.65;
    transform: translate(12%, 24%) scale(1.15);
  }
  .prec {
    transition-duration: 0s;
  }
  .prec .telo {
    opacity: 0;
    transform: scale(0.5) rotate(12deg);
    transition-delay: 150ms;
  }
  .prec i {
    opacity: 0;
    transition-delay: 130ms;
  }
  @keyframes let {
    45% {
      transform: translateY(-13%) scale(1.13);
    }
  }
  @keyframes tien-letu {
    45% {
      opacity: 0.6;
      transform: translate(10%, 18%) scale(1.1);
    }
  }
  @keyframes vyrast {
    from {
      opacity: 0;
      transform: scale(0.3);
    }
  }
  @keyframes ziar {
    to {
      opacity: 0.55;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .figura,
    .telo,
    i {
      transition-duration: 0s;
    }
    * ,
    .polko::before,
    .polko::after {
      animation-name: none !important;
    }
  }
</style>
