<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Jeden model krok po kroku: roh sa chytí a potiahne na krúžok, otočenie a otvorenie stačí ťuknúť. -->
<script lang="ts">
  import IkonaHry from '../IkonaHry.svelte'
  import { konfety } from '../iskry'
  import Nastroj from '../Nastroj.svelte'
  import { malyPohyb } from '../pohyb'
  import { htxt } from '../texty.svelte'
  import { farba as farbaCislo } from '../tvorive/farby'
  import { ulozObrazok } from '../tvorive/ulozenie'
  import { pripravZvuky, zahraj } from '../zvuky.svelte'
  import { kresliHotove, kresliNavod, kresliOhyb, kresliPapier, kresliZnak, postup, ramHotoveho, umiestni, type Vzhlad, VZORY } from './kresli'
  import { type Model, zaciatok } from './modely'
  import { otoc, priebeh, type Ram, ram } from './sklad'

  let { model, vzhlad, zmen, hotovo, dalsi }: { model: Model; vzhlad: Vzhlad; zmen: (v: Partial<Vzhlad>) => void; hotovo: () => void; dalsi: () => void } = $props()

  const t = $derived(htxt().papier)
  const papiere = $derived(priebeh(zaciatok(model), model.kroky))
  let i = $state(0)
  /** Kam až je krok dotiahnutý, 0 až 1. */
  let cast = $state(0)
  let ide = $state(false)
  const krok = $derived(model.kroky[i])
  const koniec = $derived(i === model.kroky.length)
  const FARBY = [1, 2, 4, 6, 8, 11] as const
  const dalsiVzor = $derived(VZORY[(VZORY.indexOf(vzhlad.vzor) + 1) % VZORY.length]!)

  // ── Pohľad ──
  const cielRam = (n: number): Ram => {
    const k = model.kroky[n]
    if (!k) return ramHotoveho(model, papiere[n]!)
    return k.druh === 'otoc' ? ram(papiere[n]!, papiere[n + 1]!) : ram(papiere[n]!, papiere[n + 1]!)
  }
  let pohlad = $state.raw<Ram>([-1, -1, 1, 1])
  let platno = $state<HTMLCanvasElement>()
  let sirka = $state(0)
  let pulz = $state(0)
  let mier = 1
  let posun: readonly [number, number] = [0, 0]

  let beh = 0
  /** Plynulá zmena od 0 do 1. */
  const plynule = (ms: number, kazdy: (q: number) => void) =>
    new Promise<void>((s) => {
      if (malyPohyb()) return (kazdy(1), s())
      const od = performance.now()
      const moj = ++beh
      const dalej = (c: number) => {
        if (moj !== beh) return
        const q = Math.min(1, (c - od) / ms)
        kazdy(q < 0.5 ? 2 * q * q : 1 - (-2 * q + 2) ** 2 / 2)
        if (q < 1) requestAnimationFrame(dalej)
        else s()
      }
      requestAnimationFrame(dalej)
    })
  async function presunPohlad(n: number) {
    const [a, b] = [pohlad, cielRam(n)]
    await plynule(340, (q) => (pohlad = a.map((x, j) => x + (b[j]! - x) * q) as unknown as Ram))
  }
  $effect(() => {
    void model
    i = 0
    cast = 0
    pohlad = cielRam(0)
  })
  $effect(() => () => void beh++)

  $effect(() => {
    const p = platno
    if (!p) return
    const s = new ResizeObserver(() => (sirka = Math.round(p.clientWidth * Math.min(3, devicePixelRatio || 1))))
    s.observe(p)
    return () => s.disconnect()
  })
  // Roh, za ktorý sa ťahá, jemne pulzuje.
  $effect(() => {
    if (!krok || krok.druh !== 'ohni' || ide || cast > 0 || malyPohyb()) return
    let r = 0
    const od = performance.now()
    const dalej = (c: number) => {
      pulz = 0.5 + 0.5 * Math.sin((c - od) / 420)
      // Po pol minúte nečinnosti sa kresba zastaví.
      if (c - od < 30_000) r = requestAnimationFrame(dalej)
    }
    r = requestAnimationFrame(dalej)
    return () => cancelAnimationFrame(r)
  })
  $effect(() => {
    const p = platno
    if (!p || !sirka) return
    const k = p.getContext('2d')!
    p.width = p.height = sirka
    mier = umiestni(k, pohlad, 0, 0, sirka, sirka, 0.12)
    const m = k.getTransform()
    posun = [m.e, m.f]
    const papier = papiere[i]!
    if (!krok) kresliHotove(k, model, papier, vzhlad, mier)
    else if (krok.druh === 'ohni') {
      kresliOhyb(k, papier, krok, cast, vzhlad, mier)
      if (!ide) kresliNavod(k, papier, krok, cast, mier / Math.min(3, devicePixelRatio || 1), pulz)
    } else if (krok.druh === 'otoc') {
      const q = Math.cos(Math.PI * cast)
      k.scale(Math.max(0.02, Math.abs(q)), 1)
      kresliPapier(k, q >= 0 ? papier : otoc(papier), vzhlad, mier)
      if (!ide) kresliZnak(k, papier, krok, mier / Math.min(3, devicePixelRatio || 1))
    } else {
      const stred = krok.obrys.reduce((s, b) => s + b[1], 0) / krok.obrys.length
      const nakresli = (co: typeof papier, a: number, sx: number, sy: number) => {
        if (a <= 0) return
        k.save()
        k.globalAlpha = a
        k.translate(0, stred)
        k.scale(sx, sy)
        k.translate(0, -stred)
        kresliPapier(k, co, vzhlad, mier)
        k.restore()
      }
      nakresli(papier, Math.min(1, 2 - 2 * cast), 1 - 0.3 * cast, 1 + 0.25 * cast)
      nakresli(krok.papier, Math.min(1, 2 * cast), 1.25 - 0.25 * cast, 0.7 + 0.3 * cast)
      if (!ide) kresliZnak(k, papier, krok, mier / Math.min(3, devicePixelRatio || 1))
    }
  })

  async function dokonci(ms = 420) {
    if (!krok || ide) return
    ide = true
    const od = cast
    await plynule(ms * (1 - od) + 60, (q) => (cast = od + (1 - od) * q))
    zahraj('poloz')
    i += 1
    cast = 0
    ide = false
    if (i === model.kroky.length) {
      zahraj('hviezda', 1)
      if (!malyPohyb()) konfety()
      hotovo()
    }
    await presunPohlad(i)
  }
  async function vrat() {
    const od = cast
    ide = true
    await plynule(180, (q) => (cast = od * (1 - q)))
    ide = false
  }
  function spat() {
    if (i === 0 || ide) return
    i -= 1
    cast = 0
    zahraj('spat')
    void presunPohlad(i)
  }
  function znova() {
    i = 0
    cast = 0
    zahraj('zamiesaj')
    void presunPohlad(0)
  }

  // ── Ťah prstom ──
  let tah: { readonly id: number; readonly od: number; pohol: boolean } | undefined
  const naPapieri = (e: PointerEvent): readonly [number, number] => {
    const b = platno!.getBoundingClientRect()
    const q = sirka / b.width
    return [((e.clientX - b.left) * q - posun[0]) / mier, ((e.clientY - b.top) * q - posun[1]) / mier]
  }
  const priemet = ([x, y]: readonly [number, number]): number => {
    if (krok?.druh !== 'ohni') return 0
    const [dx, dy] = [krok.na[0] - krok.z[0], krok.na[1] - krok.z[1]]
    return ((x - krok.z[0]) * dx + (y - krok.z[1]) * dy) / (dx * dx + dy * dy)
  }
  function dole(e: PointerEvent) {
    if (!krok || ide || tah || e.button !== 0) return
    pripravZvuky()
    if (krok.druh !== 'ohni') return void dokonci(620)
    const b = naPapieri(e)
    // Chytiť sa dá roh aj jeho okolie, aby ho prst nezakrýval.
    if (Math.hypot(b[0] - krok.z[0], b[1] - krok.z[1]) * (platno!.clientWidth / sirka) * mier > 72) return
    platno!.setPointerCapture(e.pointerId)
    tah = { id: e.pointerId, od: priemet(b), pohol: false }
    zahraj('vyber')
  }
  function pohyb(e: PointerEvent) {
    if (!tah || e.pointerId !== tah.id) return
    const q = Math.min(1, Math.max(0, priemet(naPapieri(e)) - tah.od))
    if (q > 0.03) tah.pohol = true
    cast = q
  }
  function hore(e: PointerEvent) {
    if (!tah || e.pointerId !== tah.id) return
    tah = undefined
    if (e.type === 'pointerup' && cast > 0.72) void dokonci(260)
    else void vrat()
  }
  const veta = $derived(krok ? t.vety[krok.veta as keyof typeof t.vety] : t.naozaj)
</script>

<div class="skladanie">
  <div class="stol">
    <!-- svelte-ignore a11y_no_interactive_element_to_noninteractive_role -->
    <canvas bind:this={platno} class:tuk={krok && krok.druh !== 'ohni'} role="img" aria-label="{t.mena[model.id as keyof typeof t.mena]}. {krok ? t.krok(i + 1, model.kroky.length) : t.hotovo}" data-krok={i} onpointerdown={dole} onpointermove={pohyb} onpointerup={hore} onpointercancel={hore}></canvas>
  </div>
  <div class="panel">
    <div class="karta" aria-live="polite">
      <b>{koniec ? t.hotovo : t.krok(i + 1, model.kroky.length)}</b>
      <p>{veta}</p>
      <span class="ciarky" aria-hidden="true">{#each model.kroky as _, n (n)}<i class:ano={n < i}></i>{/each}</span>
    </div>
    {#if koniec}
      <div class="dvojica">
        <button type="button" class="tl" onclick={znova}>{t.znova}</button>
        <button type="button" class="tl hlavne" onclick={dalsi}>{t.dalsi}</button>
      </div>
    {/if}
    <div class="farby" role="group" aria-label={t.farba}>
      {#each FARBY as f (f)}<button type="button" aria-label="{t.farba}: {htxt().tvorive.farby[`f${f - 1}` as keyof ReturnType<typeof htxt>['tvorive']['farby']]}" aria-pressed={vzhlad.farba === f} style:--f={farbaCislo(f, false)} onclick={() => (zmen({ farba: f }), zahraj('vyber'))}></button>{/each}
      <button type="button" class="vzor {dalsiVzor}" aria-label="{t.vzor}: {t.vzory[vzhlad.vzor]}" style:--f={farbaCislo(vzhlad.farba, false)} onclick={() => (zmen({ vzor: dalsiVzor }), zahraj('otoc'))}></button>
    </div>
    <div class="nastroje">
      <Nastroj ikona="spat" text={htxt().stol.vratit} vypnute={i === 0} klik={spat} />
      <Nastroj ikona="stiahnut" text={t.postup} klik={() => void ulozObrazok(`postup-${model.id}`, () => postup(model, vzhlad, t.mena[model.id as keyof typeof t.mena], t.druhPapiera[model.papier], [...model.kroky.map((k) => t.vety[k.veta as keyof typeof t.vety]), t.hotovo]))} />
      <button type="button" class="tl hlavne ukaz" disabled={koniec} onclick={() => (pripravZvuky(), void dokonci(900))}><IkonaHry meno="hrat" velkost={20} />{t.ukaz}</button>
    </div>
  </div>
</div>

<style>
  .skladanie {
    display: flex;
    flex-direction: column;
    gap: 10px;
    height: 100%;
  }
  .stol {
    display: grid;
    flex: 1;
    place-items: center;
    min-height: 220px;
    border-radius: 24px;
    /* Drevený stôl. */
    background: repeating-linear-gradient(92deg, rgb(120 70 30 / 0.07) 0 3px, transparent 3px 11px), linear-gradient(165deg, #ecd3ad, #d5b183);
    box-shadow: inset 0 2px 14px rgb(90 50 20 / 0.24), var(--tien-1);
    container-type: size;
  }
  :global([data-rezim='noc']) .stol {
    background: repeating-linear-gradient(92deg, rgb(0 0 0 / 0.16) 0 3px, transparent 3px 11px), linear-gradient(165deg, #6a5137, #4a3826);
  }
  canvas {
    display: block;
    width: min(100cqw, 100cqh);
    aspect-ratio: 1;
    touch-action: none;
    cursor: grab;
  }
  .tuk {
    cursor: pointer;
  }
  .panel {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 10px;
  }
  .karta {
    display: grid;
    gap: 2px;
    min-height: 92px;
    align-content: center;
    padding: 12px 16px;
    border-radius: 20px;
    background: var(--papier);
    box-shadow: var(--hrana), var(--tien-1);
  }
  .karta p {
    margin: 0;
    color: var(--text-2);
    line-height: 1.3;
    text-wrap: pretty;
  }
  .ciarky {
    display: flex;
    gap: 4px;
    margin-top: 6px;
  }
  .ciarky i {
    flex: 1;
    max-width: 40px;
    height: 5px;
    border-radius: 9px;
    background: var(--papier-3, var(--papier-2));
  }
  .ciarky .ano {
    background: var(--pero);
  }
  .farby {
    display: flex;
    gap: 4px;
    justify-content: space-between;
    max-width: 420px;
  }
  .farby button {
    flex: 0 1 44px;
    min-width: 0;
    height: 44px;
    padding: 0;
    border: 4px solid transparent;
    border-radius: 15px;
    background: linear-gradient(140deg, rgb(255 255 255 / 0.35), transparent 60%) padding-box, var(--f) padding-box;
    box-shadow: var(--tien-1);
  }
  .farby [aria-pressed='true'] {
    border-color: var(--text);
  }
  .farby .bodky {
    background: radial-gradient(circle, #fff 2.4px, transparent 3px) 0 0 / 10px 10px padding-box, var(--f) padding-box;
  }
  .farby .pasiky {
    background: repeating-linear-gradient(90deg, rgb(255 255 255 / 0.7) 0 3px, transparent 3px 9px) padding-box, var(--f) padding-box;
  }
  .farby .kocky {
    background: repeating-linear-gradient(90deg, rgb(255 255 255 / 0.45) 0 5px, transparent 5px 10px) padding-box, repeating-linear-gradient(0deg, rgb(255 255 255 / 0.45) 0 5px, transparent 5px 10px) padding-box, var(--f) padding-box;
  }
  .nastroje,
  .dvojica {
    display: flex;
    min-width: 0;
    gap: 8px;
  }
  .dvojica .tl {
    flex: 1;
  }
  .ukaz {
    display: flex;
    flex: 1.6;
    gap: 6px;
    align-items: center;
    justify-content: center;
    min-height: 52px;
  }
  @media (orientation: landscape) and (max-height: 560px), (min-width: 900px) {
    .skladanie {
      flex-direction: row;
    }
    .panel {
      flex: none;
      align-content: safe center;
      width: clamp(290px, 38%, 400px);
      overflow-y: auto;
    }
    .stol {
      min-height: 0;
    }
  }
  @media (orientation: landscape) and (max-height: 420px) {
    .panel {
      gap: 7px;
    }
    .karta {
      min-height: 0;
      padding: 9px 14px;
    }
  }
</style>
