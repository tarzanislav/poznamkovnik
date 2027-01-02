<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Hrnčiar: točenie na kruhu, pálenie v peci a glazúra. Podľa predlohy alebo podľa seba; hotové nádoby ostanú na polici. -->
<script lang="ts">
  import { onDestroy, untrack } from 'svelte'
  import IkonaHry from '../IkonaHry.svelte'
  import { konfety } from '../iskry'
  import { rozrobene } from '../objavy/rozrobene'
  import Vyhra from '../objavy/Vyhra.svelte'
  import { malyPohyb } from '../pohyb'
  import { htxt } from '../texty.svelte'
  import { zahraj, zahrajSilno } from '../zvuky.svelte'
  import { dielna, ziveplatno } from './platno'
  import { BODOV, GLAZURY, HRUDA, hviezdyVzoru, kresliNadobu, MENA_GLAZUR, MENA_VZOROV, type Nadoba, type Ozdoba, podobnost, tahaj, tlac, VZORY, vyhlad, type Vzor, type Zdobenie } from './tocenie'

  let { vzor, uloz, splnil, dalej, polica }: { vzor: Vzor | undefined; uloz: (n: Nadoba, glazura: number, zdobenia: readonly Zdobenie[]) => void; splnil: (v: Vzor, h: number) => void; dalej: () => void; polica: () => void } = $props()
  const t = $derived(htxt().remeselnik)
  const ciel = untrack(() => (vzor ? VZORY[vzor] : undefined))
  interface NaKruhu {
    readonly n: Nadoba
    readonly historia: readonly Nadoba[]
    readonly vypalena: boolean
    readonly glazura: number
    readonly zdobenia: readonly Zdobenie[]
    readonly vysledok: 0 | 1 | 2 | 3
  }
  const kluc = untrack(() => `hrnciar-${vzor ?? 'volne'}`)
  const minule = rozrobene.vezmi<NaKruhu>(kluc)
  let n = $state.raw<Nadoba>(minule?.n ?? HRUDA)
  let historia = $state.raw<readonly Nadoba[]>(minule?.historia ?? [])
  let krok = $state<'toci' | 'pali' | 'zdobi' | 'hotovo'>(minule?.vypalena ? 'zdobi' : 'toci')
  let glazura = $state(minule?.glazura ?? 0)
  let farba = $state(5)
  let druh = $state<Ozdoba>('pas')
  let zdobenia = $state.raw<readonly Zdobenie[]>(minule?.zdobenia ?? [])
  const zhoda = $derived(ciel ? podobnost(n, ciel) : 0)
  let vysledok = $state<0 | 1 | 2 | 3>(minule?.vysledok ?? 0)
  onDestroy(() => rozrobene.nechaj(kluc, krok === 'hotovo' || (krok === 'toci' && n === HRUDA) ? undefined : ({ n, historia, vypalena: krok !== 'toci', glazura, zdobenia, vysledok } satisfies NaKruhu)))
  const OZDOBY = ['pas', 'vlna', 'bodky', 'listky'] as const

  let otocka = 0
  let rychlost = 0
  let ziar = 0
  let prst: readonly [number, number] | undefined
  let [stred, dno, mierka, vys] = [0, 0, 100, 200]
  let pomer = 1.2
  const pripoj = (p: HTMLCanvasElement) =>
    ziveplatno(p, (c, w, h, dt) => {
      const noc = document.documentElement.dataset['rezim'] === 'noc'
      dielna(c, w, h, 0.8, noc)
      ;[stred, dno] = [w / 2, h * 0.86]
      mierka = Math.min(w * 0.4, h * 0.4)
      vys = Math.min(h * 0.74, mierka * 1.9)
      const ciele = krok === 'toci' ? 1.5 : krok === 'zdobi' ? 0.22 : 0.1
      rychlost += (ciele * (malyPohyb() ? 0.3 : 1) - rychlost) * Math.min(1, dt * 3)
      otocka = (otocka + rychlost * dt) % 1
      if (prst && krok === 'toci') {
        const [x, y] = prst
        const v = (dno - y) / (n.v * vys)
        if (v > -0.1 && v < 1.06) n = tlac(n, Math.min(1, Math.max(0, v)), (Math.abs(x - stred) - 2) / mierka, Math.min(0.5, dt * 5))
      }
      // Kruh s pohárom vody a hlinou.
      const [rx, ry] = [mierka * 1.08, mierka * 0.27]
      c.fillStyle = 'rgb(30 14 4 / 0.34)'
      c.beginPath()
      c.ellipse(stred + 6, dno + ry * 0.62, rx * 1.05, ry * 1.1, 0, 0, 7)
      c.fill()
      for (const [o, f] of [[mierka * 0.11, noc ? '#3a3f48' : '#6d747e'], [0, noc ? '#6a717c' : '#b9c0c8']] as const) {
        c.fillStyle = f
        c.beginPath()
        c.ellipse(stred, dno + o * 0.7, rx, ry, 0, 0, 7)
        c.fill()
      }
      for (const k of [0.95, 0.72, 0.5]) ((c.strokeStyle = 'rgb(255 255 255 / 0.28)'), (c.lineWidth = 1.2), c.beginPath(), c.ellipse(stred, dno, rx * k, ry * k, 0, 0, 7), c.stroke())
      for (let i = 0; i < 3; i++) {
        const a = otocka * Math.PI * 2 + (i * Math.PI * 2) / 3
        c.fillStyle = 'rgb(150 100 70 / 0.5)'
        c.beginPath()
        c.ellipse(stred + Math.cos(a) * rx * 0.84, dno + Math.sin(a) * ry * 0.84, 7, 2.4, 0, 0, 7)
        c.fill()
      }
      if (ciel && krok === 'toci') {
        c.setLineDash([6, 7])
        c.lineWidth = 2.5
        c.strokeStyle = noc ? 'rgb(255 236 190 / 0.9)' : 'rgb(70 40 20 / 0.75)'
        for (const k of [-1, 1]) {
          c.beginPath()
          ciel.r.forEach((r, i) => c.lineTo(stred + k * r * mierka, dno - (i / (BODOV - 1)) * ciel.v * vys))
          c.stroke()
        }
        c.setLineDash([])
      }
      if (krok === 'pali') {
        const z = c.createRadialGradient(stred, dno - n.v * vys * 0.5, 0, stred, dno - n.v * vys * 0.5, mierka * 2.2)
        z.addColorStop(0, `rgb(255 150 50 / ${0.75 * ziar})`)
        z.addColorStop(1, 'rgb(255 90 20 / 0)')
        c.fillStyle = z
        c.fillRect(0, 0, w, h)
      }
      const zac = performance.now()
      kresliNadobu(c, n, { stav: krok === 'toci' || (krok === 'pali' && ziar < 0.5 && !vypalene) ? 'mokra' : krok === 'pali' ? 'suchá' : 'glazura', glazura, zdobenia, ziar }, stred, dno, mierka, vys, otocka, pomer)
      const ms = performance.now() - zac
      pomer = Math.min(1.5, Math.max(0.6, pomer * (ms > 20 ? 0.9 : ms < 8 ? 1.02 : 1)))
      if (prst && krok === 'toci') {
        const k = prst[0] < stred ? -1 : 1
        c.fillStyle = 'rgb(255 255 255 / 0.3)'
        c.beginPath()
        c.arc(prst[0], prst[1], 20, 0, 7)
        c.fill()
        c.strokeStyle = 'rgb(255 255 255 / 0.85)'
        c.lineWidth = 2.5
        c.stroke()
        c.beginPath()
        c.moveTo(prst[0] - k * 7, prst[1] - 7)
        c.lineTo(prst[0] - k * 14, prst[1])
        c.lineTo(prst[0] - k * 7, prst[1] + 7)
        c.stroke()
      }
    })

  // ── Ruky ──
  const naPlatne = (e: PointerEvent): readonly [number, number] => {
    const b = (e.currentTarget as Element).getBoundingClientRect()
    return [e.clientX - b.left, e.clientY - b.top]
  }
  let vyska = false
  function dole(e: PointerEvent) {
    ;(e.currentTarget as Element).setPointerCapture(e.pointerId)
    const p = naPlatne(e)
    const v = (dno - p[1]) / (n.v * vys)
    if (krok === 'zdobi') {
      if (v < 0.04 || v > 0.97 || zdobenia.length >= 12) return
      zdobenia = [...zdobenia, { druh, farba, y: Math.round(v * 100) / 100 }]
      zahraj('bod', zdobenia.length)
      return
    }
    if (krok !== 'toci') return
    historia = [...historia.slice(-30), n]
    // Kto chytí okraj, ťahá nádobu do výšky; inde tlačí na stenu.
    vyska = v > 0.9 && v < 1.35
    prst = vyska ? undefined : p
    pred = p[1]
  }
  let pred = 0
  function pohyb(e: PointerEvent) {
    if (!(e.buttons & 1) || krok !== 'toci') return
    const p = naPlatne(e)
    if (vyska) ((n = tahaj(n, (pred - p[1]) / vys)), (pred = p[1]))
    else if (prst) prst = p
  }
  const hore = () => ((prst = undefined), (vyska = false))
  const krokSpat = () => {
    if (krok === 'zdobi') zdobenia = zdobenia.slice(0, -1)
    else if (historia.length) ((n = historia.at(-1)!), (historia = historia.slice(0, -1)))
    zahraj('spat')
  }
  const uprav = (f: (x: Nadoba) => Nadoba) => ((historia = [...historia.slice(-30), n]), (n = f(n)), zahraj('poloz'))

  let vypalene = false
  function pal() {
    if (ciel && vzor) vysledok = hviezdyVzoru(zhoda)
    krok = 'pali'
    prst = undefined
    zahraj('pumpa')
    const od = performance.now()
    const D = malyPohyb() ? 300 : 2600
    requestAnimationFrame(function dalsi(ted) {
      const k = Math.min(1, (ted - od) / D)
      ziar = Math.sin(k * Math.PI)
      vypalene = k > 0.5
      if (k < 1) return void requestAnimationFrame(dalsi)
      ziar = 0
      krok = 'zdobi'
      zahraj('hviezda')
    })
  }
  function hotovo() {
    krok = 'hotovo'
    uloz(n, glazura, zdobenia)
    if (vzor && vysledok > 0) splnil(vzor, vysledok)
    zahrajSilno('vyhra', [30, 50])
    konfety()
  }
  const kluce = (e: KeyboardEvent) => {
    if (krok !== 'toci') return
    const f = ({ ArrowUp: () => tahaj(n, 0.02), ArrowDown: () => tahaj(n, -0.02), ArrowRight: () => tlac(n, miesto, n.r[Math.round(miesto * (BODOV - 1))]! + 0.06, 0.6), ArrowLeft: () => tlac(n, miesto, n.r[Math.round(miesto * (BODOV - 1))]! - 0.06, 0.6) } as Record<string, () => Nadoba>)[e.key]
    if (e.key === 'PageUp') miesto = Math.min(1, miesto + 0.1)
    if (e.key === 'PageDown') miesto = Math.max(0, miesto - 0.1)
    if (!f) return
    e.preventDefault()
    uprav(f)
  }
  let miesto = 0.5
</script>

<div class="hrnciar">
  <div class="okno">
    <!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions, a11y_no_interactive_element_to_noninteractive_role -->
    <canvas {@attach pripoj} tabindex="0" role="img" aria-label={t.kruhPopis} onpointerdown={dole} onpointermove={pohyb} onpointerup={hore} onpointercancel={hore} onkeydown={kluce}></canvas>
    <p class="harok stitok" role="status">{krok === 'toci' ? t.tocRada : krok === 'pali' ? t.pali : t.zdobRada}</p>
    {#if ciel && krok === 'toci'}<p class="zhoda cisla" class:dobra={zhoda >= 68}>{zhoda} %</p>{/if}
  </div>
  <div class="harok paky">
    {#if krok === 'zdobi' || krok === 'hotovo'}
      <div class="rad" role="radiogroup" aria-label={t.glazura}><span>{t.glazura}</span><div class="farby">{#each GLAZURY as f, i (f)}<button type="button" class="farba" role="radio" aria-checked={glazura === i} aria-label={htxt().tvorive.farby[MENA_GLAZUR[i]!]} style:--f={f} onclick={() => ((glazura = i), zahraj('vyber'))}></button>{/each}</div></div>
      <div class="rad" role="radiogroup" aria-label={t.ozdoba}><span>{t.ozdoba}</span>{#each OZDOBY as o (o)}<button type="button" class="ozdoba" role="radio" aria-checked={druh === o} aria-label={t.ozdoby[o]} onclick={() => ((druh = o), zahraj('vyber'))}><svg viewBox="0 0 40 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round">{#if o === 'pas'}<path d="M3 12h34" stroke-width="6" />{:else if o === 'vlna'}<path d="M3 12q4.250-10 8.500 0t8.500 0 8.500 0 8.500 0" />{:else if o === 'bodky'}{#each [7, 20, 33] as x (x)}<circle cx={x} cy="12" r="2.500" fill="currentColor" />{/each}{:else}<path d="M3 12h34M9 12q3-8 8-8M9 12q3 8 8 8M22 12q3-8 8-8M22 12q3 8 8 8" stroke-width="2.200" />{/if}</svg></button>{/each}</div>
      <div class="rad" role="radiogroup" aria-label={t.farbaOzdoby}><span>{t.farbaOzdoby}</span><div class="farby">{#each GLAZURY as f, i (f)}<button type="button" class="farba mala" role="radio" aria-checked={farba === i} aria-label={htxt().tvorive.farby[MENA_GLAZUR[i]!]} style:--f={f} onclick={() => ((farba = i), zahraj('vyber'))}></button>{/each}</div></div>
      <div class="rad"><button type="button" class="tl" disabled={zdobenia.length === 0} onclick={krokSpat}><IkonaHry meno="spat" />{htxt().stol.vratit}</button><button type="button" class="tl hlavne" onclick={hotovo}>{t.hotovo}</button></div>
    {:else}
      <div class="rad">
        <button type="button" class="tl" disabled={krok !== 'toci'} onclick={() => uprav((x) => tahaj(x, 0.05))}>{t.vyssie}</button>
        <button type="button" class="tl" disabled={krok !== 'toci'} onclick={() => uprav((x) => tahaj(x, -0.05))}>{t.nizsie}</button>
        <button type="button" class="tl" disabled={krok !== 'toci'} onclick={() => uprav((x) => vyhlad(vyhlad(x)))}>{t.vyhlad}</button>
      </div>
      <div class="rad"><button type="button" class="tl" disabled={krok !== 'toci' || historia.length === 0} onclick={krokSpat}><IkonaHry meno="spat" />{htxt().stol.vratit}</button><button type="button" class="tl hlavne" disabled={krok !== 'toci'} onclick={pal}>{t.vypalit}</button></div>
    {/if}
  </div>
  {#if krok === 'hotovo'}
    <Vyhra nadpis={vzor ? (vysledok ? '★'.repeat(vysledok) + '☆'.repeat(3 - vysledok) : t.pekne) : t.pekne} text={vzor && !vysledok ? t.skusZnova : t.hrnciarFakt} odznak={!vzor || !!vysledok} pozriet={{ text: t.polica, klik: polica }} dalej={{ text: vzor && MENA_VZOROV.indexOf(vzor) < MENA_VZOROV.length - 1 && vysledok ? htxt().objavy.dalej : htxt().objavy.esteRaz, klik: dalej }} />
  {/if}
</div>

<style>
  .hrnciar {
    position: relative;
    display: flex;
    flex-direction: column;
    gap: 8px;
    overflow-y: auto;
  }
  .okno {
    position: relative;
    flex: 1;
    min-height: 250px;
    border-radius: 24px;
    box-shadow: var(--tien-2);
    overflow: hidden;
  }
  canvas {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    touch-action: none;
  }
  .stitok {
    position: absolute;
    top: 10px;
    right: 10px;
    left: 10px;
    width: fit-content;
    max-width: calc(100% - 20px);
    margin: 0 auto;
    padding: 8px 16px;
    border-radius: 18px;
    font-size: 0.9375rem;
    line-height: 1.3;
    text-align: center;
  }
  .zhoda {
    position: absolute;
    right: 10px;
    bottom: 10px;
    margin: 0;
    padding: 6px 14px;
    border-radius: 99px;
    background: var(--papier);
    box-shadow: var(--tien-1);
    color: var(--text);
    font-size: 1.125rem;
    font-weight: 740;
  }
  .dobra {
    background: #ffe08a;
    color: #4a3406;
  }
  .paky {
    display: grid;
    flex: none;
    grid-template-columns: minmax(0, 1fr);
    gap: 8px;
    padding: 10px 12px;
    border-radius: 22px;
  }
  .rad {
    display: flex;
    gap: 6px;
    align-items: center;
  }
  .rad span {
    flex: none;
    width: 4.4em;
    font-size: 0.875rem;
  }
  .rad .tl {
    flex: 1 1 0;
    min-width: 0;
    padding-inline: 8px;
  }
  /* Osem farieb po 44 bodov sa na telefón nezmestí vedľa seba, preto sa riadok posúva. */
  .farby {
    display: flex;
    flex: 1;
    min-width: 0;
    overflow-x: auto;
    scrollbar-width: none;
  }
  .farba,
  .ozdoba {
    flex: 1 0 44px;
    min-width: 0;
    height: 44px;
    padding: 0;
    border: 3px solid transparent;
    border-radius: 14px;
  }
  .farba {
    display: grid;
    place-items: center;
    background: none;
  }
  .farba::before {
    width: min(100%, 38px);
    border: 3px solid transparent;
    border-radius: 50%;
    background:
      radial-gradient(circle at 32% 26%, #ffffffb0, transparent 45%),
      var(--f);
    background-clip: padding-box;
    aspect-ratio: 1;
    content: '';
  }
  .farba[aria-checked='true']::before {
    border-color: var(--pero);
  }
  .ozdoba {
    display: grid;
    place-items: center;
    background: var(--papier-2);
    color: var(--text);
  }
  .ozdoba svg {
    width: 40px;
  }
  .ozdoba[aria-checked='true'] {
    border-color: var(--pero);
  }
  @media (min-width: 900px) {
    .paky {
      width: min(100%, 680px);
      margin: 0 auto;
    }
  }
  @media (orientation: landscape) and (max-height: 520px) {
    .hrnciar {
      flex-direction: row;
    }
    .okno {
      min-height: 0;
    }
    .paky {
      align-content: center;
      width: min(390px, 46%);
      overflow-y: auto;
    }
  }
</style>
