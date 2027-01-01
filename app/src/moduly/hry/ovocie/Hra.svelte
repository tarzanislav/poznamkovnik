<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Ovocný sad: debnička 4 × 4, v ktorej sa rovnaké ovocie spája na väčšie. Pravidlá sú v logika.ts. -->
<script lang="ts">
  import { untrack } from 'svelte'
  import { vybuch } from '../iskry'
  import { novyZarodok } from '../nahoda'
  import Nastroj from '../Nastroj.svelte'
  import { obrazokHry, pripravObrazky } from '../obrazky'
  import { animuj, malyPohyb } from '../pohyb'
  import type { Stol } from '../rozhranie'
  import { htxt } from '../texty.svelte'
  import Udaj from '../Udaj.svelte'
  import { zahraj, zahrajSilno } from '../zvuky.svelte'
  import { ISKRY, OBRAZKY_OVOCIA, ODTIENE } from './kresby'
  import { daSaTahat, N, NAJVACSIE, novySad, OVOCIE, platny, type Smer, type StavSadu, tahaj } from './logika'

  let { stol }: { stol: Stol<StavSadu> } = $props()

  const t = $derived(htxt().ovocie)
  const s = $derived(htxt().stol)
  void pripravObrazky(OBRAZKY_OVOCIA)
  const pozadie = obrazokHry('sad')

  /** Kúsok ovocia v debničke; `id` drží prvok, kým sa posúva. */
  interface Kus {
    readonly id: number
    readonly druh: number
    readonly kde: number
    /** Ako pribudol: `novy` vyrástol, `spoj` vznikol spojením, `zber` letí do koša; `preč` dobieha pod nový. */
    readonly ako?: 'novy' | 'spoj' | 'zber' | 'prec'
  }
  let dalsie = 0
  const zPola = (pole: readonly number[], ako?: 'novy'): Kus[] => pole.flatMap((druh, kde) => (druh ? [{ id: dalsie++, druh, kde, ...(ako && { ako }) }] : []))

  let stav = $state.raw<StavSadu>(untrack(() => (platny(stol.ulozene) ? stol.ulozene : novySad(novyZarodok()))))
  let kusy = $state.raw<readonly Kus[]>(untrack(() => zPola(stav.pole, 'novy')))
  let predtym = $state.raw<readonly StavSadu[]>([])
  let skoncene = false
  let debnicka = $state<HTMLElement>()
  let plocha = $state<HTMLElement>()
  let upratanie: ReturnType<typeof setTimeout> | undefined
  /** Body, ktoré práve pribudli, vyletia nad debničku. */
  let pribudlo = $state.raw<{ readonly kluc: number; readonly body: number }>()
  let sprava = $state('')

  const zive = $derived(kusy.filter((k) => k.ako !== 'prec' && k.ako !== 'zber'))

  const uprac = () => {
    clearTimeout(upratanie)
    upratanie = undefined
    if (kusy.some((k) => k.ako === 'prec' || k.ako === 'zber')) kusy = zive
  }
  $effect(() => () => clearTimeout(upratanie))

  function stredPolicka(kde: number): readonly [number, number] {
    const o = debnicka!.getBoundingClientRect()
    const d = o.width / N
    return [o.left + ((kde % N) + 0.5) * d, o.top + (Math.floor(kde / N) + 0.5) * d]
  }

  function posun(smer: Smer) {
    if (!stol.bezi || skoncene) return
    const v = tahaj(stav, smer)
    if (!v) {
      const [x, y] = { hore: [0, -1], dole: [0, 1], vlavo: [-1, 0], vpravo: [1, 0] }[smer] as [number, number]
      return void animuj(debnicka, [{ translate: '0 0' }, { translate: `${x * 5}px ${y * 5}px` }, { translate: '0 0' }], { duration: 170 })
    }
    uprac()
    predtym = [...predtym.slice(-40), stav]
    const prvyRaz = v.stav.najvacsie > stav.najvacsie && v.stav.najvacsie > 2
    stav = v.stav
    const { pohyby, spojenia, body } = v.posun
    const kam = new Map(pohyby.map((p) => [p.od, p.kam]))
    const spojene = new Set(spojenia.map((x) => x.kde))
    const podla = new Map(zive.map((k) => [k.kde, k]))
    const ostali: Kus[] = []
    for (const [od, k] of podla) {
      const ciel = kam.get(od) ?? od
      // Na políčko, kde sa spájalo, môže po zbere prísť aj tretí kus; ten ostáva.
      const zanika = spojene.has(ciel) && spojenia.some((x) => x.kde === ciel && x.druh === k.druh + 1)
      ostali.push({ id: k.id, druh: k.druh, kde: ciel, ...(zanika && { ako: 'prec' as const }) })
    }
    for (const x of spojenia) ostali.push(x.druh > NAJVACSIE ? { id: dalsie++, druh: NAJVACSIE, kde: x.kde, ako: 'zber' } : { id: dalsie++, druh: x.druh, kde: x.kde, ako: 'spoj' })
    if (v.nove !== undefined) ostali.push({ id: dalsie++, druh: stav.pole[v.nove]!, kde: v.nove, ako: 'novy' })
    kusy = ostali
    upratanie = setTimeout(uprac, spojenia.some((x) => x.druh > NAJVACSIE) ? 620 : 150)
    stol.uloz(stav)

    if (spojenia.length === 0) zahraj('vyber')
    else {
      pribudlo = { kluc: dalsie, body }
      const naj = Math.max(...spojenia.map((x) => x.druh))
      if (naj > NAJVACSIE) zahrajSilno('hviezda', [20, 40, 20, 40, 60])
      else if (prvyRaz && naj >= 4) zahrajSilno('hviezda', 22)
      else if (spojenia.length > 1) zahraj('dvojica', Math.min(4, spojenia.length - 1 + Math.floor(naj / 4)))
      else zahraj('bod', naj - 2)
      if (!malyPohyb()) {
        setTimeout(() => {
          if (!debnicka) return
          const d = debnicka.clientWidth / N
          for (const x of spojenia) {
            const [px, py] = stredPolicka(x.kde)
            const velke = x.druh > NAJVACSIE || (prvyRaz && x.druh === naj)
            vybuch(px, py, { farby: ISKRY[Math.min(x.druh, NAJVACSIE) - 1]!, pocet: velke ? 30 : 9 + x.druh, sila: d * (velke ? 4 : 2), velkost: d * 0.035, kruh: velke || x.druh > 3 })
          }
        }, 105)
      }
    }
    const mena = [...new Set(spojenia.map((x) => x.druh))].map((d) => (d > NAJVACSIE ? t.zber : t.ovocie[OVOCIE[d - 1]!]))
    sprava = [...mena, `${s.body}: ${stav.body}`].join(', ')

    if (!daSaTahat(stav.pole)) {
      skoncene = true
      const naj = stav.najvacsie
      stol.koniec({ vyhra: naj === NAJVACSIE, hodnota: stav.body, ...(naj < NAJVACSIE && { nadpis: t.plno }), text: stav.kosov > 0 ? t.kosov(stav.kosov) : t.najvacsie(t.ovocie[OVOCIE[naj - 1]!]) }, 1300)
    }
  }

  function vrat() {
    const pred = predtym.at(-1)
    if (!pred || !stol.bezi || skoncene) return
    clearTimeout(upratanie)
    predtym = predtym.slice(0, -1)
    stav = pred
    kusy = zPola(pred.pole)
    pribudlo = undefined
    zahraj('spat')
    stol.uloz(stav)
    void animuj(debnicka, [{ transform: 'scale(0.985)', filter: 'brightness(1.12)' }, { transform: 'none', filter: 'none' }], { duration: 220 })
  }

  const KLAVESY: Readonly<Record<string, Smer>> = { ArrowUp: 'hore', ArrowDown: 'dole', ArrowLeft: 'vlavo', ArrowRight: 'vpravo' }
  function klaves(e: KeyboardEvent) {
    if (!stol.bezi || e.altKey) return
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') return e.preventDefault(), vrat()
    const smer = KLAVESY[e.key]
    if (!smer || e.ctrlKey || e.metaKey) return
    e.preventDefault()
    posun(smer)
  }

  /** Ťah sa urobí hneď, ako prst prejde kúsok cesty; nečaká, kým sa zdvihne. */
  let prst: { readonly id: number; readonly x: number; readonly y: number } | undefined
  function dolu(e: PointerEvent) {
    if (prst || e.button !== 0) return
    prst = { id: e.pointerId, x: e.clientX, y: e.clientY }
    plocha?.setPointerCapture(e.pointerId)
  }
  function hyb(e: PointerEvent) {
    if (!prst || e.pointerId !== prst.id) return
    const [dx, dy] = [e.clientX - prst.x, e.clientY - prst.y]
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 26) return
    prst = undefined
    posun(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'vpravo' : 'vlavo') : dy > 0 ? 'dole' : 'hore')
  }
  const hotovo = () => (prst = undefined)
</script>

<svelte:window onkeydown={klaves} />

<div class="sad">
  <div class="udaje">
    <Udaj popis={s.body} hodnota={stav.body} skok />
    {#if stav.kosov > 0}<Udaj popis={t.kos} hodnota={stav.kosov} skok />{/if}
  </div>

  <div class="plocha" class:obraz={pozadie} style:--obraz={pozadie ? `url("${pozadie}")` : undefined} bind:this={plocha} onpointerdown={dolu} onpointermove={hyb} onpointerup={hotovo} onpointercancel={hotovo} role="presentation">
    {#if !pozadie}
      <svg class="krajina" viewBox="0 0 400 400" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
        <circle class="slnko" cx="268" cy="46" r="21" />
        {#each [[142, 34, 1], [196, 70, 0.7], [44, 58, 0.9], [350, 40, 1.1]] as [x, y, k], i (i)}<path class="oblak" transform="translate({x} {y}) scale({k})" d="M-22 8c-9 0-10-12-1-13 1-11 15-13 20-5 9-5 18 1 16 8 9 0 9 10 1 10z" />{/each}
        <path class="kopec k1" d="M0 262c60-46 120-50 190-18s140 20 210-22v178H0z" />
        {#each [[34, 246, 0.8], [88, 232, 0.62], [300, 240, 0.7], [356, 226, 0.9]] as [x, y, k], i (i)}
          <g transform="translate({x} {y}) scale({k})">
            <path class="kmen" d="M-4 0C-3-14-4-24-6-30h12C4-24 3-14 5 0z" />
            <path class="koruna" d="M0-84c16-4 30 7 30 21 9 8 6 24-7 27C14-28-16-27-23-36c-14-3-16-20-7-27 0-14 14-25 30-21z" />
            <path class="koruna svetla" d="M-5-78c10-3 20 2 22 12-10 0-16 6-26 5-8-1-12 1-14 3 0-11 8-18 18-20z" />
            {#each [[-14, -58], [8, -64], [18, -48], [-3, -46], [-20, -45]] as [a, b], j (j)}<circle class="plod p{(i + j) % 3}" cx={a} cy={b} r="4.4" />{/each}
          </g>
        {/each}
        <path class="kopec k2" d="M0 300c70-38 150-34 220-10s120 20 180-8v118H0z" />
        <path class="kopec k3" d="M0 348c80-26 130-16 200-4s140 6 200-14v70H0z" />
        {#each [[26, 372], [70, 384], [122, 370], [188, 386], [246, 374], [300, 384], [352, 368], [384, 386]] as [x, y], i (i)}
          <g transform="translate({x} {y})" class="kvietok q{i % 3}"><circle cx="-3" r="2.6" /><circle cx="3" r="2.6" /><circle cy="-3" r="2.6" /><circle cy="3" r="2.6" /><circle class="stred" r="2" /></g>
        {/each}
      </svg>
    {/if}
    <div class="ram">
      <div class="debnicka" bind:this={debnicka} role="group" aria-label={t.debnicka}>
        {#each { length: N * N } as _, i (i)}<span class="jamka"></span>{/each}
        {#each kusy as k (k.id)}
          <span
            class="kus {k.ako ?? ''}"
            class:vzacny={k.druh >= 9}
            style:--c={k.kde % N}
            style:--r={Math.floor(k.kde / N)}
            style:--o={ODTIENE[k.druh - 1]}
            role={k.ako === 'prec' || k.ako === 'zber' ? undefined : 'img'}
            aria-hidden={k.ako === 'prec' || k.ako === 'zber' ? 'true' : undefined}
            aria-label={k.ako === 'prec' || k.ako === 'zber' ? undefined : t.policko(Math.floor(k.kde / N) + 1, (k.kde % N) + 1, t.ovocie[OVOCIE[k.druh - 1]!])}
          >
            <span class="dlazdica"><img src={OBRAZKY_OVOCIA[k.druh - 1]} alt="" draggable="false" /></span>
          </span>
        {/each}
      </div>
      {#key pribudlo?.kluc}{#if pribudlo}<span class="pribudlo cisla" aria-hidden="true">+{pribudlo.body}</span>{/if}{/key}
    </div>
  </div>
  <p class="len-citacka" role="status">{sprava}</p>

  <div class="spodok">
    <!-- Čísla na políčkach nie sú, preto je tu rad, podľa ktorého ovocie rastie. -->
    <ol class="rad" aria-label={t.rad}>
      {#each OVOCIE as d, i (d)}
        <li class:mam={i < stav.najvacsie} class:teraz={i === stav.najvacsie - 1} aria-label={t.ovocie[d]} style:--o={ODTIENE[i]}><img src={OBRAZKY_OVOCIA[i]} alt="" draggable="false" /></li>
      {/each}
    </ol>
    <div class="nastroje"><Nastroj ikona="spat" text={s.vratit} klik={vrat} vypnute={predtym.length === 0} /></div>
  </div>
</div>

<style>
  .sad {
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
    justify-content: center;
    gap: 8px;
  }
  .plocha {
    --n1: oklch(88% calc(0.06 * var(--cs)) 225);
    --n2: oklch(95% calc(0.045 * var(--cs)) 95);
    --slnko: oklch(93% calc(0.11 * var(--cs)) 92);
    --k1: oklch(83% calc(0.085 * var(--cs)) 138);
    --k2: oklch(76% calc(0.115 * var(--cs)) 136);
    --k3: oklch(68% calc(0.13 * var(--cs)) 138);
    --koruna: oklch(61% calc(0.13 * var(--cs)) 142);
    --koruna-s: oklch(72% calc(0.14 * var(--cs)) 132);
    --kmen: oklch(48% calc(0.07 * var(--cs)) 55);
    position: relative;
    display: grid;
    flex: 1;
    place-items: center;
    min-height: 0;
    overflow: hidden;
    border-radius: 22px;
    background: linear-gradient(var(--n1), var(--n2) 72%);
    box-shadow: inset 0 0 0 1px oklch(30% 0.04 200 / 0.14), inset 0 2px 0 oklch(100% 0 0 / 0.5);
    container-type: size;
    cursor: grab;
    touch-action: none;
  }
  .plocha.obraz {
    background: var(--obraz) center / cover;
  }
  :global([data-rezim='noc']) .plocha {
    --n1: oklch(25% calc(0.055 * var(--cs)) 268);
    --n2: oklch(38% calc(0.06 * var(--cs)) 250);
    --slnko: oklch(91% calc(0.045 * var(--cs)) 95);
    --k1: oklch(35% calc(0.05 * var(--cs)) 170);
    --k2: oklch(31% calc(0.055 * var(--cs)) 160);
    --k3: oklch(26% calc(0.05 * var(--cs)) 155);
    --koruna: oklch(30% calc(0.06 * var(--cs)) 155);
    --koruna-s: oklch(38% calc(0.07 * var(--cs)) 150);
    --kmen: oklch(26% calc(0.035 * var(--cs)) 55);
    box-shadow: inset 0 0 0 1px oklch(100% 0 0 / 0.08);
  }
  .krajina {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    filter: var(--cf);
    pointer-events: none;
  }
  .slnko {
    fill: var(--slnko);
  }
  .oblak {
    fill: oklch(100% 0 0 / 0.72);
  }
  :global([data-rezim='noc']) .oblak {
    fill: oklch(70% 0.03 262 / 0.24);
  }
  .k1 {
    fill: var(--k1);
  }
  .k2 {
    fill: var(--k2);
  }
  .k3 {
    fill: var(--k3);
  }
  .kmen {
    fill: var(--kmen);
  }
  .koruna {
    fill: var(--koruna);
  }
  .svetla {
    fill: var(--koruna-s);
  }
  .p0,
  .q0 {
    fill: oklch(64% 0.19 25);
  }
  .p1,
  .q1 {
    fill: oklch(80% 0.15 78);
  }
  .p2 {
    fill: oklch(58% 0.14 320);
  }
  .q2 {
    fill: oklch(97% 0.01 90);
  }
  .stred {
    fill: oklch(88% 0.16 92);
  }
  :global([data-rezim='noc']) :is(.plod, .kvietok) {
    opacity: 0.55;
  }

  /* Drevená debnička: dosky po stranách, vnútri tmavšie dno s priehradkami. */
  .ram {
    --m: min(100cqw - 14px, 100cqh - 14px, 660px);
    --g: calc(var(--m) * 0.018);
    position: relative;
    width: var(--m);
    height: var(--m);
    padding: calc(var(--m) * 0.034);
    border-radius: calc(var(--m) * 0.062);
    background:
      repeating-linear-gradient(91deg, transparent 0 11px, oklch(40% 0.06 55 / 0.1) 11px 12px, transparent 12px 27px, oklch(40% 0.06 55 / 0.07) 27px 29px),
      linear-gradient(oklch(82% calc(0.085 * var(--cs)) 74), oklch(68% calc(0.1 * var(--cs)) 62));
    box-shadow: inset 0 2px 0 oklch(100% 0 0 / 0.5), inset 0 -4px 0 oklch(50% calc(0.085 * var(--cs)) 55), 0 calc(var(--m) * 0.014) calc(var(--m) * 0.045) oklch(22% 0.05 130 / 0.42), 0 2px 4px oklch(22% 0.05 130 / 0.35);
  }
  :global([data-rezim='noc']) .ram {
    background:
      repeating-linear-gradient(91deg, transparent 0 11px, oklch(15% 0.03 55 / 0.2) 11px 12px, transparent 12px 27px, oklch(15% 0.03 55 / 0.14) 27px 29px),
      linear-gradient(oklch(50% calc(0.065 * var(--cs)) 66), oklch(38% calc(0.06 * var(--cs)) 58));
    box-shadow: inset 0 2px 0 oklch(100% 0 0 / 0.2), inset 0 -4px 0 oklch(27% calc(0.045 * var(--cs)) 55), 0 calc(var(--m) * 0.014) calc(var(--m) * 0.045) oklch(8% 0.03 260 / 0.6);
  }
  .debnicka {
    position: relative;
    display: grid;
    grid-template: repeat(4, minmax(0, 1fr)) / repeat(4, minmax(0, 1fr));
    gap: var(--g);
    width: 100%;
    height: 100%;
  }
  .jamka {
    border-radius: 19%;
    background: linear-gradient(oklch(51% calc(0.07 * var(--cs)) 58), oklch(59% calc(0.08 * var(--cs)) 62));
    box-shadow: inset 0 3px 7px oklch(25% 0.06 50 / 0.55), inset 0 -1px 0 oklch(100% 0 0 / 0.22);
  }
  :global([data-rezim='noc']) .jamka {
    background: linear-gradient(oklch(25% calc(0.035 * var(--cs)) 55), oklch(31% calc(0.04 * var(--cs)) 60));
    box-shadow: inset 0 3px 7px oklch(8% 0.03 50 / 0.6), inset 0 -1px 0 oklch(100% 0 0 / 0.1);
  }
  .kus {
    position: absolute;
    top: 0;
    left: 0;
    z-index: 2;
    width: calc((100% - 3 * var(--g)) / 4);
    height: calc((100% - 3 * var(--g)) / 4);
    translate: calc(var(--c) * (100% + var(--g))) calc(var(--r) * (100% + var(--g)));
    transition: translate var(--rychlo) cubic-bezier(0.3, 0.1, 0.25, 1);
  }
  .dlazdica {
    --l: 94%;
    --s: 0.05;
    display: grid;
    place-items: center;
    width: 100%;
    height: 100%;
    border-radius: 19%;
    background:
      radial-gradient(70% 55% at 32% 14%, oklch(100% 0 0 / 0.75), transparent),
      linear-gradient(160deg, oklch(var(--l) calc(var(--s) * var(--cs)) var(--o)), oklch(calc(var(--l) - 11%) calc((var(--s) + 0.045) * var(--cs)) var(--o)));
    box-shadow: inset 0 2px 0 oklch(100% 0 0 / 0.85), inset 0 -4px 0 oklch(calc(var(--l) - 24%) calc((var(--s) + 0.05) * var(--cs)) var(--o)), 0 3px 6px oklch(20% 0.05 50 / 0.45);
  }
  :global([data-rezim='noc']) .dlazdica {
    --l: 48%;
    --s: 0.045;
    background:
      radial-gradient(70% 55% at 32% 14%, oklch(100% 0 0 / 0.16), transparent),
      linear-gradient(160deg, oklch(var(--l) calc(var(--s) * var(--cs)) var(--o)), oklch(calc(var(--l) - 11%) calc((var(--s) + 0.02) * var(--cs)) var(--o)));
    box-shadow: inset 0 2px 0 oklch(100% 0 0 / 0.22), inset 0 -4px 0 oklch(calc(var(--l) - 20%) calc((var(--s) + 0.02) * var(--cs)) var(--o)), 0 3px 6px oklch(5% 0.02 50 / 0.6);
  }
  /* Najvzácnejšie ovocie má zlatý lem. */
  .vzacny .dlazdica {
    outline: calc(var(--m) * 0.009) solid oklch(83% calc(0.15 * var(--cs)) 86);
    outline-offset: calc(var(--m) * -0.009);
  }
  .kus img {
    width: 86%;
    aspect-ratio: 1;
    object-fit: contain;
    filter: saturate(var(--cs)) drop-shadow(0 3px 2px oklch(20% 0.06 50 / 0.34));
    pointer-events: none;
  }
  .prec {
    z-index: 1;
  }
  .spoj,
  .zber {
    z-index: 3;
  }
  .novy .dlazdica {
    animation: vyrast var(--pohyb) cubic-bezier(0.2, 1.3, 0.4, 1) 95ms backwards;
  }
  .spoj .dlazdica {
    animation: spoj var(--pohyb) cubic-bezier(0.25, 0.9, 0.35, 1) 90ms backwards;
  }
  .zber .dlazdica {
    animation: zber calc(var(--pohyb) * 2.4) cubic-bezier(0.4, 0, 0.3, 1) 90ms both;
  }
  @keyframes vyrast {
    from {
      opacity: 0;
      transform: scale(0.3);
    }
  }
  @keyframes spoj {
    0% {
      opacity: 0;
      transform: scale(0.7);
    }
    20% {
      opacity: 1;
    }
    55% {
      transform: scale(1.19) rotate(-2.5deg);
    }
  }
  @keyframes zber {
    35% {
      opacity: 1;
      transform: scale(1.5) rotate(-8deg);
    }
    100% {
      opacity: 0;
      transform: translateY(-160%) scale(0.5) rotate(20deg);
    }
  }
  .pribudlo {
    position: absolute;
    top: calc(var(--m) * -0.02);
    right: 50%;
    z-index: 5;
    padding: 2px 12px;
    border-radius: 999px;
    background: var(--papier);
    box-shadow: var(--hrana), var(--tien-2);
    color: var(--text);
    font-size: min(1.25rem, 30px);
    font-weight: 760;
    translate: 50% 0;
    opacity: 0;
    animation: vyletni calc(var(--pohyb) * 4) var(--krivka);
    pointer-events: none;
  }
  @keyframes vyletni {
    0% {
      opacity: 0;
      transform: translateY(16px) scale(0.7);
    }
    22%,
    60% {
      opacity: 1;
      transform: none;
    }
    100% {
      opacity: 0;
      transform: translateY(-14px);
    }
  }

  .spodok {
    display: flex;
    flex: none;
    flex-direction: column;
    gap: 8px;
  }
  .rad {
    display: grid;
    grid-template-columns: repeat(11, minmax(0, 1fr));
    align-items: center;
    margin: 0;
    padding: 5px 6px;
    border-radius: 16px;
    background: var(--papier);
    box-shadow: var(--hrana), var(--tien-1);
    list-style: none;
  }
  .rad li {
    position: relative;
    display: grid;
    place-items: center;
    aspect-ratio: 1;
    border-radius: 30%;
  }
  .rad img {
    width: 88%;
    aspect-ratio: 1;
    object-fit: contain;
    filter: grayscale(1) brightness(1.15);
    opacity: 0.26;
    transition: opacity var(--pohyb), filter var(--pohyb);
  }
  .rad .mam img {
    filter: var(--cf);
    opacity: 1;
  }
  .teraz {
    background: oklch(88% calc(0.07 * var(--cs)) var(--o));
    box-shadow: inset 0 0 0 2px oklch(66% calc(0.12 * var(--cs)) var(--o));
  }
  :global([data-rezim='noc']) .teraz {
    background: oklch(42% calc(0.06 * var(--cs)) var(--o));
  }
  @media (min-width: 900px), (max-height: 560px) and (min-width: 560px) {
    .sad {
      display: grid;
      grid-template: auto auto minmax(0, 1fr) / minmax(0, 1fr) clamp(170px, 24%, 250px);
      gap: 14px 18px;
    }
    .plocha {
      grid-row: 1 / 4;
    }
    .udaje,
    .spodok {
      grid-column: 2;
    }
    .rad {
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 4px;
      padding: 10px;
      border-radius: 20px;
    }
  }
  @media (max-height: 560px) and (min-width: 560px) {
    .rad {
      grid-template-columns: repeat(6, minmax(0, 1fr));
      gap: 0;
      padding: 4px;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .zber {
      display: none;
    }
  }
</style>
