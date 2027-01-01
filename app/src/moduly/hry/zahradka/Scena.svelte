<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Pozadie záhrady a to, čo v nej žije: oblaky, hojdajúci sa konár, motýle, vtáčik, svetlušky, sneh a lístie. Maľuje sa
     do plátna raz (kresli.ts); keď pribudne hra-zahrada-den.webp a -noc.webp, ukáže sa namiesto maľby. -->
<script lang="ts">
  import type { Snippet } from 'svelte'
  import type { Attachment } from 'svelte/attachments'
  import { obrazokHry } from '../obrazky'
  import { malyPohyb } from '../pohyb'
  import { type Obdobie, konar, oblak, obloha, rozmery, zahon, zem } from './kresli'
  import type { CastDna } from './logika'

  let {
    w, h, cast, obdobie, zahony, stoji, children,
  }: {
    w: number; h: number; cast: CastDna; obdobie: Obdobie
    zahony: readonly { readonly x: number; readonly y: number; readonly rx: number }[]
    /** Otvorené okno: nič sa nehýbe. */
    stoji: boolean
    children: Snippet
  } = $props()

  const r = $derived(rozmery(w, h))
  const malba = $derived(obrazokHry(`zahrada-${cast === 'noc' ? 'noc' : 'den'}`))
  const pokoj = malyPohyb()

  /** Plátno v bodoch obrazovky, ostré najviac dvojnásobne. */
  const kresli = (sirka: number, vyska: number, f: (k: CanvasRenderingContext2D) => void): Attachment<HTMLCanvasElement> => (p) => {
    const o = Math.min(2, devicePixelRatio || 1)
    p.width = Math.max(1, Math.round(sirka * o))
    p.height = Math.max(1, Math.round(vyska * o))
    const k = p.getContext('2d')
    if (!k) return
    k.scale(p.width / sirka, p.height / vyska)
    f(k)
  }
  const mrak = $derived(Math.min(170, Math.max(96, w * 0.26)))
  const vetva = $derived(Math.min(260, Math.max(150, w * 0.42)))
  const padaju = $derived(obdobie === 'zima' ? 26 : obdobie === 'leto' ? 0 : 8)
  const motylov = $derived(cast !== 'den' || obdobie === 'zima' ? 0 : w > 700 ? 3 : 2)
  const nahodne = (i: number, n: number) => ((Math.sin(i * 127.1 + n * 311.7) * 43758.5453) % 1 + 1) % 1

  /** Motýľ si vždy vyberie ďalšie miesto a občas si sadne. */
  const poletuje = (i: number): Attachment<HTMLElement> => (el) => {
    let zije = true
    let [x, y] = [-40, h * (0.3 + 0.2 * i)]
    void (async () => {
      while (zije) {
        const [nx, ny] = [w * (0.06 + 0.88 * Math.random()), h * (0.2 + 0.6 * Math.random())]
        const ako = `rotate(${nx > x ? 18 : -18}deg)`
        const [mx, my] = [(x + nx) / 2 + (Math.random() - 0.5) * 80, Math.min(y, ny) - 20 - Math.random() * 50]
        const let_ = el.animate([{ transform: `translate(${x}px, ${y}px) ${ako}` }, { transform: `translate(${mx}px, ${my}px) ${ako}` }, { transform: `translate(${nx}px, ${ny}px) ${ako}` }], { duration: 3200 + Math.hypot(nx - x, ny - y) * 9, easing: 'ease-in-out', fill: 'forwards' })
        const hotovo = await let_.finished.then(() => true, () => false)
        if (!hotovo) return
        ;[x, y] = [nx, ny]
        await new Promise((s) => setTimeout(s, 600 + Math.random() * 2600))
      }
    })()
    return () => {
      zije = false
      for (const a of el.getAnimations()) a.cancel()
    }
  }
</script>

<div class="scena {cast} {obdobie}" class:stoji>
  {#if malba}
    <img class="malba" src={malba} alt="" draggable="false" />
    <canvas class="vrstva" {@attach kresli(w, h, (k) => zahony.forEach((z, i) => zahon(k, z.x, z.y, z.rx, obdobie, 40 + i)))} style:filter={cast === 'noc' ? 'brightness(0.62)' : null}></canvas>
  {:else}
    <canvas class="vrstva obloha" {@attach kresli(w, r.obzor + 4, (k) => obloha(k, w, r.obzor + 4, cast))} style:height="{r.obzor + 4}px"></canvas>
    {#if cast === 'noc'}
      {#each { length: 9 } as _, i (i)}<span class="hviezda" style:left="{nahodne(i, 1) * 96 + 2}%" style:top="{nahodne(i, 2) * r.obzor * 0.6}px" style:animation-delay="{-nahodne(i, 3) * 5}s"></span>{/each}
    {/if}
    {#each [[0.02, 0.05, 1, 95, 3], [0.62, 0.2, 0.66, 130, 9], [0.36, 0.42, 0.5, 160, 14]] as [x, y, m, trva, z] (z)}
      <canvas class="oblak" {@attach kresli(mrak, mrak * 0.46, (k) => oblak(k, mrak, mrak * 0.46, z!, cast))} style:width="{mrak * m!}px" style:height="{mrak * 0.46 * m!}px" style:left="{x! * 100}%" style:top="{y! * r.obzor}px" style:--kam="{w * 0.34}px" style:animation-duration="{trva}s"></canvas>
    {/each}
    {#if cast === 'den' && !pokoj}
      <span class="vtak" style:top="{r.obzor * 0.42}px" style:--sirka="{w}px"><svg viewBox="0 0 40 20" aria-hidden="true"><path d="M20 11C15 3 8 2 2 5c7 0 12 3 18 8ZM20 11c5-8 12-9 18-6-7 0-12 3-18 8Z" /></svg></span>
    {/if}
    <canvas class="vrstva" {@attach kresli(w, h, (k) => zem(k, w, h, cast, obdobie, zahony))}></canvas>
  {/if}

  {@render children()}

  {#if !malba}
    <canvas class="konar" {@attach kresli(vetva, vetva * 0.62, (k) => konar(k, vetva, vetva * 0.62, cast, obdobie))} style:width="{vetva}px" style:height="{vetva * 0.62}px"></canvas>
  {/if}
  {#if !pokoj}
    {#each { length: motylov } as _, i (i)}
      <span class="motyl m{i}" {@attach poletuje(i)} aria-hidden="true">
        <!-- Každé krídlo je vlastný prvok: mávanie potom ide mimo hlavného vlákna a nič sa neprekresľuje. -->
        <svg class="kridlo" viewBox="0 0 32 26"><path d="M15.5 13C13 3 5 1 2.5 4S3 13 15.5 13Z" /><path class="tmavsie" d="M15.5 13C7 12 3.5 16 5 20s8 3 10.5-7Z" /><circle cx="6.5" cy="6.5" r="1.6" /></svg>
        <svg class="kridlo" viewBox="0 0 32 26"><path d="M16.5 13C19 3 27 1 29.5 4S29 13 16.5 13Z" /><path class="tmavsie" d="M16.5 13C25 12 28.5 16 27 20s-8 3-10.5-7Z" /><circle cx="25.5" cy="6.5" r="1.6" /></svg>
        <svg viewBox="0 0 32 26"><path class="telo" d="M16 7.5c1 0 1.3 1.5 1.3 5.5S16.8 20 16 20s-1.3-3-1.3-7 .3-5.5 1.3-5.5ZM15.6 7.8 13 3.5M16.4 7.8 19 3.5" /></svg>
      </span>
    {/each}
    {#if cast === 'noc' && obdobie !== 'zima'}
      {#each { length: 16 } as _, i (i)}<span class="svetluska" style:left="{nahodne(i, 4) * 92 + 4}%" style:top="{r.obzor + nahodne(i, 5) * (h - r.obzor) * 0.86}px" style:--dx="{(nahodne(i, 6) - 0.5) * 110}px" style:--dy="{-20 - nahodne(i, 7) * 60}px" style:animation-duration="{6 + nahodne(i, 8) * 6}s" style:animation-delay="{-nahodne(i, 9) * 12}s"></span>{/each}
    {/if}
    {#each { length: padaju } as _, i (i)}<span class="pada" style:left="{nahodne(i, 10) * 100}%" style:--v="{0.55 + nahodne(i, 11) * 0.8}" style:--dole="{h + 20}px" style:--dx="{(nahodne(i, 12) - 0.35) * 120}px" style:animation-duration="{(obdobie === 'zima' ? 9 : 14) + nahodne(i, 13) * 8}s" style:animation-delay="{-nahodne(i, 14) * 22}s"></span>{/each}
  {/if}
</div>

<style>
  .scena,
  .vrstva,
  .malba {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
  }
  .scena {
    isolation: isolate;
    overflow: hidden;
    border-radius: inherit;
    filter: var(--cf);
  }
  .malba {
    object-fit: cover;
  }
  .obloha {
    bottom: auto;
  }
  .oblak {
    position: absolute;
    animation: plavaj calc(var(--pohyb) * 40) linear infinite alternate;
    will-change: transform;
  }
  .konar {
    position: absolute;
    top: -4px;
    right: -4px;
    z-index: 400;
    transform-origin: 100% 0;
    animation: hojdaj calc(var(--pohyb) * 32) ease-in-out infinite alternate;
    pointer-events: none;
    will-change: transform;
  }
  .hviezda {
    position: absolute;
    width: 5px;
    height: 5px;
    border-radius: 50%;
    background: radial-gradient(#fff 18%, rgb(200 220 255 / 0.5) 42%, transparent 70%);
    animation: blikaj calc(var(--pohyb) * 15) ease-in-out infinite;
  }
  .vtak {
    position: absolute;
    left: -44px;
    width: 26px;
    fill: #3d5876;
    animation: prelet calc(var(--pohyb) * 173) linear infinite;
    animation-delay: -9s;
  }
  .vtak svg {
    display: block;
    transform-origin: 50% 62%;
    animation: mavaj calc(var(--pohyb) * 3) ease-in-out infinite alternate;
  }
  .motyl {
    position: absolute;
    top: 0;
    left: 0;
    z-index: 500;
    width: 26px;
    height: 21px;
    transform: translate(-60px, 0);
    pointer-events: none;
    --k: #ff9f3f;
    --k2: #e5702a;
  }
  .m1 {
    --k: #6fb7f5;
    --k2: #3f7fd2;
  }
  .m2 {
    --k: #f7a4c6;
    --k2: #d9669a;
  }
  .motyl svg {
    position: absolute;
    inset: 0;
    width: 100%;
    overflow: visible;
  }
  .kridlo {
    fill: var(--k);
    transform-origin: 50% 50%;
    animation: kridla calc(var(--pohyb) * 1) ease-in-out infinite alternate;
  }
  .kridlo circle {
    fill: #fff6de;
  }
  .tmavsie {
    fill: var(--k2);
  }
  .telo {
    fill: #4a2f22;
    stroke: #4a2f22;
    stroke-width: 0.7;
  }
  .svetluska {
    position: absolute;
    z-index: 500;
    width: 16px;
    height: 16px;
    border-radius: 50%;
    background: radial-gradient(#fbffcf 10%, rgb(228 255 110 / 0.75) 24%, rgb(200 255 90 / 0.18) 48%, transparent 70%);
    opacity: 0;
    animation: svietim calc(var(--pohyb) * 40) ease-in-out infinite;
    pointer-events: none;
  }
  .pada {
    position: absolute;
    top: -12px;
    z-index: 450;
    width: calc(9px * var(--v));
    height: calc(9px * var(--v));
    border-radius: 50%;
    background: radial-gradient(#fff 35%, rgb(255 255 255 / 0.5) 60%, transparent 72%);
    animation: padaj calc(var(--pohyb) * 40) linear infinite;
    pointer-events: none;
  }
  .jar .pada {
    border-radius: 80% 10% 80% 30%;
    background: linear-gradient(135deg, #ffe4ee, #f79fbd);
  }
  .jesen .pada {
    width: calc(13px * var(--v));
    height: calc(13px * var(--v));
    border-radius: 90% 8% 90% 20%;
    background: linear-gradient(135deg, #ffc64d, #d9581f);
  }
  .noc .pada {
    opacity: 0.6;
  }
  .stoji :global(*) {
    animation-play-state: paused !important;
  }
  @keyframes plavaj {
    to {
      transform: translateX(var(--kam));
    }
  }
  @keyframes hojdaj {
    from {
      transform: rotate(-1.1deg);
    }
    to {
      transform: rotate(1.6deg);
    }
  }
  @keyframes blikaj {
    50% {
      opacity: 0.15;
      transform: scale(0.6);
    }
  }
  @keyframes prelet {
    45%,
    100% {
      transform: translate(calc(var(--sirka) + 90px), -36px);
    }
  }
  @keyframes mavaj {
    to {
      transform: scaleY(-0.35);
    }
  }
  @keyframes kridla {
    to {
      transform: scaleX(0.28);
    }
  }
  @keyframes svietim {
    25%,
    60% {
      opacity: 1;
    }
    50% {
      transform: translate(var(--dx), var(--dy));
    }
    100% {
      opacity: 0;
    }
  }
  @keyframes padaj {
    to {
      transform: translate(var(--dx), var(--dole)) rotate(420deg);
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .scena :global(*) {
      animation-name: none !important;
    }
  }
</style>
