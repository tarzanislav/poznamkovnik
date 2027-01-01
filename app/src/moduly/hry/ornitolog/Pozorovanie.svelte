<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Krajina a ďalekohľad. Ťahom sa posúva kruhový výhľad, kolieskom sa zaostruje; keď je vták v ňom ostrý, treba ho pomenovať. -->
<script lang="ts">
  import { onMount, untrack } from 'svelte'
  import { otvorVrstvu } from '../../../lib/cesta.svelte'
  import IkonaHry from '../IkonaHry.svelte'
  import { vybuchZ } from '../iskry'
  import { nahodaZo, novyZarodok } from '../nahoda'
  import { naEsc } from '../objavy/listok'
  import { zbierka } from '../objavy/zbierka.svelte'
  import { malyPohyb, zivaSlucka } from '../pohyb'
  import { htxt } from '../texty.svelte'
  import { zahraj, zahrajSilno } from '../zvuky.svelte'
  import { bidla, malujKrajinu } from './krajina'
  import { kresliZiveho } from './miesto'
  import { jeOstre, krok, moznosti, rozostrenie, rozsad, stred, velkostVKrajine, vyhlad, type ZivyVtak } from './scena'
  import { maHlas } from './hlasy'
  import Sonogram from './Sonogram.svelte'
  import Vtak from './Vtak.svelte'
  import { kresliVzduch } from './vzduch'
  import { type IdVtaka, ktoJeTu, type Obdobie, type ObsahOrnitologa, type Prostredie } from './vtaky'

  let { obsah, kde, obdobie, dennik }: { obsah: ObsahOrnitologa; kde: Prostredie; obdobie: Obdobie; dennik: (id?: IdVtaka) => void } = $props()
  const t = $derived(htxt().ornitolog)
  const n = nahodaZo(novyZarodok())
  const mam = (id: IdVtaka) => zbierka.ma('ornitolog', id)
  const KOLKO: Readonly<Record<Prostredie, number>> = { zahrada: 6, les: 6, voda: 5, pole: 6, hory: 4 }

  let pole = $state<HTMLDivElement>()
  let pozadie = $state<HTMLCanvasElement>()
  let zive = $state<HTMLCanvasElement>()
  let sosovka = $state<HTMLCanvasElement>()
  let okular = $state<HTMLDivElement>()
  let ostrost = $state(0.5)
  /** Vták v strede výhľadu a či je ostrý. */
  let vPohlade = $state.raw<IdVtaka>()
  let ostry = $state(false)
  let otazka = $state.raw<{ readonly id: IdVtaka; readonly z: readonly IdVtaka[]; readonly zle: readonly IdVtaka[] }>()
  let karta = $state.raw<IdVtaka>()
  let skok = $state<IdVtaka>()

  let [W, H, u, D, zoom, d] = [0, 0, 1, 200, 3, 2]
  let vtaky: ZivyVtak[] = []
  let miesta: ReturnType<typeof bidla> = []
  let velke: HTMLCanvasElement | undefined
  let q = 1
  /** Stred výhľadu v bodoch obrazovky a kam má dôjsť. */
  let [x, y, kx, ky] = [0, 0, 0, 0]
  let mutne = 6
  let drzi = false
  let prstom = false
  let ostreOd = 0
  let cas = 0

  const vsetciZnami = $derived(ktoJeTu(kde, obdobie).every((v) => mam(v.id)))
  const stav = $derived(otazka ? (otazka.zle.length ? t.inySkus : t.ktory) : vPohlade && ostry && mam(vPohlade) ? t.poznas(obsah.vtaky[vPohlade].nazov) : vPohlade && !ostry ? t.zaostri : vPohlade ? t.ostre : vsetciZnami ? t.vsetci : t.hladaj)

  function rozloz(novych: boolean) {
    if (!pole || !pozadie || !zive || !sosovka) return
    const [stareW, stareH] = [W, H]
    ;[W, H] = [pole.clientWidth, pole.clientHeight]
    if (W < 10 || H < 10) return
    u = Math.sqrt(W * H) / 600
    d = Math.min(3, devicePixelRatio || 1)
    D = Math.round(Math.max(150, Math.min(W * 0.55, H * 0.54, 320)))
    zoom = Math.max(2.2, Math.min(4, (D * 0.36) / (34 * u)))
    for (const c of [pozadie, zive]) [c.width, c.height] = [Math.round(W * d), Math.round(H * d)]
    sosovka.width = sosovka.height = Math.round((D + 24) * Math.min(d, 2))
    pole.style.setProperty('--d', `${D}px`)
    // Krajina sa maľuje raz, rovno pre zväčšený pohľad; do voľného oka sa len zmenší.
    q = Math.min(zoom * d, Math.sqrt(5.2e6 / (W * H)))
    velke = document.createElement('canvas')
    ;[velke.width, velke.height] = [Math.round(W * q), Math.round(H * q)]
    const k = velke.getContext('2d')!
    k.scale(u * q, u * q)
    malujKrajinu(k, kde, obdobie, W / u, H / u)
    const p = pozadie.getContext('2d')!
    p.imageSmoothingQuality = 'high'
    p.drawImage(velke, 0, 0, pozadie.width, pozadie.height)
    miesta = bidla(kde, W / u, H / u)
    if (novych || !vtaky.length) vtaky = rozsad(kde, obdobie, miesta, KOLKO[kde], mam, n)
    else for (const z of vtaky) {
      // Po otočení telefónu ostanú tí istí vtáci na tých istých konároch.
      const b = miesta[z.miesto]!
      ;[z.x, z.y] = [b.x, b.y]
      z.od = z.kam = [b.x, b.y]
    }
    ;[x, y] = x ? [(x / stareW) * W, (y / stareH) * H] : [W * 0.5, H * 0.8]
    ;[x, y] = medze(x, y)
    ;[kx, ky] = [x, y]
    snimka(0)
  }
  const medze = (a: number, b: number): readonly [number, number] => {
    const r = (D / 2 + 12) / zoom
    return [Math.max(r, Math.min(W - r, a)), Math.max(r, Math.min(H - r, b))]
  }
  function kresli() {
    if (!zive || !sosovka || !velke || !okular) return
    const k = zive.getContext('2d')!
    k.setTransform(1, 0, 0, 1, 0, 0)
    k.clearRect(0, 0, zive.width, zive.height)
    k.setTransform(u * d, 0, 0, u * d, 0, 0)
    for (const z of vtaky) kresliZiveho(k, z, u * d, false)
    kresliVzduch(k, obdobie, kde, W / u, H / u, cas)
    const s = sosovka.getContext('2d')!
    const S = sosovka.width
    const m = S / (D + 24)
    const sir = (D + 24) / zoom
    s.setTransform(1, 0, 0, 1, 0, 0)
    s.fillStyle = '#20242a'
    s.fillRect(0, 0, S, S)
    s.imageSmoothingQuality = 'high'
    s.drawImage(velke, (x - sir / 2) * q, (y - sir / 2) * q, sir * q, sir * q, 0, 0, S, S)
    const e = zoom * m
    s.setTransform(u * e, 0, 0, u * e, (-x + sir / 2) * e, (-y + sir / 2) * e)
    kresliVzduch(s, obdobie, kde, W / u, H / u, cas)
    for (const z of vtaky) {
      const r = velkostVKrajine(z.v) * 3.2
      if (Math.abs(z.x * u - x) < sir / 2 + r * u && Math.abs(z.y * u - y) < sir / 2 + r * u) kresliZiveho(s, z, u * e, true)
    }
    sosovka.style.filter = mutne > 0.35 ? `blur(${mutne.toFixed(1)}px)` : 'none'
    // Pri okraji sa okulár zastaví skôr než výhľad, aby ho krajina neodrezala.
    const [ox, oy] = [Math.max(D / 2 + 15, Math.min(W - D / 2 - 15, x)), Math.max(D / 2 + 15, Math.min(H - D / 2 - 15, y))]
    okular.style.transform = `translate(${(ox - D / 2).toFixed(1)}px, ${(oy - D / 2).toFixed(1)}px)`
  }
  function snimka(dt: number) {
    cas += dt
    const dosah = (D * 0.36) / zoom / u
    const kto = vyhlad(vtaky, x / u, y / u, dosah)
    for (const z of vtaky) krok(z, vtaky, miesta, kde, otazka && z === kto ? dt * (z.cinnost === 'kruzi' ? 0.2 : 1) : z === kto && z.cinnost === 'kruzi' ? dt * 0.4 : dt, z === kto, n)
    // Keď človek pustí, výhľad vtáka jemne sleduje.
    if (kto && !prstom && !skok && !drzi) [kx, ky] = medze(kto.x * u, stred(kto) * u)
    const ciel = skok && vtaky.find((z) => z.v.id === skok)
    if (ciel) [kx, ky] = medze(ciel.x * u, stred(ciel) * u)
    const rych = skok ? 7 : prstom ? 30 : 6
    x += (kx - x) * Math.min(1, dt * rych)
    y += (ky - y) * Math.min(1, dt * rych)
    if (skok && (!ciel || Math.hypot(kx - x, ky - y) < 6)) skok = undefined
    const dialka = kto?.dialka ?? Math.max(0.1, Math.min(0.95, 1.05 - y / H))
    mutne += (rozostrenie(ostrost, dialka) - mutne) * Math.min(1, dt * 12)
    const teraz = kto !== undefined && jeOstre(ostrost, kto.dialka)
    if (kto?.v.id !== vPohlade && !otazka) vPohlade = kto?.v.id
    if (teraz !== ostry) ostry = teraz
    ostreOd = teraz ? ostreOd + dt : 0
    if (kto && ostreOd > 0.45 && !otazka && !karta && !mam(kto.v.id)) {
      zahraj('pomoc')
      otazka = { id: kto.v.id, z: moznosti(kto.v.id, kde, obdobie, n), zle: [] }
    } else if (otazka && kto?.v.id !== otazka.id && !karta && Math.hypot(kx - x, ky - y) < 2) otazka = undefined
    kresli()
  }

  function odpoved(id: IdVtaka) {
    if (!otazka || otazka.zle.includes(id)) return
    if (id !== otazka.id) {
      zahraj('vyber')
      otazka = { ...otazka, zle: [...otazka.zle, id] }
      return
    }
    zbierka.objav('ornitolog', id)
    zahrajSilno('hviezda')
    vybuchZ(okular)
    karta = id
    otazka = undefined
  }
  function dalej() {
    karta = undefined
    // Keď sú všetci, ktorých vidno, už zapísaní, prídu iní.
    if (vtaky.every((z) => mam(z.v.id)) && !vsetciZnami) novi()
  }
  function novi() {
    vtaky = rozsad(kde, obdobie, miesta, KOLKO[kde], mam, n)
    vPohlade = undefined
    if (malyPohyb()) snimka(0)
  }
  function najdi() {
    const ciel = vtaky.find((z) => !mam(z.v.id) && z.v.id !== vPohlade) ?? vtaky.find((z) => z.v.id !== vPohlade)
    if (!ciel) return
    zahraj('pomoc')
    skok = ciel.v.id
    drzi = false
    ;[kx, ky] = medze(ciel.x * u, stred(ciel) * u)
    if (malyPohyb()) {
      ;[x, y] = [kx, ky]
      skok = undefined
      snimka(0.5)
    }
  }

  // ── Ovládanie ──
  let pred: readonly [number, number] | undefined
  let cesta = 0
  const miestoPrsta = (e: PointerEvent): readonly [number, number] => {
    const r = pole!.getBoundingClientRect()
    return [e.clientX - r.left, e.clientY - r.top]
  }
  function dole(e: PointerEvent) {
    if (karta) return
    ;(e.currentTarget as Element).setPointerCapture(e.pointerId)
    pred = miestoPrsta(e)
    cesta = 0
    prstom = true
    skok = undefined
  }
  function pohyb(e: PointerEvent) {
    if (!pred) return
    const m = miestoPrsta(e)
    cesta += Math.hypot(m[0] - pred[0], m[1] - pred[1])
    ;[kx, ky] = medze(kx + (m[0] - pred[0]) * 1.15, ky + (m[1] - pred[1]) * 1.15)
    pred = m
    if (malyPohyb()) posunHned()
  }
  function hore(e: PointerEvent) {
    if (pred && cesta < 7 && e.type !== 'pointercancel') {
      ;[kx, ky] = medze(...pred)
      if (malyPohyb()) posunHned()
    }
    pred = undefined
    prstom = false
  }
  const posunHned = () => {
    ;[x, y] = [kx, ky]
    snimka(0.5)
  }
  function kluce(e: KeyboardEvent) {
    const s = e.shiftKey ? 34 : 14
    const p = { ArrowLeft: [-s, 0], ArrowRight: [s, 0], ArrowUp: [0, -s], ArrowDown: [0, s] }[e.key]
    if (!p) return
    e.preventDefault()
    drzi = true
    ;[kx, ky] = medze(kx + p[0]!, ky + p[1]!)
    if (malyPohyb()) posunHned()
  }
  function koliesko(e: WheelEvent) {
    e.preventDefault()
    if (otazka || karta) return
    ostrost = Math.max(0, Math.min(1, ostrost + (e.deltaY > 0 ? 0.03 : -0.03)))
    zaostrenie()
  }
  function zaostrenie() {
    if (malyPohyb()) {
      ostreOd = 1
      snimka(0.5)
    }
  }

  onMount(() => {
    let rw = 0
    const r = new ResizeObserver(() => {
      if (pole && (pole.clientWidth !== W || Math.abs(pole.clientHeight - H) > 1)) {
        cancelAnimationFrame(rw)
        rw = requestAnimationFrame(() => rozloz(false))
      }
    })
    r.observe(pole!)
    let stare = performance.now()
    const tik = (ts: number) => {
      // Keď sa výhľad nehýbe, stačí tridsať obrázkov za sekundu; pod kartou nemusí bežať nič.
      if (!W || karta || (ts - stare < 30 && !prstom && Math.hypot(kx - x, ky - y) < 0.4)) return
      snimka(Math.min(0.06, (ts - stare) / 1000))
      stare = ts
    }
    const stoj = malyPohyb() ? undefined : zivaSlucka(tik)
    return () => {
      r.disconnect()
      stoj?.()
      cancelAnimationFrame(rw)
    }
  })
  // Tlačidlo späť v telefóne zavrie najprv lístok s objavom.
  $effect(() => (karta ? untrack(() => otvorVrstvu(dalej)) : undefined))
  $effect(() => {
    void obdobie
    untrack(() => {
      if (!W) return
      otazka = karta = vPohlade = undefined
      rozloz(true)
    })
  })
</script>

<div class="stanovisko">
  <!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
  <div class="pole" bind:this={pole} role="application" tabindex="0" aria-label={t.krajina} onpointerdown={dole} onpointermove={pohyb} onpointerup={hore} onpointercancel={hore} onkeydown={kluce} onkeyup={() => (drzi = false)} onwheel={koliesko}>
    <canvas class="pozadie" bind:this={pozadie}></canvas>
    <canvas class="pozadie" bind:this={zive}></canvas>
    <div class="okular" bind:this={okular} class:ostry={ostry && vPohlade}>
      <div class="sklo"><canvas bind:this={sosovka}></canvas></div>
      <svg viewBox="0 0 200 200" aria-hidden="true"><circle cx="100" cy="100" r="97.5" style:--r="{ostrost * 150}deg" /></svg>
    </div>
  </div>

  <div class="panel harok">
    <p class="stav" aria-live="polite">{stav}</p>
    {#if otazka}
      <div class="mena">
        {#each otazka.z as id (id)}<button type="button" class="tl" disabled={otazka.zle.includes(id)} onclick={() => odpoved(id)}>{obsah.vtaky[id].nazov}</button>{/each}
      </div>
    {:else}
      <label class="koliesko">
        <span class="vid">{t.zaostrenie}</span>
        <i aria-hidden="true">{t.blizko}</i>
        <input type="range" min="0" max="1" step="0.01" bind:value={ostrost} oninput={zaostrenie} style:--po="{ostrost * 100}%" />
        <i aria-hidden="true">{t.daleko}</i>
      </label>
      <div class="tlacidla">
        {#if vsetciZnami}<button type="button" class="tl" onclick={novi}>{t.ini}</button>{:else}<button type="button" class="tl" onclick={najdi}><IkonaHry meno="pomoc" velkost={20} />{t.najdi}</button>{/if}
        <button type="button" class="tl" onclick={() => dennik()}>{t.dennik}</button>
      </div>
    {/if}
  </div>

  {#if karta}
    {@const v = obsah.vtaky[karta]}
    <div class="zaclona">
      <div class="karta harok" role="dialog" aria-label={v.nazov} {@attach naEsc(dalej)}>
        <div class="obr"><Vtak id={karta} popis={v.nazov} /></div>
        <div class="slova">
          <p class="novy">{htxt().objavy.novy}</p>
          <h2>{v.nazov}</h2>
          <p>{v.pravda}</p>
          {#if maHlas(karta)}<div class="hlas"><Sonogram id={karta} maly hned={900} popis={v.nazov} /></div>{/if}
        </div>
        <div class="tlacidla">
          <button type="button" class="tl" onclick={() => dennik(karta)}>{t.doDennika}</button>
          <button type="button" class="tl hlavne" {@attach (b: HTMLElement) => b.focus({ preventScroll: true })} onclick={dalej}>{t.hladatDalej}</button>
        </div>
      </div>
    </div>
  {/if}
</div>

<style>
  .stanovisko {
    position: relative;
    display: flex;
    flex-direction: column;
    gap: 8px;
    min-height: 0;
  }
  .pole {
    position: relative;
    flex: 1;
    min-height: 0;
    overflow: hidden;
    border-radius: 22px;
    background: #9cc4d8;
    box-shadow: var(--hrana), var(--tien-2);
    filter: var(--cf);
    cursor: grab;
    touch-action: none;
    user-select: none;
  }
  :global([data-rezim='noc']) .pole {
    filter: var(--cf) brightness(0.84);
  }
  .pole:focus-visible {
    outline: 3px solid var(--pero);
    outline-offset: 2px;
  }
  .pozadie {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    pointer-events: none;
  }
  .okular {
    position: absolute;
    top: 0;
    left: 0;
    width: var(--d);
    height: var(--d);
    border-radius: 50%;
    box-shadow:
      0 0 0 2px #0d0f12,
      0 16px 34px 6px rgb(8 12 18 / 0.5);
    pointer-events: none;
    will-change: transform;
  }
  .sklo {
    position: absolute;
    inset: 0;
    overflow: hidden;
    border-radius: 50%;
    background: #20242a;
  }
  .sklo canvas {
    position: absolute;
    inset: -12px;
    width: calc(100% + 24px);
    height: calc(100% + 24px);
  }
  /* Odlesk a tieň hrany vnútri tubusu. */
  .sklo::after {
    position: absolute;
    inset: 0;
    border-radius: 50%;
    background: radial-gradient(60% 40% at 30% 14%, rgb(255 255 255 / 0.16), transparent);
    box-shadow:
      inset 0 0 0 2px rgb(8 10 14 / 0.6),
      inset 0 0 30px 9px rgb(6 8 14 / 0.56);
    content: '';
  }
  .okular svg {
    position: absolute;
    inset: -9px;
    width: calc(100% + 18px);
    height: calc(100% + 18px);
    overflow: visible;
  }
  .okular::before {
    position: absolute;
    inset: -12px;
    border: 14px solid #2a2e35;
    border-radius: 50%;
    border-color: #4c525c #2a2e35 #15171b #3a3f48;
    box-shadow:
      inset 0 0 0 1.5px #0b0c0f,
      0 0 0 1.5px #c39a4e;
    content: '';
  }
  .okular circle {
    fill: none;
    stroke: rgb(255 255 255 / 0.17);
    stroke-width: 8;
    stroke-dasharray: 2 4.1;
    transform: rotate(var(--r));
    transform-origin: 50% 50%;
  }
  .ostry::before {
    box-shadow:
      inset 0 0 0 1.5px #0b0c0f,
      0 0 0 3px #ffd257;
  }
  .panel {
    display: grid;
    flex: none;
    gap: 8px;
    align-content: center;
    min-height: 178px;
    padding: 10px 12px 12px;
    border-radius: 22px;
  }
  .stav {
    display: grid;
    align-items: center;
    min-height: 2.5em;
    margin: 0;
    font-weight: 600;
    line-height: 1.25;
    text-align: center;
    text-wrap: balance;
  }
  .mena {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 8px;
  }
  .mena .tl:last-child {
    grid-column: 1 / -1;
  }
  .mena .tl,
  .tlacidla .tl {
    min-height: 46px;
    padding-inline: 8px;
    font-size: min(1em, 4.8vw);
    line-height: 1.15;
    white-space: normal;
  }
  .mena .tl:disabled {
    opacity: 0.45;
    text-decoration: line-through;
  }
  .koliesko {
    display: flex;
    gap: 10px;
    align-items: center;
    color: var(--text-2);
    font-size: 0.875rem;
  }
  .koliesko i {
    font-style: normal;
  }
  .vid {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
  }
  /* Vrúbkované koliesko zaostrovania. */
  input {
    flex: 1;
    min-width: 0;
    height: 44px;
    margin: 0;
    border-radius: 14px;
    background:
      repeating-linear-gradient(90deg, rgb(255 255 255 / 0.14) 0 2px, rgb(0 0 0 / 0.28) 2px 4px, transparent 4px 7px) calc(var(--po) * 1.6) 0 / 49px 100%,
      linear-gradient(#5d646f, #2c3037 45%, #16181c);
    box-shadow:
      inset 0 2px 2px rgb(255 255 255 / 0.25),
      inset 0 -3px 5px rgb(0 0 0 / 0.5);
    appearance: none;
    cursor: ew-resize;
    touch-action: pan-y;
  }
  input::-webkit-slider-thumb {
    width: 26px;
    height: 44px;
    border: 2px solid #fff3cf;
    border-radius: 12px;
    background: linear-gradient(90deg, #f7c94a, #c98a1c);
    box-shadow: 0 2px 7px rgb(0 0 0 / 0.5);
    appearance: none;
  }
  input::-moz-range-thumb {
    width: 24px;
    height: 40px;
    border: 2px solid #fff3cf;
    border-radius: 12px;
    background: linear-gradient(90deg, #f7c94a, #c98a1c);
  }
  input:focus-visible {
    outline: 3px solid var(--pero);
    outline-offset: 2px;
  }
  .tlacidla {
    display: flex;
    gap: 8px;
  }
  .tlacidla .tl {
    flex: 1 1 auto;
    gap: 6px;
    min-width: 0;
  }
  .zaclona {
    position: absolute;
    inset: 0;
    z-index: 5;
    display: grid;
    place-items: center;
    padding: 10px;
    border-radius: 22px;
    background: rgb(10 18 24 / 0.42);
  }
  .karta {
    display: grid;
    gap: 10px;
    width: min(100%, 420px);
    max-height: 100%;
    padding: 14px;
    border-radius: 26px;
    overflow-y: auto;
    text-align: center;
    animation: prid var(--pohyb) var(--krivka);
  }
  @keyframes prid {
    from {
      opacity: 0;
      transform: translateY(18px) scale(0.96);
    }
  }
  .obr {
    display: grid;
    place-items: center;
    border-radius: 18px;
    background:
      radial-gradient(60% 50% at 34% 20%, rgb(255 255 255 / 0.75), transparent),
      linear-gradient(#cfe6f2, #e7efd2);
    filter: var(--cf);
  }
  .obr > :global(*) {
    width: min(64vw, 250px, 33dvh);
  }
  h2,
  .slova p {
    margin: 0;
  }
  .novy {
    color: var(--text-2);
    font-weight: 600;
  }
  .hlas {
    margin-top: 8px;
  }
  .slova p:not(.novy) {
    line-height: 1.4;
    text-wrap: pretty;
  }
  @media (orientation: landscape) and (max-height: 560px) {
    .stanovisko {
      flex-direction: row;
    }
    .panel {
      grid-template-columns: minmax(0, 1fr);
      width: 236px;
      min-height: 0;
    }
    .koliesko {
      gap: 6px;
      font-size: 0.8125rem;
    }
    .mena {
      grid-template-columns: 1fr;
    }
    .panel .tlacidla {
      flex-direction: column;
    }
    .panel .tlacidla .tl {
      flex: none;
    }
    .karta {
      grid-template-columns: auto 1fr;
      width: min(100%, 600px);
      text-align: left;
    }
    .obr {
      grid-row: span 2;
    }
    .obr > :global(*) {
      width: 190px;
    }
  }
  @media (min-width: 900px) and (min-height: 561px) {
    .panel {
      grid-template-columns: 1fr minmax(260px, 1.2fr) auto;
      align-items: center;
      min-height: 76px;
    }
    .stav {
      text-align: left;
    }
    .panel .tlacidla .tl {
      min-width: 158px;
    }
    .mena {
      grid-column: 2 / 4;
      grid-template-columns: repeat(3, 1fr);
    }
    .mena .tl:last-child {
      grid-column: auto;
    }
  }
</style>
