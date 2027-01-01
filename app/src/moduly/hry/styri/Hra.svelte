<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Štyri v rade: modrá drevená stena s okienkami, kotúčiky do nej padajú zhora a na dne poskočia. -->
<script lang="ts">
  import { untrack } from 'svelte'
  import { type Drevo, drevo, lak, ORECH, platno } from '../doska/drevo'
  import Hrac from '../doska/Hrac.svelte'
  import { partiaRadov, type StavRadov } from '../doska/partia-rady.svelte'
  import { type Farba, Rady } from '../doska/rady'
  import Stolik from '../doska/Stolik.svelte'
  import { vybuch } from '../iskry'
  import Nastroj from '../Nastroj.svelte'
  import { animuj, malyPohyb } from '../pohyb'
  import type { Stol } from '../rozhranie'
  import { htxt } from '../texty.svelte'
  import { zahraj, zahrajSilno } from '../zvuky.svelte'
  import Kotuc from './Kotuc.svelte'

  let { stol }: { stol: Stol<StavRadov> } = $props()
  const t = $derived(htxt().rady)
  const s = $derived(htxt().stol)
  const [S, R] = [7, 6]
  /** Okraj steny v podiele šírky a výška voľného pásu nad ňou, kde čaká kotúčik. */
  const [OKRAJ, PAS] = [0.026, 0.125]
  const VYSKA = PAS + OKRAJ * 2 + ((1 - 2 * OKRAJ) * R) / S
  const MODRE: Drevo = { zaklad: '#3d78bd', zrno: '#1c4479', sila: 0.34 }

  let plocha: HTMLElement
  let nad = $state<number>()
  let zameriava = $state(3)

  const p = untrack(() => partiaRadov(stol, () => new Rady(S, R, 4, true), ({ pole }, koniec) => {
    const riadok = Math.floor(pole / S)
    const dopad = malyPohyb() ? 0 : trva(riadok) * 0.42
    setTimeout(() => zahrajSilno('poloz', 10), dopad)
    setTimeout(() => zahraj('vyber'), dopad * 1.7)
    if (!koniec || p.rad.length === 0) return
    setTimeout(() => {
      zahrajSilno('hviezda', [20, 40, 20])
      for (const x of p.rad) {
        const o = plocha.querySelector(`[data-kotuc="${x}"]`)?.getBoundingClientRect()
        if (o) vybuch(o.left + o.width / 2, o.top + o.height / 2, { pocet: 10, sila: 150 })
      }
    }, dopad + 260)
  }))
  const trva = (riadok: number) => 380 + riadok * 85

  /** Pád s dvoma odskokmi. */
  function padni(e: HTMLElement) {
    const pole = Number(e.dataset['kotuc'])
    if (pole !== p.tahy.at(-1)) return
    const riadkov = Math.floor(pole / S) + 1.15
    const y = (n: number) => `translateY(${-n * 100}%)`
    void animuj(e, [
      { transform: y(riadkov), easing: 'cubic-bezier(0.45, 0, 0.9, 0.55)' },
      { transform: y(0), offset: 0.42, easing: 'cubic-bezier(0.1, 0.5, 0.4, 1)' },
      { transform: y(riadkov * 0.17), offset: 0.6, easing: 'cubic-bezier(0.6, 0, 0.9, 0.5)' },
      { transform: y(0), offset: 0.76, easing: 'cubic-bezier(0.1, 0.5, 0.4, 1)' },
      { transform: y(riadkov * 0.04), offset: 0.87, easing: 'cubic-bezier(0.6, 0, 0.9, 0.5)' },
      { transform: y(0) },
    ], { duration: trva(Math.floor(pole / S)), easing: 'linear' })
  }

  /** Predná stena s vyrezanými okienkami; kotúčiky sú za ňou. */
  function stena(k: CanvasRenderingContext2D, w: number, h: number) {
    const b = w * OKRAJ
    const c = (w - 2 * b) / S
    k.save()
    k.beginPath()
    k.roundRect(0, 0, w, h, b * 1.3)
    k.clip()
    for (let i = 0; i < R; i++) drevo(k, 0, i === 0 ? 0 : b + i * c, w, c + (i === 0 || i === R - 1 ? b : 0) + 1, MODRE, 40 + i, false, 8)
    lak(k, w, h, 1.2)
    // Škáry medzi latami a svetlá horná hrana.
    for (let i = 1; i < R; i++) {
      k.fillStyle = 'rgba(8,24,52,0.4)'
      k.fillRect(0, b + i * c - 0.8, w, 1.2)
      k.fillStyle = 'rgba(255,255,255,0.2)'
      k.fillRect(0, b + i * c + 0.6, w, 0.9)
    }
    k.fillStyle = 'rgba(255,255,255,0.45)'
    k.fillRect(0, 0, w, 1.6)
    k.fillStyle = 'rgba(8,24,52,0.45)'
    k.fillRect(0, h - 2.2, w, 2.2)
    k.restore()
    for (let i = 0; i < S * R; i++) {
      const [x, y, r] = [b + ((i % S) + 0.5) * c, b + (Math.floor(i / S) + 0.5) * c, c * 0.41]
      k.save()
      k.globalCompositeOperation = 'destination-out'
      k.beginPath()
      k.arc(x, y, r, 0, 7)
      k.fill()
      k.restore()
      // Zrezaná hrana okienka: hore v tieni, dole na svetle.
      const g = k.createLinearGradient(0, y - r, 0, y + r)
      g.addColorStop(0, 'rgba(6,20,46,0.75)')
      g.addColorStop(0.5, 'rgba(20,50,96,0.35)')
      g.addColorStop(1, 'rgba(196,224,255,0.85)')
      k.strokeStyle = g
      k.lineWidth = Math.max(1.6, c * 0.055)
      k.beginPath()
      k.arc(x, y, r + k.lineWidth * 0.4, 0, 7)
      k.stroke()
    }
  }
  function podstavec(k: CanvasRenderingContext2D, w: number, h: number) {
    k.save()
    k.beginPath()
    k.roundRect(0, 0, w, h, h * 0.4)
    k.clip()
    drevo(k, 0, 0, w, h, ORECH, 3, false, 5)
    k.fillStyle = 'rgba(255,240,210,0.35)'
    k.fillRect(0, 0, w, 1.4)
    k.restore()
  }

  const stlpecZ = (e: PointerEvent): number | undefined => {
    const o = plocha.getBoundingClientRect()
    const x = Math.floor((((e.clientX - o.left) / o.width - OKRAJ) / (1 - 2 * OKRAJ)) * S)
    return x < 0 || x >= S ? undefined : x
  }
  function hod(x: number | undefined) {
    if (x === undefined || !p.mojTah) return
    zameriava = x
    const pole = p.dno(x)
    if (pole < 0) return void zahraj('zle')
    p.urob(pole)
  }
  function klaves(e: KeyboardEvent) {
    const krok = { ArrowLeft: -1, ArrowRight: 1 }[e.key]
    if (!krok || zameriava + krok < 0 || zameriava + krok >= S) return
    e.preventDefault()
    zameriava += krok
    nad = zameriava
    plocha.querySelector<HTMLElement>(`[data-stlpec="${zameriava}"]`)?.focus()
  }
  const obsah = $derived(new Map(p.kamene.map((k) => [k.pole, k])))
  const opisStlpca = (x: number) => {
    const v = Array.from({ length: R }, (_, i) => obsah.get((R - 1 - i) * S + x)).filter((k) => k !== undefined)
    return `${t.stlpec(x + 1)}${v.length > 0 ? `: ${v.map((k) => (k.f === 1 ? t.zlty : t.cerveny)).join(', ')}` : ''}`
  }
</script>

{#snippet pas(f: Farba)}
  {@const h = p.hrac(f)}
  <Hrac hrac={h} pocitac={p.sam && f !== p.ja} naTahu={!p.koniec && p.naTahu === f} premysla={p.premysla && f !== p.ja} popis={s.naTahu(h.meno)}><span class="maly"><Kotuc {f} /></span></Hrac>
{/snippet}

<Stolik pomer={1 / (VYSKA + 0.05)} najviac={760}>
  {#snippet hore()}{@render pas(-p.ja as Farba)}{/snippet}
  {#snippet doska()}
    <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
    <div
      class="stojan" bind:this={plocha} class:caka={!p.mojTah} role="group" aria-label={t.stena} style:aspect-ratio={1 / (VYSKA + 0.05)}
      style:--c="{((1 - 2 * OKRAJ) / S) * 100}cqw" style:--b="{OKRAJ * 100}cqw" style:--pas="{PAS * 100}cqw"
      onpointerdown={(e) => e.button === 0 && p.mojTah && (plocha.setPointerCapture(e.pointerId), (nad = stlpecZ(e)))}
      onpointermove={(e) => (e.pointerType === 'mouse' || nad !== undefined) && (nad = p.mojTah ? stlpecZ(e) : undefined)}
      onpointerup={(e) => (hod(stlpecZ(e)), e.pointerType !== 'mouse' && (nad = undefined))} onpointercancel={() => (nad = undefined)} onpointerleave={() => (nad = undefined)} onkeydown={klaves}
    >
      <div class="vnutro">
        <div class="pozadie"></div>
        {#each p.kamene as k (k.pole)}
          <span class="kotuc" class:vyhra={p.rad.includes(k.pole)} class:mimo={p.rad.length > 0 && !p.rad.includes(k.pole)} data-kotuc={k.pole} style:left="calc({k.pole % S} * var(--c))" style:top="calc({Math.floor(k.pole / S)} * var(--c))" {@attach padni}><Kotuc f={k.f} /></span>
        {/each}
        {#if p.rada !== undefined}<span class="kotuc rada" style:left="calc({p.rada % S} * var(--c))" style:top="calc({Math.floor(p.rada / S)} * var(--c))"></span>{/if}
      </div>
      {#if nad !== undefined && p.mojTah && p.dno(nad) >= 0}
        <span class="caka-hore" style:transform="translateX(calc({nad} * var(--c)))"><Kotuc f={p.naTahu} /></span>
      {/if}
      <canvas class="stena" {@attach platno(stena)} aria-hidden="true"></canvas>
      <canvas class="podstavec" {@attach platno(podstavec)} aria-hidden="true"></canvas>
      <div class="stlpce">
        {#each { length: S } as _, x (x)}
          <button type="button" data-stlpec={x} class:nad={nad === x && p.mojTah} tabindex={x === zameriava ? 0 : -1} aria-label={opisStlpca(x)} onclick={(e) => e.detail === 0 && hod(x)} onfocus={() => (zameriava = x)}></button>
        {/each}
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
  .stojan {
    position: relative;
    isolation: isolate;
    cursor: pointer;
    container-type: inline-size;
    filter: var(--cf);
    touch-action: none;
  }
  .caka {
    cursor: default;
  }
  .vnutro {
    position: absolute;
    top: calc(var(--pas) + var(--b));
    left: var(--b);
    width: calc(100cqw - 2 * var(--b));
    height: calc(6 * var(--c));
  }
  .pozadie {
    position: absolute;
    inset: -1cqw;
    border-radius: 2cqw;
    background: linear-gradient(#101f38, #24426b);
  }
  .kotuc,
  .caka-hore {
    position: absolute;
    width: var(--c);
    height: var(--c);
  }
  .caka-hore {
    top: 0;
    left: var(--b);
    animation: pridi calc(var(--pohyb) * 0.67) var(--krivka);
    transition: transform var(--rychlo) var(--krivka);
  }
  .rada {
    border-radius: 50%;
    box-shadow: inset 0 0 0 1.4cqw #8fd0ff, 0 0 2cqw #8fd0ff;
    animation: ziar calc(var(--pohyb) * 2.9) ease-in-out infinite alternate;
  }
  .stena {
    position: absolute;
    top: var(--pas);
    left: 0;
    width: 100cqw;
    height: calc(6 * var(--c) + 2 * var(--b));
    border-radius: calc(var(--b) * 1.3);
    filter: drop-shadow(0 4px 5px rgb(8 20 44 / 0.4));
  }
  :global([data-rezim='noc']) :is(.stena, .podstavec) {
    filter: brightness(0.84);
  }
  .podstavec {
    position: absolute;
    bottom: 0;
    left: -1.2cqw;
    width: 102.4cqw;
    height: 5.4cqw;
    border-radius: 2cqw;
    box-shadow: 0 10px 16px -4px rgb(20 10 4 / 0.55);
  }
  .stlpce {
    position: absolute;
    inset: 0 var(--b) 5cqw;
    display: grid;
    grid-template-columns: repeat(7, 1fr);
  }
  button {
    min-width: 0;
    padding: 0;
    border: 0;
    border-radius: 2cqw;
    background: none;
    cursor: inherit;
    pointer-events: none;
  }
  .nad {
    background: linear-gradient(transparent 12%, rgb(255 255 255 / 0.16));
  }
  button:focus-visible {
    outline: 3px solid #ffe27a;
    outline-offset: -2px;
  }
  .maly {
    position: relative;
    width: 28px;
    height: 28px;
    filter: var(--cf);
  }
  .kotuc,
  .kotuc.mimo {
    transition: filter var(--pohyb);
  }
  .mimo {
    filter: brightness(0.5) saturate(0.7);
  }
  .vyhra {
    animation: tep calc(var(--pohyb) * 1.8) ease-in-out infinite alternate;
    animation-delay: 700ms;
  }
  @keyframes tep {
    to {
      filter: brightness(1.28);
    }
  }
  @keyframes ziar {
    to {
      opacity: 0.4;
    }
  }
  @keyframes pridi {
    from {
      opacity: 0;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .rada,
    .vyhra {
      animation-name: none;
    }
  }
</style>
