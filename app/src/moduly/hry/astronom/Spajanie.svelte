<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Spoj hviezdy: podľa vzoru nájdi súhvezdie na pootočenej oblohe a spoj ho. -->
<script lang="ts">
  import { untrack } from 'svelte'
  import IkonaHry from '../IkonaHry.svelte'
  import { konfety, vybuchZ } from '../iskry'
  import { nahodaZo, novyZarodok } from '../nahoda'
  import Vyhra from '../objavy/Vyhra.svelte'
  import { zbierka } from '../objavy/zbierka.svelte'
  import { pockaj } from '../pohyb'
  import { htxt } from '../texty.svelte'
  import { zahraj, zahrajSilno } from '../zvuky.svelte'
  import { HVIEZDY, MENA_SUHVEZDI, type MenoHviezdy, naHarku, SUHVEZDIA, type Suhvezdie } from './hviezdy'
  import type { ObsahAstronoma } from './typy'

  let { obsah, kde = $bindable(), ukaz }: { obsah: ObsahAstronoma; kde: Suhvezdie | undefined; ukaz: () => void } = $props()
  const t = $derived(htxt().astronom)
  const HOTOVE = 'spojene-'
  const hotove = $derived(MENA_SUHVEZDI.filter((s) => zbierka.ma('astronom', HOTOVE + s)))

  interface Hviezdicka {
    readonly id: string
    readonly x: number
    readonly y: number
    readonly r: number
    readonly farba: string
    readonly prava: boolean
  }
  const W = 600
  const H = 640
  let hviezdy = $state.raw<readonly Hviezdicka[]>([])
  let spojene = $state.raw<readonly string[]>([])
  let drzi = $state<string>()
  let prst = $state.raw<readonly [number, number]>()
  let zle = $state<string>()
  let pomoc = $state<string>()
  let vyhra = $state(false)
  const farba = (m: MenoHviezdy) => (HVIEZDY[m].farba === 'o' ? '#ffc48c' : HVIEZDY[m].farba === 'm' ? '#bad0ff' : '#fffaee')
  const hrana = (a: string, b: string) => [a, b].sort().join('~')
  const hrany = $derived(kde ? [...new Set(SUHVEZDIA[kde].map(([a, b]) => hrana(a, b)))] : [])
  const miesto = $derived(new Map(hviezdy.map((h) => [h.id, h])))

  function zacni(s: Suhvezdie) {
    const r = nahodaZo(novyZarodok())
    const otocenie = (r() < 0.5 ? -1 : 1) * (35 + r() * 130)
    const prave = Object.entries(naHarku(s, otocenie)).map(([id, [x, y]]): Hviezdicka => ({ id, x: 75 + x * 450, y: 95 + y * 450, r: Math.max(4.5, 11 - HVIEZDY[id as MenoHviezdy].jas * 1.5), farba: farba(id as MenoHviezdy), prava: true }))
    const cudzie: Hviezdicka[] = []
    for (let i = 0; i < 400 && cudzie.length < 9; i++) {
      const [x, y] = [34 + r() * (W - 68), 34 + r() * (H - 68)]
      if ([...prave, ...cudzie].every((h) => Math.hypot(h.x - x, h.y - y) > 62)) cudzie.push({ id: `c${i}`, x, y, r: 3.2 + r() * 1.6, farba: '#cfd8ff', prava: false })
    }
    hviezdy = [...prave, ...cudzie]
    spojene = []
    drzi = prst = zle = pomoc = undefined
    vyhra = false
  }
  $effect(() => {
    const s = kde
    if (s) untrack(() => zacni(s))
  })

  let platno = $state<SVGSVGElement>()
  const naPlatno = (e: PointerEvent): readonly [number, number] => {
    const m = platno!.getScreenCTM()!
    return [(e.clientX - m.e) / m.a, (e.clientY - m.f) / m.d]
  }
  const pri = ([x, y]: readonly [number, number], o = 34): Hviezdicka | undefined => hviezdy.map((h) => ({ h, v: Math.hypot(h.x - x, h.y - y) })).filter((q) => q.v < o).sort((a, b) => a.v - b.v)[0]?.h
  function skus(a: string, b: string, naostro: boolean): boolean {
    const k = hrana(a, b)
    if (a === b || spojene.includes(k)) return a !== b
    if (!hrany.includes(k)) {
      if (naostro) {
        zle = k
        zahraj('zle')
        setTimeout(() => (zle = undefined), 450)
      }
      return false
    }
    spojene = [...spojene, k]
    pomoc = undefined
    zahraj('bod', spojene.length)
    vybuchZ(platno?.querySelector(`[data-h="${b}"]`), { pocet: 8, sila: 110 })
    if (spojene.length === hrany.length) void koniec()
    return true
  }
  async function koniec() {
    const s = kde!
    drzi = prst = undefined
    const nove = zbierka.objav('astronom', HOTOVE + s)
    zbierka.objav('astronom', s)
    await pockaj(900)
    vyhra = true
    zahrajSilno('vyhra', [30, 50])
    if (nove) konfety()
  }
  function dole(e: PointerEvent) {
    if (vyhra) return
    const h = pri(naPlatno(e))
    if (!h) return void (drzi = undefined)
    ;(e.currentTarget as Element).setPointerCapture(e.pointerId)
    if (drzi && drzi !== h.id) {
      drzi = skus(drzi, h.id, true) ? h.id : undefined
    } else {
      drzi = drzi === h.id ? undefined : h.id
      zahraj('vyber')
    }
    prst = naPlatno(e)
  }
  function pohyb(e: PointerEvent) {
    if (!drzi || !prst || !(e.buttons & 1)) return
    prst = naPlatno(e)
    const h = pri(prst, 24)
    if (h && h.id !== drzi && hrany.includes(hrana(drzi, h.id))) (skus(drzi, h.id, false), (drzi = spojene.length === hrany.length ? undefined : h.id))
  }
  function hore(e: PointerEvent) {
    const h = prst && pri(naPlatno(e))
    if (drzi && h && h.id !== drzi) drzi = skus(drzi, h.id, true) ? h.id : undefined
    else if (!h) drzi = undefined
    prst = undefined
  }
  function porad() {
    pomoc = hrany.find((k) => !spojene.includes(k))
    zahraj('pomoc')
  }
  const dalsie = $derived(MENA_SUHVEZDI.find((s) => !hotove.includes(s) && s !== kde))
</script>

{#snippet vzor(s: Suhvezdie, zlaty: boolean)}
  {@const b = naHarku(s)}
  <svg viewBox="-10 -10 120 120" aria-hidden="true">
    <g stroke={zlaty ? '#ffd65a' : '#8fabff'} stroke-width="2" stroke-linecap="round" opacity={zlaty ? 1 : 0.7}>{#each SUHVEZDIA[s] as [x, y], i (i)}<path d="M{b[x]![0] * 100} {b[x]![1] * 100}L{b[y]![0] * 100} {b[y]![1] * 100}" />{/each}</g>
    {#each Object.entries(b) as [m, [x, y]] (m)}<circle cx={x * 100} cy={y * 100} r={Math.max(2.2, 5 - HVIEZDY[m as MenoHviezdy].jas * 0.7)} fill={farba(m as MenoHviezdy)} />{/each}
  </svg>
{/snippet}

{#if !kde}
  <p class="harok uvod"><span>{t.spojVeta}</span><b class="cisla">{hotove.length}/{MENA_SUHVEZDI.length}</b></p>
  <ul>
    {#each MENA_SUHVEZDI as s (s)}
      <li><button type="button" class:je={hotove.includes(s)} aria-pressed={hotove.includes(s)} onclick={() => ((kde = s), zahraj('vyber'))}>{@render vzor(s, hotove.includes(s))}<b>{obsah.suhvezdia[s].nazov}</b></button></li>
    {/each}
  </ul>
{:else}
  <div class="hra">
    <div class="harok zadanie"><span class="predloha">{@render vzor(kde, false)}</span><span>{t.spojPodla}</span><button type="button" class="tl" onclick={porad}><IkonaHry meno="pomoc" />{htxt().stol.pomoc}</button></div>
    <div class="nebo">
      <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
      <svg bind:this={platno} viewBox="0 0 {W} {H}" role="img" aria-label={t.spojPodla} onpointerdown={dole} onpointermove={pohyb} onpointerup={hore} onpointercancel={hore}>
        {#each hrany.filter((k) => spojene.includes(k)) as k (k)}
          {@const [a, b] = k.split('~').map((m) => miesto.get(m))}
          {#if a && b}<path class="ciara" d="M{a.x} {a.y}L{b.x} {b.y}" /><path class="stredna" d="M{a.x} {a.y}L{b.x} {b.y}" />{/if}
        {/each}
        {#if zle}{@const [a, b] = zle.split('~').map((m) => miesto.get(m))}{#if a && b}<path class="chyba" d="M{a.x} {a.y}L{b.x} {b.y}" />{/if}{/if}
        {#if pomoc}{@const [a, b] = pomoc.split('~').map((m) => miesto.get(m))}{#if a && b}<path class="rada" d="M{a.x} {a.y}L{b.x} {b.y}" />{/if}{/if}
        {#if drzi && prst}{@const a = miesto.get(drzi)}{#if a}<path class="tah" d="M{a.x} {a.y}L{prst[0]} {prst[1]}" />{/if}{/if}
        {#each hviezdy as h (h.id)}
          <g data-h={h.id} class:svieti={hrany.some((k) => spojene.includes(k) && k.split('~').includes(h.id))}>
            {#if drzi === h.id}<circle class="prstenec" cx={h.x} cy={h.y} r="25" />{/if}
            <circle cx={h.x} cy={h.y} r={h.r * 2.6} fill={h.farba} opacity="0.16" /><circle cx={h.x} cy={h.y} r={h.r * 1.6} fill={h.farba} opacity="0.3" /><circle cx={h.x} cy={h.y} r={h.r} fill={h.farba} />
          </g>
        {/each}
      </svg>
    </div>
    {#if vyhra}
      <Vyhra nadpis={obsah.suhvezdia[kde].nazov} text={obsah.suhvezdia[kde].text} pozriet={{ text: t.naOblohe, klik: ukaz }} dalej={dalsie ? { text: htxt().objavy.dalej, klik: () => (kde = dalsie) } : { text: t.vsetky, klik: () => (kde = undefined) }} />
    {/if}
  </div>
{/if}

<style>
  .uvod {
    display: flex;
    gap: 12px;
    align-items: center;
    justify-content: space-between;
    margin: 0;
    padding: 12px 18px;
    border-radius: 20px;
    line-height: 1.35;
  }
  .uvod b {
    font-size: 1.25rem;
  }
  ul {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(104px, 1fr));
    gap: 10px;
    margin: 0;
    padding: 0;
    list-style: none;
  }
  li button {
    display: grid;
    gap: 6px;
    width: 100%;
    padding: 6px 6px 10px;
    border: 3px solid transparent;
    border-radius: 20px;
    background: var(--papier);
    box-shadow: var(--hrana), var(--tien-1);
    color: var(--text);
    font-size: 0.875rem;
    line-height: 1.15;
  }
  li svg,
  .predloha svg {
    display: block;
    width: 100%;
    aspect-ratio: 1;
    border-radius: 14px;
    background: radial-gradient(90% 90% at 30% 10%, #2c3c86, #0d1538 75%);
    filter: var(--cf);
  }
  li .je {
    border-color: #e6b422;
  }
  .hra {
    position: relative;
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: 8px;
    min-height: 0;
  }
  .zadanie {
    display: grid;
    flex: none;
    grid-template-columns: 76px 1fr auto;
    gap: 12px;
    align-items: center;
    padding: 8px 12px 8px 8px;
    border-radius: 22px;
    line-height: 1.3;
  }
  @media (max-width: 359px) {
    .zadanie {
      grid-template-columns: 64px minmax(0, 1fr);
    }
    .zadanie .tl {
      grid-column: 1 / -1;
    }
  }
  .nebo {
    position: relative;
    flex: 1;
    min-height: 240px;
    border-radius: 24px;
    background: radial-gradient(70% 50% at 75% 15%, #34429a66, transparent), radial-gradient(60% 50% at 15% 85%, #6a3a8a44, transparent), linear-gradient(#0a1030, #1a2558);
    box-shadow: var(--tien-2);
    filter: var(--cf);
    overflow: hidden;
  }
  .nebo svg {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    touch-action: none;
  }
  path {
    fill: none;
    stroke-linecap: round;
  }
  .ciara {
    stroke: #ffd65a;
    stroke-opacity: 0.28;
    stroke-width: 14;
  }
  .stredna {
    stroke: #ffe59a;
    stroke-width: 4;
  }
  .tah {
    stroke: #ffffff;
    stroke-opacity: 0.6;
    stroke-width: 3;
    stroke-dasharray: 2 9;
  }
  .rada {
    stroke: #7ff0c8;
    stroke-width: 5;
    stroke-dasharray: 3 12;
  }
  .chyba {
    stroke: #ff7a6b;
    stroke-width: 4;
    stroke-dasharray: 8 8;
  }
  .prstenec {
    fill: #ffffff22;
    stroke: #ffffff;
    stroke-width: 2.5;
  }
  @media (orientation: landscape) and (max-height: 520px) {
    .hra {
      flex-direction: row;
    }
    .zadanie {
      grid-template-columns: 1fr;
      align-content: center;
      width: 190px;
      text-align: center;
    }
    .predloha {
      width: 90px;
      margin: 0 auto;
    }
    .nebo {
      min-height: 0;
    }
  }
</style>
