<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Vyšívanie: mriežka, na ktorej sa vyšíva krížikom, pletie, skladá z koráliek alebo mozaiky. Dielo sa dá uložiť aj ako predloha. -->
<script lang="ts">
  import { untrack } from 'svelte'
  import { spat } from '../../../lib/cesta.svelte'
  import { txt } from '../../../lib/vzhlad.svelte'
  import Okno from '../../../prvky/Okno.svelte'
  import IkonaHry from '../IkonaHry.svelte'
  import Nastroj from '../Nastroj.svelte'
  import { htxt } from '../texty.svelte'
  import Paleta from '../tvorive/Paleta.svelte'
  import Ram from '../tvorive/Ram.svelte'
  import { nacitaj, ukladac, ulozObrazok } from '../tvorive/ulozenie'
  import { pripravZvuky, zahraj } from '../zvuky.svelte'
  import { bunkyVzoru, ciara, jePrazdna, type Material, MATERIALY, MENA_VZOROV, type Nastavenie, polozVzor, type Praca, prazdna, rozbal, STRANY, SUMERNOSTI, vypln, vysi, type Vzor, ZACIATOK, zbal, zmenStranu } from './mriezka'
  import { kresliPracu, obraz, podklad, predloha } from './stehy'

  const t = $derived(htxt().vysivka)
  const tt = $derived(htxt().tvorive)
  let n = $state.raw<Nastavenie>(ZACIATOK)
  let praca = $state.raw<Praca>(prazdna(32))
  let vratene = $state.raw<readonly Praca[]>([])
  let predosle = $state.raw<readonly Praca[]>([])
  let nacitane = $state(false)
  type Cim = 'ihla' | 'vypln' | 'guma' | 'vzor'
  let cim = $state<Cim>('ihla')
  let vzor = $state<Vzor>('srdce')
  let vyber = $state(false)
  let ukladanie = $state(false)
  let pytaSa = $state(false)
  /** Kde je nad látkou držaný vzor. */
  let nad = $state.raw<readonly [number, number]>()

  const uklad = ukladac('vysivka')
  const uloz = () => uklad.zmena(() => zbal(praca, n))
  void nacitaj('vysivka').then((x) => {
    const r = rozbal(x)
    n = r.nastavenie
    praca = r.praca
    nacitane = true
  })
  $effect(() => () => uklad.hned())

  let platno = $state<HTMLCanvasElement>()
  let strana = $state(0)
  $effect(() => {
    const p = platno
    if (!p) return
    const s = new ResizeObserver(() => (strana = Math.round(p.clientWidth * Math.min(3, devicePixelRatio || 1))))
    s.observe(p)
    return () => s.disconnect()
  })
  let ramec = 0
  $effect(() => {
    void [praca, n.material, n.noc, strana, nad]
    if (!platno || !strana || !nacitane) return
    cancelAnimationFrame(ramec)
    ramec = requestAnimationFrame(() =>
      untrack(() => {
        platno!.width = platno!.height = strana
        const c = platno!.getContext('2d')!
        const ukaz = nad ? polozVzor(praca, vzor, nad[0], nad[1], n.farba, n.sumernost) : praca
        kresliPracu(c, ukaz, n.material, n.noc, strana)
      }),
    )
  })

  // ── Šitie ──
  let tah: { readonly id: number; readonly zaciatok: Praca; x: number; y: number } | undefined
  const miesto = (e: PointerEvent): readonly [number, number] => {
    const b = platno!.getBoundingClientRect()
    return [Math.floor(((e.clientX - b.left) / b.width) * praca.n), Math.floor(((e.clientY - b.top) / b.height) * praca.n)]
  }
  const zapamataj = (p: Praca) => ((predosle = [...predosle.slice(-49), p]), (vratene = []))
  function zacni(e: PointerEvent) {
    if (!nacitane || tah || !e.isPrimary || e.button !== 0) return
    platno!.setPointerCapture(e.pointerId)
    pripravZvuky()
    const [x, y] = miesto(e)
    tah = { id: e.pointerId, zaciatok: praca, x, y }
    if (cim === 'vzor') nad = [x, y]
    else if (cim === 'vypln') ((praca = vypln(praca, x, y, n.farba, n.sumernost)), zahraj('poloz'))
    else ((praca = vysi(praca, [[x, y]], cim === 'guma' ? 0 : n.farba, n.sumernost)), zahraj('vyber'))
  }
  function tahaj(e: PointerEvent) {
    if (!tah || e.pointerId !== tah.id) return
    const [x, y] = miesto(e)
    if (x === tah.x && y === tah.y) return
    if (cim === 'vzor') nad = [x, y]
    else if (cim !== 'vypln') praca = vysi(praca, ciara(tah.x, tah.y, x, y), cim === 'guma' ? 0 : n.farba, n.sumernost)
    ;[tah.x, tah.y] = [x, y]
  }
  function pust(e: PointerEvent) {
    if (!tah || e.pointerId !== tah.id) return
    if (cim === 'vzor' && nad && e.type === 'pointerup') ((praca = polozVzor(praca, vzor, nad[0], nad[1], n.farba, n.sumernost)), zahraj('poloz'))
    nad = undefined
    if (praca !== tah.zaciatok) zapamataj(tah.zaciatok)
    tah = undefined
    uloz()
  }
  let kurzor = $state.raw<readonly [number, number]>([16, 16])
  let klavesy = $state(false)
  function kluc(e: KeyboardEvent) {
    const d = ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] } as Record<string, readonly [number, number]>)[e.key]
    if (d) ((kurzor = [Math.min(praca.n - 1, Math.max(0, kurzor[0] + d[0])), Math.min(praca.n - 1, Math.max(0, kurzor[1] + d[1]))]), (klavesy = true))
    else if (e.key === 'Enter' || e.key === ' ') {
      zapamataj(praca)
      const [x, y] = kurzor
      praca = cim === 'vypln' ? vypln(praca, x, y, n.farba, n.sumernost) : cim === 'vzor' ? polozVzor(praca, vzor, x, y, n.farba, n.sumernost) : vysi(praca, [[x, y]], cim === 'guma' ? 0 : n.farba, n.sumernost)
      zahraj('vyber')
      uloz()
    } else return
    e.preventDefault()
  }
  function krok(zo: readonly Praca[], dopredu: boolean) {
    const p = zo.at(-1)
    if (!p) return
    if (dopredu) ((vratene = zo.slice(0, -1)), (predosle = [...predosle, praca]))
    else ((predosle = zo.slice(0, -1)), (vratene = [...vratene, praca]))
    praca = p
    zahraj('spat')
    uloz()
  }
  const nastav = (z: Partial<Nastavenie>) => {
    n = { ...n, ...z }
    if (z.farba && cim === 'guma') cim = 'ihla'
    uloz()
  }
  const dalsi = <T,>(zo: readonly T[], x: T): T => zo[(zo.indexOf(x) + 1) % zo.length]!
  function velkost() {
    zapamataj(praca)
    praca = zmenStranu(praca, dalsi(STRANY, praca.n))
    kurzor = [praca.n / 2, praca.n / 2]
    zahraj('otoc')
    uloz()
  }
  const nastroj = (c: Cim) => ((cim = c), zahraj('vyber'))
  const prazdne = $derived(jePrazdna(praca))
  const ukazka = (v: Vzor) => (p: HTMLCanvasElement) => {
    p.width = p.height = 180
    const c = p.getContext('2d')!
    $effect(() => {
      const b = bunkyVzoru(v, 9, 9, n.farba)
      const m = { n: 18 as never, bunky: new Uint8Array(324) }
      for (const [x, y, f] of b) if (x >= 0 && y >= 0 && x < 18 && y < 18) m.bunky[y * 18 + x] = f
      kresliPracu(c, m, n.material, n.noc, 180, false)
    })
  }
  const vyrobok = (m: Material) => (p: HTMLCanvasElement) => {
    p.width = p.height = 66
    kresliPracu(p.getContext('2d')!, { n: 3 as never, bunky: new Uint8Array([0, 1, 0, 1, 4, 1, 0, 1, 0]) }, m, false, 66, false)
  }
</script>

<svelte:document onvisibilitychange={() => document.visibilityState === 'hidden' && uklad.hned()} />

<Ram id="vysivka" nazov={htxt().hry['vysivka']!.nazov} spat={() => spat('hry')} nova={pytaSa ? { otazka: t.novaOtazka, text: t.novaText, ano: () => ((pytaSa = false), zapamataj(praca), (praca = prazdna(praca.n)), zahraj('spat'), uloz()), nie: () => (pytaSa = false) } : undefined}>
  {#snippet papier()}
    <div class="list" style:background={podklad(n.material, n.noc)}>
      <div class="ramik">
      <!-- svelte-ignore a11y_no_interactive_element_to_noninteractive_role, a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
      <canvas bind:this={platno} tabindex="0" role="img" aria-label={t.latka} data-stehov={nacitane ? praca.bunky.filter(Boolean).length : undefined} onpointerdown={zacni} onpointermove={tahaj} onpointerup={pust} onpointercancel={pust} onkeydown={kluc} onblur={() => (klavesy = false)}></canvas>
      {#if klavesy}<span class="kurzor" style:left="{(kurzor[0] / praca.n) * 100}%" style:top="{(kurzor[1] / praca.n) * 100}%" style:width="{100 / praca.n}%" style:height="{100 / praca.n}%"></span>{/if}
      </div>
      {#if nacitane && prazdne && !nad}<p>{cim === 'vzor' ? t.polozVzor : t.zacni}</p>{/if}
    </div>
  {/snippet}
  {#snippet ovladanie()}
    <Paleta sada={n.sada} farba={cim === 'guma' ? 0 : n.farba} noc={n.noc} zmena={nastav}>
      {#snippet nastavenia()}
        <button type="button" class="volba" aria-label={t.ihla} aria-pressed={cim === 'ihla'} onclick={() => nastroj('ihla')}><IkonaHry meno="ihla" /></button>
        <button type="button" class="volba" aria-label={t.vypln} aria-pressed={cim === 'vypln'} onclick={() => nastroj('vypln')}><IkonaHry meno="vypln" /></button>
        <button type="button" class="volba" aria-label={t.guma} aria-pressed={cim === 'guma'} onclick={() => nastroj('guma')}><IkonaHry meno="guma" /></button>
        <button type="button" class="volba" aria-label={t.vzory} aria-pressed={cim === 'vzor'} onclick={() => ((vyber = true), zahraj('otoc'))}><IkonaHry meno="srdce" /></button>
        <button type="button" class="volba" aria-label="{t.sumernost}: {t.sumernosti[n.sumernost]}" onclick={() => (nastav({ sumernost: dalsi(SUMERNOSTI, n.sumernost) }), zahraj('otoc'))}><IkonaHry meno={`sum-${n.sumernost}`} /></button>
        <button type="button" class="volba" aria-label="{t.material}: {t.materialy[n.material]}" onclick={() => (nastav({ material: dalsi(MATERIALY, n.material) }), zahraj('otoc'))}>{#key n.material}<canvas class="vyrobok" {@attach vyrobok(n.material)} aria-hidden="true"></canvas>{/key}</button>
        <button type="button" class="volba" aria-label={t.velkost(praca.n)} onclick={velkost}><span class="cisla velkost">{praca.n}</span></button>
      {/snippet}
    </Paleta>
    <div class="nastroje">
      <Nastroj ikona="spat" text={htxt().stol.vratit} vypnute={predosle.length === 0} klik={() => krok(predosle, false)} />
      <Nastroj ikona="dopredu" text={tt.znova} vypnute={vratene.length === 0} klik={() => krok(vratene, true)} />
      <Nastroj ikona="mesiac" text={t.latkaFarba} klik={() => (nastav({ noc: !n.noc }), zahraj('vyber'))} />
      <Nastroj ikona="novy" text={tt.nova} vypnute={prazdne} klik={() => (pytaSa = true)} />
      <Nastroj ikona="stiahnut" text={txt().spolocne.ulozit} vypnute={prazdne} klik={() => (ukladanie = true)} />
    </div>
  {/snippet}
</Ram>

{#if vyber}
  <Okno nadpis={t.vzory} zavri={() => (vyber = false)}>
    <ul class="vzory">{#each MENA_VZOROV as v (v)}<li><button type="button" class:teraz={cim === 'vzor' && vzor === v} onclick={() => ((vzor = v), (cim = 'vzor'), (vyber = false), zahraj('vyber'))}><canvas {@attach ukazka(v)} aria-hidden="true"></canvas><span>{t.mena[v]}</span></button></li>{/each}</ul>
  </Okno>
{/if}
{#if ukladanie}
  <Okno nadpis={txt().spolocne.ulozit} zavri={() => (ukladanie = false)}>
    <div class="ako">
      <button type="button" class="tl siroke" onclick={() => ((ukladanie = false), void ulozObrazok('vysivka', () => obraz(praca, n.material, n.noc)))}><b>{t.akoObrazok}</b><span>{t.akoObrazokVeta}</span></button>
      <button type="button" class="tl siroke" onclick={() => ((ukladanie = false), void ulozObrazok('predloha', () => predloha(praca, t.stehov)))}><b>{t.akoPredloha}</b><span>{t.akoPredlohaVeta}</span></button>
    </div>
  </Okno>
{/if}

<style>
  /* Okraj drží rohové stehy mimo zaoblenia papiera. */
  .list {
    position: absolute;
    inset: 0;
    padding: 8px;
  }
  .ramik {
    position: relative;
    height: 100%;
  }
  .list canvas {
    display: block;
    width: 100%;
    height: 100%;
    touch-action: none;
    cursor: crosshair;
  }
  .list p {
    position: absolute;
    inset: auto 0 6%;
    width: fit-content;
    max-width: 90%;
    margin: 0 auto;
    padding: 6px 16px;
    border-radius: 99px;
    background: var(--papier);
    box-shadow: var(--tien-1);
    color: var(--text);
    font-size: var(--p-2);
    font-weight: 560;
    text-align: center;
    pointer-events: none;
  }
  .kurzor {
    position: absolute;
    border: 3px solid #1c1830;
    border-radius: 4px;
    box-shadow: 0 0 0 2px #fff;
    pointer-events: none;
  }
  .vyrobok {
    width: 33px;
    height: 33px;
    border-radius: 9px;
  }
  .velkost {
    font-size: 0.9375rem;
    font-weight: 740;
  }
  .nastroje {
    display: flex;
    gap: 8px;
    justify-content: center;
  }
  .vzory {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(92px, 1fr));
    gap: 10px;
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .vzory button {
    display: grid;
    gap: 4px;
    justify-items: center;
    width: 100%;
    padding: 6px 6px 8px;
    border: 3px solid transparent;
    border-radius: 18px;
    background: var(--papier-2);
    color: var(--text);
    font-size: 0.875rem;
    line-height: 1.15;
  }
  .vzory .teraz {
    border-color: var(--pero);
  }
  .vzory canvas {
    display: block;
    width: 100%;
    aspect-ratio: 1;
    border-radius: 12px;
  }
  .ako {
    display: grid;
    gap: 10px;
  }
  .ako .tl {
    display: grid;
    gap: 2px;
    height: auto;
    padding: 12px 16px;
    line-height: 1.3;
    white-space: normal;
  }
  .ako span {
    font-size: 0.875rem;
    font-weight: 400;
  }
</style>
