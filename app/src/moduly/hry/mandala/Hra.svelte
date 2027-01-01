<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Voľná mandala: ťah prsta sa opakuje okolo stredu. Kreslí sa rovno do plátna, pri ťahu sa nič iné neprekresľuje. -->
<script lang="ts">
  import { untrack } from 'svelte'
  import { spat } from '../../../lib/cesta.svelte'
  import { oznam } from '../../../lib/toasty.svelte'
  import { txt } from '../../../lib/vzhlad.svelte'
  import IkonaHry from '../IkonaHry.svelte'
  import Nastroj from '../Nastroj.svelte'
  import { htxt } from '../texty.svelte'
  import { papier as farbaPapiera } from '../tvorive/farby'
  import Paleta from '../tvorive/Paleta.svelte'
  import Ram from '../tvorive/Ram.svelte'
  import { nacitaj, ukladac, ulozObrazok } from '../tvorive/ulozenie'
  import { pripravZvuky, zahraj } from '../zvuky.svelte'
  import { bodov, HRUBKY, type Kresba, LUCE, NAJVIAC_BODOV, type Nastavenie, PRAZDNA, pridajTah, rozbal, STRANA, type Tah, vrat, ZACIATOK, Zberac, zbal, znova } from './kreslenie'
  import { obrazMandaly, Platno } from './platno'

  const t = $derived(htxt().tvorive)
  let n = $state.raw<Nastavenie>(ZACIATOK)
  let kresba = $state.raw<Kresba>(PRAZDNA)
  let nacitane = $state(false)
  let kresli = $state(false)
  let pytaSa = $state(false)

  const uklad = ukladac('mandala')
  const uloz = () => uklad.zmena(() => zbal(kresba, n))
  void nacitaj('mandala').then((x) => {
    const r = rozbal(x)
    n = r.nastavenie
    kresba = r.kresba
    nacitane = true
  })
  $effect(() => () => uklad.hned())

  let hlavne = $state<HTMLCanvasElement>()
  let ziara = $state<HTMLCanvasElement>()
  let strana = $state(0)
  let platno: Platno | undefined

  $effect(() => {
    const p = hlavne
    if (!p) return
    const strazca = new ResizeObserver(() => (strana = Math.round(p.clientWidth * Math.min(3, devicePixelRatio || 1))))
    strazca.observe(p)
    return () => strazca.disconnect()
  })
  // Veľkosť alebo papier: všetko nanovo. Samotné ťahy si plátno dokresľuje samo.
  const noc = $derived(n.noc)
  $effect(() => {
    if (!nacitane || strana === 0 || !hlavne || !ziara) return
    platno ??= new Platno(hlavne, ziara)
    platno.nastav(strana, noc, untrack(() => kresba.tahy))
  })

  // ───────── Kreslenie ─────────

  let tah: { readonly id: number; readonly zberac: Zberac; readonly vlastnosti: Omit<Tah, 'body'> } | undefined
  let volne = 0
  const miesto = (e: PointerEvent): [number, number] => {
    const o = hlavne!.getBoundingClientRect()
    const os = (v: number) => Math.max(-1.3, Math.min(1.3, v * 2 - 1)) * STRANA
    return [os((e.clientX - o.left) / o.width), os((e.clientY - o.top) / o.height)]
  }
  const teraz = (): Tah => ({ ...tah!.vlastnosti, body: tah!.zberac.body })

  function zacni(e: PointerEvent) {
    if (!platno || tah || !e.isPrimary || e.button !== 0) return
    volne = NAJVIAC_BODOV - bodov(kresba)
    if (volne < 3) return void oznam(t.plna)
    hlavne!.setPointerCapture(e.pointerId)
    pripravZvuky()
    tah = { id: e.pointerId, zberac: new Zberac(), vlastnosti: { lucov: n.lucov, zrkadlo: n.zrkadlo, farba: n.farba, hrubka: n.hrubka } }
    kresli = true
    platno.zacni()
    tah.zberac.pridaj(...miesto(e))
  }
  function tahaj(e: PointerEvent) {
    if (!tah || e.pointerId !== tah.id) return
    let pribudlo = false
    // Rýchly prst pošle medzi dvoma obrázkami viac bodov; bez nich by bola krivka hranatá.
    const kroky = e.getCoalescedEvents?.() ?? []
    for (const k of kroky.length > 0 ? kroky : [e]) if (tah.zberac.body.length / 2 < volne - 1) pribudlo = tah.zberac.pridaj(...miesto(k)) || pribudlo
    if (pribudlo) platno!.pridaj(teraz())
  }
  function pust(e: PointerEvent) {
    if (!tah || e.pointerId !== tah.id) return
    if (e.type === 'pointerup') tah.zberac.ukonci(...miesto(e))
    const hotovy = teraz()
    tah = undefined
    kresli = false
    kresba = pridajTah(kresba, hotovy)
    platno!.ukonci(hotovy, kresba.tahy)
    uloz()
  }

  function krok(co: (k: Kresba) => Kresba) {
    if (tah) return
    kresba = co(kresba)
    platno?.ukaz(kresba.tahy)
    zahraj('spat')
    uloz()
  }
  function nova() {
    pytaSa = false
    krok(() => PRAZDNA)
  }
  const nastav = (z: Partial<Nastavenie>) => {
    n = { ...n, ...z }
    uloz()
  }
  const klepni = (z: Partial<Nastavenie>) => {
    zahraj('vyber')
    nastav(z)
  }
  const dalsieLuce = () => klepni({ lucov: LUCE[((LUCE as readonly number[]).indexOf(n.lucov) + 1) % LUCE.length]! })
  const prazdna = $derived(kresba.tahy.length === 0)
</script>

<svelte:document onvisibilitychange={() => document.visibilityState === 'hidden' && uklad.hned()} />

<Ram id="mandala" nazov={htxt().hry['mandala']!.nazov} spat={() => spat('hry')} nova={pytaSa ? { otazka: t.novaOtazka, text: t.novaText, ano: nova, nie: () => (pytaSa = false) } : undefined}>
  {#snippet papier()}
    <div class="list" class:noc={n.noc} style:background={farbaPapiera(n.noc)}>
      <svg viewBox="-1000 -1000 2000 2000" aria-hidden="true">
        {#each [240, 480, 720, 960] as r (r)}<circle {r} />{/each}
        {#each { length: n.lucov } as _, i (i)}<path d="M0 0V-960" transform="rotate({(i * 360) / n.lucov})" />{/each}
      </svg>
      <canvas class="ziara" bind:this={ziara} aria-hidden="true"></canvas>
      <!-- svelte-ignore a11y_no_interactive_element_to_noninteractive_role -->
      <canvas class="ciary" bind:this={hlavne} role="img" aria-label={t.papier} data-tahov={nacitane ? kresba.tahy.length : undefined} onpointerdown={zacni} onpointermove={tahaj} onpointerup={pust} onpointercancel={pust}></canvas>
      {#if nacitane && prazdna && !kresli}<p>{t.zacni}</p>{/if}
    </div>
  {/snippet}
  {#snippet ovladanie()}
    <Paleta sada={n.sada} farba={n.farba} noc={n.noc} zmena={nastav}>
      {#snippet nastavenia()}
        <button type="button" class="volba" aria-label={t.luce(String(n.lucov))} onclick={dalsieLuce}><span class="luce"><IkonaHry meno="luce" velkost={20} /><span class="cisla">{n.lucov}</span></span></button>
        <button type="button" class="volba" aria-label={t.zrkadlo} aria-pressed={n.zrkadlo} onclick={() => klepni({ zrkadlo: !n.zrkadlo })}><IkonaHry meno="zrkadlo" /></button>
        <button type="button" class="volba" aria-label={t.tmavy} aria-pressed={n.noc} onclick={() => klepni({ noc: !n.noc })}><IkonaHry meno="mesiac" /></button>
        {#each HRUBKY as _, i (i)}
          <button type="button" class="volba" aria-label={t.ciary[`c${i}` as keyof typeof t.ciary]} aria-pressed={n.hrubka === i} onclick={() => klepni({ hrubka: i })}><span class="ciara" style:--v="{[4, 8, 14, 22][i]}px"></span></button>
        {/each}
      {/snippet}
    </Paleta>
    <div class="nastroje">
      <Nastroj ikona="spat" text={htxt().stol.vratit} vypnute={prazdna} klik={() => krok(vrat)} />
      <Nastroj ikona="dopredu" text={t.znova} vypnute={kresba.vratene.length === 0} klik={() => krok(znova)} />
      <Nastroj ikona="novy" text={t.nova} vypnute={prazdna} klik={() => (pytaSa = true)} />
      <Nastroj ikona="stiahnut" text={txt().spolocne.ulozit} vypnute={prazdna} klik={() => void ulozObrazok('mandala', () => obrazMandaly(kresba.tahy, n.noc))} />
    </div>
  {/snippet}
</Ram>

<style>
  .list {
    position: absolute;
    inset: 0;
  }
  .list > * {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
  }
  .list > svg {
    fill: none;
    stroke: #5a4b86;
    stroke-width: 3;
    opacity: 0.14;
  }
  .noc > svg {
    stroke: #cfc8ff;
    opacity: 0.17;
  }
  .ciary {
    touch-action: none;
    cursor: crosshair;
  }
  /* To isté ešte raz, rozmazané: na tmavom papieri čiary svietia. */
  .ziara {
    display: none;
    pointer-events: none;
  }
  .noc .ziara {
    display: block;
    filter: blur(9px) saturate(1.3);
    opacity: 0.62;
  }
  .list p {
    inset: auto 0 5%;
    width: fit-content;
    max-width: 90%;
    height: auto;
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
  .luce {
    display: flex;
    gap: 2px;
    align-items: center;
    font-size: 0.9375rem;
    font-weight: 700;
  }
  .ciara {
    width: var(--v);
    height: var(--v);
    border-radius: 50%;
    background: currentColor;
  }
  .nastroje {
    display: flex;
    gap: 8px;
    justify-content: center;
  }
</style>
