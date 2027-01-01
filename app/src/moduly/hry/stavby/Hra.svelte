<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Staviteľ. Pravidlá kladenia sú v logika.ts, kreslenie v kresli.ts, hotové stavby v predlohy.ts; tu je dotyk,
     klávesnica, pohľad, história a to, čo sa pamätá. Kreslí sa len pri zmene. -->
<script lang="ts">
  import { onMount, tick, untrack } from 'svelte'
  import { oznam } from '../../../lib/toasty.svelte'
  import { platforma } from '../../../platforma'
  import IkonaHry from '../IkonaHry.svelte'
  import Nastroj from '../Nastroj.svelte'
  import { malyPohyb } from '../pohyb'
  import type { Stol } from '../rozhranie'
  import { htxt } from '../texty.svelte'
  import { zahraj, zahrajSilno } from '../zvuky.svelte'
  import { Kreslic, nakresliDiel, nakresliOblohu, type Pohyb, umiestni } from './kresli'
  import { type Diel, type Historia, index, krokSpat, krokZnova, N, type Otocenie, podPrstom, poloz, popis, PRAZDNA, precitaj, pridaj, type Sada, SADA_DIELOV, SADY, type Stavba, vnutri, vyska, zacni, zapis, zmen, zPohladu } from './logika'
  import { PREDLOHY } from './predlohy'

  interface StavStavieb {
    readonly sada: Sada
    readonly noc: boolean
    readonly pohlad: number
    readonly hrad: string
    readonly mesto: string
  }
  let { stol }: { stol: Stol<StavStavieb> } = $props()
  const t = $derived(htxt().stavby)
  const pokoj = malyPohyb()

  const u = untrack(() => (typeof stol.ulozene === 'object' && stol.ulozene !== null ? stol.ulozene : undefined))
  let sada = $state<Sada>(u?.sada === 'mesto' ? 'mesto' : 'hrad')
  let noc = $state(u?.noc === true)
  let r = $state<Otocenie>(([0, 1, 2, 3] as const).find((x) => x === u?.pohlad) ?? 0)
  let stavby = $state.raw<Readonly<Record<Sada, Historia>>>({ hrad: zacni(precitaj(u?.hrad, 'hrad')), mesto: zacni(precitaj(u?.mesto, 'mesto')) })
  const h = $derived(stavby[sada])
  let vybrane = $state<Record<Sada, Diel>>({ hrad: 'mur', mesto: 'sklo' })
  const diel = $derived(vybrane[sada])
  let guma = $state(false)
  let vyber = $state(u === undefined)
  let sprava = $state('')
  let kurzor = $state.raw<{ readonly x: number; readonly y: number }>()

  const uloz = () => stol.uloz({ sada, noc, pohlad: r, hrad: zapis(stavby.hrad.teraz), mesto: zapis(stavby.mesto.teraz) })

  // ─────────── plátno ───────────

  let miesto: HTMLElement
  let obloha: HTMLCanvasElement
  let platno: HTMLCanvasElement
  let priblizenie = 1
  let [px, py] = [0, 0]
  let kreslic: Kreslic | undefined
  let pohyb: Pohyb | undefined
  let snimka = 0
  let zaciatok = 0
  let nakreslene: readonly [number, number, number] = [1, 0, 0]
  let ostro: ReturnType<typeof setTimeout> | undefined
  let vrstvy: { readonly stavba: Stavba; readonly m: number; readonly x0: number; readonly r: number; readonly kurzor: unknown; readonly za: HTMLCanvasElement; readonly pred: HTMLCanvasElement } | undefined

  function zmer() {
    const { width, height } = miesto.getBoundingClientRect()
    if (width < 40 || height < 40) return
    const o = Math.min(3, devicePixelRatio || 1)
    for (const p of [platno, obloha]) {
      p.width = Math.round(width * o)
      p.height = Math.round(height * o)
    }
    nakresliOblohu(obloha.getContext('2d')!, obloha.width, obloha.height, sada, noc)
    kresli()
  }
  const najvyssie = (st: Stavba) => Math.max(...st.map((s) => vyska(s)))
  /** Mierka sa nemení, kým človek stavia; prisposobí sa až pri predlohe, otočení alebo zmene veľkosti. */
  let nad = untrack(() => Math.max(4, najvyssie(stavby[sada].teraz)))
  const ostrost = () => platno.width / (platno.clientWidth || 1)

  function kresli() {
    if (!platno.width) return
    clearTimeout(ostro)
    platno.style.transform = ''
    nakreslene = [priblizenie, px, py]
    const k = platno.getContext('2d')!
    k.setTransform(1, 0, 0, 1, 0, 0)
    k.clearRect(0, 0, platno.width, platno.height)
    const [m, x0, y0] = umiestni(platno.width, platno.height, nad)
    const o = ostrost()
    const [sx, sy] = [platno.width / 2, platno.height / 2]
    kreslic = new Kreslic(k, m * priblizenie, sx + (x0 - sx) * priblizenie + px * o, sy + (y0 - sy) * priblizenie + py * o)
    const obraz = { stavba: h.teraz, sada, noc, r, pohyb, kurzor: kurzor && !vyber ? { ...kurzor, guma } : undefined }
    if (!pohyb) {
      vrstvy = undefined
      kreslic.kresli(obraz)
      return
    }
    // Kým diel padá, nanovo sa kreslí len jeho stĺpec; to, čo je za ním a pred ním, je hotový obrázok.
    if (vrstvy?.stavba !== h.teraz || vrstvy.m !== kreslic.m || vrstvy.x0 !== kreslic.x0 || vrstvy.r !== r || vrstvy.kurzor !== kurzor) {
      const [za, pred] = (['za', 'pred'] as const).map((cast) => {
        const p = document.createElement('canvas')
        p.width = platno.width
        p.height = platno.height
        new Kreslic(p.getContext('2d')!, kreslic!.m, kreslic!.x0, kreslic!.y0).kresli(obraz, cast)
        return p
      })
      vrstvy = { stavba: h.teraz, m: kreslic.m, x0: kreslic.x0, r, kurzor, za: za!, pred: pred! }
    }
    k.drawImage(vrstvy.za, 0, 0)
    kreslic.kresli(obraz, 'stlpec')
    k.drawImage(vrstvy.pred, 0, 0)
  }
  /** Pri ťahaní a približovaní sa posúva hotový obrázok, ostrý sa dokreslí, keď sa prsty zastavia. */
  function posunObraz() {
    const q = priblizenie / nakreslene[0]
    platno.style.transform = `translate(${px - nakreslene[1] * q}px, ${py - nakreslene[2] * q}px) scale(${q})`
    clearTimeout(ostro)
    ostro = setTimeout(treba, 90)
  }
  function treba() {
    if (!snimka) snimka = requestAnimationFrame(krok)
  }
  function krok(teraz: number) {
    snimka = 0
    if (pohyb) {
      const c = (teraz - zaciatok) / 1000
      const dopad = 0.17
      const s = Math.min(1, c / dopad)
      if (c > 0.55) pohyb = undefined
      else pohyb = { ...pohyb, nad: s < 1 ? 1.5 * (1 - s * s) : 0.09 * Math.max(0, Math.sin((c - dopad) * 22)) * Math.max(0, 1 - (c - dopad) * 5), prach: s < 1 ? 0 : (c - dopad) / 0.38 }
    }
    kresli()
    if (pohyb) treba()
  }
  $effect(() => {
    void [h, r, kurzor, guma, vyber]
    untrack(treba)
  })
  $effect(() => {
    void [sada, noc]
    untrack(zmer)
  })
  onMount(() => {
    const strazca = new ResizeObserver(zmer)
    strazca.observe(miesto)
    return () => {
      strazca.disconnect()
      clearTimeout(ostro)
      clearTimeout(drzanie)
      cancelAnimationFrame(snimka)
    }
  })

  // ─────────── stavanie ───────────

  function nastav(st: Stavba) {
    stavby = { ...stavby, [sada]: pridaj(h, st) }
    uloz()
  }
  function pouzi(x: number, y: number, mazat = guma) {
    const i = index(x, y)
    const s = h.teraz[i]!
    kurzor = { x, y }
    if (mazat) {
      if (s.length === 0) return
      const preco = s.at(-1)!
      nastav(zmen(h.teraz, i, s.slice(0, -1)))
      pohyb = undefined
      sprava = t.prec(t.diely[preco])
      zahraj('spat')
      return
    }
    const novy = poloz(s, diel)
    if (!novy) {
      sprava = t.nejde
      zahraj('zle')
      return
    }
    nastav(zmen(h.teraz, i, novy.stlpec))
    sprava = t.policko(x + 1, y + 1, t.diely[diel])
    const v = popis(diel).v
    if (!pokoj && v > 0) {
      zaciatok = performance.now()
      pohyb = { i, kde: novy.kde, nad: 1.5, prach: 0 }
      setTimeout(() => zahrajSilno('poloz', 10), 150)
    } else zahrajSilno(v === 0 && diel === 'priekopa' ? 'voda' : 'poloz', 10)
  }
  function historia(kam: (x: Historia) => Historia) {
    stavby = { ...stavby, [sada]: kam(h) }
    pohyb = undefined
    zahraj('vyber')
    uloz()
  }
  function prisposob(st: Stavba) {
    nad = Math.max(4, najvyssie(st))
    priblizenie = 1
    px = py = 0
  }
  function zPredlohy(st: Stavba) {
    nastav(st)
    kurzor = undefined
    guma = false
    vyber = false
    prisposob(st)
    zmer()
    zahraj('hviezda')
    void tick().then(() => platno.parentElement?.focus({ preventScroll: true }))
  }
  function prepniSadu(s: Sada) {
    if (s === sada) return
    sada = s
    kurzor = undefined
    prisposob(stavby[s].teraz)
    vyber = najvyssie(stavby[s].teraz) === 0
    zahraj('vyber')
    uloz()
  }
  function otoc() {
    r = ((r + 1) % 4) as Otocenie
    zahraj('otoc')
    uloz()
  }
  function zoom(o: number, cx = platno.clientWidth / 2, cy = platno.clientHeight / 2) {
    const nove = Math.max(1, Math.min(4, priblizenie * o))
    const [sx, sy] = [platno.clientWidth / 2, platno.clientHeight / 2]
    const q = nove / priblizenie
    px = cx - sx - (cx - sx - px) * q
    py = cy - sy - (cy - sy - py) * q
    priblizenie = nove
    hranice()
    posunObraz()
  }
  function hranice() {
    const [mx, my] = [(platno.clientWidth / 2) * (priblizenie - 0.4), (platno.clientHeight / 2) * (priblizenie - 0.4)]
    px = priblizenie === 1 ? 0 : Math.max(-mx, Math.min(mx, px))
    py = priblizenie === 1 ? 0 : Math.max(-my, Math.min(my, py))
  }

  // ─────────── prsty ───────────

  const prsty = new Map<number, { x: number; y: number; x0: number; y0: number }>()
  let posuva = false
  let drzanie: ReturnType<typeof setTimeout> | undefined
  function policko(e: { clientX: number; clientY: number }): { x: number; y: number } | undefined {
    if (!kreslic) return undefined
    const o = miesto.getBoundingClientRect()
    const q = ostrost()
    const p = podPrstom(((e.clientX - o.left) * q - kreslic.x0) / kreslic.m, ((e.clientY - o.top) * q - kreslic.y0) / kreslic.m, (a, b) => vyska(h.teraz[index(...zPohladu(a, b, r))]!))
    if (!p) return undefined
    const [x, y] = zPohladu(p[0], p[1], r)
    return { x, y }
  }
  function dole(e: PointerEvent) {
    if (e.button !== 0 || vyber) return
    miesto.setPointerCapture(e.pointerId)
    prsty.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY })
    clearTimeout(drzanie)
    if (prsty.size > 1) {
      posuva = true
      kurzor = undefined
      return
    }
    posuva = false
    kurzor = policko(e)
    const k = kurzor
    if (!k) return
    drzanie = setTimeout(() => {
      posuva = true
      pouzi(k.x, k.y, true)
    }, 480)
  }
  function pohni(e: PointerEvent) {
    const p = prsty.get(e.pointerId)
    if (!p) {
      if (e.pointerType === 'mouse' && !vyber) {
        const k = policko(e)
        if (k?.x !== kurzor?.x || k?.y !== kurzor?.y) kurzor = k
      }
      return
    }
    const [dx, dy] = [e.clientX - p.x, e.clientY - p.y]
    if (!posuva && Math.hypot(e.clientX - p.x0, e.clientY - p.y0) < 9) return
    clearTimeout(drzanie)
    if (!posuva) kurzor = undefined
    posuva = true
    if (prsty.size >= 2) {
      const druhy = [...prsty.entries()].find(([id]) => id !== e.pointerId)![1]
      const pred = Math.hypot(p.x - druhy.x, p.y - druhy.y)
      const po = Math.hypot(e.clientX - druhy.x, e.clientY - druhy.y)
      const o = miesto.getBoundingClientRect()
      px += dx / 2
      py += dy / 2
      if (pred > 10) zoom(po / pred, (e.clientX + druhy.x) / 2 - o.left, (e.clientY + druhy.y) / 2 - o.top)
    } else if (priblizenie > 1) {
      px += dx
      py += dy
      hranice()
      posunObraz()
    }
    p.x = e.clientX
    p.y = e.clientY
  }
  function hore(e: PointerEvent, zrusene = false) {
    clearTimeout(drzanie)
    if (!prsty.delete(e.pointerId) || zrusene || posuva) return
    const k = policko(e) ?? kurzor
    if (k) pouzi(k.x, k.y)
  }
  function koliesko(e: WheelEvent) {
    e.preventDefault()
    const o = miesto.getBoundingClientRect()
    zoom(Math.exp(-e.deltaY * 0.0016), e.clientX - o.left, e.clientY - o.top)
  }

  const SIPKY: Readonly<Record<string, readonly [number, number]>> = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowUp: [0, -1] }
  function klaves(e: KeyboardEvent) {
    if (vyber) return
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
      e.preventDefault()
      return historia(e.shiftKey ? krokZnova : krokSpat)
    }
    if (e.ctrlKey || e.metaKey || e.altKey) return
    const s = SIPKY[e.key]
    if (s) {
      e.preventDefault()
      if (!kurzor) kurzor = { x: 4, y: 4 }
      else {
        // Šípka ide tam, kam ukazuje na obrazovke, aj po otočení.
        const [a0, b0] = zPohladu(0, 0, r)
        const [a1, b1] = zPohladu(s[0], s[1], r)
        const [x, y] = [kurzor.x + a1 - a0, kurzor.y + b1 - b0]
        if (vnutri(x, y)) kurzor = { x, y }
      }
      const c = h.teraz[index(kurzor.x, kurzor.y)]!.at(-1)
      sprava = t.policko(kurzor.x + 1, kurzor.y + 1, c ? t.diely[c] : t.nic)
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      if (kurzor) pouzi(kurzor.x, kurzor.y)
      else kurzor = { x: 4, y: 4 }
    } else if ((e.key === 'Delete' || e.key === 'Backspace') && kurzor) {
      e.preventDefault()
      pouzi(kurzor.x, kurzor.y, true)
    } else if (e.key.toLowerCase() === 'r') otoc()
    else if (e.key === '+' || e.key === '=') zoom(1.3)
    else if (e.key === '-') zoom(1 / 1.3)
  }

  // ─────────── obrázok ───────────

  function namaluj(p: HTMLCanvasElement, w: number, v: number, st: Stavba, tma: boolean) {
    p.width = w
    p.height = v
    const k = p.getContext('2d')!
    nakresliOblohu(k, w, v, sada, tma)
    new Kreslic(k, ...umiestni(w, v, najvyssie(st))).kresli({ stavba: st, sada, noc: tma, r })
  }
  async function obrazok() {
    const p = document.createElement('canvas')
    namaluj(p, 1600, 1600, h.teraz, noc)
    const obsah = await new Promise<Blob | null>((ok) => p.toBlob(ok, 'image/png'))
    if (!obsah) return
    const v = await platforma.ulozSubor(`${t.subor}.png`, obsah)
    if (v === 'hotovo') oznam(t.ulozene)
  }

  const ikonaDielu = (d: Diel) => (p: HTMLCanvasElement) => nakresliDiel(p, d, sada)
  const ukazka = (st: Stavba) => (p: HTMLCanvasElement) => {
    const o = Math.min(3, devicePixelRatio || 1)
    if (p.clientWidth > 8) namaluj(p, p.clientWidth * o, p.clientHeight * o, st, noc)
  }
</script>

<div class="stavby">
  <div class="hore">
    <div class="prepinac" role="group" aria-label={t.sada}>
      {#each SADY as s (s)}<button type="button" aria-pressed={sada === s} onclick={() => prepniSadu(s)}>{t[s]}</button>{/each}
    </div>
    <button type="button" class="okruhle" class:noc aria-pressed={noc} aria-label={t.noc} onclick={() => ((noc = !noc), zahraj('pomoc'), uloz())}><IkonaHry meno={noc ? 'mesiac' : 'slnko'} /></button>
    <button type="button" class="predlohy" aria-expanded={vyber} onclick={() => ((vyber = !vyber), zahraj('vyber'))}>{t.predlohy}</button>
  </div>

  <!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
  <div
    class="miesto"
    bind:this={miesto}
    tabindex="0"
    role="application"
    aria-label={t.plocha}
    onpointerdown={dole}
    onpointermove={pohni}
    onpointerup={(e) => hore(e)}
    onpointercancel={(e) => hore(e, true)}
    onpointerleave={() => prsty.size === 0 && (kurzor = undefined)}
    onwheel={koliesko}
    onkeydown={klaves}
    oncontextmenu={(e) => e.preventDefault()}
  >
    <canvas bind:this={obloha} aria-hidden="true"></canvas>
    <canvas bind:this={platno} aria-hidden="true"></canvas>
  </div>
  <div class="zoom" class:skryte={vyber}>
    <button type="button" class="okruhle" aria-label={t.blizsie} onclick={() => zoom(1.4)}><IkonaHry meno="plus" /></button>
    <button type="button" class="okruhle" aria-label={t.dalej} onclick={() => zoom(1 / 1.4)}><IkonaHry meno="minus" /></button>
  </div>

  {#if vyber}
    <div class="vyber" role="group" aria-label={t.predlohy}>
      <h2>{t.zaciatok}</h2>
      <div class="karty">
        {#key `${sada}${noc}`}
          {#each [...PREDLOHY[sada], { id: 'prazdna' as const, stavba: PRAZDNA }] as p (p.id)}
            <button type="button" onclick={() => zPredlohy(p.stavba)}><canvas {@attach ukazka(p.stavba)} aria-hidden="true"></canvas><span>{t.vzory[p.id]}</span></button>
          {/each}
        {/key}
      </div>
      {#if najvyssie(h.teraz) > 0}<button type="button" class="tl" onclick={() => (vyber = false)}>{t.spatKu}</button>{/if}
    </div>
  {/if}

  <div class="policka" role="group" aria-label={t.policka}>
    {#key sada}
      {#each SADA_DIELOV[sada] as d (d)}
        <button type="button" aria-pressed={diel === d && !guma} onclick={() => ((vybrane[sada] = d), (guma = false), zahraj('vyber'))}>
          <canvas {@attach ikonaDielu(d)} aria-hidden="true"></canvas><span>{t.diely[d]}</span>
        </button>
      {/each}
    {/key}
  </div>
  <div class="ovladanie">
    <Nastroj ikona="spat" text={t.spat} klik={() => historia(krokSpat)} vypnute={h.spat.length === 0} />
    <Nastroj ikona="dopredu" text={t.znova} klik={() => historia(krokZnova)} vypnute={h.znova.length === 0} />
    <Nastroj ikona="guma" text={t.guma} klik={() => ((guma = !guma), zahraj('vyber'))} stlacene={guma} />
    <Nastroj ikona="znova" text={t.otocit} klik={otoc} />
    <Nastroj ikona="obrazok" text={t.obrazok} klik={() => void obrazok()} vypnute={h.teraz === PRAZDNA} />
  </div>
  <p class="len-citacka" aria-live="polite">{sprava}</p>
</div>

<style>
  .stavby {
    position: relative;
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: 8px;
    min-width: 0;
    min-height: 0;
  }
  .hore {
    display: flex;
    align-items: center;
    gap: 8px;
  }
  .prepinac {
    display: flex;
    flex: 1;
    gap: 3px;
    max-width: 320px;
    padding: 3px;
    border-radius: 999px;
    background: var(--papier);
    box-shadow: var(--hrana), var(--tien-1);
  }
  .prepinac button,
  .predlohy {
    flex: 1;
    min-width: 0;
    min-height: 44px;
    padding: 4px clamp(2px, 2.4vw, 14px);
    border: 0;
    border-radius: 999px;
    background: none;
    color: var(--text);
    font-size: min(1rem, 4.6vw);
    font-weight: 620;
    white-space: nowrap;
  }
  .prepinac button[aria-pressed='true'] {
    background: var(--pero);
    color: var(--na-pere);
  }
  .predlohy {
    flex: none;
    min-height: 50px;
    padding-inline: clamp(8px, 3.4vw, 18px);
    margin-left: auto;
    background: var(--papier);
    box-shadow: var(--hrana), var(--tien-1);
  }
  .okruhle {
    display: grid;
    flex: none;
    place-items: center;
    width: 48px;
    height: 48px;
    border: 0;
    border-radius: 50%;
    background: var(--papier);
    box-shadow: var(--hrana), var(--tien-2);
    color: var(--text);
  }
  .okruhle.noc {
    background: #27306e;
    color: #ffe6a0;
  }
  .miesto {
    position: relative;
    flex: 1;
    min-height: 0;
    overflow: hidden;
    border-radius: 20px;
    box-shadow: var(--tien-2);
    touch-action: none;
    cursor: pointer;
    user-select: none;
    -webkit-user-select: none;
    -webkit-touch-callout: none;
  }
  .miesto canvas {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    filter: var(--cf);
  }
  .miesto:focus-visible {
    outline: 3px solid var(--pero);
    outline-offset: 2px;
  }
  .zoom {
    position: absolute;
    top: 68px;
    right: 10px;
    display: grid;
    gap: 8px;
  }
  .skryte {
    display: none;
  }
  .vyber {
    position: absolute;
    inset: 58px 0 auto;
    z-index: 2;
    display: grid;
    gap: 10px;
    width: min(100%, 720px);
    max-height: calc(100% - 66px);
    margin: 0 auto;
    padding: 14px;
    overflow-y: auto;
    border-radius: 24px;
    background: var(--papier);
    box-shadow: var(--hrana), var(--tien-3);
  }
  .vyber h2 {
    font-size: min(1.25rem, 6vw);
    text-align: center;
  }
  .karty {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(132px, 1fr));
    gap: 10px;
  }
  .karty button {
    display: grid;
    padding: 0 0 8px;
    overflow: hidden;
    border: 0;
    border-radius: 16px;
    background: var(--papier);
    box-shadow:
      0 0 0 1.5px rgb(120 130 140 / 0.3),
      var(--tien-1);
    color: var(--text);
    font-weight: 620;
  }
  .karty canvas {
    width: 100%;
    height: clamp(104px, 19vh, 170px);
    margin-bottom: 7px;
    filter: var(--cf);
  }
  .policka {
    display: flex;
    flex: none;
    gap: 6px;
    padding: 6px;
    overflow-x: auto;
    border-radius: 18px;
    background: var(--papier);
    box-shadow: var(--hrana), var(--tien-1);
    scrollbar-width: none;
  }
  .policka button {
    display: grid;
    flex: 1 0 68px;
    justify-items: center;
    min-height: 78px;
    padding: 4px 3px;
    border: 0;
    border-radius: 13px;
    background: none;
    color: var(--text);
    font-size: 0.75rem;
    font-weight: 620;
    line-height: 1.15;
  }
  .policka button[aria-pressed='true'] {
    background: color-mix(in oklab, var(--pero) 16%, var(--papier));
    box-shadow: inset 0 0 0 2.5px var(--pero);
  }
  .policka canvas {
    width: 62px;
    height: 52px;
    filter: var(--cf);
  }
  .ovladanie {
    display: flex;
    justify-content: center;
    gap: 6px;
  }
  /* Telefón naležato: stavba na celú výšku, všetko ostatné vedľa nej. */
  @media (min-width: 560px) and (max-height: 520px) {
    .stavby {
      display: grid;
      grid-template: auto minmax(0, 1fr) auto / minmax(0, 1fr) 304px;
    }
    .miesto {
      grid-area: 1 / 1 / -1 / 2;
    }
    .hore,
    .policka,
    .ovladanie {
      grid-column: 2;
      min-width: 0;
    }
    .hore {
      gap: 5px;
    }
    .prepinac button {
      padding-inline: 4px;
    }
    .predlohy {
      padding-inline: 10px;
    }
    .zoom {
      top: 10px;
      right: 322px;
    }
    .policka {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(68px, 1fr));
      grid-auto-rows: 92px;
      align-content: start;
      overflow: hidden auto;
    }
    .policka button {
      font-size: min(0.75rem, 13px);
    }
    .ovladanie > :global(button) {
      flex: 1 1 auto;
      min-width: 44px;
      padding-inline: 2px;
    }
  }
</style>
