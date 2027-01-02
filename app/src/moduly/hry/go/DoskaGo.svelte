<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Hrubá drevená doska s čiarami. Kameň sa kladie, až keď sa prst zdvihne: dovtedy vidno, kam padne, a nad prstom je lupa.
     Kto si to rozmyslí, odtiahne prst mimo dosky. -->
<script lang="ts">
  import { drevo, lak, platno } from '../doska/drevo'
  import { malyPohyb } from '../pohyb'
  import KamenGo from './KamenGo.svelte'
  import type { Farba, KamenGo as K } from './logika'

  let {
    n, kamene, tah, farba, tukni, popis, nazov, nedotykat = false, posledny, rada, ohrozene, pan, mrtve, rata = false,
  }: {
    n: number
    kamene: readonly K[]
    /** Id práve položeného kameňa. Zobratý kameň s `prec` nad nulou ešte letí do misky. */
    tah: number
    /** Farba kameňa pod prstom. */
    farba: Farba
    tukni: (p: number) => void
    popis: (p: number) => string
    nazov: string
    nedotykat?: boolean
    posledny?: number | undefined
    rada?: number | undefined
    /** Kamene, ktorým ostáva jediná voľnosť. */
    ohrozene?: ReadonlySet<number>
    /** Komu patrí ktorý priesečník pri počítaní. */
    pan?: Uint8Array | undefined
    mrtve?: ReadonlySet<number> | undefined
    rata?: boolean
  } = $props()

  /** Okraj dosky za krajnou čiarou, v políčkach od mriežky kameňov. */
  const OKRAJ = 0.3
  const HRUBKA = 0.042
  let mriezka: HTMLElement
  let nad = $state<number>()
  let prst = $state(false)
  // svelte-ignore state_referenced_locally
  let zameriava = $state((n * n) >> 1)
  const ziju = $derived(kamene.filter((k) => k.prec === undefined || (k.prec > 0 && !malyPohyb())))
  const obsadene = $derived(new Set(kamene.filter((k) => k.prec === undefined).map((k) => k.pole)))
  // svelte-ignore state_referenced_locally
  const body = n === 9 ? [20, 24, 40, 56, 60] : n === 13 ? [42, 48, 84, 120, 126] : []
  const DREVO = { zaklad: '#e3b56c', zrno: '#a8722c', sila: 0.3 }

  function kresli(k: CanvasRenderingContext2D, w: number) {
    const b = w * HRUBKA
    drevo(k, 0, 0, w, w, DREVO, 31, true, Math.max(4, w / 62))
    lak(k, w, w, 0.9)
    // Čelo dosky: priečne drevo v tieni.
    drevo(k, 0, w, w, b, { zaklad: '#b57f3d', zrno: '#6e4317', sila: 0.5 }, 8, false, 3)
    const g = k.createLinearGradient(0, w, 0, w + b)
    g.addColorStop(0, 'rgba(255,232,180,0.55)')
    g.addColorStop(0.1, 'rgba(60,30,5,0.1)')
    g.addColorStop(1, 'rgba(40,18,2,0.5)')
    k.fillStyle = g
    k.fillRect(0, w, w, b)
    const c = w / (n + 2 * OKRAJ)
    const na = (i: number) => (OKRAJ + 0.5 + i) * c
    for (const [farba, posun] of [['rgba(255,240,205,0.5)', 0.9], ['rgba(52,26,6,0.82)', 0]] as const) {
      k.strokeStyle = farba
      for (let i = 0; i < n; i++) {
        k.lineWidth = i === 0 || i === n - 1 ? Math.max(1.2, c * 0.04) : Math.max(0.8, c * 0.024)
        k.beginPath()
        k.moveTo(na(0), na(i) + posun)
        k.lineTo(na(n - 1), na(i) + posun)
        k.moveTo(na(i) + posun, na(0))
        k.lineTo(na(i) + posun, na(n - 1))
        k.stroke()
      }
    }
    k.fillStyle = 'rgba(46,22,4,0.92)'
    for (const p of body) {
      k.beginPath()
      k.arc(na(p % n), na(Math.floor(p / n)), Math.max(2.2, c * 0.085), 0, 7)
      k.fill()
    }
  }

  const poleZ = (e: PointerEvent): number | undefined => {
    const o = mriezka.getBoundingClientRect()
    const [x, y] = [Math.floor(((e.clientX - o.left) / o.width) * n), Math.floor(((e.clientY - o.top) / o.height) * n)]
    return x < 0 || y < 0 || x >= n || y >= n ? undefined : y * n + x
  }
  let drzi: number | undefined
  function dole(e: PointerEvent) {
    if (nedotykat || e.button > 0 || drzi !== undefined) return
    drzi = e.pointerId
    mriezka.setPointerCapture(e.pointerId)
    prst = e.pointerType !== 'mouse'
    nad = poleZ(e)
  }
  function pohyb(e: PointerEvent) {
    if (nedotykat) return void (nad = undefined)
    if (e.pointerId === drzi || (drzi === undefined && e.pointerType === 'mouse')) nad = poleZ(e)
  }
  function hore(e: PointerEvent) {
    if (e.pointerId !== drzi) return
    drzi = undefined
    prst = false
    const p = poleZ(e)
    nad = undefined
    if (p === undefined || nedotykat) return
    zameriava = p
    tukni(p)
  }
  const pryc = () => {
    drzi = undefined
    prst = false
    nad = undefined
  }
  function klaves(e: KeyboardEvent) {
    const krok = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]
    if (!krok) return
    e.preventDefault()
    const [x, y] = [(zameriava % n) + krok[0]!, Math.floor(zameriava / n) + krok[1]!]
    if (x < 0 || y < 0 || x >= n || y >= n) return
    zameriava = y * n + x
    mriezka.querySelector<HTMLElement>(`[data-pole="${zameriava}"]`)?.focus()
  }
  const duch = $derived(nad !== undefined && !rata && !obsadene.has(nad) ? nad : undefined)
  const lupa = $derived(prst && nad !== undefined && !rata && n > 5 ? { x: nad % n, y: Math.floor(nad / n) } : undefined)
</script>

<div class="doska" style:--n={n} style:--hrubka={HRUBKA}>
  <canvas {@attach platno(kresli)} aria-hidden="true"></canvas>
  <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
  <div
    class="mriezka" class:ticha={nedotykat} style:inset="{(OKRAJ / (n + 2 * OKRAJ)) * 100}%" bind:this={mriezka} role="group" aria-label={nazov}
    onpointerdown={dole} onpointermove={pohyb} onpointerup={hore} onpointercancel={pryc} onpointerleave={() => drzi === undefined && (nad = undefined)} onkeydown={klaves}
  >
    {#each { length: n * n } as _, p (p)}
      <button type="button" data-pole={p} tabindex={p === zameriava ? 0 : -1} aria-label={popis(p)} onclick={(e) => e.detail === 0 && !nedotykat && tukni(p)} onfocus={() => (zameriava = p)}></button>
    {/each}
    {#if duch !== undefined}
      <span class="zameriavac x" style:transform="translateY({Math.floor(duch / n) * 100}%)"></span>
      <span class="zameriavac y" style:transform="translateX({(duch % n) * 100}%)"></span>
    {/if}
    {#each ziju as k (k.id)}
      <span
        class="miesto" class:prec={k.prec !== undefined} class:novy={k.id === tah} class:mrtvy={mrtve?.has(k.pole)} class:ohrozeny={ohrozene?.has(k.pole)} data-kamen={k.id}
        style:transform="translate({(k.pole % n) * 100}%, {Math.floor(k.pole / n) * 100}%)" aria-hidden="true"
      ><i class:sklo={k.f === 2}></i><span class="telo"><KamenGo f={k.f} />{#if k.pole === posledny && !pan}<em class:biely={k.f === 2}></em>{/if}</span></span>
    {/each}
    {#if duch !== undefined}<span class="miesto duch" style:transform="translate({(duch % n) * 100}%, {Math.floor(duch / n) * 100}%)"><KamenGo f={farba} /></span>{/if}
    {#if rada !== undefined}<span class="miesto rada" style:transform="translate({(rada % n) * 100}%, {Math.floor(rada / n) * 100}%)"><b></b></span>{/if}
    {#if pan}
      {#each pan as f, p (p)}
        {#if f && (!obsadene.has(p) || mrtve?.has(p))}<span class="miesto" style:transform="translate({(p % n) * 100}%, {Math.floor(p / n) * 100}%)"><u class:biely={f === 2} style:animation-delay="{((p % n) + Math.floor(p / n)) * 26}ms"></u></span>{/if}
      {/each}
    {/if}
  </div>
  {#if lupa}
    <svg class="lupa" viewBox="{lupa.x - 2} {lupa.y - 2} 5 5" style:left="{((lupa.x + 0.5 + OKRAJ) / (n + 2 * OKRAJ)) * 100}%" style:top="{((lupa.y + 0.5 + OKRAJ) / (n + 2 * OKRAJ)) * 100}%" aria-hidden="true">
      <rect x={lupa.x - 2} y={lupa.y - 2} width="5" height="5" fill="#e3b56c" />
      <path d={Array.from({ length: n }, (_, i) => `M.5 ${i + 0.5}H${n - 0.5}M${i + 0.5} .5V${n - 0.5}`).join('')} stroke="#4a2608" stroke-width="0.035" />
      <path d="M.5 {lupa.y + 0.5}H{n - 0.5}M{lupa.x + 0.5} .5V{n - 0.5}" stroke="#c8442c" stroke-width="0.07" />
      {#each ziju.filter((k) => k.prec === undefined) as k (k.id)}<circle cx={(k.pole % n) + 0.5} cy={Math.floor(k.pole / n) + 0.5} r="0.46" fill={k.f === 1 ? '#22272c' : '#f4f8fa'} stroke="#1a1208" stroke-opacity="0.5" stroke-width="0.03" />{/each}
      {#if duch !== undefined}<circle cx={lupa.x + 0.5} cy={lupa.y + 0.5} r="0.46" fill={farba === 1 ? '#22272c' : '#f4f8fa'} stroke="#c8442c" stroke-width="0.07" opacity="0.85" />{/if}
    </svg>
  {/if}
</div>

<style>
  .doska {
    position: relative;
    z-index: 2;
    width: 100%;
    aspect-ratio: 1 / calc(1 + var(--hrubka));
    border-radius: 1.4% / 1.3%;
    box-shadow: 0 2px 3px rgb(30 15 5 / 0.4), 0 16px 26px -8px rgb(30 15 5 / 0.55);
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
    filter: var(--cf) brightness(0.78) saturate(0.9);
  }
  .mriezka {
    position: absolute;
    bottom: auto !important;
    display: grid;
    grid-template: repeat(var(--n), 1fr) / repeat(var(--n), 1fr);
    aspect-ratio: 1;
    cursor: pointer;
    touch-action: none;
  }
  .ticha {
    cursor: default;
  }
  button {
    min-width: 0;
    min-height: 0;
    margin: 0;
    padding: 0;
    border: 0;
    border-radius: 50%;
    background: none;
    cursor: inherit;
  }
  button:focus-visible {
    z-index: 30;
    outline: 3px solid #1d63d8;
    outline-offset: -2px;
    box-shadow: inset 0 0 0 4px #fff;
  }
  .miesto {
    position: absolute;
    top: 0;
    left: 0;
    z-index: 3;
    width: calc(100% / var(--n));
    height: calc(100% / var(--n));
    pointer-events: none;
  }
  .telo {
    position: absolute;
    inset: 0;
    transition: transform calc(var(--pohyb) * 1.2) var(--krivka), opacity calc(var(--pohyb) * 1.2);
  }
  .prec {
    z-index: 20;
  }
  .prec i {
    opacity: 0;
  }
  /* Tieň pod kameňom; sklom prejde svetlo a v tieni spraví svetlú škvrnku. */
  i {
    position: absolute;
    inset: 9% -7% -11% 8%;
    border-radius: 50%;
    background: radial-gradient(closest-side, rgb(35 16 0 / 0.72) 55%, rgb(35 16 0 / 0.28) 78%, transparent);
  }
  .sklo {
    background: radial-gradient(circle at 76% 82%, rgb(255 236 190 / 0.75), transparent 15%), radial-gradient(closest-side, rgb(45 22 0 / 0.6) 55%, rgb(45 22 0 / 0.22) 78%, transparent);
  }
  .novy {
    z-index: 6;
  }
  .novy .telo {
    animation: dosadne calc(var(--pohyb) * 1.25) cubic-bezier(0.4, 0, 0.6, 1);
  }
  .novy i {
    animation: tien calc(var(--pohyb) * 1.25) cubic-bezier(0.4, 0, 0.6, 1);
  }
  em {
    position: absolute;
    inset: 33%;
    border: max(1.5px, 0.45cqw) solid #ffd568;
    border-radius: 50%;
  }
  em.biely {
    border-color: #d4572f;
  }
  .ohrozeny .telo::after {
    position: absolute;
    inset: 0;
    border: max(2px, 0.5cqw) solid #ff8b3d;
    border-radius: 50%;
    animation: ziar calc(var(--pohyb) * 3.6) ease-in-out infinite alternate;
    content: '';
  }
  .mrtvy .telo {
    opacity: 0.42;
    transform: scale(0.84);
  }
  .mrtvy i {
    opacity: 0.3;
  }
  .duch {
    z-index: 8;
    opacity: 0.62;
  }
  .zameriavac {
    position: absolute;
    top: 0;
    left: 0;
    pointer-events: none;
  }
  .x {
    width: 100%;
    height: calc(100% / var(--n));
    background: linear-gradient(transparent calc(50% - 1px), rgb(200 50 24 / 0.75) 0 calc(50% + 1px), transparent 0);
  }
  .y {
    width: calc(100% / var(--n));
    height: 100%;
    background: linear-gradient(90deg, transparent calc(50% - 1px), rgb(200 50 24 / 0.75) 0 calc(50% + 1px), transparent 0);
  }
  .rada b {
    position: absolute;
    inset: 14%;
    border: max(2.5px, 0.7cqw) solid #2f86e6;
    border-radius: 50%;
    background: rgb(92 178 255 / 0.4);
    animation: ziar calc(var(--pohyb) * 3.8) ease-in-out infinite alternate;
  }
  u {
    position: absolute;
    inset: 33%;
    border-radius: 22%;
    background: linear-gradient(145deg, #4a525b, #15181c);
    box-shadow: 0 1px 2px rgb(30 15 0 / 0.55);
    animation: vyrast calc(var(--pohyb) * 1.4) var(--krivka) backwards;
  }
  u.biely {
    background: linear-gradient(145deg, #fff, #d3dfe5);
  }
  .lupa {
    position: absolute;
    z-index: 30;
    width: 128px;
    height: 128px;
    border: 4px solid #fff;
    border-radius: 50%;
    box-shadow: 0 0 0 1.5px rgb(60 30 5 / 0.5), 0 10px 24px rgb(20 10 0 / 0.5);
    pointer-events: none;
    transform: translate(-50%, calc(-100% - 34px));
  }
  @keyframes dosadne {
    from {
      opacity: 0;
      transform: translate(-5%, -70%) scale(1.5);
    }
    45% {
      opacity: 1;
    }
    62% {
      transform: none;
    }
    78% {
      transform: translateY(-5%) scale(1.02);
    }
  }
  @keyframes tien {
    from {
      opacity: 0;
      transform: translate(45%, 40%) scale(1.5);
    }
    62% {
      opacity: 1;
      transform: none;
    }
  }
  @keyframes vyrast {
    from {
      opacity: 0;
      transform: scale(0) rotate(-90deg);
    }
  }
  @keyframes ziar {
    to {
      opacity: 0.35;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .telo {
      transition-duration: 0s;
    }
    * ,
    .ohrozeny .telo::after {
      animation-name: none !important;
    }
  }
</style>
