<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Spoznaj strom: dieliky (list, plod, kôra) sa dávajú k stromom ťahaním, alebo ťuknutím na dielik a na miesto. -->
<script lang="ts">
  import { untrack } from 'svelte'
  import { konfety, vybuchZ } from '../iskry'
  import { nahodaZo, novyZarodok } from '../nahoda'
  import MapaUloh from '../objavy/MapaUloh.svelte'
  import { rozrobene } from '../objavy/rozrobene'
  import Vyhra from '../objavy/Vyhra.svelte'
  import { zbierka } from '../objavy/zbierka.svelte'
  import { htxt } from '../texty.svelte'
  import { zahraj, zahrajSilno } from '../zvuky.svelte'
  import type { ObsahRastlin } from './data'
  import { strom } from './krajina'
  import { obraz } from './obrazy'
  import type { IdStromu } from './stromy'
  import { type CastStromu, type Dielik, klucD, rozdaj, sadne, UROVNE } from './uloha'

  let { obsah, vnutri = $bindable() }: { obsah: ObsahRastlin; vnutri?: (() => void) | undefined } = $props()
  const t = $derived(htxt().rastliny)
  let uroven = $state<number>()
  let hra = $state.raw<ReturnType<typeof rozdaj>>()
  let polozene = $state.raw<readonly string[]>([])
  let drzim = $state<string>()
  let sprava = $state('')
  let triasa = $state('')
  let hotovo = $state(false)
  let tah = $state.raw<{ readonly d: Dielik; readonly x: number; readonly y: number } | undefined>()
  const u = $derived(uroven === undefined ? undefined : UROVNE[uroven])
  const hotove = $derived(UROVNE.filter((x) => zbierka.ma('rastliny', `strom-${x.id}`)).map((x) => x.id))

  interface Rozdane {
    readonly hra: ReturnType<typeof rozdaj>
    readonly polozene: readonly string[]
  }
  function otvor(i: number) {
    uroven = i
    const minule = rozrobene.vezmi<Rozdane>(`strom-${UROVNE[i]!.id}`)
    hra = minule?.hra ?? rozdaj(UROVNE[i]!, nahodaZo(novyZarodok()))
    polozene = minule?.polozene ?? []
    drzim = undefined
    hotovo = false
    sprava = t.vyber
    vnutri = () => {
      zahraj('vyber')
      uroven = undefined
      vnutri = undefined
    }
  }
  const najdi = (k: string | undefined): Dielik | undefined => hra?.kopka.find((d) => klucD(d) === k)

  function poloz(k: string, s: IdStromu, c: CastStromu, kam: Element | null) {
    const d = najdi(k)
    if (!d || !u) return
    drzim = undefined
    if (!sadne(d, s, c)) {
      // Správna časť, ale iný strom: to treba povedať; zlé políčko sa len zatrasie.
      sprava = t.inam
      triasa = `${s}-${c}`
      zahraj('zle')
      setTimeout(() => (triasa = ''), 380)
      return
    }
    polozene = [...polozene, k]
    zahraj('bod', polozene.length % 6)
    vybuchZ(kam, { pocet: 10, sila: 120 })
    sprava = obsah.druhy[s].znak
    const moja = hra!
    const cele = polozene.length >= moja.kopka.length
    rozrobene.nechaj(`strom-${u.id}`, cele ? undefined : ({ hra: moja, polozene } satisfies Rozdane))
    if (!cele) return
    zbierka.objav('rastliny', `strom-${u.id}`)
    setTimeout(() => {
      // Kto medzitým odišiel, tomu sa lístok neukáže pri inej úlohe.
      if (zavrete || !u || hra !== moja) return
      hotovo = true
      zahrajSilno('vyhra', [30, 50])
      konfety()
    }, 650)
  }

  // ── Ťahanie ──
  let zaciatok: { x: number; y: number; id: number } | undefined
  function chyt(e: PointerEvent, d: Dielik) {
    zaciatok = { x: e.clientX, y: e.clientY, id: e.pointerId }
    ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
    drzim = klucD(d)
    zahraj('vyber')
  }
  function hyb(e: PointerEvent, d: Dielik) {
    if (!zaciatok || zaciatok.id !== e.pointerId) return
    if (!tah && Math.hypot(e.clientX - zaciatok.x, e.clientY - zaciatok.y) < 7) return
    tah = { d, x: e.clientX, y: e.clientY }
  }
  function pusti(e: PointerEvent) {
    zaciatok = undefined
    const teraz = tah
    tah = undefined
    if (!teraz) return
    const pod = document.elementsFromPoint(e.clientX, e.clientY - (e.pointerType === 'mouse' ? 0 : 26))
    const miesto = pod.find((p) => p instanceof HTMLElement && p.dataset['strom']) as HTMLElement | undefined
    const kmen = miesto ?? (pod.find((p) => p instanceof HTMLElement && p.dataset['stlpec'])?.querySelector(`[data-cast="${teraz.d.cast}"]`) as HTMLElement | undefined)
    if (kmen) poloz(klucD(teraz.d), kmen.dataset['strom'] as IdStromu, kmen.dataset['cast'] as CastStromu, kmen)
  }

  /** Strom namaľovaný tak ako v krajine. */
  function malba(id: IdStromu) {
    return (p: HTMLCanvasElement) => {
      const kresli = () => {
        const [w, h, d] = [p.clientWidth, p.clientHeight, Math.min(3, devicePixelRatio || 1)]
        if (!w || !h) return
        p.width = w * d
        p.height = h * d
        const k = p.getContext('2d')!
        k.scale(d, d)
        strom(k, id, w * 0.5, h * 0.95, Math.min(h * 0.93, w * 0.96), 'leto', 31)
      }
      const m = new ResizeObserver(kresli)
      m.observe(p)
      return () => m.disconnect()
    }
  }
  let zavrete = false
  $effect(() => untrack(() => () => ((zavrete = true), (vnutri = undefined))))
</script>

{#if !u || !hra}
  <MapaUloh nadpis={t.ulohy} hotovych={t.hotovych(hotove.length, UROVNE.length)} ulohy={UROVNE.map((x) => ({ id: x.id, nazov: t.urovne[x.id as keyof typeof t.urovne] }))} {hotove} otvor={(i) => (zahraj('vyber'), otvor(i))}>
    <div class="rad" aria-hidden="true">{#each ['dub', 'lipa', 'javor', 'smrek'] as const as id (id)}<img src={obraz('list', id)} alt="" /><img src={obraz('plod', id)} alt="" />{/each}</div>
  </MapaUloh>
{:else}
  <div class="hra" style:--n={hra.stromy.length} style:--r={u.casti.length}>
    <p class="harok zadanie" role="status">{sprava}</p>
    <div class="stromy">
      {#each hra.stromy as s (s)}
        <div class="strom" data-stlpec={s}>
          <canvas {@attach malba(s)} aria-hidden="true"></canvas>
          <h2>{obsah.druhy[s].nazov}</h2>
          {#each u.casti as c (c)}
            {@const k = klucD({ strom: s, cast: c })}
            {@const je = polozene.includes(k)}
            <button type="button" class="miesto" class:je class:triasa={triasa === `${s}-${c}`} class:caka={drzim !== undefined && !je && najdi(drzim)?.cast === c} data-strom={s} data-cast={c} disabled={je} aria-label={je ? `${t.castiStromu[c]}, ${obsah.druhy[s].nazov}` : t.miesto(t.castiStromu[c], obsah.druhy[s].nazov)} onclick={(e) => drzim && poloz(drzim, s, c, e.currentTarget)}>
              {#if je}<img class={c} src={obraz(c, s)} alt="" />{:else}<span>{t.castiStromu[c]}</span>{/if}
            </button>
          {/each}
        </div>
      {/each}
    </div>
    <div class="kopka">
      {#each hra.kopka as d, i (klucD(d))}
        {@const k = klucD(d)}
        {#if !polozene.includes(k)}
          <button type="button" class:vybrany={drzim === k} class:letí={tah && klucD(tah.d) === k} aria-pressed={drzim === k} aria-label="{t.castiStromu[d.cast]} {i + 1}" onpointerdown={(e) => chyt(e, d)} onpointermove={(e) => hyb(e, d)} onpointerup={pusti} onpointercancel={() => ((tah = undefined), (zaciatok = undefined))} onclick={() => (drzim = k)}><img class={d.cast} src={obraz(d.cast, d.strom)} alt="" draggable="false" /></button>
        {/if}
      {/each}
    </div>
    {#if hotovo}
      {@const s = hra.stromy[0]!}
      <Vyhra nadpis={t.bravo} text="{obsah.druhy[s].nazov}: {obsah.druhy[s].preco}" pozriet={{ text: t.zoznam, klik: () => vnutri?.() }} dalej={uroven! + 1 < UROVNE.length ? { text: t.dalej, klik: () => otvor(uroven! + 1) } : { text: htxt().objavy.esteRaz, klik: () => otvor(uroven!) }} />
    {/if}
  </div>
  {#if tah}<span class="duch" aria-hidden="true" style:left="{tah.x}px" style:top="{tah.y}px"><img class={tah.d.cast} src={obraz(tah.d.cast, tah.d.strom)} alt="" /></span>{/if}
{/if}

<style>
  .rad {
    display: flex;
    gap: 4px;
    justify-content: center;
  }
  .rad img {
    width: min(11%, 76px);
  }
  .hra {
    position: relative;
    display: flex;
    flex-direction: column;
    gap: 8px;
    min-height: 0;
    overflow-y: auto;
  }
  .zadanie {
    flex: none;
    width: fit-content;
    max-width: 100%;
    min-height: 40px;
    margin: 0 auto;
    padding: 9px 16px;
    border-radius: 16px;
    font-size: 0.9375rem;
    line-height: 1.3;
    text-align: center;
    text-wrap: balance;
  }
  .stromy {
    display: grid;
    flex: 1 0 auto;
    grid-template-columns: repeat(var(--n), minmax(0, 1fr));
    gap: 6px;
    width: min(100%, 860px);
    margin: 0 auto;
  }
  .strom {
    display: flex;
    flex-direction: column;
    gap: 6px;
    align-items: center;
    padding: 0 4px 8px;
    overflow: hidden;
    border-radius: 20px;
    background:
      linear-gradient(#a8d8f2, #e2f3e6 34%, #a9d47c 35%, #7fb957 60%);
    box-shadow: var(--hrana), var(--tien-1);
    filter: var(--cf);
  }
  :global([data-rezim='noc']) .strom {
    background: linear-gradient(#54809c, #8fb0a6 34%, #5f8f4a 35%, #3f6b33 60%);
  }
  canvas {
    width: 100%;
    height: clamp(76px, 19vh, 230px);
  }
  h2 {
    display: grid;
    place-items: center;
    width: 100%;
    min-height: 38px;
    margin: 0;
    padding: 3px 4px 4px;
    border-radius: 10px;
    background: var(--papier);
    color: var(--text);
    font-size: min(0.9375rem, 3.5vw);
    line-height: 1.12;
    text-align: center;
    hyphens: auto;
    overflow-wrap: anywhere;
  }
  .miesto {
    display: grid;
    place-items: center;
    width: min(100%, 96px, max(50px, calc((81vh - 404px) / var(--r))));
    aspect-ratio: 1;
    padding: 3px;
    overflow: hidden;
    border: 2px dashed #8b7442;
    border-radius: 14px;
    background: #f6ecd2;
    color: #5c4a22;
    font-size: min(0.875rem, 3.4vw);
    font-weight: 600;
    cursor: pointer;
  }
  .caka {
    border-color: #c26a00;
    border-style: solid;
    background: #fff6d6;
  }
  .je {
    border: 0;
    background: linear-gradient(140deg, #fffdf4, #f0e4c6);
    box-shadow:
      inset 0 0 0 1.5px #d3bd88,
      0 2px 5px rgb(40 50 10 / 0.3);
    opacity: 1;
    animation: sadni calc(var(--pohyb) * 1.6) var(--krivka);
  }
  @keyframes sadni {
    from {
      transform: scale(1.25);
    }
  }
  .triasa {
    animation: tras calc(var(--pohyb) * 1.5) linear;
  }
  @keyframes tras {
    25% {
      transform: translateX(-5px);
    }
    75% {
      transform: translateX(5px);
    }
  }
  .miesto img,
  .kopka img,
  .duch img {
    width: 100%;
    height: 100%;
    object-fit: contain;
    pointer-events: none;
  }
  img.kora {
    border-radius: 11px;
    object-fit: cover;
  }
  .kopka {
    display: flex;
    flex: none;
    flex-wrap: wrap;
    gap: 7px;
    align-content: flex-start;
    justify-content: center;
    min-height: 74px;
    padding: 9px;
    border-radius: 20px;
    background: linear-gradient(#c6935a, #a06c3a);
    box-shadow:
      inset 0 1px 0 rgb(255 232 196 / 0.6),
      var(--tien-1);
    filter: var(--cf);
  }
  .kopka button {
    width: 58px;
    height: 58px;
    padding: 3px;
    border: 2px solid transparent;
    border-radius: 14px;
    background: linear-gradient(140deg, #fffdf4, #f3e7ca);
    box-shadow: 0 2px 5px rgb(50 25 0 / 0.4);
    touch-action: none;
    cursor: grab;
  }
  .vybrany {
    border-color: #c26a00 !important;
    transform: translateY(-3px);
  }
  .letí {
    opacity: 0.25;
  }
  .duch {
    position: fixed;
    z-index: 30;
    width: 76px;
    height: 76px;
    margin: -64px 0 0 -38px;
    filter: drop-shadow(0 8px 8px rgb(30 20 0 / 0.4));
    pointer-events: none;
  }
  @media (max-height: 700px) {
    canvas {
      height: clamp(72px, 17vh, 230px);
    }
    .kopka {
      gap: 6px;
      padding: 7px;
    }
    .kopka button {
      width: 51px;
      height: 51px;
    }
    .miesto {
      width: min(100%, 92px, max(48px, calc((83vh - 400px) / var(--r))));
    }
  }
  /* Na nízkom telefóne je kôpka jeden rad pri spodku: do strán sa posúva, hore sa dielik ťahá. */
  @media (orientation: portrait) and (max-height: 640px) {
    .kopka {
      position: sticky;
      bottom: 0;
      z-index: 2;
      flex-wrap: nowrap;
      justify-content: safe center;
      min-height: 0;
      overflow-x: auto;
      overscroll-behavior: contain;
      scrollbar-width: none;
    }
    .kopka button {
      flex: none;
      touch-action: pan-x;
    }
  }
  @media (min-width: 700px) {
    .kopka button {
      width: 78px;
      height: 78px;
    }
  }
  @media (orientation: landscape) and (max-height: 520px) {
    .hra {
      display: grid;
      grid-template-rows: auto 1fr;
      grid-template-columns: 1fr 212px;
      overflow: hidden;
    }
    .zadanie {
      grid-column: 1 / -1;
    }
    .stromy {
      overflow-y: auto;
    }
    .strom {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(48px, 1fr));
      align-content: start;
      justify-items: center;
    }
    canvas,
    h2 {
      grid-column: 1 / -1;
    }
    canvas {
      height: 92px;
    }
    .kopka {
      overflow-y: auto;
    }
  }
</style>
