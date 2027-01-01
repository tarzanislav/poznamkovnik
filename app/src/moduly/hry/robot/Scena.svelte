<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Plátno s ostrovom. Dostane, čo sa práve deje, a prehrá to; keď sa nič nedeje, hýbe sa len more, a po chvíli bez dotyku ani to. -->
<script lang="ts">
  import { untrack } from 'svelte'
  import { nacitajObrazok, obrazokHry } from '../obrazky'
  import { malyPohyb } from '../pohyb'
  import { BEZ_OKRAJOV, type Dej, Kreslic, type Obrazky, type Okraje } from './kresli'
  import type { Stav } from './svet'

  let { ostrov, dej, trvanie, oslava = false, popis, okraje = BEZ_OKRAJOV }: {
    /** Ostrov na začiatku úlohy; podľa neho sa maľuje zem. */
    ostrov: Stav
    /** Nový objekt = nový krok. */
    dej: Omit<Dej, 't'>
    /** Koľko krok trvá v ms; 0 je hneď hotový. */
    trvanie: number
    oslava?: boolean
    popis: string
    /** V bodoch CSS. */
    okraje?: Okraje
  } = $props()

  const MENA = ['hore', 'dole', 'vlavo', 'vpravo', 'strom', 'kaluz', 'kluc', 'brana', 'debna', 'ciel', 'nabijacka', 'suciastka'] as const
  let platno = $state<HTMLCanvasElement>()
  let rozmer = $state.raw<readonly [number, number]>([0, 0])
  const kreslic = new Kreslic()
  let noc = document.documentElement.dataset['rezim'] === 'noc'
  let snimka = 0
  let casovac: ReturnType<typeof setTimeout> | undefined
  let zaciatok = 0
  let oslavaOd: number | undefined
  let naposledy = performance.now()

  function kresli() {
    snimka = 0
    const k = platno?.getContext('2d')
    if (!k || rozmer[0] === 0) return
    const teraz = performance.now()
    const t = trvanie <= 0 || malyPohyb() ? 1 : Math.min(1, (teraz - zaciatok) / trvanie)
    const oslavuje = oslavaOd === undefined ? undefined : malyPohyb() ? 9 : (teraz - oslavaOd) / 1000
    // Po nehode sa robot v kaluži alebo vo vode ešte hýbe, iný pokoj stačí kresliť dvadsaťkrát za sekundu.
    kreslic.kresli(k, { cas: malyPohyb() ? 1 : teraz / 1000, noc, dej: { ...dej, t }, oslava: oslavuje })
    if (malyPohyb() || document.hidden) return
    if (t < 1 || (oslavuje !== undefined && oslavuje < 3)) snimka = requestAnimationFrame(kresli)
    else if (teraz - naposledy < 40_000) casovac = setTimeout(() => (snimka = requestAnimationFrame(kresli)), 45)
  }
  function zobud() {
    naposledy = performance.now()
    clearTimeout(casovac)
    if (!snimka) snimka = requestAnimationFrame(kresli)
  }

  $effect(() => {
    const p = platno!
    const strazca = new ResizeObserver(() => {
      const o = Math.min(3, devicePixelRatio || 1)
      rozmer = [Math.round(p.clientWidth * o), Math.round(p.clientHeight * o)]
    })
    strazca.observe(p)
    const rezim = new MutationObserver(() => {
      noc = document.documentElement.dataset['rezim'] === 'noc'
      zobud()
    })
    rezim.observe(document.documentElement, { attributeFilter: ['data-rezim'] })
    void Promise.all(MENA.map(async (m) => [m, await nacitajObrazok(obrazokHry(`robot-${m}`))] as const)).then((o) => {
      kreslic.obrazky = Object.fromEntries(o.filter(([, v]) => v)) as Obrazky
      zobud()
    })
    return () => {
      strazca.disconnect()
      rezim.disconnect()
      cancelAnimationFrame(snimka)
      clearTimeout(casovac)
    }
  })
  $effect(() => {
    const [w, h] = rozmer
    if (w === 0 || h === 0) return
    platno!.width = w
    platno!.height = h
    const o = w / platno!.clientWidth
    kreslic.priprav(ostrov, w, h, { hore: okraje.hore * o, vlavo: okraje.vlavo * o, vpravo: okraje.vpravo * o })
    untrack(zobud)
  })
  $effect(() => {
    void dej
    zaciatok = performance.now()
    untrack(zobud)
  })
  $effect(() => {
    oslavaOd = oslava ? performance.now() : undefined
    untrack(zobud)
  })
</script>

<svelte:window onpointerdown={zobud} onkeydown={zobud} />
<svelte:document onvisibilitychange={zobud} />
<div role="img" aria-label={popis}><canvas bind:this={platno} aria-hidden="true"></canvas></div>

<style>
  div {
    height: 100%;
  }
  canvas {
    display: block;
    width: 100%;
    height: 100%;
    filter: var(--cf);
  }
</style>
