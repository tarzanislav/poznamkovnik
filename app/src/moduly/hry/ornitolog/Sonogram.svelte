<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Obrázok hlasu s tlačidlom: pri hraní beží po ňom ukazovateľ, aj keď je zvuk vypnutý. -->
<script lang="ts">
  import { untrack } from 'svelte'
  import IkonaHry from '../IkonaHry.svelte'
  import { htxt } from '../texty.svelte'
  import { vzhlad } from '../../../lib/vzhlad.svelte'
  import { dlzkaHlasu, type IdHlasu, kresliHlas, stopHlas, zahrajHlas } from './hlasy'

  let { id, hned, maly = false, popis = '' }: { id: IdHlasu; /** Zahrať samo toľkoto milisekúnd po zobrazení. */ hned?: number; maly?: boolean; popis?: string } = $props()
  const t = $derived(htxt().ornitolog)
  let c = $state<HTMLCanvasElement>()
  let hra = $state(false)
  let cislo = 0
  let cakanie = 0

  function kresli(po?: number) {
    if (!c?.clientWidth) return
    const d = Math.min(3, devicePixelRatio || 1)
    const [w, h] = [c.clientWidth, c.clientHeight]
    if (c.width !== Math.round(w * d)) [c.width, c.height] = [Math.round(w * d), Math.round(h * d)]
    const k = c.getContext('2d')!
    k.setTransform(d, 0, 0, d, 0, 0)
    const s = getComputedStyle(c)
    kresliHlas(k, w, h, id, po, s.color, s.borderTopColor)
  }
  export function prehraj() {
    const moje = ++cislo
    zahrajHlas(id)
    hra = true
    const od = performance.now() + 60
    const krok = (ts: number) => {
      if (moje !== cislo) return
      const po = Math.max(0, (ts - od) / 1000)
      if (po > dlzkaHlasu(id) + 0.12) {
        hra = false
        kresli()
        return
      }
      kresli(po)
      requestAnimationFrame(krok)
    }
    requestAnimationFrame(krok)
  }
  function stop() {
    cislo++
    hra = false
    stopHlas()
    kresli()
  }
  $effect(() => {
    void id
    void vzhlad.teraz
    const r = new ResizeObserver(() => !hra && kresli())
    if (c) r.observe(c)
    untrack(() => {
      kresli()
      if (hned !== undefined) cakanie = window.setTimeout(prehraj, hned)
    })
    return () => {
      r.disconnect()
      clearTimeout(cakanie)
      cislo++
      hra = false
      stopHlas()
    }
  })
</script>

<div class="hlas" class:maly>
  <button type="button" class="hraj" aria-label={popis ? `${t.prehraj}: ${popis}` : t.prehraj} aria-pressed={hra} onclick={() => (hra ? stop() : prehraj())}><IkonaHry meno={hra ? 'prestavka' : 'hrat'} velkost={maly ? 22 : 30} /></button>
  <div class="obraz" role="img" aria-label={t.sonogram}><canvas bind:this={c}></canvas>{#if !maly}<span class="os"><i>{t.vysoko}</i><i>{t.hlboko}</i></span>{/if}</div>
</div>

<style>
  .hlas {
    display: flex;
    gap: 10px;
    align-items: center;
  }
  .hraj {
    display: grid;
    flex: none;
    place-items: center;
    width: 64px;
    height: 64px;
    border: 0;
    border-radius: 50%;
    background: var(--pero);
    color: var(--na-pere);
    box-shadow:
      inset 0 2px 3px rgb(255 255 255 / 0.35),
      inset 0 -4px 8px rgb(0 0 0 / 0.22),
      var(--tien-2);
    cursor: pointer;
  }
  .maly .hraj {
    width: 46px;
    height: 46px;
  }
  .obraz {
    position: relative;
    display: flex;
    flex: 1;
    min-width: 0;
    border-radius: 16px;
    background: var(--papier-2);
    box-shadow: var(--hrana);
    overflow: hidden;
  }
  canvas {
    display: block;
    flex: 1;
    min-width: 0;
    width: 100%;
    height: 118px;
    border: 0 solid var(--text-3);
    color: var(--pero);
  }
  .maly canvas {
    height: 54px;
  }
  .os {
    display: flex;
    flex: none;
    flex-direction: column;
    justify-content: space-between;
    padding: 5px 7px 5px 0;
    color: var(--text-2);
    font-size: 0.75rem;
    line-height: 1.1;
    text-align: right;
  }
  .os i {
    font-style: normal;
  }
</style>
