<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Osemsmerovka: slovo sa označí ťahom prsta a ostane zafarbené. Komu ťahanie nejde, ťukne na prvé a na posledné písmeno;
     rovnako funguje klávesnica. -->
<script lang="ts">
  import { untrack } from 'svelte'
  import { vzhlad } from '../../../lib/vzhlad.svelte'
  import { vybuch } from '../iskry'
  import { nahodaZo, novyZarodok } from '../nahoda'
  import Nastroj from '../Nastroj.svelte'
  import { animuj } from '../pohyb'
  import type { Stol } from '../rozhranie'
  import { htxt } from '../texty.svelte'
  import Udaj from '../Udaj.svelte'
  import { casom } from '../zaznam'
  import { zahraj, zahrajSilno } from '../zvuky.svelte'
  import { ciara, najdi, platny, prichyt, type StavOsemsmerovky, type Velkost, vyrob } from './logika'
  import type { Tema } from './slova'

  let { stol }: { stol: Stol<StavOsemsmerovky> } = $props()
  const t = $derived(htxt().osemsmerovka)
  const s = $derived(htxt().stol)
  /** Odtiene zvýrazňovačov; susedné poradia sa nepodobajú. */
  const ODTIENE = [150, 75, 250, 20, 305, 195, 110, 345, 225, 50, 275, 170]

  const u0 = untrack(() => stol.ulozene)
  let stav = $state.raw<StavOsemsmerovky>(untrack(() => (platny(u0) ? u0 : vyrob(vzhlad.teraz.jazyk, stol.volby['tema'] as Tema, stol.obtaznost as Velkost, nahodaZo(novyZarodok())))))
  const n = untrack(() => stav.n)
  const znaky = untrack(() => [...stav.pismena])
  let mriezka: HTMLElement
  let od = $state<number>()
  let po = $state<number>()
  let taha = false
  let zameriava = $state(0)
  let rada = $state<number>()
  const oznacene = $derived(new Set(od === undefined ? [] : (ciara(n, od, po ?? od) ?? [od])))
  const poradie = (i: number) => stav.najdene.indexOf(i)
  const odtien = (i: number) => ODTIENE[i % ODTIENE.length]!

  const bod = (e: PointerEvent): [number, number] => {
    const o = mriezka.getBoundingClientRect()
    return [((e.clientX - o.left) / o.width) * n - 0.5, ((e.clientY - o.top) / o.height) * n - 0.5]
  }
  const pole = ([x, y]: [number, number]) => Math.max(0, Math.min(n - 1, Math.round(y))) * n + Math.max(0, Math.min(n - 1, Math.round(x)))

  function dole(e: PointerEvent) {
    if (!stol.bezi || e.button > 0) return
    mriezka.setPointerCapture(e.pointerId)
    const p = pole(bod(e))
    rada = undefined
    zameriava = p
    // Druhé ťuknutie ukončí slovo, ktoré sa začalo prvým.
    if (od !== undefined && od !== p && ciara(n, od, p)) {
      po = p
      return
    }
    od = po = p
    taha = true
    zahraj('vyber')
  }
  function pohyb(e: PointerEvent) {
    if (!taha || od === undefined) return
    const k = prichyt(n, od, ...bod(e))
    if (k === po) return
    po = k
    zahraj('vyber')
  }
  function hore() {
    taha = false
    if (od !== undefined && po !== undefined && po !== od) over()
  }
  function over() {
    const [a, b] = [od!, po!]
    od = po = undefined
    const i = najdi(stav, a, b)
    const kde = ciara(n, a, b) ?? []
    if (i < 0 || stav.najdene.includes(i)) {
      zahraj('spat')
      for (const q of kde) void animuj(mriezka.children[q], [0, -3, 3, 0].map((x) => ({ transform: `translateX(${x}px)` })), { duration: 180, easing: 'linear' })
      return
    }
    stav = { ...stav, najdene: [...stav.najdene, i] }
    const o = mriezka.getBoundingClientRect()
    const f = `oklch(78% 0.15 ${odtien(i)})`
    kde.forEach((q, j) => {
      void animuj(mriezka.children[q], [{ transform: 'none' }, { transform: 'translateY(-22%) scale(1.28)', offset: 0.45 }, { transform: 'none' }], { duration: 420, delay: j * 45 })
      vybuch(o.left + (((q % n) + 0.5) * o.width) / n, o.top + ((Math.floor(q / n) + 0.5) * o.height) / n, { pocet: 5, sila: 90, farby: [f, '#ffffff'], velkost: 2.4, kruh: false })
    })
    if (stav.najdene.length === stav.slova.length) {
      zahrajSilno('hviezda', [20, 40, 20])
      return stol.koniec({ vyhra: true, pomoci: stav.pomoci }, 1200)
    }
    zahrajSilno('dvojica', 12, Math.min(4, stav.najdene.length - 1))
    stol.uloz(stav)
  }
  function pomoz() {
    const i = stav.slova.findIndex((x, j) => !stav.najdene.includes(j) && x.od !== rada)
    if (i < 0 || !stol.bezi) return
    rada = stav.slova[i]!.od
    od = po = undefined
    stav = { ...stav, pomoci: stav.pomoci + 1 }
    zahraj('pomoc')
    stol.uloz(stav)
  }
  function klaves(e: KeyboardEvent) {
    if (e.key === 'Escape' && od !== undefined) return e.stopPropagation(), void (od = po = undefined)
    const krok = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]
    if (!krok) return
    e.preventDefault()
    const [x, y] = [(zameriava % n) + krok[0]!, Math.floor(zameriava / n) + krok[1]!]
    if (x < 0 || y < 0 || x >= n || y >= n) return
    zameriava = y * n + x
    if (od !== undefined) po = prichyt(n, od, x, y)
    ;(mriezka.children[zameriava] as HTMLElement).focus()
  }
  function enter(p: number) {
    if (!stol.bezi) return
    if (od === undefined) return (od = po = p), zahraj('vyber')
    if (po === od) return void (od = po = undefined)
    over()
  }
  const usecka = (a: number, b: number) => `M${(a % n) + 0.5} ${Math.floor(a / n) + 0.5}L${(b % n) + 0.501} ${Math.floor(b / n) + 0.5}`
</script>

<div class="hra">
  <div class="udaje">
    <Udaj popis={s.cas} ikona="hodiny" hodnota={casom(stol.sekund)} />
    <Udaj popis={t.najdene} ikona="kontrola" hodnota="{stav.najdene.length}/{stav.slova.length}" />
  </div>
  <div class="plocha">
    <div class="list" style:--n={n}>
      <svg viewBox="0 0 {n} {n}" aria-hidden="true">
        {#each stav.najdene as i (i)}<path d={usecka(stav.slova[i]!.od, stav.slova[i]!.do)} class="najdena" style:--o={odtien(i)} />{/each}
        {#if od !== undefined}<path d={usecka(od, po ?? od)} class="taham" />{/if}
      </svg>
      <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
      <div class="mriezka" bind:this={mriezka} role="group" aria-label={t.mriezka} onpointerdown={dole} onpointermove={pohyb} onpointerup={hore} onpointercancel={() => ((taha = false), (od = po = undefined))} onkeydown={klaves}>
        {#each znaky as z, p (p)}
          <button type="button" class:oznacene={oznacene.has(p)} class:rada={rada === p} tabindex={p === zameriava ? 0 : -1} aria-label={`${z}, ${htxt().rady.pole(Math.floor(p / n) + 1, (p % n) + 1)}`} aria-pressed={od === p || undefined} onfocus={() => (zameriava = p)} onclick={(e) => e.detail === 0 && enter(p)}>{z}</button>
        {/each}
      </div>
    </div>
  </div>
  <div class="spodok">
    <ul>
      {#each stav.slova as x, i (x.slovo)}
        {@const ma = poradie(i) >= 0}
        <li class:ma style:--o={odtien(i)}>{x.slovo}{#if ma}<span class="len-citacka">, {t.najdene}</span>{/if}</li>
      {/each}
    </ul>
    <Nastroj ikona="pomoc" text={s.pomoc} klik={pomoz} />
  </div>
</div>

<style>
  .hra {
    --l: 84%;
    --c: 0.13;
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: 10px;
    justify-content: center;
    min-height: 0;
  }
  :global([data-rezim='noc']) .hra {
    --l: 48%;
    --c: 0.11;
  }
  .udaje {
    display: flex;
    flex: none;
    justify-content: center;
    gap: 8px;
  }
  /* Štvorec na šírku obrazovky, aby zoznam slov ostal pri ňom. */
  .plocha {
    display: grid;
    flex: 0 1 min(100vw - 16px, 680px);
    place-items: center;
    min-height: 0;
    container-type: size;
  }
  .list {
    --m: min(100cqw, 100cqh, 680px);
    position: relative;
    width: var(--m);
    height: var(--m);
    border-radius: 22px;
    background: var(--lesk), var(--papier);
    box-shadow: var(--hrana), var(--tien-2);
  }
  svg,
  .mriezka {
    position: absolute;
    inset: 6px;
    width: calc(100% - 12px);
    height: calc(100% - 12px);
  }
  path {
    stroke-linecap: round;
    stroke-width: 0.78;
  }
  .najdena {
    stroke: oklch(var(--l) calc(var(--c) * var(--cs)) var(--o));
    animation: ukaz calc(var(--pohyb) * 1.4);
  }
  .taham {
    stroke: var(--pero);
    opacity: 0.32;
  }
  :global([data-rezim='noc']) .taham {
    stroke: #fff;
    opacity: 0.26;
  }
  .mriezka {
    display: grid;
    grid-template: repeat(var(--n), 1fr) / repeat(var(--n), 1fr);
    cursor: pointer;
    touch-action: none;
  }
  button {
    display: grid;
    place-items: center;
    min-width: 0;
    min-height: 0;
    margin: 0;
    padding: 0;
    border: 0;
    border-radius: 50%;
    background: none;
    color: var(--text);
    cursor: inherit;
    font-size: calc(var(--m) / var(--n) * 0.56);
    font-weight: 640;
    line-height: 1;
    transition: transform var(--rychlo) var(--krivka);
    user-select: none;
  }
  .oznacene {
    transform: scale(1.18);
  }
  .rada {
    box-shadow: inset 0 0 0 3px #2f86e6;
    animation: ziar calc(var(--pohyb) * 3.8) ease-in-out infinite alternate;
  }
  button:focus-visible {
    outline: 3px solid #1d63d8;
    outline-offset: -3px;
  }
  .spodok {
    display: flex;
    flex: none;
    align-items: center;
    justify-content: center;
    gap: 10px;
  }
  .spodok > :global(button) {
    flex: none;
    width: 84px;
  }
  ul {
    display: flex;
    flex-wrap: wrap;
    gap: 5px;
    margin: 0;
    padding: 0;
    list-style: none;
  }
  li {
    padding: 4px 10px;
    border-radius: 12px;
    background: var(--papier);
    box-shadow: var(--hrana), var(--tien-1);
    font-size: clamp(0.875rem, 4vw, 1.0625rem);
    font-weight: 620;
    transition: background-color var(--pohyb);
  }
  .ma {
    background: oklch(var(--l) calc(var(--c) * var(--cs)) var(--o));
    box-shadow: none;
    text-decoration: line-through;
    text-decoration-thickness: 2px;
    animation: poskoc calc(var(--pohyb) * 1.6) var(--krivka);
  }
  @keyframes ukaz {
    from {
      opacity: 0;
    }
  }
  @keyframes poskoc {
    40% {
      transform: scale(1.14);
    }
  }
  @keyframes ziar {
    to {
      opacity: 0.45;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    button {
      transition-duration: 0s;
    }
    .najdena,
    .ma,
    .rada {
      animation-name: none;
    }
  }
  @media (min-width: 900px) {
    li {
      font-size: 1.0625rem;
    }
  }
  @media (max-height: 460px) {
    .hra {
      display: grid;
      grid-template: auto 1fr / auto 1fr;
    }
    .plocha {
      grid-row: 1 / 3;
      width: calc(100vh - 90px);
    }
  }
</style>
