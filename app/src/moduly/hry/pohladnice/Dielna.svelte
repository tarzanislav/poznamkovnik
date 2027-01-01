<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Dielňa: pohľadnica, na ktorej sa veci ťahajú, otáčajú a zväčšujú, a pod ňou (na šírku vedľa nej) ponuky. -->
<script lang="ts">
  import { untrack } from 'svelte'
  import { txt } from '../../../lib/vzhlad.svelte'
  import Okno from '../../../prvky/Okno.svelte'
  import IkonaHry from '../IkonaHry.svelte'
  import type { MenoIkonyHry } from '../ikony'
  import { vybuch } from '../iskry'
  import { novyZarodok } from '../nahoda'
  import { malyPohyb, zavibruj } from '../pohyb'
  import { htxt } from '../texty.svelte'
  import { pripravZvuky, zahraj } from '../zvuky.svelte'
  import Hotovo from './Hotovo.svelte'
  import { Kreslic, pripravPismo, rozmer } from './kresli'
  import { druh, type Karta, NAJVIAC_ZNAKOV, sirka, umiestni, type Vec, type VlastnaNalepka, vyska, zmenVec } from './logika'
  import Panel, { type Cast } from './Panel.svelte'
  import { menoVeci, type Stav } from './stav.svelte'

  let { stav, vlastne, ulozNalepky, karty }: { stav: Stav; vlastne: readonly VlastnaNalepka[]; ulozNalepky: (n: readonly VlastnaNalepka[]) => void; karty: readonly Karta[] } = $props()

  const t = $derived(htxt().pohladnice)
  const karta = $derived(stav.karta)
  const vec = $derived(stav.vec)
  // Vedľa papiera je miesta dosť, pod ním najprv patrí celé pohľadnici.
  let cast = $state<Cast | undefined>(matchMedia('(orientation: landscape) and (min-width: 600px)').matches ? 'nalepky' : undefined)
  let hotovo = $state(false)
  /** Otvorené okno na písanie; `novy` pridá nový text, inak sa prepisuje vybraný. */
  let pise = $state<{ novy: boolean; t: string }>()

  // ── Kreslenie ──
  const kreslic = new Kreslic()
  let platno = $state<HTMLCanvasElement>()
  let list = $state<HTMLElement>()
  let stol = $state<HTMLElement>()
  /** Rozmery stola a papiera v bodoch stránky. */
  let miera = $state.raw({ w: 0, h: 0, x: 0, y: 0, s: 0, W: 0, H: 0 })
  let verzia = $state(0)
  $effect(() => {
    const [l, s] = [list, stol]
    if (!l || !s) return
    const zmer = () => {
      const [a, b] = [l.getBoundingClientRect(), s.getBoundingClientRect()]
      miera = { w: a.width, h: a.height, x: a.left - b.left, y: a.top - b.top, s: a.width / sirka(stav.karta), W: b.width, H: b.height }
    }
    const o = new ResizeObserver(zmer)
    o.observe(l)
    o.observe(s)
    return () => o.disconnect()
  })
  $effect(() => {
    kreslic.vlastne = vlastne
    kreslic.zabudni('v')
    untrack(() => verzia++)
  })
  // Nový rez písma (kurzíva) sa môže ešte len sťahovať.
  $effect(() => {
    void pripravPismo([karta]).then((pribudol) => {
      if (!pribudol) return
      kreslic.zabudni()
      verzia++
    })
  })
  let ramec = 0
  let taha = $state(false)
  function nakresli() {
    if (!platno || miera.w === 0) return
    const o = Math.min(3, devicePixelRatio || 1)
    const k = Math.round(miera.w * o) / sirka(karta)
    const [w, h] = [Math.round(sirka(karta) * k), Math.round(vyska(karta) * k)]
    if (platno.width !== w || platno.height !== h) ((platno.width = w), (platno.height = h))
    const p = stav.pribudla
    const cas = p && !malyPohyb() ? (performance.now() - p.od) / 260 : 1
    // Vec dosadne s malým prekmitom.
    const z = cas < 1 ? 1 + 1.9 * (Math.max(0, cas) - 1) ** 3 + 0.9 * (Math.max(0, cas) - 1) ** 2 : 1
    const c = platno.getContext('2d')!
    if (p && cas < 1) {
      kreslic.hybe(c, karta, k, p.i, z)
      ramec = requestAnimationFrame(nakresli)
    } else if (taha) kreslic.hybe(c, karta, k, stav.vybrana)
    else {
      // Najprv hneď celá pohľadnica, potom sa po jednej veci zaostrí; medzitým sa dá ťahať.
      kreslic.karta(c, karta, k, false)
      if (kreslic.zaostri(karta, k)) ramec = requestAnimationFrame(nakresli)
    }
  }
  $effect(() => {
    void [karta, miera, taha, verzia]
    cancelAnimationFrame(ramec)
    ramec = requestAnimationFrame(() => untrack(nakresli))
    return () => cancelAnimationFrame(ramec)
  })

  // ── Ťahanie ──
  const prsty = new Map<number, readonly [number, number]>()
  let zaciatok: { readonly karta: Karta; readonly vec: Vec; readonly body: readonly (readonly [number, number])[] } | undefined
  let pred: Karta | undefined
  let pohol = false
  /** Čo sa vyberie, ak sa prst nepohne. */
  let podPrstom = -1
  let vodidla = $state.raw({ x: false, y: false })

  const bod = (e: PointerEvent): readonly [number, number] => {
    const b = list!.getBoundingClientRect()
    return [e.clientX - b.left, e.clientY - b.top]
  }
  /** Je bod (v bodoch stránky) na veci? Malé veci majú okolo seba miesto pre prst. */
  function trafi(v: Vec, x: number, y: number): boolean {
    const r = (-v.u * Math.PI) / 180
    const [a, b] = [x / miera.s - v.x, y / miera.s - v.y]
    const [q, w] = [a * Math.cos(r) - b * Math.sin(r), a * Math.sin(r) + b * Math.cos(r)]
    const [rx, ry] = rozmer(karta, v).map((m) => Math.max(m, 22 / miera.s)) as [number, number]
    const mocnina = v.d === 't' || (v.d === 'n' && druh(v.i).bezOkraja === 'paska') ? 12 : v.d === 'e' ? 2 : 2.6
    return Math.abs(q / rx) ** mocnina + Math.abs(w / ry) ** mocnina <= 1
  }
  function najdi(x: number, y: number): number {
    for (let i = karta.veci.length - 1; i >= 0; i--) if (trafi(karta.veci[i]!, x, y)) return i
    return -1
  }
  function zakotvi() {
    zaciatok = vec ? { karta, vec, body: [...prsty.values()] } : undefined
  }
  function zacni(e: PointerEvent) {
    if (e.button !== 0 || prsty.size >= 2) return
    pripravZvuky()
    stol!.setPointerCapture(e.pointerId)
    const [x, y] = bod(e)
    prsty.set(e.pointerId, [x, y])
    if (prsty.size === 1) {
      pred = karta
      pohol = false
      podPrstom = najdi(x, y)
      // Vybraná vec sa dá ťahať, aj keď na nej niečo leží; iná sa vyberie hneď pri dotyku.
      if (podPrstom >= 0 && !(vec && trafi(vec, x, y))) vyberVec(podPrstom)
      if (podPrstom < 0 && !(vec && trafi(vec, x, y))) return void (zaciatok = undefined)
    }
    zakotvi()
  }
  const kUhlu = (u: number) => {
    const naj = Math.round(u / 45) * 45
    return Math.abs(u - naj) < 3.5 ? naj : u
  }
  /** Stred veci sa pritiahne k osi papiera a ukáže sa vodidlo. */
  function pritiahni(x: number, y: number): readonly [number, number] {
    const [sx, sy] = [sirka(karta) / 2, vyska(karta) / 2]
    const v = { x: Math.abs(x - sx) < 9, y: Math.abs(y - sy) < 9 }
    if ((v.x && !vodidla.x) || (v.y && !vodidla.y)) zavibruj(6)
    vodidla = v
    return [v.x ? sx : x, v.y ? sy : y]
  }
  function tahaj(e: PointerEvent) {
    if (!prsty.has(e.pointerId)) return
    const p = bod(e)
    prsty.set(e.pointerId, p)
    if (!zaciatok) return
    const [a0, b0] = zaciatok.body
    const teraz = [...prsty.values()]
    if (!pohol && teraz.length === 1 && Math.hypot(p[0] - a0![0], p[1] - a0![1]) < 5) return
    pohol = taha = true
    const v = zaciatok.vec
    if (teraz.length === 1) {
      const [x, y] = pritiahni(v.x + (p[0] - a0![0]) / miera.s, v.y + (p[1] - a0![1]) / miera.s)
      stav.karta = zmenVec(zaciatok.karta, stav.vybrana, umiestni(v, karta, { x, y }))
    } else if (b0) {
      const [a1, b1] = teraz as [readonly [number, number], readonly [number, number]]
      const [d0, d1] = [Math.hypot(b0[0] - a0![0], b0[1] - a0![1]), Math.hypot(b1[0] - a1[0], b1[1] - a1[1])]
      const o = ((Math.atan2(b1[1] - a1[1], b1[0] - a1[0]) - Math.atan2(b0[1] - a0![1], b0[0] - a0![0])) * 180) / Math.PI
      stav.karta = zmenVec(zaciatok.karta, stav.vybrana, umiestni(v, karta, { x: v.x + (a1[0] + b1[0] - a0![0] - b0[0]) / 2 / miera.s, y: v.y + (a1[1] + b1[1] - a0![1] - b0[1]) / 2 / miera.s, v: (v.v * d1) / Math.max(12, d0), u: kUhlu(v.u + o) }))
    }
  }
  function dokonci() {
    taha = false
    vodidla = { x: false, y: false }
    if (pred && stav.karta !== pred) {
      const k = stav.karta
      stav.karta = pred
      stav.zapis(k)
      zahraj('poloz')
    }
    pred = undefined
  }
  function pust(e: PointerEvent) {
    if (!prsty.delete(e.pointerId)) return
    if (prsty.size > 0) return zakotvi()
    if (!pohol && e.type === 'pointerup') {
      if (podPrstom < 0 && !(vec && zaciatok)) stav.vyber(-1)
      else if (podPrstom >= 0 && podPrstom !== stav.vybrana) vyberVec(podPrstom)
      // Druhé ťuknutie na vybraný text ho otvorí na prepísanie.
      else if (uzVybrana === podPrstom && (vec?.d === 't' || vec?.d === 'e')) prepis()
      uzVybrana = stav.vybrana
    }
    zaciatok = undefined
    dokonci()
  }
  let uzVybrana = -1

  // Krúžok v rohu otáča a zväčšuje naraz.
  let uchyt: { readonly id: number; readonly karta: Karta; readonly vec: Vec; readonly d: number; readonly u: number } | undefined
  const voci = (e: PointerEvent, v: Vec): readonly [number, number] => {
    const [x, y] = bod(e)
    return [Math.hypot(x - v.x * miera.s, y - v.y * miera.s), (Math.atan2(y - v.y * miera.s, x - v.x * miera.s) * 180) / Math.PI]
  }
  function chyt(e: PointerEvent & { currentTarget: HTMLElement }) {
    if (!vec || e.button !== 0) return
    e.stopPropagation()
    e.currentTarget.setPointerCapture(e.pointerId)
    const [d, u] = voci(e, vec)
    uchyt = { id: e.pointerId, karta, vec, d: Math.max(14, d), u }
    pred = karta
  }
  function otacaj(e: PointerEvent) {
    if (!uchyt || uchyt.id !== e.pointerId) return
    e.stopPropagation()
    taha = true
    const [d, u] = voci(e, uchyt.vec)
    stav.karta = zmenVec(uchyt.karta, stav.vybrana, umiestni(uchyt.vec, karta, { v: (uchyt.vec.v * d) / uchyt.d, u: kUhlu(uchyt.vec.u + u - uchyt.u) }))
  }
  function pustUchyt(e: PointerEvent) {
    if (!uchyt || uchyt.id !== e.pointerId) return
    e.stopPropagation()
    uchyt = undefined
    dokonci()
  }

  // ── Rám vybranej veci ──
  const ram = $derived.by(() => {
    if (!vec || miera.w === 0) return undefined
    const [w, h] = rozmer(karta, vec).map((m) => Math.max(m * miera.s, 20) + 5) as [number, number]
    const [x, y, r] = [miera.x + vec.x * miera.s, miera.y + vec.y * miera.s, (vec.u * Math.PI) / 180]
    const roh = (a: number, b: number) => ({
      x: Math.min(miera.W - 20, Math.max(20, x + a * w * Math.cos(r) - b * h * Math.sin(r))),
      y: Math.min(miera.H - 20, Math.max(20, y + a * w * Math.sin(r) + b * h * Math.cos(r))),
    })
    return { x, y, w, h, u: vec.u, dolny: roh(1, 1), horny: roh(-1, -1) }
  })

  // ── Výber a klávesnica ──
  let tlacidla = $state<HTMLButtonElement[]>([])
  function vyberVec(i: number) {
    stav.vyber(i)
    tlacidla[i]?.focus({ preventScroll: true })
  }
  $effect(() => {
    const v = vec
    untrack(() => {
      if (!v || cast === undefined) return
      if (v.d === 't') cast = 'text'
      else if (v.d !== 'n' && v.d !== 'v' && cast !== 'text') cast = 'kytica'
      else if ((v.d === 'n' || v.d === 'v') && (cast === 'text' || cast === 'kytica' || (cast === 'farba' && (v.d === 'v' || !druh(v.i).farba)))) cast = 'nalepky'
    })
  })
  const meno = $derived(vec ? menoVeci(vec, vlastne) : '')
  const krok = (z: -1 | 1) => () => stav.krok(z > 0)
  function zmazVybranu() {
    stav.zmaz(meno)
    stol?.focus({ preventScroll: true })
  }
  function kluc(e: KeyboardEvent, i: number) {
    if (e.ctrlKey || e.metaKey || e.altKey) return
    if (i !== stav.vybrana) stav.vyber(i)
    const d = e.shiftKey ? 2 : 14
    const sip = ({ ArrowLeft: [-d, 0], ArrowRight: [d, 0], ArrowUp: [0, -d], ArrowDown: [0, d] } as Record<string, readonly [number, number]>)[e.key]
    if (sip) stav.posun(...sip)
    else if (e.key === '+' || e.key === '=') stav.zvacsi(1.06)
    else if (e.key === '-') stav.zvacsi(1 / 1.06)
    else if (e.code === 'KeyR') stav.pootoc(e.shiftKey ? -5 : 5)
    else if (e.key === 'Delete' || e.key === 'Backspace') zmazVybranu()
    else if (e.key === 'PageUp') presun(1)
    else if (e.key === 'PageDown') presun(-1)
    else if (e.key === 'Enter' && (vec?.d === 't' || vec?.d === 'e')) prepis()
    else return
    e.preventDefault()
  }
  function presun(o: 1 | -1) {
    stav.vrstva(o)
    requestAnimationFrame(() => tlacidla[stav.vybrana]?.focus({ preventScroll: true }))
  }
  function skratka(e: KeyboardEvent) {
    if (!(e.ctrlKey || e.metaKey) || e.altKey || pise) return
    const k = e.key.toLowerCase()
    if (k === 'z') stav.krok(e.shiftKey)
    else if (k === 'y') stav.krok(true)
    else return
    e.preventDefault()
  }

  const prepni = (c: Cast) => {
    zahraj('vyber')
    cast = cast === c ? undefined : c
  }
  function prepis() {
    if (vec?.d === 't' || vec?.d === 'e') pise = { novy: false, t: vec.t.replace(/\u00a0/g, ' ') }
  }
  function napisane() {
    const p = pise
    pise = undefined
    if (!p) return
    const cisty = p.t.trim()
    if (p.novy) {
      if (cisty) stav.pridajText(cisty)
    } else if (vec?.d === 't' && !cisty) zmazVybranu()
    else if ((vec?.d === 't' || vec?.d === 'e') && cisty !== vec.t) stav.zmenVybranu({ t: cisty })
  }
  function zamiesaj() {
    if (vec?.d !== 'k' && vec?.d !== 'e') return
    stav.zmenVybranu({ zarodok: novyZarodok() })
    zahraj('zamiesaj')
    if (ram && stol) {
      const b = stol.getBoundingClientRect()
      vybuch(b.left + ram.x, b.top + ram.y, { pocet: 16, sila: 210, tvar: 'lupen', velkost: 4, kruh: false, farby: ['#f7b4c6', '#fbdc7e', '#b9dfc0', '#fff4ef'] })
    }
  }
  /** Priania pre túto príležitosť prvé, potom všeobecné. */
  const priania = $derived(karta.pre === 'prazdna' ? t.priania.prazdna.concat(t.priania.dakujem, t.priania.mysl) : t.priania[karta.pre].concat(t.priania.prazdna))
</script>

<svelte:window onkeydown={skratka} />

{#snippet nastroj(ikona: MenoIkonyHry, popis: string, klik: () => void, vypnute = false, zapnute?: boolean)}
  <button type="button" class="nastroj" aria-label={popis} title={popis} disabled={vypnute} aria-pressed={zapnute} onclick={klik}><IkonaHry meno={ikona} /></button>
{/snippet}

<div class="dielna">
  <!-- svelte-ignore a11y_no_noninteractive_element_interactions, a11y_no_noninteractive_tabindex -->
  <div class="stol" bind:this={stol} role="group" aria-label={t.plocha} tabindex="-1" onpointerdown={zacni} onpointermove={tahaj} onpointerup={pust} onpointercancel={pust}>
    <div class="list" bind:this={list} style:--p={sirka(karta) / vyska(karta)}>
      <canvas bind:this={platno} aria-hidden="true" data-veci={karta.veci.length}></canvas>
      {#if vodidla.x}<span class="vodidlo zvisle"></span>{/if}
      {#if vodidla.y}<span class="vodidlo"></span>{/if}
      {#each karta.veci as v, i (i)}
        <button type="button" class="vec" bind:this={tlacidla[i]} style:left="{(v.x / sirka(karta)) * 100}%" style:top="{(v.y / vyska(karta)) * 100}%" aria-label={t.vec(menoVeci(v, vlastne), i + 1, karta.veci.length)} aria-pressed={i === stav.vybrana} onfocus={() => stav.vyber(i)} onkeydown={(e) => kluc(e, i)}></button>
      {/each}
    </div>
    {#if ram}
      <div class="orez"><span class="ram" style:left="{ram.x - ram.w}px" style:top="{ram.y - ram.h}px" style:width="{ram.w * 2}px" style:height="{ram.h * 2}px" style:rotate="{ram.u}deg"></span></div>
      <button type="button" class="uchyt zmaz" style:left="{ram.horny.x}px" style:top="{ram.horny.y}px" aria-label="{t.zmazat}: {meno}" onpointerdown={(e) => e.stopPropagation()} onclick={zmazVybranu}><span><IkonaHry meno="kos" velkost={18} /></span></button>
      <button type="button" class="uchyt otoc" style:left="{ram.dolny.x}px" style:top="{ram.dolny.y}px" aria-label={t.otocit} onpointerdown={chyt} onpointermove={otacaj} onpointerup={pustUchyt} onpointercancel={pustUchyt} onkeydown={(e) => kluc(e, stav.vybrana)}><span><IkonaHry meno="otacanie" velkost={19} /></span></button>
    {/if}
  </div>

  <div class="bok">
    <div class="nastroje" role="toolbar" aria-label={meno || t.casti.papier}>
      {@render nastroj('spat', htxt().stol.vratit, krok(-1), !stav.daSaSpat)}
      {@render nastroj('dopredu', htxt().tvorive.znova, krok(1), !stav.daSaZnova)}
      {#if vec}
        {#if vec.d === 'k' || vec.d === 'e'}{@render nastroj('zamiesat', t.zamiesat, zamiesaj)}{/if}
        {#if vec.d === 't' || vec.d === 'e'}{@render nastroj('ceruzka', t.upravit, prepis)}{/if}
        {#if vec.d === 'n' && druh(vec.i).farba}{@render nastroj('paleta', t.farba, () => prepni('farba'), false, cast === 'farba')}{/if}
        {#if vec.d === 't'}{@render nastroj('paleta', t.casti.text, () => prepni('text'), false, cast === 'text')}{/if}
        {#if vec.d !== 't' && vec.d !== 'e'}{@render nastroj('zrkadlo', t.prevratit, () => stav.prevrat())}{/if}
        {@render nastroj('dopreduVrstva', t.dopredu, () => presun(1), stav.vybrana === karta.veci.length - 1)}
        {@render nastroj('dozaduVrstva', t.dozadu, () => presun(-1), stav.vybrana === 0)}
        {#if vec.d !== 'e'}{@render nastroj('kopia', t.kopia, () => stav.kopia())}{/if}
      {:else}
        <button type="button" class="nastroj slovo" onclick={() => stav.otoc()}><IkonaHry meno="otocPapier" /><span>{karta.naSirku ? t.naVysku : t.naSirku}</span></button>
      {/if}
    </div>
    {#if cast}<div class="panel harok"><Panel {stav} {cast} {vlastne} {ulozNalepky} {karty} {priania} {zamiesaj} pis={(novy) => (novy ? (pise = { novy: true, t: '' }) : prepis())} /></div>{/if}
    <div class="casti harok">
      {#each [['papier', 'papier'], ['nalepky', 'nalepka'], ['kytica', 'kytica'], ['text', 'pismeno']] as const as [c, ikona] (c)}
        <button type="button" aria-pressed={cast === c || (c === 'nalepky' && cast === 'farba')} onclick={() => prepni(c)}><IkonaHry meno={ikona} /><span>{t.casti[c]}</span></button>
      {/each}
      <button type="button" class="hotovo" onclick={() => ((hotovo = true), stav.vyber(-1))}><IkonaHry meno="stiahnut" /><span>{t.hotovo}</span></button>
    </div>
  </div>
  <p class="len-citacka" role="status">{stav.sprava}</p>
</div>

{#if pise}
  <Okno nadpis={t.napis} zavri={() => (pise = undefined)}>
    <div class="pisanie">
      <!-- svelte-ignore a11y_autofocus -->
      <textarea rows="3" maxlength={NAJVIAC_ZNAKOV} aria-label={t.napis} bind:value={pise.t} autofocus></textarea>
      <p class="male tlmene">{t.napisVeta}</p>
      <div class="priania">{#each priania as p (p)}<button type="button" onclick={() => pise && (pise.t = p.replace(/\u00a0/g, ' '))}>{p.replace('\n', ' ')}</button>{/each}</div>
      <button type="button" class="tl hlavne siroke" onclick={napisane}>{txt().spolocne.hotovo}</button>
    </div>
  </Okno>
{/if}
{#if hotovo}<Hotovo {karta} {vlastne} zavri={() => (hotovo = false)} />{/if}

<style>
  .dielna {
    position: relative;
    display: flex;
    flex-direction: column;
    gap: 6px;
    height: 100%;
    container-type: size;
  }
  .stol {
    position: relative;
    display: grid;
    flex: 1;
    place-items: center;
    min-height: 0;
    outline: none;
    touch-action: none;
    container-type: size;
  }
  /* Rám veľkej veci nesmie vojsť do ponúk. */
  .orez {
    position: absolute;
    inset: 0;
    overflow: hidden;
    pointer-events: none;
  }
  .list {
    position: relative;
    width: min(100cqw, 100cqh * var(--p));
    aspect-ratio: var(--p);
    border-radius: 6px;
    box-shadow:
      0 1px 2px oklch(20% 0.03 300 / 0.24),
      0 10px 26px -8px oklch(20% 0.03 300 / 0.42);
  }
  .list canvas {
    display: block;
    width: 100%;
    height: 100%;
    border-radius: 6px;
    cursor: grab;
  }
  .vec {
    position: absolute;
    width: 2px;
    height: 2px;
    padding: 0;
    border: 0;
    background: none;
    opacity: 0;
    pointer-events: none;
  }
  .vodidlo {
    position: absolute;
    inset: 50% 0 auto;
    height: 0;
    border-top: 2px dashed #e0457b;
    pointer-events: none;
  }
  .vodidlo.zvisle {
    inset: 0 auto 0 50%;
    width: 0;
    border-top: 0;
    border-left: 2px dashed #e0457b;
  }
  /* Modrá s bielym okrajom je vidno na svetlom aj tmavom papieri, v každej téme. */
  .ram {
    position: absolute;
    border: 2.5px solid #2d6be0;
    border-radius: 7px;
    box-shadow:
      0 0 0 1.5px #fff,
      inset 0 0 0 1.5px #fff;
    pointer-events: none;
  }
  .uchyt {
    position: absolute;
    display: grid;
    place-items: center;
    width: 48px;
    height: 48px;
    margin: -24px 0 0 -24px;
    padding: 0;
    border: 0;
    background: none;
    touch-action: none;
  }
  .uchyt span {
    display: grid;
    place-items: center;
    width: 34px;
    height: 34px;
    border: 2px solid #fff;
    border-radius: 50%;
    background: #2d6be0;
    box-shadow: 0 2px 7px oklch(20% 0.05 260 / 0.45);
    color: #fff;
  }
  .otoc {
    cursor: grab;
  }
  .zmaz span {
    background: #c8324a;
  }
  .uchyt:focus-visible {
    outline: none;
  }
  .uchyt:focus-visible span {
    outline: 3px solid var(--pero);
    outline-offset: 2px;
  }
  .bok {
    display: flex;
    flex: none;
    flex-direction: column;
    gap: 6px;
    min-width: 0;
  }
  .nastroje {
    display: flex;
    justify-content: center;
    gap: 0;
  }
  .nastroj {
    display: grid;
    flex: 0 1 52px;
    place-items: center;
    min-width: 44px;
    height: 44px;
    padding: 0;
    border: 0;
    border-radius: 14px;
    background: none;
    color: var(--text);
  }
  .nastroj:disabled {
    color: var(--text-3);
    opacity: 0.45;
    cursor: default;
  }
  .nastroj[aria-pressed='true'] {
    background: var(--pero-jemne);
    box-shadow: inset 0 0 0 2px var(--pero);
  }
  .slovo {
    display: flex;
    flex: none;
    gap: 7px;
    align-items: center;
    padding: 0 14px 0 10px;
    font-size: 0.9375rem;
    font-weight: 590;
  }
  .panel {
    height: clamp(158px, 27cqh, 192px);
    overflow: hidden;
    border-radius: 18px;
    box-shadow: var(--hrana), var(--tien-1);
  }
  .casti {
    display: grid;
    grid-template-columns: repeat(5, minmax(0, 1fr));
    gap: 2px;
    padding: 4px;
    border-radius: 18px;
    box-shadow: var(--hrana), var(--tien-2);
  }
  .casti button {
    display: grid;
    gap: 1px;
    place-items: center;
    min-width: 0;
    min-height: 50px;
    padding: 4px 1px 3px;
    border: 0;
    border-radius: 14px;
    background: none;
    color: var(--text-2);
    font-size: min(0.8125rem, 3.5vw);
    font-weight: 600;
    line-height: 1.15;
  }
  .casti button[aria-pressed='true'] {
    background: var(--pero-jemne);
    color: var(--text);
    box-shadow: inset 0 0 0 2px var(--pero);
  }
  .casti .hotovo {
    background: var(--lesk-pera), var(--pero);
    color: var(--na-pere);
  }
  .casti span {
    max-width: 100%;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .pisanie {
    display: grid;
    gap: 10px;
  }
  textarea {
    width: 100%;
    padding: 12px 14px;
    border: 1.5px solid var(--obrys);
    border-radius: 14px;
    background: var(--papier-2);
    color: var(--text);
    font-size: 1.125rem;
    line-height: 1.4;
    resize: none;
  }
  .priania {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    max-height: 34dvh;
    overflow-y: auto;
  }
  .priania button {
    min-height: 44px;
    padding: 8px 14px;
    border: 0;
    border-radius: 22px;
    background: var(--papier-2);
    color: var(--text);
    font-size: 0.9375rem;
    line-height: 1.25;
    text-align: left;
  }
  .len-citacka {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
  }
  @media (orientation: landscape) and (min-width: 600px) {
    .dielna {
      flex-direction: row;
      gap: 14px;
      padding-bottom: 6px;
    }
    .bok {
      width: clamp(300px, 38cqw, 380px);
    }
    .casti {
      order: -2;
    }
    .panel {
      flex: 1;
      order: -1;
      height: auto;
      min-height: 0;
    }
    .nastroje {
      margin-top: auto;
    }
  }
</style>
