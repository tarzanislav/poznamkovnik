<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Krtkovia v záhrade: pod trávou je hlina s číslami. Rozloženie a úvaha sú v logika.ts. -->
<script lang="ts">
  import { onMount, untrack } from 'svelte'
  import { vybuch, vybuchZ } from '../iskry'
  import { nahodaZo, novyZarodok } from '../nahoda'
  import Nastroj from '../Nastroj.svelte'
  import { obrazokHry, pripravObrazky } from '../obrazky'
  import { animuj } from '../pohyb'
  import type { Stol } from '../rozhranie'
  import { htxt } from '../texty.svelte'
  import Udaj from '../Udaj.svelte'
  import { casom } from '../zaznam'
  import { zahraj, zahrajSilno } from '../zvuky.svelte'
  import { HLINY, KRTKO, TRAVY, VLAJKA } from './kresby'
  import { cisla, hotovo, istePolicko, kop, kopOkolo, novaZahrada, platny, type StavKrtka, type VelkostZahrady, VELKOSTI, vlajka } from './logika'

  let { stol }: { stol: Stol<StavKrtka> } = $props()

  const t = $derived(htxt().krtko)
  const s = $derived(htxt().stol)
  const r = nahodaZo(novyZarodok())
  const pozadie = obrazokHry('luka')
  void pripravObrazky([KRTKO, VLAJKA, pozadie ?? '', ...TRAVY, ...HLINY])
  const HLINA = ['#8a5a33', '#b98452', '#5f3a1e', '#7cb84c'] as const

  let stav = $state.raw<StavKrtka>()
  let sVlajkou = $state(false)
  /** Krtko, na ktorého človek kopol; vtedy vykuknú všetci. */
  let vykukol = $state<number>()
  let vyhrate = $state(false)
  /** Odkiaľ sa naposledy kopalo; tráva odtiaľ mizne vo vlne. */
  let stred = $state(0)
  let vybrane = $state(0)
  let ukazane = $state<number>()
  let plocha = $state<HTMLElement>()
  let zahon = $state<HTMLElement>()
  let sirka = $state(0)
  let vyska = $state(0)

  onMount(() => {
    const u = stol.ulozene
    const velkost = (stol.obtaznost in VELKOSTI ? stol.obtaznost : 'mala') as VelkostZahrady
    const { a, b } = VELKOSTI[velkost]
    const o = plocha!.getBoundingClientRect()
    stav = platny(u) ? u : novaZahrada(velkost, Math.min(o.width / b, o.height / a) > Math.min(o.width / a, o.height / b))
    vybrane = untrack(() => Math.floor(stav!.h / 2) * stav!.w + Math.floor(stav!.w / 2))
  })

  const w = $derived(stav?.w ?? 7)
  const h = $derived(stav?.h ?? 9)
  /** Políčko v celých bodoch, aby medzi trávou neboli rôzne škáry. */
  const f = $derived(Math.max(18, Math.min(74, Math.floor(Math.min((sirka - 20) / w, (vyska - 26) / h)))))
  const c = $derived(stav && stav.krtkovia.length > 0 ? cisla(stav.w, stav.h, stav.krtkovia) : [])
  const vlajok = $derived(stav?.vlajky.filter(Boolean).length ?? 0)
  const skoncene = $derived(vyhrate || vykukol !== undefined)
  const krtkovia = $derived(new Set(stav?.krtkovia))

  /** Ozdoby na trávniku, len keď je vedľa záhona dosť miesta. */
  const okraj = $derived(Math.min(118, Math.max((sirka - w * f) / 2, (vyska - h * f) / 2) - 22))
  const OZDOBY = (['slnecnica-4', 'krhla', 'levandula-4', 'jezko'] as const).map(obrazokHry)
  $effect(() => {
    if (okraj >= 56) void pripravObrazky(OZDOBY.filter((o) => o !== undefined))
  })

  const prvok = (i: number) => zahon?.children[i] as HTMLElement | undefined
  const daleko = (i: number) => Math.hypot((i % w) - (stred % w), Math.floor(i / w) - Math.floor(stred / w))

  function prijmi(i: number, v: { readonly stav: StavKrtka; readonly krtko?: number }) {
    if (!stav) return
    stred = i
    ukazane = undefined
    if (v.krtko !== undefined) {
      const kde = v.krtko
      stred = kde
      vykukol = kde
      zahrajSilno('zle', [60, 40, 60])
      vybuchZ(prvok(kde), { farby: HLINA, pocet: 26, sila: f * 5, tvar: 'lupen', velkost: f * 0.12, kruh: false })
      setTimeout(() => zahraj('zamiesaj'), 260)
      return stol.koniec({ vyhra: false, nadpis: t.vykukol, text: t.skusZnova }, 2300)
    }
    if (v.stav === stav) return
    const pred = stav.odkryte.filter(Boolean).length
    stav = v.stav
    const pribudlo = stav.odkryte.filter(Boolean).length - pred
    const p = prvok(i)?.getBoundingClientRect()
    if (p) vybuch(p.left + p.width / 2, p.top + p.height / 2, { farby: HLINA, pocet: Math.min(20, 7 + pribudlo), sila: f * (pribudlo > 6 ? 5 : 3), tvar: 'lupen', velkost: f * 0.09, kruh: false })
    if (hotovo(stav)) {
      vyhrate = true
      const pomoci = stav.pomoci
      stav = { ...stav, vlajky: stav.vlajky.map((_, j) => stav!.krtkovia.includes(j)) }
      zahrajSilno('hviezda', [20, 40, 20])
      return stol.koniec({ vyhra: true, pomoci }, 1700)
    }
    if (pribudlo > 6) zahraj('dvojica', Math.min(4, Math.floor(pribudlo / 12)))
    else zahraj('poloz')
    stol.uloz(stav)
  }

  function zapichni(i: number) {
    if (!stav || stav.odkryte[i]) return
    stav = vlajka(stav, i)
    ukazane = undefined
    zahraj(stav.vlajky[i] ? 'vyber' : 'spat')
    if (stav.vlajky[i]) void animuj(prvok(i)?.querySelector('.vlajka'), [{ opacity: 0, transform: 'translateY(-70%) rotate(14deg)' }, { opacity: 1, transform: 'translateY(6%)', offset: 0.7 }, { transform: 'none' }], { duration: 240 })
    stol.uloz(stav)
  }

  function tukni(i: number) {
    vybrane = i
    if (!stav || !stol.bezi || skoncene) return
    if (stav.odkryte[i]) return prijmi(i, kopOkolo(stav, i))
    if (sVlajkou) return zapichni(i)
    if (stav.vlajky[i]) {
      zahraj('zle')
      return void animuj(prvok(i), [0, -3, 3, 0].map((x) => ({ translate: `${x}px 0` })), { duration: 180, easing: 'linear' })
    }
    prijmi(i, kop(stav, i, r))
  }

  function pomoz() {
    if (!stav || !stol.bezi || skoncene) return
    const i = stav.krtkovia.length === 0 ? vybrane : istePolicko(stav)
    if (i === undefined) return
    zahraj('pomoc')
    // Na istom políčku môže byť omylom vlajka.
    const bez = { ...stav, vlajky: stav.vlajky.with(i, false), pomoci: stav.pomoci + 1 }
    stav = bez
    vybrane = i
    prijmi(i, kop(bez, i, r))
    ukazane = i
  }

  /** Podržanie prsta alebo pravé tlačidlo myši zapichne vlajku; ťuknutie, ktoré po podržaní príde, sa preskočí. */
  let drzi: { readonly cas: ReturnType<typeof setTimeout>; readonly x: number; readonly y: number } | undefined
  let preskoc = false
  const pust = () => {
    clearTimeout(drzi?.cas)
    drzi = undefined
  }
  $effect(() => pust)
  const ktore = (e: Event) => {
    const p = (e.target as HTMLElement).closest<HTMLElement>('.policko')
    return p ? Number(p.dataset['i']) : undefined
  }
  function dolu(e: PointerEvent) {
    preskoc = false
    pust()
    const i = ktore(e)
    if (e.button !== 0 || i === undefined) return
    drzi = { x: e.clientX, y: e.clientY, cas: setTimeout(() => podrzane(i), 360) }
  }
  function podrzane(i: number) {
    drzi = undefined
    if (!stav || !stol.bezi || skoncene || stav.odkryte[i]) return
    preskoc = true
    vybrane = i
    navigator.vibrate?.(22)
    zapichni(i)
  }
  function hyb(e: PointerEvent) {
    if (drzi && Math.hypot(e.clientX - drzi.x, e.clientY - drzi.y) > 12) pust()
  }
  function ponuka(e: MouseEvent) {
    e.preventDefault()
    const i = ktore(e)
    if (i !== undefined && !preskoc && e.button === 2) {
      pust()
      podrzane(i)
    }
  }
  function klik(e: MouseEvent) {
    const i = ktore(e)
    if (i === undefined) return
    if (preskoc) return void (preskoc = false)
    tukni(i)
  }

  function klaves(e: KeyboardEvent) {
    if (!stav || e.ctrlKey || e.metaKey || e.altKey) return
    preskoc = false
    if (e.key === 'f' || e.key === 'F' || e.key === 'v' || e.key === 'V') {
      e.preventDefault()
      if (stol.bezi && !skoncene) zapichni(vybrane)
      return
    }
    const smer = ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] } as const)[e.key]
    if (!smer) return
    e.preventDefault()
    vybrane = ((Math.floor(vybrane / w) + smer[1] + h) % h) * w + (((vybrane % w) + smer[0] + w) % w)
    prvok(vybrane)?.focus({ preventScroll: true })
  }

  const popis = (i: number): string => {
    const kde = t.policko(Math.floor(i / w) + 1, (i % w) + 1)
    if (skoncene && krtkovia.has(i)) return `${kde}, ${t.krtko}`
    return `${kde}, ${stav?.odkryte[i] ? c[i] || t.prazdne : stav?.vlajky[i] ? t.vlajka : t.trava}`
  }
  /** Pevne daná pestrosť: to isté políčko vyzerá vždy rovnako. */
  const nahodne = nahodaZo(7)
  const PESTROST = Array.from({ length: 400 }, () => Math.floor(nahodne() * 9973))
  const pestre = (i: number, n: number) => PESTROST[i]! % n
</script>

<div class="krtko">
  <div class="udaje">
    <Udaj popis={s.cas} ikona="hodiny" hodnota={casom(stol.sekund)} />
    <Udaj popis={t.ostava} ikona="vlajka" hodnota={(stav?.pocet ?? 0) - vlajok} skok />
    {#if stav && stav.pomoci > 0}<Udaj popis={s.pomoc} ikona="pomoc" hodnota={stav.pomoci} />{/if}
  </div>

  <div class="plocha" class:obraz={pozadie} style:--obraz={pozadie ? `url("${pozadie}")` : undefined} bind:this={plocha} bind:clientWidth={sirka} bind:clientHeight={vyska}>
    {#if okraj >= 56}
      {#each OZDOBY as o, i (i)}{#if o}<img class="ozdoba o{i}" src={o} alt="" draggable="false" style:width="{i === 3 ? okraj * 0.8 : okraj}px" />{/if}{/each}
    {/if}
    <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
    <div
      class="mriezka"
      class:sVlajkou
      bind:this={zahon}
      role="group"
      aria-label={t.zahrada}
      style:--f="{f}px"
      style:grid-template-columns="repeat({w}, var(--f))"
      onpointerdown={dolu}
      onpointermove={hyb}
      onpointerup={pust}
      onpointercancel={pust}
      oncontextmenu={ponuka}
      onclick={klik}
      onkeydown={klaves}
    >
      {#if stav}
        {#each { length: w * h } as _, i (i)}
          {@const krt = skoncene && krtkovia.has(i)}
          {@const odkryte = stav.odkryte[i] || (krt && !stav.vlajky[i]) || (krt && vyhrate)}
          <button
            type="button"
            class="policko"
            class:odkryte
            class:tmave={((i % w) + Math.floor(i / w)) % 2 === 1}
            class:zasah={vykukol === i}
            class:ukazane={ukazane === i}
            data-i={i}
            style:--d={Math.min(14, daleko(i)).toFixed(1)}
            tabindex={vybrane === i ? 0 : -1}
            aria-label={popis(i)}
          >
            {#if stav.odkryte[i] && c[i]}<span class="cislica c{c[i]}">{c[i]}</span>
            {:else if stav.odkryte[i] && pestre(i, 10) < 3}<img class="vec" src={HLINY[pestre(i, 10)]} alt="" draggable="false" />{/if}
            {#if krt}<img class="krt" src={KRTKO} alt="" draggable="false" />{/if}
            <span class="trava"><img src={TRAVY[pestre(i, 13) < 11 ? pestre(i, 13) % 3 : 3 + (i % 2)]} alt="" draggable="false" /></span>
            {#if stav.vlajky[i] && !(krt && vyhrate)}<img class="vlajka" class:zle={skoncene && !krt} src={VLAJKA} alt="" draggable="false" />{/if}
          </button>
        {/each}
      {/if}
    </div>
  </div>
  <p class="len-citacka" role="status">{vykukol === undefined ? '' : t.vykukol}</p>

  <div class="nastroje">
    <Nastroj ikona="vlajka" text={t.vlajky} klik={() => ((sVlajkou = !sVlajkou), zahraj('vyber'))} stlacene={sVlajkou} />
    <Nastroj ikona="pomoc" text={s.pomoc} klik={pomoz} />
  </div>
</div>

<style>
  .krtko {
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: 8px;
    min-height: 0;
  }
  .udaje,
  .nastroje {
    display: flex;
    flex: none;
    flex-wrap: wrap;
    justify-content: center;
    gap: 8px;
  }
  /* `--cf` býva `none` a s iným filtrom sa spojiť nedá, preto je pri tieňoch saturate(var(--cs)). */
  /* Záhrada zhora: lúka s pásmi po kosení a v nej drevom lemovaný záhon. */
  .plocha {
    --l1: oklch(78% calc(0.115 * var(--cs)) 135);
    --l2: oklch(74.5% calc(0.12 * var(--cs)) 136);
    --t1: oklch(78% calc(0.155 * var(--cs)) 133);
    --t2: oklch(72.5% calc(0.155 * var(--cs)) 136);
    --bok: oklch(50% calc(0.12 * var(--cs)) 140);
    --hlina: oklch(79% calc(0.062 * var(--cs)) 70);
    --hlina-2: oklch(76% calc(0.066 * var(--cs)) 68);
    --skara: oklch(62% calc(0.07 * var(--cs)) 60 / 0.55);
    --lc: 42%;
    --cc: 0.15;
    position: relative;
    display: grid;
    flex: 1;
    place-items: center;
    min-height: 0;
    overflow: hidden;
    border-radius: 22px;
    background:
      radial-gradient(90% 60% at 20% 0%, oklch(100% 0 0 / 0.28), transparent),
      repeating-linear-gradient(115deg, var(--l1) 0 34px, var(--l2) 34px 68px);
    box-shadow: inset 0 0 0 1px oklch(30% 0.06 140 / 0.2), inset 0 2px 0 oklch(100% 0 0 / 0.35);
  }
  /* Lúka je na vlastnej vrstve, aby ju stlmil aj Grafit a Čiernobiela. */
  .plocha.obraz {
    isolation: isolate;
    background: none;
  }
  .plocha.obraz::before {
    position: absolute;
    inset: 0;
    z-index: -1;
    filter: var(--cf);
    content: '';
    background: radial-gradient(90% 60% at 20% 0%, oklch(100% 0 0 / 0.2), transparent), var(--obraz) center / cover;
  }
  :global([data-rezim='noc']) .plocha.obraz::before {
    background: linear-gradient(oklch(24% 0.05 165 / 0.8), oklch(20% 0.045 170 / 0.86)), var(--obraz) center / cover;
  }
  :global([data-rezim='noc']) .plocha {
    --l1: oklch(31% calc(0.05 * var(--cs)) 150);
    --l2: oklch(29% calc(0.05 * var(--cs)) 152);
    --t1: oklch(49% calc(0.09 * var(--cs)) 142);
    --t2: oklch(45% calc(0.09 * var(--cs)) 145);
    --bok: oklch(28% calc(0.06 * var(--cs)) 150);
    --hlina: oklch(31% calc(0.035 * var(--cs)) 60);
    --hlina-2: oklch(29% calc(0.035 * var(--cs)) 58);
    --skara: oklch(18% calc(0.03 * var(--cs)) 55 / 0.7);
    --lc: 84%;
    --cc: 0.11;
    box-shadow: inset 0 0 0 1px oklch(100% 0 0 / 0.08);
  }
  .ozdoba {
    position: absolute;
    aspect-ratio: 1;
    object-fit: contain;
    filter: saturate(var(--cs)) drop-shadow(0 4px 4px oklch(20% 0.06 140 / 0.35));
    pointer-events: none;
  }
  :global([data-rezim='noc']) .ozdoba {
    filter: saturate(var(--cs)) brightness(0.72) drop-shadow(0 4px 4px oklch(5% 0.03 140 / 0.5));
  }
  .o0 {
    top: 8px;
    left: 10px;
  }
  .o1 {
    right: 10px;
    bottom: 8px;
  }
  .o2 {
    top: 8px;
    right: 12px;
  }
  .o3 {
    bottom: 8px;
    left: 14px;
  }
  .mriezka {
    position: relative;
    display: grid;
    border-radius: 9px;
    background: var(--hlina);
    box-shadow: 0 0 0 2px oklch(40% calc(0.06 * var(--cs)) 52), 0 0 0 7px oklch(70% calc(0.085 * var(--cs)) 64), 0 0 0 8px oklch(45% calc(0.07 * var(--cs)) 52), 0 7px 18px 6px oklch(20% 0.06 140 / 0.45);
    touch-action: manipulation;
  }
  :global([data-rezim='noc']) .mriezka {
    box-shadow: 0 0 0 2px oklch(16% calc(0.03 * var(--cs)) 52), 0 0 0 7px oklch(42% calc(0.055 * var(--cs)) 60), 0 0 0 8px oklch(20% calc(0.03 * var(--cs)) 52), 0 7px 18px 6px oklch(6% 0.03 200 / 0.6);
  }
  .policko {
    position: relative;
    display: grid;
    place-items: center;
    width: var(--f);
    height: var(--f);
    padding: 0;
    border: 0;
    border-radius: 0;
    background: var(--hlina);
    box-shadow: inset 0 0 0 0.5px var(--skara), inset 0 2px 3px oklch(30% 0.06 50 / 0.16);
    cursor: pointer;
  }
  .policko.tmave {
    background: var(--hlina-2);
  }
  .policko img {
    pointer-events: none;
  }
  /* Kus trávnika: svetlá horná hrana, tmavý bok, steblá. Po kopnutí odskočí, vlna ide od miesta ťuknutia. */
  .trava {
    position: absolute;
    inset: 0.75px;
    overflow: hidden;
    border-radius: 21%;
    background: linear-gradient(160deg, oklch(100% 0 0 / 0.24), transparent 55%), var(--t1);
    box-shadow: inset 0 1.5px 0 oklch(100% 0 0 / 0.45), inset 0 calc(var(--f) * -0.085) 0 var(--bok), 0 1.5px 2px oklch(25% 0.06 60 / 0.5);
  }
  .tmave .trava {
    background: linear-gradient(160deg, oklch(100% 0 0 / 0.2), transparent 55%), var(--t2);
  }
  :global([data-rezim='noc']) .trava {
    box-shadow: inset 0 1.5px 0 oklch(100% 0 0 / 0.16), inset 0 calc(var(--f) * -0.085) 0 var(--bok), 0 1.5px 2px oklch(5% 0.03 60 / 0.7);
  }
  .trava img {
    position: absolute;
    inset: -4% 0 4%;
    width: 100%;
    height: 100%;
    filter: var(--cf);
  }
  :global([data-rezim='noc']) .trava img {
    filter: saturate(var(--cs)) brightness(1.9);
    opacity: 0.6;
  }
  .odkryte .trava {
    opacity: 0;
    transform: translateY(-34%) scale(0.72) rotate(8deg);
    transition: opacity var(--pohyb), transform var(--pohyb) var(--krivka);
    transition-delay: calc(var(--d) * var(--pohyb) * 0.09);
    pointer-events: none;
  }
  @media (hover: hover) {
    .policko:hover:not(.odkryte) .trava {
      filter: brightness(1.08);
    }
  }
  .policko:active:not(.odkryte) .trava {
    transform: scale(0.94);
  }
  .cislica {
    color: oklch(var(--lc) calc(var(--cc) * var(--cs)) var(--o));
    font-size: calc(var(--f) * 0.62);
    font-weight: 780;
    line-height: 1;
  }
  .c1 {
    --o: 255;
  }
  .c2 {
    --o: 148;
  }
  .c3 {
    --o: 27;
  }
  .c4 {
    --o: 300;
  }
  .c5 {
    --o: 50;
  }
  .c6 {
    --o: 205;
  }
  .c7 {
    --o: 350;
  }
  .c8 {
    --o: 270;
  }
  .vec {
    width: 84%;
    height: 84%;
    filter: var(--cf);
    opacity: 0.85;
  }
  .vlajka {
    position: absolute;
    inset: 6% 4% 10% 12%;
    width: 84%;
    height: 84%;
    filter: saturate(var(--cs)) drop-shadow(0 1.5px 1px oklch(20% 0.05 140 / 0.4));
  }
  /* Na konci: krtko, ktorého vlajka strážila; vlajočku drží v rohu, aby ho nezakryla. */
  .krt ~ .vlajka {
    inset: -12% -8% auto auto;
    z-index: 2;
    width: 54%;
    height: 54%;
  }
  /* Na konci: vlajka, pod ktorou nikto nebol. */
  .zle {
    filter: grayscale(1);
    opacity: 0.6;
  }
  .krt {
    position: absolute;
    inset: -3%;
    z-index: 1;
    width: 106%;
    height: 106%;
    filter: saturate(var(--cs)) drop-shadow(0 2px 2px oklch(20% 0.05 50 / 0.45));
    transform-origin: 50% 92%;
    animation: vykukne calc(var(--pohyb) * 1.5) cubic-bezier(0.2, 1.4, 0.4, 1) backwards;
    animation-delay: calc((var(--d) * 0.3 + 0.2) * var(--pohyb));
  }
  @keyframes vykukne {
    from {
      opacity: 0;
      transform: translateY(34%) scale(0.5, 0.2);
    }
  }
  .zasah {
    z-index: 2;
    background: oklch(77% calc(0.14 * var(--cs)) 45);
    box-shadow: 0 0 0 3px oklch(66% calc(0.19 * var(--cs)) 32);
  }
  .ukazane {
    z-index: 1;
    box-shadow: inset 0 0 0 3px oklch(80% calc(0.165 * var(--cs)) 84), inset 0 0 0 4px oklch(40% 0.08 60);
  }
  .policko:focus-visible {
    z-index: 3;
    outline: 3px solid var(--pero);
    outline-offset: 0;
    box-shadow: 0 0 0 5px oklch(99% 0 0 / 0.9);
  }
  @media (min-width: 900px), (max-height: 560px) and (min-width: 560px) {
    .krtko {
      display: grid;
      grid-template: auto minmax(0, 1fr) / minmax(0, 1fr) clamp(140px, 17%, 190px);
      gap: 14px 18px;
    }
    .plocha {
      grid-row: 1 / 3;
    }
    .udaje,
    .nastroje {
      flex-direction: column;
      flex-wrap: nowrap;
      align-items: center;
      grid-column: 2;
      justify-content: start;
    }
    .nastroje > :global(*) {
      flex: 0 0 auto;
      width: 132px;
    }
  }
</style>
