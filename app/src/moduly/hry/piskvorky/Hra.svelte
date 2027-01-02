<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Piškvorky na štvorčekovom papieri v drevenom ráme. Krížiky a krúžky sa kreslia ťahom pastelky. Políčka sú na telefóne
     malé, preto prst najprv ukáže zameriavač a ťah platí, až keď sa zdvihne. -->
<script lang="ts">
  import { untrack } from 'svelte'
  import { BUK, drazka, platno, ram } from '../doska/drevo'
  import Hrac from '../doska/Hrac.svelte'
  import { partiaRadov, type StavRadov } from '../doska/partia-rady.svelte'
  import { type Farba, Rady } from '../doska/rady'
  import Stolik from '../doska/Stolik.svelte'
  import { vybuch } from '../iskry'
  import { nahodaZo } from '../nahoda'
  import Nastroj from '../Nastroj.svelte'
  import type { Stol } from '../rozhranie'
  import { htxt } from '../texty.svelte'
  import { zahraj, zahrajSilno } from '../zvuky.svelte'
  import Znak from './Znak.svelte'

  let { stol }: { stol: Stol<StavRadov> } = $props()
  const t = $derived(htxt().rady)
  const s = $derived(htxt().stol)
  const N = untrack(() => (stol.volby['velkost'] === 'mala' ? 10 : 15))
  const RAM = 0.024

  let plocha: HTMLElement
  let nad = $state<number>()
  let zameriava = $state((N * N) >> 1)

  const p = untrack(() => partiaRadov(stol, () => new Rady(N, N, 5, false), ({ pole }, koniec) => {
    zahraj('vyber')
    if (!koniec) return
    zahrajSilno('hviezda', [20, 40, 20])
    const o = plocha.getBoundingClientRect()
    for (const x of p.rad) vybuch(o.left + ((x % N) + 0.5) * (o.width / N), o.top + (Math.floor(x / N) + 0.5) * (o.height / N), { pocet: 7, sila: 110, kruh: x === pole })
  }))

  /** Papier: jemné vlákna, modré štvorčeky a červený okraj ako v zošite. */
  function kresli(k: CanvasRenderingContext2D, w: number, h: number) {
    const b = w * RAM
    ram(k, w, h, b, BUK)
    const strana = w - 2 * b
    const g = k.createLinearGradient(b, b, b + strana, b + strana)
    g.addColorStop(0, '#fffefa')
    g.addColorStop(1, '#f4efe2')
    k.fillStyle = g
    k.fillRect(b, b, strana, strana)
    const r = nahodaZo(12)
    k.strokeStyle = '#8c7a55'
    k.lineWidth = 0.5
    for (let i = 0; i < 240; i++) {
      k.globalAlpha = 0.05 + r() * 0.07
      const [x, y, u] = [b + r() * strana, b + r() * strana, r() * 6]
      k.beginPath()
      k.moveTo(x, y)
      k.lineTo(x + Math.cos(u) * 7, y + Math.sin(u) * 7)
      k.stroke()
    }
    k.globalAlpha = 1
    k.strokeStyle = 'rgba(70,128,190,0.42)'
    k.lineWidth = 1
    k.beginPath()
    for (let i = 1; i < N; i++) {
      const x = b + (strana * i) / N
      k.moveTo(x, b)
      k.lineTo(x, b + strana)
      k.moveTo(b, x)
      k.lineTo(b + strana, x)
    }
    k.stroke()
    drazka(k, b, b, strana, strana, b * 0.8)
  }

  const poleZ = (e: PointerEvent): number | undefined => {
    const o = plocha.getBoundingClientRect()
    const [x, y] = [Math.floor(((e.clientX - o.left) / o.width) * N), Math.floor(((e.clientY - o.top) / o.height) * N)]
    return x < 0 || y < 0 || x >= N || y >= N ? undefined : y * N + x
  }
  // Nie `dole` a `hore`: rovnako sa volajú úryvky pre Stolik a v doske by sa namiesto funkcie zavolal úryvok.
  function stlac(e: PointerEvent) {
    if (!p.mojTah || e.button > 0) return
    plocha.setPointerCapture(e.pointerId)
    nad = poleZ(e)
  }
  const pohyb = (e: PointerEvent) => {
    if (e.pointerType === 'mouse' || nad !== undefined) nad = p.mojTah ? poleZ(e) : undefined
  }
  function pusti(e: PointerEvent) {
    const x = poleZ(e)
    if (e.pointerType !== 'mouse') nad = undefined
    if (x === undefined || !p.mojTah) return
    zameriava = x
    if (!p.urob(x)) zahraj('zle')
  }
  function klaves(e: KeyboardEvent) {
    const krok = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]
    if (!krok) return
    e.preventDefault()
    const [x, y] = [(zameriava % N) + krok[0]!, Math.floor(zameriava / N) + krok[1]!]
    if (x < 0 || y < 0 || x >= N || y >= N) return
    zameriava = y * N + x
    plocha.querySelector<HTMLElement>(`[data-pole="${zameriava}"]`)?.focus()
  }
  const obsah = $derived(new Map(p.kamene.map((k) => [k.pole, k])))
  /** Koncové body čiary cez víťazný rad. */
  const ciara = $derived.by(() => {
    if (p.rad.length === 0) return undefined
    const b = p.rad.map((x) => [(x % N) + 0.5, Math.floor(x / N) + 0.5] as const)
    return [b[0]!, b.at(-1)!] as const
  })
</script>

{#snippet pas(f: Farba)}
  {@const h = p.hrac(f)}
  <Hrac hrac={h} pocitac={p.sam && f !== p.ja} naTahu={!p.koniec && p.naTahu === f} premysla={p.premysla && f !== p.ja} popis={s.naTahu(h.meno)}><span class="maly"><Znak {f} /></span></Hrac>
{/snippet}

<Stolik najviac={820}>
  {#snippet hore()}{@render pas(-p.ja as Farba)}{/snippet}
  {#snippet doska()}
    <div class="papier">
      <canvas {@attach platno(kresli)} aria-hidden="true"></canvas>
      <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
      <div class="mriezka" class:caka={!p.mojTah} bind:this={plocha} style:--n={N} style:--ram="{RAM * 100}%" role="group" aria-label={t.papier} onpointerdown={stlac} onpointermove={pohyb} onpointerup={pusti} onpointercancel={() => (nad = undefined)} onpointerleave={() => (nad = undefined)} onkeydown={klaves}>
        {#if nad !== undefined && !obsah.has(nad)}
          <span class="riadok-z" style:top="{(Math.floor(nad / N) / N) * 100}%"></span>
          <span class="stlpec-z" style:left="{((nad % N) / N) * 100}%"></span>
          <span class="tien" style:left="{((nad % N) / N) * 100}%" style:top="{(Math.floor(nad / N) / N) * 100}%"><Znak f={p.naTahu} /></span>
        {/if}
        {#each { length: N * N } as _, x (x)}
          {@const k = obsah.get(x)}
          <button
            type="button" data-pole={x} class:posledny={k?.n === p.tahy.length - 1} class:rada={p.rada === x} tabindex={x === zameriava ? 0 : -1}
            aria-label="{t.pole(Math.floor(x / N) + 1, (x % N) + 1)}{k ? `, ${k.f === 1 ? t.krizik : t.kruzok}` : ''}" onclick={(e) => e.detail === 0 && p.urob(x)} onfocus={() => (zameriava = x)}
          >{#if k}<Znak f={k.f} pootoc={((x * 37) % 17) - 8} kresli />{/if}</button>
        {/each}
        {#if ciara}
          <svg class="ciara" viewBox="0 0 {N} {N}" aria-hidden="true"><path pathLength="1" d="M{ciara[0][0]} {ciara[0][1]}L{ciara[1][0]} {ciara[1][1]}" /></svg>
        {/if}
      </div>
    </div>
  {/snippet}
  {#snippet dole()}{@render pas(p.ja)}{/snippet}
  {#snippet nastroje()}
    <Nastroj ikona="spat" text={s.vratit} klik={p.vrat} vypnute={!p.smieVratit} />
    <Nastroj ikona="pomoc" text={s.pomoc} klik={() => void p.porad()} vypnute={!p.smiePomoc} />
  {/snippet}
</Stolik>

<style>
  .papier {
    position: relative;
    isolation: isolate;
    aspect-ratio: 1;
    border-radius: 2%;
    box-shadow: 0 2px 3px rgb(30 15 5 / 0.35), 0 14px 26px -8px rgb(30 15 5 / 0.5);
    filter: var(--cf);
  }
  canvas {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    border-radius: inherit;
  }
  :global([data-rezim='noc']) canvas {
    filter: brightness(0.92);
  }
  .mriezka {
    position: absolute;
    inset: var(--ram);
    display: grid;
    grid-template: repeat(var(--n), 1fr) / repeat(var(--n), 1fr);
    cursor: crosshair;
    touch-action: none;
  }
  .caka {
    cursor: default;
  }
  button {
    position: relative;
    min-width: 0;
    min-height: 0;
    padding: 0;
    border: 0;
    border-radius: 0;
    background: none;
    cursor: inherit;
  }
  .posledny {
    background: rgb(255 214 92 / 0.42);
  }
  .rada {
    background: rgb(92 178 255 / 0.42);
    box-shadow: inset 0 0 0 2px rgb(44 130 220 / 0.9);
    animation: ziar calc(var(--pohyb) * 2.9) ease-in-out infinite alternate;
  }
  button:focus-visible {
    z-index: 2;
    outline: 3px solid #1d63d8;
    outline-offset: -1px;
  }
  .riadok-z,
  .stlpec-z,
  .tien {
    position: absolute;
    width: calc(100% / var(--n));
    height: calc(100% / var(--n));
    background: rgb(70 128 190 / 0.13);
    pointer-events: none;
  }
  .riadok-z {
    left: 0;
    width: 100%;
  }
  .stlpec-z {
    top: 0;
    height: 100%;
  }
  .tien {
    background: none;
    opacity: 0.45;
  }
  .maly {
    position: relative;
    width: 28px;
    height: 28px;
    filter: var(--cf);
  }
  .ciara {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    pointer-events: none;
  }
  .ciara path {
    fill: none;
    stroke: #f0a51e;
    stroke-width: 0.24;
    stroke-linecap: round;
    stroke-dasharray: 1;
    opacity: 0.9;
    animation: tahaj calc(var(--pohyb) * 2) ease-out backwards;
    animation-delay: 220ms;
  }
  @keyframes tahaj {
    from {
      stroke-dashoffset: 1;
    }
  }
  @keyframes ziar {
    to {
      opacity: 0.5;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .rada {
      animation-name: none;
    }
  }
</style>
