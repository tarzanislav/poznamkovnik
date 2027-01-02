<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Program z kociek a polička. Kocka sa ťukne (pribudne tam, kde bliká čiara) alebo potiahne. Vedľa môže bežať ten istý
     program v Pythone alebo JavaScripte, riadok na riadku. -->
<script lang="ts">
  import { type Snippet, untrack } from 'svelte'
  import IkonaHry from '../IkonaHry.svelte'
  import { htxt } from '../texty.svelte'
  import { zahraj } from '../zvuky.svelte'
  import IkonaBloku from './IkonaBloku.svelte'
  import { bez, type Druh, kdeJe, miestoPri, type Miesto, najdi, novyBlok, pocet, type Podmienka, posun, presun, type Program, type Riadok, riadky as riadkyProgramu, riadokMiesta, skupina, vloz, zmen } from './program'
  import type { Uloha } from './urovne'
  import Zvyraznene from './Zvyraznene.svelte'

  let { uloha, program, zmena, upravuje, aktivny, zly, jazyk, naUpravu, plne, sprava }: {
    uloha: Uloha
    program: Program
    zmena: (p: Program) => void
    /** Robot stojí na začiatku a program sa dá meniť. */
    upravuje: boolean
    aktivny: string | undefined
    zly: string | undefined
    /** Jazyk kódu vedľa kociek. */
    jazyk: 'py' | 'js' | undefined
    /** Ťuknutie do programu po dobehnutí vráti robota na začiatok. */
    naUpravu: () => void
    /** Viac kociek sa už nezmestí. */
    plne: () => void
    /** Čo je pod programom namiesto poličky, kým robot beží. */
    sprava: Snippet
  } = $props()

  const t = $derived(htxt().robot)
  const sVlastnym = $derived(uloha.bloky!.includes('zavolaj'))
  const riadky = $derived(riadkyProgramu(program, sVlastnym))
  let vybrany = $state<number>()
  let kurzor = $state.raw<Miesto>(untrack(() => ({ kde: 'hlavny', i: program.hlavny.length })))
  const ciara = $derived(upravuje ? riadokMiesta(riadky, kurzor) : undefined)
  const blok = $derived(vybrany === undefined ? undefined : najdi(program, vybrany))

  /** Program, ktorý vznikol tu; iný prišiel zvonka (riešenie, vrátenie) a pokračuje sa na jeho konci. */
  let moj = untrack(() => program)
  const daj = (p: Program) => zmena((moj = p))

  let zoznam = $state<HTMLElement>()
  $effect(() => {
    const k = aktivny ?? zly
    if (k) zoznam?.querySelector(`[data-k="${k}"]`)?.scrollIntoView({ block: 'nearest', behavior: 'auto' })
  })
  // Po zmene zvonka (vrátenie, riešenie) nemusí vybraná kocka ani miesto existovať.
  $effect(() => {
    void program
    untrack(() => {
      if (vybrany !== undefined && !najdi(program, vybrany)) vybrany = undefined
      if (program !== moj || !riadokMiesta(riadky, kurzor)) kurzor = { kde: 'hlavny', i: program.hlavny.length }
    })
  })

  const obsahuje = (b: { telo?: unknown }) => b.telo !== undefined
  function pridaj(d: Druh, m: Miesto = kurzor) {
    if (uloha.strop !== undefined && pocet(program) >= uloha.strop) return plne()
    const b = novyBlok(d, uloha.podmienky?.[0])
    daj(vloz(program, m, b))
    kurzor = obsahuje(b) ? { kde: b.id, i: 0 } : { ...m, i: m.i + 1 }
    vybrany = undefined
    zahraj('poloz')
    requestAnimationFrame(() => zoznam?.querySelector(`[data-k="b${b.id}"]`)?.scrollIntoView({ block: 'nearest' }))
  }
  function vyber(r: Riadok) {
    if (!upravuje) naUpravu()
    zahraj('vyber')
    if (r.druh === 'blok') {
      const b = r.blok!
      vybrany = vybrany === b.id ? undefined : b.id
      kurzor = b.telo ? { kde: b.id, i: b.telo.length } : r.kam!
      requestAnimationFrame(() => zoznam?.querySelector(`[data-k="${r.kluc}"]`)?.scrollIntoView({ block: 'nearest' }))
    } else {
      vybrany = undefined
      kurzor = r.druh === 'inak' ? { ...r.kam!, i: r.blok!.inak!.length } : r.druh === 'def' ? { kde: 'vlastny', i: program.vlastny.length } : (r.kam ?? { kde: 'hlavny', i: program.hlavny.length })
    }
  }
  function zmaz() {
    if (vybrany === undefined) return
    const m = kdeJe(program, vybrany)!
    daj(bez(program, vybrany))
    kurzor = m
    vybrany = undefined
    zahraj('spat')
  }
  function posunVybrany(o: -1 | 1) {
    if (vybrany === undefined) return
    const p = posun(program, vybrany, o)
    if (p === program) return
    daj(p)
    const m = kdeJe(p, vybrany)!
    kurzor = { ...m, i: m.i + 1 }
    zahraj('vyber')
  }
  const nastav = (id: number, co: Parameters<typeof zmen>[2]) => (daj(zmen(program, id, co)), zahraj('vyber'))

  // ───────── Ťahanie ─────────
  interface Tah {
    readonly pointer: number
    readonly druh?: Druh
    readonly id?: number
    readonly x0: number
    readonly y0: number
    x: number
    y: number
    ide: boolean
    kam: Miesto | undefined
  }
  let tah = $state<Tah>()
  let predtymTahal = false

  function dole(e: PointerEvent, co: { druh: Druh } | { id: number }) {
    if (e.button !== 0 || !upravuje || tah) return
    tah = { pointer: e.pointerId, ...co, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, ide: false, kam: undefined }
    predtymTahal = false
  }
  function pohyb(e: PointerEvent) {
    if (!tah || e.pointerId !== tah.pointer) return
    tah.x = e.clientX
    tah.y = e.clientY
    if (!tah.ide && Math.hypot(e.clientX - tah.x0, e.clientY - tah.y0) < 7) return
    tah.ide = true
    const o = zoznam!.getBoundingClientRect()
    if (e.clientY < o.top + 30) zoznam!.scrollTop -= 8
    else if (e.clientY > o.bottom - 30 && e.clientY < o.bottom + 20) zoznam!.scrollTop += 8
    tah.kam = e.clientX > o.left - 30 && e.clientX < o.right + 30 && e.clientY > o.top - 20 && e.clientY < o.bottom + 24 ? podPrstom(e.clientY) : undefined
  }
  function podPrstom(y: number): Miesto {
    for (const el of zoznam!.querySelectorAll<HTMLElement>('[data-k]')) {
      const o = el.getBoundingClientRect()
      if (y > o.bottom) continue
      const r = riadky.find((x) => x.kluc === el.dataset['k'])
      if (r) return miestoPri(r, y > (o.top + o.bottom) / 2, program)
    }
    return { kde: 'hlavny', i: program.hlavny.length }
  }
  function hore(e: PointerEvent) {
    if (!tah || e.pointerId !== tah.pointer) return
    const { ide, kam, druh, id } = tah
    tah = undefined
    predtymTahal = ide
    if (!ide || e.type === 'pointercancel') return
    if (druh && kam) pridaj(druh, kam)
    else if (id !== undefined && kam) {
      const p = presun(program, id, kam)
      if (p !== program) (daj(p), zahraj('poloz'))
      const m = kdeJe(p, id)!
      kurzor = { ...m, i: m.i + 1 }
    } else if (id !== undefined) {
      // Kocka vytiahnutá z programu von sa zahodí.
      vybrany = id
      zmaz()
    }
  }
  /** Ťuknutie po ťahaní nie je ťuknutie. */
  const klik = (co: () => void) => () => (predtymTahal ? (predtymTahal = false) : co())
  const ciel = $derived(tah?.ide && tah.kam ? riadokMiesta(riadky, tah.kam) : undefined)

  function klaves(e: KeyboardEvent, r: Riadok) {
    if (e.target !== e.currentTarget) return
    if (e.key === 'Delete' || e.key === 'Backspace') {
      e.preventDefault()
      if (r.blok && r.druh === 'blok') ((vybrany = r.blok.id), zmaz())
    } else if (e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown') && r.blok) {
      e.preventDefault()
      vybrany = r.blok.id
      posunVybrany(e.key === 'ArrowUp' ? -1 : 1)
    } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault()
      const v = [...zoznam!.querySelectorAll<HTMLElement>('.ovladac')]
      v[v.indexOf(e.currentTarget as HTMLElement) + (e.key === 'ArrowUp' ? -1 : 1)]?.focus()
    }
  }
  /** Farebné pruhy vľavo: do ktorých blokov riadok patrí. */
  const pruhy = $derived.by(() => {
    const zasobnik: string[] = []
    return riadky.map((r) => {
      zasobnik.length = r.uroven
      const v = [...zasobnik]
      if (r.druh === 'def') zasobnik.push('vlastny')
      else if (r.blok && (r.druh === 'blok' || r.druh === 'inak')) zasobnik.push(skupina(r.blok.druh))
      return v
    })
  })
  const nazov = (r: Riadok) => (r.druh === 'def' ? t.def : r.druh === 'inak' ? t.inak : r.blok ? t.bloky[r.blok.druh] : '')
</script>

<svelte:window onpointermove={pohyb} onpointerup={hore} onpointercancel={hore} />

{#snippet volby(b: NonNullable<Riadok['blok']>)}
  {#if b.druh === 'opakuj'}
    <select aria-label={t.kolkokrat} disabled={!upravuje} value={String(b.krat)} onchange={(e) => nastav(b.id, { krat: e.currentTarget.value === 'n' ? 'n' : Number(e.currentTarget.value) })}>
      {#each [2, 3, 4, 5, 6, 7, 8, 9] as n (n)}<option value={String(n)}>{t.krat(n)}</option>{/each}
      {#if uloha.podlaN}<option value="n">{t.nkrat}</option>{/if}
    </select>
  {:else if b.ked}
    <select aria-label={t.podmienka} disabled={!upravuje} value={b.ked} onchange={(e) => nastav(b.id, { ked: e.currentTarget.value as Podmienka })}>
      {#each uloha.podmienky ?? [] as p (p)}<option value={p}>{t.ked[p]}</option>{/each}
    </select>
  {/if}
{/snippet}

<div class="kocky" class:s-kodom={jazyk}>
  <!-- svelte-ignore a11y_no_noninteractive_element_interactions, a11y_click_events_have_key_events -->
  <div class="zoznam" bind:this={zoznam} style:--hl={Math.max(...riadky.map((r) => r.uroven))} role="group" aria-label={t.program} onclick={(e) => e.target === e.currentTarget && upravuje && ((vybrany = undefined), (kurzor = { kde: 'hlavny', i: program.hlavny.length }))}>
    {#each riadky as r, i (r.kluc)}
      {@const s = r.druh === 'def' ? 'vlastny' : r.blok ? skupina(r.blok.druh) : ''}
      {@const c = tah?.ide ? ciel : ciara}
      <div class="radok r-{r.druh}" class:teraz={aktivny === r.kluc} class:zly={zly === r.kluc} class:tahany={tah?.ide && r.blok && tah.id === r.blok.id} data-k={r.kluc}>
        {#if c?.kluc === r.kluc && r.druh !== 'prazdne'}<i class="sem" class:dole={c.pod} class:silne={tah?.ide} style:--u={r.uroven}></i>{/if}
        <div class="lavy">
          {#each pruhy[i]! as p, j (j)}<i class="pruzok {p}"></i>{/each}
          {#if r.druh === 'blok' || r.druh === 'inak' || r.druh === 'def'}
            <div class="blok {s}" class:vybrany={r.druh === 'blok' && vybrany === r.blok!.id} class:hlava={r.druh === 'def' || r.druh === 'inak' || r.blok?.telo}>
              <button type="button" class="ovladac" aria-pressed={r.druh === 'blok' ? vybrany === r.blok!.id : undefined} onpointerdown={(e) => (e.pointerType === 'mouse' || jazyk) && r.druh === 'blok' && dole(e, { id: r.blok!.id })} onclick={klik(() => vyber(r))} onkeydown={(e) => klaves(e, r)}>
                <span class="znak"><IkonaBloku druh={r.druh === 'def' ? 'def' : r.druh === 'inak' || r.blok!.inak ? 'akinak' : r.blok!.druh} /></span><span class="slovo">{nazov(r)}</span>
              </button>
              {#if r.druh === 'blok'}<span class="volby">{@render volby(r.blok!)}</span>
                <span class="chvat" aria-hidden="true" onpointerdown={(e) => dole(e, { id: r.blok!.id })}><svg viewBox="0 0 12 20"><path d="M3 4h.01M9 4h.01M3 10h.01M9 10h.01M3 16h.01M9 16h.01" /></svg></span>
              {/if}
            </div>
          {:else if r.druh === 'prazdne'}
            <button type="button" class="ovladac miesto" class:tu={c?.kluc === r.kluc} onclick={klik(() => vyber(r))} onkeydown={(e) => klaves(e, r)}>{r.kam!.kde === 'hlavny' ? t.zacni : t.sem}</button>
          {:else if r.druh === 'koniec'}<i class="pata {s || 'vlastny'}"></i>{/if}
        </div>
        {#if jazyk}<code class:prazdny={(jazyk === 'py' ? r.py : r.js) === undefined}><Zvyraznene text={(jazyk === 'py' ? r.py : r.js) ?? ''} {jazyk} /></code>{/if}
      </div>
    {/each}
  </div>

  {#if blok && upravuje && !tah?.ide}
    <div class="lista" role="group" aria-label={t.bloky[blok.druh]}>
      <span class="volby-listy">{@render volby(blok)}</span>
      <button type="button" aria-label={t.vyssie} onclick={() => posunVybrany(-1)}><IkonaHry meno="hore" /></button>
      <button type="button" aria-label={t.nizsie} onclick={() => posunVybrany(1)}><IkonaHry meno="dole" /></button>
      <button type="button" class="kos" aria-label={t.zmazat} onclick={zmaz}><svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path d="M5 7.2h14M9.7 7V4.8h4.6V7M7 7.5l.8 11.7h8.4L17 7.5M10.3 11v5M13.7 11v5" /></svg></button>
    </div>
  {/if}
</div>

<div class="spodok">
  <div class="polica" class:jeden={uloha.bloky!.length < 5} class:skryta={!upravuje} role="group" aria-label={t.prikazy} inert={!upravuje}>
    {#each uloha.bloky! as d (d)}
      <button type="button" class={skupina(d)} onpointerdown={(e) => dole(e, { druh: d })} onclick={klik(() => pridaj(d))}><IkonaBloku druh={d} velkost={24} /><span>{t.polica[d]}</span></button>
    {/each}
  </div>
  {#if !upravuje}<div class="sprava">{@render sprava()}</div>{/if}
</div>

{#if tah?.ide}
  {@const d = tah.druh ?? najdi(program, tah.id!)?.druh ?? 'dopredu'}
  <div class="nesena {skupina(d)}" class:prec={!tah.kam && tah.id !== undefined} style:left="{tah.x}px" style:top="{tah.y}px" aria-hidden="true"><IkonaBloku druh={d} /><span>{t.polica[d]}</span></div>
{/if}

<style>
  .kocky {
    position: relative;
    display: flex;
    flex: 1;
    flex-direction: column;
    min-height: 0;
    container-type: inline-size;
  }
  .zoznam {
    flex: 1;
    min-height: 0;
    padding: 6px 6px 54px;
    overflow: hidden auto;
    overscroll-behavior: contain;
  }
  .radok {
    position: relative;
    scroll-margin-block: 6px 58px;
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    border-radius: 12px;
  }
  .s-kodom .radok {
    grid-template-columns: minmax(0, 11fr) minmax(0, 10fr);
  }
  .lavy {
    display: flex;
    gap: 0;
    min-width: 0;
    padding: 2px 0;
  }
  .pohyb { --b: 245; --bc: 0.125; --bl: 51%; }
  .veci { --b: 168; --bc: 0.095; --bl: 47%; }
  .cyklus { --b: 52; --bc: 0.125; --bl: 52%; }
  .ked { --b: 302; --bc: 0.16; --bl: 50%; }
  .vlastny { --b: 356; --bc: 0.165; --bl: 52%; }
  .pocet { --b: 28; --bc: 0.155; --bl: 50%; }
  .pruzok {
    flex: none;
    width: 10px;
    margin: -3px 8px -3px 4px;
    background: linear-gradient(90deg, oklch(calc(var(--bl) + 12%) calc(var(--bc) * var(--cs)) var(--b)), oklch(calc(var(--bl) - 2%) calc(var(--bc) * var(--cs)) var(--b)));
  }
  .blok {
    display: flex;
    flex: 1;
    align-items: stretch;
    min-width: 0;
    min-height: 44px;
    border-radius: 13px;
    background: linear-gradient(oklch(calc(var(--bl) + 7%) calc(var(--bc) * var(--cs)) var(--b)), oklch(calc(var(--bl) - 2%) calc(var(--bc) * var(--cs)) var(--b)));
    box-shadow: inset 0 1px 0 oklch(100% 0 0 / 0.45), inset 0 -3px 0 oklch(calc(var(--bl) - 13%) calc(var(--bc) * var(--cs)) var(--b)), 0 1px 3px oklch(20% 0.02 var(--b) / 0.3);
    color: #fff;
  }
  .hlava {
    border-bottom-left-radius: 0;
  }
  .ovladac {
    display: flex;
    flex: 1 1 62px;
    align-items: center;
    gap: 7px;
    min-width: 44px;
    min-height: 44px;
    padding: 2px 8px 4px 5px;
    border: 0;
    border-radius: inherit;
    background: none;
    color: inherit;
    font-size: min(1rem, 4.3vw);
    font-weight: 640;
    line-height: 1.1;
    text-align: left;
  }
  .znak {
    display: grid;
    flex: none;
    place-items: center;
    width: 32px;
    height: 32px;
    border-radius: 10px;
    background: oklch(100% 0 0 / 0.2);
    box-shadow: inset 0 1px 0 oklch(100% 0 0 / 0.3);
  }
  .slovo {
    min-width: 0;
  }
  .volby {
    display: flex;
    flex: 0 1 auto;
    align-items: center;
    min-width: 0;
    max-width: 62%;
  }
  select {
    min-width: 0;
    max-width: 100%;
    height: 44px;
    padding: 0 24px 0 10px;
    border: solid transparent;
    border-width: 4px 0;
    border-radius: 12px / 14px;
    background: linear-gradient(45deg, transparent 50%, #33414a 50%) calc(100% - 13px) 55% / 6px 6px no-repeat, linear-gradient(-45deg, transparent 50%, #33414a 50%) calc(100% - 8px) 55% / 6px 6px no-repeat, #fff;
    background-clip: padding-box;
    box-shadow: inset 0 1px 3px oklch(0% 0 0 / 0.3);
    color: #1d2a31;
    font: inherit;
    font-size: min(0.9375rem, 4vw);
    font-weight: 620;
    text-overflow: ellipsis;
    appearance: none;
  }
  select:disabled {
    opacity: 1;
  }
  .chvat {
    display: grid;
    flex: none;
    place-items: center;
    width: 44px;
    margin-left: -9px;
    cursor: grab;
    opacity: 0.75;
    touch-action: none;
  }
  .chvat svg {
    width: 12px;
    fill: none;
    stroke: currentColor;
    stroke-width: 3;
    stroke-linecap: round;
  }
  .vybrany {
    outline: 3px solid var(--text);
    outline-offset: 1px;
  }
  .miesto {
    flex: 1;
    justify-content: center;
    min-height: 44px;
    border: 2px dashed var(--obrys, var(--text-3));
    border-radius: 13px;
    color: var(--text-2);
    font-size: min(0.9375rem, 4vw);
    font-weight: 560;
    text-align: center;
  }
  .miesto.tu {
    border-color: var(--pero);
    background: var(--pero-jemne);
    color: var(--pero);
  }
  .r-koniec .lavy {
    padding: 0 0 2px;
  }
  .r-koniec {
    min-height: 15px;
  }
  .pata {
    width: min(38%, 110px);
    height: 13px;
    margin-top: -2px;
    border-radius: 0 0 9px 9px;
    background: linear-gradient(oklch(calc(var(--bl) + 2%) calc(var(--bc) * var(--cs)) var(--b)), oklch(calc(var(--bl) - 8%) calc(var(--bc) * var(--cs)) var(--b)));
  }
  .r-medzera {
    height: 18px;
  }
  .teraz {
    background: oklch(84% calc(0.16 * var(--cs)) 92);
    box-shadow: 0 0 0 3px oklch(84% calc(0.16 * var(--cs)) 92);
  }
  .zly {
    background: oklch(62% calc(0.2 * var(--cs)) 28);
    box-shadow: 0 0 0 4px oklch(62% calc(0.2 * var(--cs)) 28);
  }
  .tahany {
    opacity: 0.35;
  }
  .sem {
    position: absolute;
    top: -2px;
    right: 8px;
    left: calc(var(--u) * 22px);
    z-index: 2;
    height: 4px;
    border-radius: 9px;
    background: var(--pero);
    box-shadow: 0 0 0 1.5px var(--papier);
    animation: blika calc(var(--pohyb) * 5) ease-in-out infinite;
    pointer-events: none;
  }
  .sem.dole {
    top: auto;
    bottom: -2px;
  }
  .sem.silne {
    height: 7px;
    animation-name: none;
  }
  @keyframes blika {
    50% {
      opacity: 0.25;
    }
  }
  code {
    display: flex;
    align-items: center;
    min-width: 0;
    padding: 0 4px 0 10px;
    overflow: hidden;
    color: var(--text);
    font: 500 min(0.9375rem, 3.5cqw) / 1.2 ui-monospace, 'Cascadia Mono', Consolas, Menlo, 'Roboto Mono', monospace;
    white-space: pre;
  }
  .teraz code {
    color: #1f2325;
  }
  .lista {
    position: absolute;
    right: 8px;
    bottom: 6px;
    z-index: 3;
    display: flex;
    gap: 4px;
    align-items: center;
    padding: 3px;
    border-radius: 16px;
    background: var(--papier);
    box-shadow: var(--hrana), var(--tien-3);
  }
  .lista button {
    display: grid;
    place-items: center;
    width: 46px;
    height: 44px;
    padding: 0;
    border: 0;
    border-radius: 12px;
    background: var(--papier-2);
    color: var(--text);
  }
  .lista .kos {
    color: var(--chyba);
  }
  .kos path {
    fill: none;
    stroke: currentColor;
    stroke-width: 1.9;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  .volby-listy {
    display: none;
  }
  .lista select {
    height: 44px;
    max-width: 46cqw;
    background-color: #fff;
  }
  /* Stredne široko: kocka má značku a slovo, na čo sa pýta, je vidno v kóde a mení sa v lište. */
  @container (min-width: 461px) and (max-width: 660px) {
    .s-kodom .radok {
      grid-template-columns: minmax(0, 9fr) minmax(0, 11fr);
    }
    .s-kodom :is(.volby, .chvat) {
      display: none;
    }
    .s-kodom .ovladac {
      touch-action: none;
    }
    .s-kodom .volby-listy {
      display: flex;
    }
  }
  /* Na telefóne pri kóde ostanú z kociek len značky a kód dostane zvyšok. */
  @container (max-width: 460px) {
    .s-kodom .radok {
      grid-template-columns: auto minmax(0, 1fr);
    }
    .s-kodom .lavy {
      width: calc(50px + var(--hl) * 13px);
    }
    .s-kodom .pruzok {
      width: 7px;
      margin: -3px 4px -3px 2px;
    }
    .s-kodom .blok {
      flex: none;
      width: 46px;
    }
    .s-kodom :is(.slovo, .volby, .chvat) {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip-path: inset(50%);
    }
    .s-kodom .volby {
      display: none;
    }
    .s-kodom .miesto {
      flex: none;
      width: 46px;
      overflow: hidden;
      font-size: 0;
    }
    .s-kodom .ovladac {
      justify-content: center;
      padding: 2px 4px 4px;
      touch-action: none;
    }
    .s-kodom .pata {
      width: 40px;
    }
    .s-kodom .sem {
      left: calc(var(--u) * 13px);
      right: auto;
      width: 50px;
    }
    .s-kodom code {
      padding-left: 6px;
      font-size: min(0.875rem, 4cqw);
    }
    .s-kodom .volby-listy {
      display: flex;
    }
  }
  .spodok {
    position: relative;
    flex: none;
  }
  .polica {
    display: grid;
    grid-auto-columns: minmax(min-content, 1fr);
    grid-auto-flow: column;
    grid-template-rows: repeat(2, 50px);
    gap: 6px;
    padding: 3px 2px 5px;
    overflow: auto hidden;
    scrollbar-width: none;
    touch-action: pan-x;
  }
  .polica.jeden {
    grid-template-rows: 56px;
  }
  .polica button {
    display: flex;
    flex-direction: column;
    gap: 2px;
    align-items: center;
    justify-content: center;
    min-width: 60px;
    padding: 3px 5px 5px;
    border: 0;
    border-radius: 14px;
    background: linear-gradient(oklch(calc(var(--bl) + 8%) calc(var(--bc) * var(--cs)) var(--b)), oklch(calc(var(--bl) - 2%) calc(var(--bc) * var(--cs)) var(--b)));
    box-shadow: inset 0 1px 0 oklch(100% 0 0 / 0.5), inset 0 -3px 0 oklch(calc(var(--bl) - 13%) calc(var(--bc) * var(--cs)) var(--b)), 0 2px 4px oklch(20% 0.02 var(--b) / 0.28);
    color: #fff;
    font-size: 0.8125rem;
    font-weight: 650;
    line-height: 1.05;
    white-space: nowrap;
  }
  .polica button:active {
    transform: translateY(1px) scale(0.97);
  }
  /* Kým robot beží, polička ustúpi a program má viac miesta. */
  .skryta {
    display: none;
  }
  .sprava {
    display: grid;
    min-height: 64px;
  }
  .nesena {
    position: fixed;
    z-index: 60;
    display: flex;
    gap: 8px;
    align-items: center;
    padding: 9px 14px;
    border-radius: 14px;
    background: oklch(var(--bl) calc(var(--bc) * var(--cs)) var(--b));
    box-shadow: inset 0 1px 0 oklch(100% 0 0 / 0.5), 0 10px 24px oklch(20% 0.03 250 / 0.45);
    color: #fff;
    font-weight: 650;
    pointer-events: none;
    transform: translate(-50%, -115%) rotate(-2deg);
  }
  .nesena.prec {
    opacity: 0.6;
  }
  @media (prefers-reduced-motion: reduce) {
    .sem {
      animation-name: none;
    }
  }
  @container uloha (max-height: 560px) {
    .polica,
    .polica.jeden {
      grid-template-rows: 50px;
    }
  }
</style>
