<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Slnečná sústava: planéty obiehajú tak, ako naozaj stoja v daný deň. Veľkosti a vzdialenosti sú zmenšené, aby sa zmestili. -->
<script lang="ts">
  import { untrack } from 'svelte'
  import { datum } from '../../../lib/cas'
  import { txt } from '../../../lib/vzhlad.svelte'
  import Ikona from '../../../prvky/Ikona.svelte'
  import IkonaHry from '../IkonaHry.svelte'
  import { nahodaZo } from '../nahoda'
  import { zbierka } from '../objavy/zbierka.svelte'
  import { malyPohyb } from '../pohyb'
  import { htxt } from '../texty.svelte'
  import { zahraj } from '../zvuky.svelte'
  import { kresliPlanetu, pripojPlatno } from './kresli'
  import MesiacDisk from './MesiacDisk.svelte'
  import { dniOd2000, okoloSlnka, type Planeta, PLANETY } from './obloha'
  import { type ObsahAstronoma, TIAZ } from './typy'

  let { obsah }: { obsah: ObsahAstronoma } = $props()
  const t = $derived(htxt().astronom)
  const dnes = dniOd2000(Date.now())
  let d = $state(dnes)
  const RYCHLOSTI = [0, 12, 90] as const
  let rychlost = $state(0)
  let vybrana = $state.raw<Planeta | 'slnko'>()
  let vaha = $state(40)

  // Polomer dráhy a planéty v dieloch polovice obrazovky.
  const DRAHA: Readonly<Record<Planeta, number>> = { merkur: 0.17, venusa: 0.25, zem: 0.34, mars: 0.43, jupiter: 0.57, saturn: 0.72, uran: 0.86, neptun: 0.98 }
  const VELKOST: Readonly<Record<Planeta, number>> = { merkur: 0.022, venusa: 0.032, zem: 0.034, mars: 0.026, jupiter: 0.066, saturn: 0.052, uran: 0.043, neptun: 0.042 }
  /** Popis ide pod teleso, nad neho, alebo sa vynechá, keď by prekryl iný. Vybraná planéta ho má vždy. */
  function popisy(m: readonly Omit<Miesto, 'popis'>[], w: number, h: number): readonly Miesto[] {
    const zabrane: (readonly [number, number, number, number])[] = m.map((q) => [q.x - q.r, q.y - q.r, q.x + q.r, q.y + q.r])
    return [...m]
      .sort((a, b) => Number(b.id === vybrana) - Number(a.id === vybrana) || b.r - a.r)
      .map((q) => {
        const sirka = (q.id === 'slnko' ? obsah.slnko : obsah.planety[q.id]).nazov.length * 7 + 18
        const x = Math.min(w - sirka / 2 - 2, Math.max(sirka / 2 + 2, q.x))
        for (const y of [q.y + q.r + 14, q.y - q.r - 14]) {
          const o = [x - sirka / 2, y - 10, x + sirka / 2, y + 10] as const
          if (q.id !== vybrana && (o[1] < 0 || o[3] > h || zabrane.some((z) => z[0] < o[2] && z[2] > o[0] && z[1] < o[3] && z[3] > o[1]))) continue
          zabrane.push(o)
          return { ...q, popis: [x - q.x, y - q.y] as const }
        }
        return { ...q, popis: undefined }
      })
  }
  interface Miesto {
    readonly id: Planeta | 'slnko'
    readonly x: number
    readonly y: number
    readonly r: number
    readonly popis: readonly [number, number] | undefined
  }
  let miesta = $state.raw<readonly Miesto[]>([])
  const HVIEZDY = (() => {
    const r = nahodaZo(77)
    return Array.from({ length: 170 }, () => [r(), r(), 0.4 + r() * 1.2] as const)
  })()

  function kresli(c: CanvasRenderingContext2D, w: number, h: number): void {
    const g = c.createRadialGradient(w * 0.5, h * 0.5, 0, w * 0.5, h * 0.5, Math.max(w, h) * 0.75)
    g.addColorStop(0, '#2a2358')
    g.addColorStop(0.5, '#121a46')
    g.addColorStop(1, '#070b24')
    c.fillStyle = g
    c.fillRect(0, 0, w, h)
    for (const [x, y, q] of HVIEZDY) ((c.fillStyle = `rgb(225 232 255 / ${0.15 + q * 0.3})`), c.fillRect(x * w, y * h, q, q))
    const rx = w / 2 - 24
    const ry = Math.min(h / 2 - 28, rx * 1.12)
    const [cx, cy] = [w / 2, h / 2 - 4]
    const mierka = Math.min(rx * 1.25, ry * 1.6)
    const naPlatne = (k: number, u: number): readonly [number, number] => [cx + Math.cos(u) * rx * k, cy - Math.sin(u) * ry * k]
    for (const p of PLANETY) {
      c.strokeStyle = vybrana === p ? 'rgb(255 220 120 / 0.9)' : 'rgb(170 190 255 / 0.26)'
      c.lineWidth = vybrana === p ? 2 : 1.2
      c.beginPath()
      c.ellipse(cx, cy, rx * DRAHA[p], ry * DRAHA[p], 0, 0, 7)
      c.stroke()
    }
    kresliPlanetu(c, 'slnko', cx, cy, mierka * 0.072)
    const nove: Omit<Miesto, 'popis'>[] = [{ id: 'slnko', x: cx, y: cy, r: mierka * 0.08 }]
    const telesa = PLANETY.map((p) => {
      const [x, y] = okoloSlnka(p, d)
      const u = Math.atan2(y, x)
      const [px, py] = naPlatne(DRAHA[p], u)
      return { p, px, py, u }
    }).sort((a, b) => a.py - b.py)
    for (const { p, px, py } of telesa) {
      const r = Math.max(6, mierka * VELKOST[p]) * (vybrana === p ? 1.25 : 1)
      kresliPlanetu(c, p, px, py, r, Math.atan2(cy - py, cx - px))
      nove.push({ id: p, x: px, y: py, r })
    }
    miesta = popisy(nove, w, h)
  }
  let prekresli: (() => void) | undefined
  const pripoj = (p: HTMLCanvasElement) => {
    const x = pripojPlatno(p, kresli)
    prekresli = x.znova
    return () => ((prekresli = undefined), x.zrus())
  }
  $effect(() => {
    void [d, vybrana]
    untrack(() => prekresli?.())
  })
  $effect(() => {
    const v = RYCHLOSTI[rychlost]!
    if (!v) return
    let pred = performance.now()
    let ramec = requestAnimationFrame(function krok(ted) {
      d = untrack(() => d) + (Math.min(100, ted - pred) / 1000) * v * (malyPohyb() ? 0.4 : 1)
      pred = ted
      ramec = requestAnimationFrame(krok)
    })
    return () => cancelAnimationFrame(ramec)
  })
  function vyber(id: Planeta | 'slnko' | undefined) {
    vybrana = id
    if (!id) return
    zahraj('vyber')
    if (id !== 'slnko') zbierka.objav('astronom', id)
  }
  const den = $derived(datum(Date.UTC(2000, 0, 1, 12) + d * 86_400_000, txt()))
  const rokov = $derived(Math.floor((d - dnes) / 365.25))
</script>

<div class="sustava">
  <div class="okno">
    <canvas {@attach pripoj} aria-hidden="true"></canvas>
    {#each miesta as m (m.id)}
      {@const nazov = m.id === 'slnko' ? obsah.slnko.nazov : obsah.planety[m.id].nazov}
      <button type="button" class="teleso" class:vybrana={vybrana === m.id} style:translate="{m.x}px {m.y}px" aria-label={nazov} aria-pressed={vybrana === m.id} onclick={() => vyber(vybrana === m.id ? undefined : m.id)}>{#if m.popis}<span style:translate="calc(-50% + {m.popis[0]}px) calc(-50% + {m.popis[1]}px)">{nazov}</span>{/if}</button>
    {/each}
  </div>
  {#if vybrana}
    {@const v = vybrana}
    <section class="harok karta">
      <span class="obr"><MesiacDisk teleso={v} /></span>
      <div class="text">
        <h2>{v === 'slnko' ? obsah.slnko.nazov : obsah.planety[v].nazov}</h2>
        <p>{v === 'slnko' ? obsah.slnko.text : obsah.planety[v].text}</p>
        {#if v !== 'slnko'}<p class="cisla fakty"><span>{t.rok} <b>{obsah.planety[v].rok}</b></span><span>{t.den} <b>{obsah.planety[v].den}</b></span></p>{/if}
      </div>
      {#if v !== 'slnko'}
        <label class="vaha"><span>{t.vazis} <b class="cisla">{htxt().hydraulika.kg(String(vaha))}</b></span><input type="range" min="10" max="120" bind:value={vaha} /><span>{t.vahaTam} <b class="cisla velke">{htxt().hydraulika.kg(String(Math.round(vaha * TIAZ[v])))}</b></span></label>
      {/if}
      <button type="button" class="tl-ikona zavri" aria-label={txt().spolocne.zavriet} onclick={() => vyber(undefined)}><Ikona meno="zavriet" /></button>
    </section>
  {/if}
  <div class="harok lista">
    <button type="button" class="tl hlavne" aria-pressed={rychlost > 0} onclick={() => ((rychlost = (rychlost + 1) % 3), zahraj('vyber'))}><IkonaHry meno={rychlost === 2 ? 'pauza' : 'hraj'} />{[t.pusti, t.rychlejsie, t.zastav][rychlost]}</button>
    <p><b class="cisla">{den}</b>{#if rokov > 0}<span class="male tlmene">{t.oRokov(rokov)}</span>{/if}</p>
    <button type="button" class="tl" disabled={Math.abs(d - dnes) < 0.5} onclick={() => ((d = dnes), (rychlost = 0), zahraj('spat'))}>{t.dnesok}</button>
  </div>
</div>

<style>
  h2,
  p {
    margin: 0;
  }
  .sustava {
    display: flex;
    flex-direction: column;
    gap: 8px;
    overflow-y: auto;
  }
  .okno {
    position: relative;
    flex: 1;
    min-height: min(250px, 44vh);
    border-radius: 24px;
    box-shadow: var(--tien-2);
    overflow: hidden;
  }
  canvas {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    filter: var(--cf);
  }
  .teleso {
    position: absolute;
    top: 0;
    left: 0;
    width: 44px;
    height: 44px;
    margin: -22px;
    padding: 0;
    border: 0;
    border-radius: 50%;
    background: none;
  }
  .teleso span {
    position: absolute;
    top: 50%;
    left: 50%;
    padding: 1px 8px;
    border-radius: 99px;
    background: #16204a;
    color: #d7e2ff;
    font-size: 0.75rem;
    font-weight: 620;
    white-space: nowrap;
  }
  .vybrana span {
    background: #ffe9a8;
    color: #3c2c04;
  }
  .karta {
    position: relative;
    display: grid;
    flex: none;
    grid-template-columns: 96px 1fr;
    gap: 6px 12px;
    align-items: center;
    padding: 10px 14px 12px 10px;
    border-radius: 22px;
    line-height: 1.35;
  }
  .obr {
    display: block;
    width: 96px;
    height: 96px;
    border-radius: 20px;
    background: radial-gradient(90% 90% at 30% 10%, #2c3c86, #0d1538 75%);
    filter: var(--cf);
    overflow: hidden;
  }
  .text {
    display: grid;
    gap: 4px;
    min-width: 0;
  }
  h2 {
    padding-right: 36px;
    font-size: 1.1875rem;
  }
  .text p {
    font-size: 0.9375rem;
  }
  .fakty {
    display: flex;
    flex-wrap: wrap;
    gap: 0 14px;
  }
  .vaha {
    display: flex;
    flex-wrap: wrap;
    grid-column: 1 / -1;
    gap: 0 12px;
    align-items: center;
    justify-content: space-between;
    font-size: 0.9375rem;
  }
  .vaha input {
    flex: 1 1 110px;
    min-height: 44px;
    accent-color: var(--pero);
  }
  .velke {
    font-size: 1.125rem;
  }
  .zavri {
    position: absolute;
    top: 0;
    right: 2px;
  }
  .lista {
    display: flex;
    flex: none;
    flex-wrap: wrap;
    gap: 10px;
    align-items: center;
    padding: 8px;
    border-radius: 20px;
  }
  .lista p {
    display: grid;
    flex: 1;
    line-height: 1.2;
    text-align: center;
  }
  @media (min-width: 900px), (orientation: landscape) and (max-height: 520px) {
    .sustava {
      display: grid;
      grid-template-rows: minmax(0, 1fr) auto;
      grid-template-columns: minmax(0, 1fr) auto;
    }
    .okno {
      min-height: 0;
    }
    .karta {
      align-content: start;
      width: min(340px, 42vw);
      overflow-y: auto;
    }
    .karta .obr {
      grid-column: 1 / -1;
      width: 100%;
      height: clamp(90px, 26vh, 220px);
    }
    .karta .text {
      grid-column: 1 / -1;
    }
    .zavri {
      top: 14px;
      right: 18px;
      border-radius: 14px;
      background: var(--papier);
    }
    .lista {
      grid-column: 1 / -1;
    }
  }
</style>
