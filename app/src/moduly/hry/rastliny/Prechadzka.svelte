<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Prechádzka krajinou: päť miest, štyri ročné obdobia. Ťahom sa krajina posúva, lístie a sneh sa odhŕňa, nález sa zapíše. -->
<script lang="ts">
  import { untrack, type Snippet } from 'svelte'
  import IkonaHry from '../IkonaHry.svelte'
  import { konfety, vybuch, vybuchZ } from '../iskry'
  import { zbierka } from '../objavy/zbierka.svelte'
  import { htxt } from '../texty.svelte'
  import { pripravZvuky, zahraj, zahrajSilno } from '../zvuky.svelte'
  import { type IdDruhu, JEDOVATE, LATINSKY, type Nalez, nalezy, type ObsahRastlin, zaznamNalezu } from './data'
  import { MIESTA, type Miesto, type Obdobie, OBDOBIA } from './krajina'
  import { obraz } from './obrazy'
  import PozorHuby from './PozorHuby.svelte'
  import { Scena } from './scena'

  let { obsah, miesto = $bindable(), obdobie = $bindable(), hladany, dok }: { obsah: ObsahRastlin; miesto: Miesto; obdobie: Obdobie; /** Kam sa pozrieť hneď po otvorení. */ hladany?: IdDruhu | undefined; dok: Snippet } = $props()
  const t = $derived(htxt().rastliny)
  const veci = $derived(nalezy(miesto, obdobie))
  const ma = (id: IdDruhu): boolean => zbierka.ma('rastliny', zaznamNalezu(miesto, obdobie, id))
  const hotove = $derived(veci.every((v) => ma(v.id)))
  const sHubami = $derived(veci.some((v) => v.druh === 'huba'))
  const im = $derived(MIESTA.indexOf(miesto))

  let scena = $state.raw<Scena>()
  let okno = $state<HTMLElement>()
  let karta = $state.raw<Nalez>()
  /** Po zapísaní do herbára karta ukáže, čo na rastline prekvapí. */
  let odmena = $state(false)
  let sprava = $state('')
  let ukazany = $state<IdDruhu>()
  let kraje = $state.raw({ vlavo: true, vpravo: true })
  let smer = 0

  const uprav = () => {
    if (scena) kraje = scena.kraje
  }
  function plocha(p: HTMLCanvasElement) {
    const s = new Scena(p, uprav, (id) => {
      zahraj('rast')
      const [x, y] = s.kde(id)
      const r = okno!.getBoundingClientRect()
      vybuch(r.left + x, r.top + y, { pocet: 16 })
      sprava = ''
    })
    const miery = new ResizeObserver(() => {
      s.rozmery(p.clientWidth, p.clientHeight)
      uprav()
    })
    miery.observe(p)
    const zobud = () => document.hidden || s.ozyv()
    document.addEventListener('visibilitychange', zobud)
    scena = s
    return () => {
      miery.disconnect()
      document.removeEventListener('visibilitychange', zobud)
      s.zhasni()
    }
  }
  $effect(() => {
    const [s, m, o] = [scena, miesto, obdobie]
    if (!s) return
    untrack(() => {
      s.nastav(m, o, nalezy(m, o), ma, smer)
      smer = 0
      karta = undefined
      sprava = hotove ? t.vsetko : t.hladaj
      ukazany = undefined
      uprav()
      if (hladany && nalezy(m, o).some((n) => n.id === hladany)) setTimeout(() => poradit(hladany), 700)
    })
  })

  // ── Prst ──
  let prst: { id: number; x: number; y: number; x0: number; y0: number; co: 'posun' | 'odhrn'; pohol: boolean } | undefined
  let sumel = 0
  const bod = (e: PointerEvent): [number, number] => {
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect()
    return [e.clientX - r.left, e.clientY - r.top]
  }
  function dole(e: PointerEvent) {
    if (!scena || prst) return
    pripravZvuky()
    ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
    const [x, y] = bod(e)
    scena.zastav()
    scena.ozyv()
    prst = { id: e.pointerId, x, y, x0: x, y0: y, co: scena.hromada(x, y) ? 'odhrn' : 'posun', pohol: false }
  }
  function tah(e: PointerEvent) {
    if (!prst || prst.id !== e.pointerId || !scena) return
    const [x, y] = bod(e)
    const [dx, dy] = [x - prst.x, y - prst.y]
    if (!prst.pohol && Math.hypot(x - prst.x0, y - prst.y0) < 7) return
    prst.pohol = true
    ;[prst.x, prst.y] = [x, y]
    if (prst.co === 'posun') scena.potiahni(dx)
    else if (scena.odhrn(x, y, dx, dy) && performance.now() - sumel > 130) {
      sumel = performance.now()
      zahraj('otoc')
    }
  }
  function hore(e: PointerEvent) {
    if (!prst || prst.id !== e.pointerId || !scena) return
    const p = prst
    prst = undefined
    if (p.pohol) return
    if (p.co === 'odhrn') {
      scena.odhrn(p.x0, p.y0, 0, -1, 42)
      zahraj('otoc')
      return
    }
    const n = scena.najdi(p.x0, p.y0)
    if (n) otvor(n)
    else if (karta) karta = undefined
  }

  function otvor(n: Nalez) {
    karta = n
    odmena = ma(n.id)
    sprava = ''
    ukazany = undefined
    scena?.ukaz(n.id)
    zahraj(odmena ? 'vyber' : 'dvojica', 2)
  }
  function zapis(e: MouseEvent) {
    if (!karta) return
    const novy = zbierka.objav('rastliny', karta.id)
    zbierka.objav('rastliny', zaznamNalezu(miesto, obdobie, karta.id))
    scena?.oznacNajdene(karta.id)
    vybuchZ(e.currentTarget as HTMLElement, { pocet: novy ? 26 : 12 })
    zahrajSilno(novy ? 'hviezda' : 'bod', 16, 3)
    odmena = true
  }
  function dalej() {
    karta = undefined
    if (!hotove) return
    sprava = t.vsetko
    if (zbierka.objav('rastliny', `hotovo-${miesto}-${obdobie}`)) {
      zahrajSilno('vyhra', [30, 50])
      konfety()
    }
  }
  /** Prvé ťuknutie ukáže, kde to je; druhé to odhrnie alebo otvorí, takže sa dá hrať aj bez ťahania. */
  function poradit(id: IdDruhu) {
    const n = veci.find((v) => v.id === id)
    if (!n || !scena) return
    if (ukazany === id) {
      if (n.pod && scena.hromada(...scena.kde(id))) scena.odhrnCele(id)
      else otvor(n)
      return
    }
    karta = undefined
    ukazany = id
    zahraj('pomoc')
    scena.ukaz(id)
    sprava = n.pod && !ma(id) ? (n.pod === 'sneh' ? t.podSnehom : t.podListim) : ma(id) ? obsah.druhy[id].nazov : t.hladaj
  }
  function chodDo(o: number) {
    zahraj('otoc')
    smer = o
    miesto = MIESTA[(im + o + MIESTA.length) % MIESTA.length]!
  }
  function klaves(e: KeyboardEvent) {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
    if ((e.target as HTMLElement).closest('[role="radiogroup"]')) return
    e.preventDefault()
    scena?.potiahni(e.key === 'ArrowLeft' ? 60 : -60)
    uprav()
  }
  const kresba = (n: Nalez): string => (n.druh !== 'strom' || obdobie === 'jar' || obdobie === 'leto' ? obraz('druh', n.id) : obraz(obdobie === 'zima' ? 'kora' : 'plod', n.id))
</script>

<div class="prechadzka">
  <div class="horna">
    <!-- svelte-ignore a11y_no_static_element_interactions -->
    <div class="scena" bind:this={okno} onkeydown={klaves}>
      <canvas {@attach plocha} aria-label={t.krajina} onpointerdown={dole} onpointermove={tah} onpointerup={hore} onpointercancel={() => (prst = undefined)}></canvas>
      <div class="hore">
        <h2>{t.miesta[miesto]}</h2>
        <div class="obdobia" role="radiogroup" aria-label={t.obdobie}>
          {#each OBDOBIA as o (o)}
            <button type="button" role="radio" aria-checked={obdobie === o} aria-label={t.obdobia[o]} title={t.obdobia[o]} onclick={() => (zahraj('vyber'), (obdobie = o))}>
              <svg viewBox="0 0 32 32" aria-hidden="true">
                {#if o === 'jar'}{#each [0, 72, 144, 216, 288] as u (u)}<ellipse cx="16" cy="8.500" rx="4.800" ry="6.200" fill="#ff8fb5" stroke="#d2557f" stroke-width="0.800" transform="rotate({u} 16 16)" />{/each}<circle cx="16" cy="16" r="4.200" fill="#ffd23f" stroke="#c98a0b" stroke-width="0.800" />
                {:else if o === 'leto'}<g stroke="#f09a12" stroke-width="2.800" stroke-linecap="round">{#each [0, 45, 90, 135, 180, 225, 270, 315] as u (u)}<path d="M16 3.200v3.600" transform="rotate({u} 16 16)" />{/each}</g><circle cx="16" cy="16" r="6.800" fill="#ffcf33" stroke="#e08c0a" />
                {:else if o === 'jesen'}<path d="M7 26C5 14 12 5 27 5 28 19 20 27 9 24.500" fill="#ee8a25" stroke="#a84d10" stroke-width="1.200" /><path d="M5 28.500C10 20 15 14.500 22 10" fill="none" stroke="#8a3c0a" stroke-width="1.700" stroke-linecap="round" />
                {:else}<g stroke="#3d8fd0" stroke-width="2.200" stroke-linecap="round" fill="none">{#each [0, 60, 120, 180, 240, 300] as u (u)}<path d="M16 16V4M16 8l-3-2.600M16 8l3-2.600" transform="rotate({u} 16 16)" />{/each}</g>{/if}
              </svg>
            </button>
          {/each}
        </div>
      </div>
      <button type="button" class="sip vlavo" aria-label={t.chod(t.miesta[MIESTA[(im + 4) % 5]!])} onclick={() => chodDo(-1)}><IkonaHry meno="vlavo" /></button>
      <button type="button" class="sip vpravo" aria-label={t.chod(t.miesta[MIESTA[(im + 1) % 5]!])} onclick={() => chodDo(1)}><IkonaHry meno="vpravo" /></button>
    </div>
    <div class="hladanie">
      <p role="status">{sprava || t.hladaj}</p>
      <div class="veci">
        {#each veci as v (v.id)}
          {@const je = ma(v.id)}
          <button type="button" class:je class:teraz={ukazany === v.id} aria-label={je ? t.ukaz(obsah.druhy[v.id].nazov) : t.nezname} onclick={() => poradit(v.id)}><img src={kresba(v)} alt="" class:kora={v.druh === 'strom' && obdobie === 'zima'} /></button>
        {/each}
      </div>
    </div>
    {#if karta}
      {@const x = obsah.druhy[karta.id]}
      {#key karta.id}
        <section class="karta" aria-label={x.nazov}>
          <span class="papier" class:kora={karta.druh === 'strom' && obdobie === 'zima'}><img src={kresba(karta)} alt="" /></span>
          <div class="slova">
            <h3>{x.nazov}</h3>
            <p class="lat"><i lang="la">{LATINSKY[karta.id]}</i>{#if JEDOVATE.includes(karta.id)}<b class="jed">{x.jed}</b>{/if}</p>
            <p aria-live="polite">{#if odmena}<b>{t.vies}</b> {x.preco}{:else}{x.znak}{/if}</p>
          </div>
          {#if karta.id === 'zelena' && !odmena}<p class="smrt">{t.zelenaVeta}</p>{/if}
          {#if odmena}<button type="button" class="tl" {@attach (b: HTMLElement) => b.focus({ preventScroll: true })} onclick={dalej}>{t.dalej}</button>
          {:else}<button type="button" class="tl hlavne" {@attach (b: HTMLElement) => b.focus({ preventScroll: true })} onclick={zapis}>{karta.druh === 'huba' ? t.doAtlasu : t.doHerbara}</button>{/if}
        </section>
      {/key}
    {/if}
  </div>
  {#if sHubami}<PozorHuby />{/if}
  {@render dok()}
</div>

<style>
  .prechadzka {
    display: flex;
    flex-direction: column;
    gap: 8px;
    width: 100%;
    min-height: 0;
  }
  .horna {
    position: relative;
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: 8px;
    min-height: 0;
  }
  .scena {
    position: relative;
    flex: 1;
    min-height: 0;
    overflow: hidden;
    border-radius: 24px;
    background: #9fd1ee;
    box-shadow: var(--hrana), var(--tien-2);
  }
  canvas {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    filter: var(--cf);
    touch-action: none;
    cursor: grab;
  }
  canvas:active {
    cursor: grabbing;
  }
  /* V tmavom režime je aj krajina tlmenejšia. */
  :global([data-rezim='noc']) .scena::after {
    position: absolute;
    inset: 0;
    background: rgb(6 14 34 / 0.24);
    content: '';
    pointer-events: none;
  }
  .hore,
  .sip {
    z-index: 1;
  }
  .hore {
    position: absolute;
    inset: 8px 8px auto;
    display: flex;
    gap: 8px;
    align-items: flex-start;
    justify-content: space-between;
    pointer-events: none;
  }
  h2 {
    margin: 0;
    padding: 8px 12px 9px;
    border-radius: 12px;
    background: linear-gradient(#c6935a, #9a6534);
    box-shadow:
      inset 0 1px 0 rgb(255 232 196 / 0.7),
      inset 0 -2px 0 rgb(70 38 10 / 0.5),
      0 3px 8px rgb(20 30 10 / 0.35);
    color: #fffaf0;
    font-size: min(1.0625rem, 4.6vw);
    font-weight: 700;
    line-height: 1.15;
    text-shadow: 0 1px 1px rgb(60 30 5 / 0.7);
    filter: var(--cf);
  }
  .obdobia {
    display: flex;
    padding: 3px;
    border-radius: 99px;
    background: var(--papier);
    box-shadow: var(--hrana), var(--tien-2);
    pointer-events: auto;
  }
  .obdobia button {
    display: grid;
    place-items: center;
    width: 44px;
    height: 44px;
    padding: 0;
    border: 0;
    border-radius: 50%;
    background: none;
    cursor: pointer;
  }
  .obdobia svg {
    width: 27px;
    height: 27px;
    opacity: 0.55;
    filter: var(--cf);
    transition: transform var(--pohyb) var(--krivka);
  }
  .obdobia [aria-checked='true'] {
    background: color-mix(in oklab, var(--pero) 20%, var(--papier));
    box-shadow: inset 0 0 0 2px var(--pero);
  }
  .obdobia [aria-checked='true'] svg {
    opacity: 1;
    transform: scale(1.1);
  }
  .sip {
    position: absolute;
    top: 34%;
    display: grid;
    place-items: center;
    width: 46px;
    height: 46px;
    padding: 0;
    border: 0;
    border-radius: 50%;
    background: var(--papier);
    box-shadow: var(--hrana), var(--tien-2);
    color: var(--text);
    cursor: pointer;
  }
  .vlavo {
    left: 8px;
  }
  .vpravo {
    right: 8px;
  }
  .karta {
    position: absolute;
    bottom: 8px;
    left: 50%;
    z-index: 3;
    width: min(calc(100% - 16px), 460px);
    max-height: calc(100% - 12px);
    overflow-y: auto;
    border-radius: 20px;
    background: var(--papier);
    box-shadow: var(--hrana), var(--tien-3, var(--tien-2));
    transform: translateX(-50%);
  }
  .hladanie {
    display: flex;
    flex: none;
    flex-wrap: wrap;
    gap: 4px 16px;
    align-items: center;
    justify-content: center;
    padding: 6px 10px 7px;
    border-radius: 20px;
    background: var(--papier);
    box-shadow: var(--hrana), var(--tien-1);
  }
  .hladanie p {
    margin: 0;
    font-size: 0.875rem;
    line-height: 1.25;
    text-align: center;
    text-wrap: balance;
  }
  .veci {
    display: flex;
    gap: 6px;
    justify-content: center;
  }
  .veci button {
    display: grid;
    place-items: center;
    width: 50px;
    height: 50px;
    padding: 0;
    overflow: hidden;
    border: 2px solid transparent;
    border-radius: 14px;
    background: #efe6cf;
    cursor: pointer;
  }
  .veci img {
    width: 42px;
    height: 44px;
    object-fit: contain;
    filter: brightness(0) opacity(0.3);
  }
  .veci img.kora {
    width: 100%;
    height: 100%;
    filter: grayscale(1) opacity(0.5);
  }
  .veci .je {
    background: #fdf8e8;
    box-shadow: inset 0 0 0 1.5px #c9b27c;
  }
  .veci .je img,
  .veci .je img.kora {
    filter: var(--cf);
  }
  .veci .teraz {
    border-color: var(--pero);
  }
  .karta {
    display: grid;
    grid-template-columns: auto 1fr;
    gap: 10px 12px;
    padding: 12px;
    animation: vyjdi calc(var(--pohyb) * 1.5) var(--krivka);
  }
  @keyframes vyjdi {
    from {
      opacity: 0;
      transform: translate(-50%, 24px);
    }
  }
  .papier {
    display: grid;
    place-items: center;
    width: min(96px, 27vw);
    height: 118px;
    overflow: hidden;
    border-radius: 6px;
    background: linear-gradient(135deg, #fffaec, #efe2c3);
    box-shadow:
      inset 0 0 0 1px #d9c79c,
      0 3px 7px rgb(60 40 10 / 0.25);
    filter: var(--cf);
  }
  .papier img {
    width: 92%;
    height: 94%;
    object-fit: contain;
  }
  .kora img {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
  .slova {
    display: grid;
    gap: 3px;
    align-content: start;
    min-width: 0;
  }
  h3 {
    margin: 0;
    font-size: min(var(--p-4), 5.4vw);
    line-height: 1.15;
  }
  .slova p {
    margin: 0;
    font-size: 0.9375rem;
    line-height: 1.32;
  }
  .smrt {
    grid-column: 1 / -1;
    margin: 0;
    font-size: 0.9375rem;
    line-height: 1.3;
    color: #b3261e;
    font-weight: 650;
  }
  :global([data-rezim='noc']) .smrt {
    color: #ffb4a8;
  }
  .lat {
    display: flex;
    flex-wrap: wrap;
    gap: 2px 8px;
    align-items: center;
    color: var(--text-2);
  }
  .jed {
    padding: 1px 9px 2px;
    border-radius: 99px;
    background: #b3261e;
    color: #fff;
    font-size: 0.8125rem;
    font-weight: 700;
  }
  .karta .tl {
    grid-column: 1 / -1;
  }
  @media (max-width: 350px) {
    .karta {
      gap: 7px 10px;
      padding: 10px;
    }
    .papier {
      width: 68px;
      height: 86px;
    }
    .slova p,
    .smrt {
      font-size: 0.875rem;
    }
  }
  @media (orientation: landscape) and (max-height: 520px) {
    .prechadzka {
      display: grid;
      grid-template-rows: 1fr auto;
      grid-template-columns: 1fr auto;
    }
    .horna {
      flex-direction: row;
    }
    .prechadzka > :global(nav) {
      grid-row: 1 / -1;
      grid-column: 2;
    }
    .hladanie {
      flex-direction: column;
      justify-content: center;
      padding: 6px;
    }
    .hladanie p {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip-path: inset(50%);
    }
    .veci {
      flex-direction: column;
      gap: 4px;
    }
    .veci button {
      height: 46px;
    }
    .karta {
      right: 8px;
      left: auto;
      width: min(390px, 60%);
      transform: none;
      animation-name: none;
    }
    .papier {
      height: 84px;
    }
  }
</style>
