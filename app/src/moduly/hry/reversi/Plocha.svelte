<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Smaragdová doska v orechovom ráme a dvojfarebné kamene, ktoré sa otáčajú v priestore. Otočenia spúšťa hra cez `otoc`. -->
<script lang="ts">
  import { drazka, lak, ORECH, platno, ram } from '../doska/drevo'
  import { nahodaZo } from '../nahoda'
  import { animuj } from '../pohyb'
  import type { DoskaR, Farba } from './logika'

  let { doska, mozne, farba, posledny, rada, tukni, popis, nazov, nedotykat }: {
    doska: DoskaR
    mozne: readonly number[]
    /** Kto je na ťahu: jeho kameň vidno pod myšou. */
    farba: Farba
    posledny: number | undefined
    rada: number | undefined
    tukni: (p: number) => void
    popis: (p: number) => string
    nazov: string
    nedotykat: boolean
  } = $props()

  const RAM = 0.04
  let mriezka: HTMLElement
  let zameriava = $state(19)
  const smie = $derived(new Set(mozne))

  function kresli(k: CanvasRenderingContext2D, w: number, h: number) {
    const b = w * RAM
    const s = (w - 2 * b) / 8
    ram(k, w, h, b, ORECH, 15)
    const r = nahodaZo(4)
    for (let i = 0; i < 64; i++) {
      const [x, y] = [b + (i % 8) * s, b + (i >> 3) * s]
      const sv = 0.5 + r() * 0.5
      const g = k.createLinearGradient(x, y, x + s, y + s)
      g.addColorStop(0, `rgb(${46 + sv * 12}, ${142 + sv * 12}, ${104 + sv * 8})`)
      g.addColorStop(1, `rgb(${18 + sv * 8}, ${100 + sv * 12}, ${74 + sv * 8})`)
      k.fillStyle = '#0d4632'
      k.fillRect(x, y, s + 0.5, s + 0.5)
      k.fillStyle = g
      k.beginPath()
      k.roundRect(x + 1, y + 1, s - 2, s - 2, s * 0.09)
      k.fill()
      k.strokeStyle = 'rgba(190,255,220,0.3)'
      k.lineWidth = 1
      k.beginPath()
      k.moveTo(x + s * 0.1, y + 1.6)
      k.lineTo(x + s * 0.9, y + 1.6)
      k.stroke()
      // Jamka, v ktorej kameň leží.
      const j = k.createRadialGradient(x + s / 2, y + s * 0.46, s * 0.1, x + s / 2, y + s / 2, s * 0.43)
      j.addColorStop(0, 'rgba(0,40,24,0.2)')
      j.addColorStop(0.86, 'rgba(0,40,24,0.12)')
      j.addColorStop(1, 'rgba(0,40,24,0)')
      k.fillStyle = j
      k.fillRect(x, y, s, s)
    }
    drazka(k, b, b, 8 * s, 8 * s, b * 0.6)
    lak(k, w, h, 0.9)
  }

  /** Vlna otáčania: každý kameň sa zdvihne a preklopí v smere od položeného. */
  export function otoc(od: number, ktore: readonly number[], poOtoceni: (i: number) => void): Promise<void> {
    return Promise.all(ktore.map(async (p, i) => {
      const [dx, dy] = [(p & 7) - (od & 7), (p >> 3) - (od >> 3)]
      const daleko = Math.max(Math.abs(dx), Math.abs(dy))
      const miesto = mriezka.querySelector(`[data-kamen="${p}"]`)
      const os = `${-Math.sign(dy) || 0}, ${Math.sign(dx)}, 0`
      const volby = { duration: 460, delay: 90 + (daleko - 1) * 95, fill: 'backwards' as const, easing: 'cubic-bezier(0.45, 0, 0.35, 1)' }
      const t = setTimeout(() => poOtoceni(i), volby.delay + 330)
      await Promise.all([
        animuj(miesto?.querySelector('.disk'), [{ transform: `rotate3d(${os}, -180deg)` }, { transform: `rotate3d(${os}, 0deg)` }], volby),
        animuj(miesto?.querySelector('.skok'), [{ transform: 'none' }, { transform: 'translateY(-26%) scale(1.16)', offset: 0.45 }, { transform: 'none' }], volby),
        animuj(miesto?.querySelector('i'), [{ transform: 'none', opacity: 1 }, { transform: 'translate(12%, 20%) scale(1.12)', opacity: 0.55, offset: 0.45 }, { transform: 'none', opacity: 1 }], volby),
      ])
      clearTimeout(t)
    })).then(() => {})
  }

  function klaves(e: KeyboardEvent) {
    const krok = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]
    if (!krok) return
    e.preventDefault()
    const [x, y] = [(zameriava & 7) + krok[0]!, (zameriava >> 3) + krok[1]!]
    if (x < 0 || y < 0 || x > 7 || y > 7) return
    zameriava = y * 8 + x
    mriezka.querySelector<HTMLElement>(`[data-pole="${zameriava}"]`)?.focus()
  }
</script>

<div class="doska">
  <canvas {@attach platno(kresli)} aria-hidden="true"></canvas>
  <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
  <div class="mriezka" class:hra={!nedotykat} style:inset="{RAM * 100}%" bind:this={mriezka} role="group" aria-label={nazov} onkeydown={klaves}>
    {#each doska as f, p (p)}
      <button
        type="button" data-pole={p} class:smie={!nedotykat && smie.has(p)} class:rada={rada === p} class:biely={farba === 2} tabindex={p === zameriava ? 0 : -1}
        aria-label={popis(p)} onfocus={() => (zameriava = p)} onclick={() => ((zameriava = p), !nedotykat && tukni(p))}
      >
        {#if f !== 0}
          <span class="kamen" class:novy={p === posledny} data-kamen={p} aria-hidden="true">
            <i></i>
            <span class="skok"><span class="disk" class:b={f === 2}>
              <span class="lice"></span>{#each [-2, -1, 0, 1, 2] as z (z)}<span class="hrana" style:transform="translateZ({z * 0.9}px)"></span>{/each}<span class="rub"></span>
            </span></span>
          </span>
        {/if}
      </button>
    {/each}
  </div>
</div>

<style>
  .doska {
    position: relative;
    width: 100%;
    aspect-ratio: 1;
    border-radius: 2.2%;
    box-shadow: 0 1px 0 rgb(255 235 200 / 0.35) inset, 0 2px 3px rgb(30 15 5 / 0.35), 0 14px 26px -8px rgb(30 15 5 / 0.5);
    container-type: inline-size;
  }
  canvas {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    border-radius: inherit;
    filter: var(--cf);
  }
  :global([data-rezim='noc']) canvas {
    filter: var(--cf) brightness(0.8) saturate(0.92);
  }
  .mriezka {
    position: absolute;
    display: grid;
    grid-template: repeat(8, 1fr) / repeat(8, 1fr);
  }
  button {
    position: relative;
    min-width: 0;
    min-height: 0;
    margin: 0;
    padding: 0;
    border: 0;
    border-radius: 9%;
    background: none;
    cursor: default;
    touch-action: manipulation;
  }
  button:focus-visible {
    z-index: 5;
    outline: 3px solid #1d63d8;
    outline-offset: -3px;
    box-shadow: inset 0 0 0 5px #fff;
  }
  /* Kam sa dá ísť: priehľadný krúžok v jamke, pod myšou celý kameň. */
  .smie {
    cursor: pointer;
  }
  .smie::after {
    position: absolute;
    inset: 33%;
    border-radius: 50%;
    background: rgb(14 26 22 / 0.5);
    box-shadow: 0 0 0 max(1.5px, 0.4cqw) rgb(210 255 232 / 0.55);
    content: '';
    transition: transform var(--rychlo), background-color var(--rychlo);
    animation: vyrast calc(var(--pohyb) * 1.1) var(--krivka) backwards;
  }
  .smie.biely::after {
    background: rgb(255 252 240 / 0.66);
    box-shadow: 0 0 0 max(1.5px, 0.4cqw) rgb(6 50 34 / 0.5);
  }
  .rada::after {
    box-shadow: 0 0 0 max(3px, 0.9cqw) #5cb2ff;
    transform: scale(1.35);
  }
  @media (hover: hover) {
    .smie:hover::after {
      transform: scale(2.1);
    }
  }
  .smie:active::after {
    transform: scale(2.1);
  }
  .kamen {
    position: absolute;
    inset: 8.5%;
    perspective: 340px;
    pointer-events: none;
  }
  i {
    position: absolute;
    inset: 10% -7% -11% 7%;
    border-radius: 50%;
    background: radial-gradient(closest-side, rgb(0 22 12 / 0.75) 60%, rgb(0 22 12 / 0.25) 82%, transparent);
  }
  .skok,
  .disk,
  .disk > span {
    position: absolute;
    inset: 0;
    border-radius: 50%;
  }
  .skok,
  .disk {
    transform-style: preserve-3d;
  }
  .lice,
  .rub {
    --tma: radial-gradient(circle at 32% 24%, rgb(255 255 255 / 0.55), rgb(255 255 255 / 0.1) 20%, transparent 38%), radial-gradient(circle, #343c46 0 46%, #20262d 60%, #2f3741 64%, #171b20 88%, #0c0f12);
    --svetlo: radial-gradient(circle at 32% 24%, #fff, rgb(255 255 255 / 0) 34%), radial-gradient(circle, #fffdf6 0 46%, #e9e2cf 60%, #fdf9ec 64%, #ece5d2 86%, #c5b994);
    backface-visibility: hidden;
    background: var(--tma);
    transform: translateZ(2.4px);
  }
  .rub {
    background: var(--svetlo);
    transform: rotateY(180deg) translateZ(2.4px);
  }
  .b .lice {
    background: var(--svetlo);
  }
  .b .rub {
    background: var(--tma);
  }
  .hrana {
    background: #8d8a80;
  }
  .novy .skok {
    animation: dosadne calc(var(--pohyb) * 1.15) cubic-bezier(0.4, 0, 0.6, 1);
  }
  .novy .lice::after {
    position: absolute;
    inset: 41%;
    border-radius: 50%;
    background: #ffc94d;
    box-shadow: 0 0 0 1px rgb(60 35 0 / 0.45);
    content: '';
  }
  @keyframes dosadne {
    from {
      opacity: 0;
      transform: translateY(-65%) scale(1.45);
    }
    45% {
      opacity: 1;
    }
    68% {
      transform: none;
    }
    82% {
      transform: translateY(-4%);
    }
  }
  @keyframes vyrast {
    from {
      opacity: 0;
      transform: scale(0);
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .novy .skok,
    .smie::after {
      animation-name: none;
    }
  }
</style>
