<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Fázy Mesiaca: človek posúva Mesiac okolo Zeme a hneď vidí, ako vyzerá z jeho okna. -->
<script lang="ts">
  import IkonaHry from '../IkonaHry.svelte'
  import { konfety } from '../iskry'
  import { zamiesaj, nahodaZo, novyZarodok } from '../nahoda'
  import Vyhra from '../objavy/Vyhra.svelte'
  import { zbierka } from '../objavy/zbierka.svelte'
  import { pockaj } from '../pohyb'
  import { htxt } from '../texty.svelte'
  import { zahraj, zahrajSilno } from '../zvuky.svelte'
  import { kresliTeleso, pripojPlatno } from './kresli'
  import MesiacDisk from './MesiacDisk.svelte'
  import { dniOd2000, FAZY, type Faza, kruh, menoFazy, mesiac, rozdiel } from './obloha'
  import type { ObsahAstronoma } from './typy'

  let { obsah }: { obsah: ObsahAstronoma } = $props()
  const t = $derived(htxt().astronom)
  const dnes = mesiac(dniOd2000(Date.now())).faza
  let faza = $state(dnes)
  let drzi = false
  const meno = $derived(menoFazy(faza))
  const sved = $derived(Math.round(((1 - Math.cos((faza * Math.PI) / 180)) / 2) * 100))

  // ── Úlohy: nastav, čo je v zadaní ──
  let poradie = $state.raw<readonly Faza[]>([])
  let hotovych = $state(0)
  let vyhra = $state(false)
  const ciel = $derived(poradie[hotovych])
  function zacni() {
    poradie = zamiesaj(FAZY, nahodaZo(novyZarodok())).slice(0, 5)
    hotovych = 0
    vyhra = false
    zahraj('otoc')
  }
  async function pustil() {
    drzi = false
    if (!ciel || vyhra) return
    if (meno !== ciel) return
    zahraj('dvojica', hotovych)
    zbierka.objav('astronom', `faza-${ciel}`)
    await pockaj(700)
    hotovych++
    if (hotovych >= poradie.length) {
      vyhra = true
      zahrajSilno('vyhra', [30, 50])
      konfety()
    }
  }

  // Pohľad zhora na severný pól: Slnko je vľavo a Mesiac obieha proti hodinovým ručičkám.
  const uholNaPlatne = (f: number) => Math.PI - (f * Math.PI) / 180
  let platno: HTMLCanvasElement | undefined
  let prekresli: (() => void) | undefined
  let [cx, cy, dr] = [0, 0, 100]
  const HVIEZDICKY = (() => {
    const r = nahodaZo(11)
    return Array.from({ length: 90 }, () => [r(), r(), 0.4 + r()] as const)
  })()
  const pripoj = (p: HTMLCanvasElement) => {
    platno = p
    const x = pripojPlatno(p, (c, w, h) => {
      c.fillStyle = '#0b1234'
      c.fillRect(0, 0, w, h)
      const ziar = c.createRadialGradient(-20, h / 2, 10, -20, h / 2, w * 0.95)
      ziar.addColorStop(0, 'rgb(255 205 110 / 0.5)')
      ziar.addColorStop(0.35, 'rgb(255 180 90 / 0.14)')
      ziar.addColorStop(1, 'rgb(255 170 80 / 0)')
      c.fillStyle = ziar
      c.fillRect(0, 0, w, h)
      for (const [x1, y1, q] of HVIEZDICKY) ((c.fillStyle = `rgb(230 236 255 / ${0.2 + q * 0.3})`), c.fillRect(x1 * w, y1 * h, q, q))
      dr = Math.min(h * 0.4, w * 0.33)
      cx = Math.max(w * 0.56, w - dr * 1.35)
      cy = h / 2
      kresliTeleso(c, 'slnko', -h * 0.14, cy, h * 0.24, 0)
      c.strokeStyle = 'rgb(255 214 130 / 0.5)'
      c.lineWidth = 2
      for (const k of [-0.7, 0, 0.7]) {
        const [x1, x2, y1] = [h * 0.2, h * 0.2 + Math.max(16, (cx - dr - h * 0.2) * 0.7), cy + k * dr]
        c.beginPath()
        c.moveTo(x1, y1)
        c.lineTo(x2, y1)
        c.moveTo(x2 - 8, y1 - 5)
        c.lineTo(x2, y1)
        c.lineTo(x2 - 8, y1 + 5)
        c.stroke()
      }
      c.strokeStyle = 'rgb(200 214 255 / 0.5)'
      c.setLineDash([3, 8])
      c.beginPath()
      c.arc(cx, cy, dr, 0, 7)
      c.stroke()
      c.setLineDash([])
      kresliTeleso(c, 'zem', cx, cy, dr * 0.27, Math.PI)
      const a = uholNaPlatne(faza)
      const [mx, my] = [cx + Math.cos(a) * dr, cy + Math.sin(a) * dr]
      // Z neho sa díva človek: čiara pohľadu.
      c.strokeStyle = 'rgb(255 255 255 / 0.35)'
      c.beginPath()
      c.moveTo(cx + Math.cos(a) * dr * 0.3, cy + Math.sin(a) * dr * 0.3)
      c.lineTo(cx + Math.cos(a) * dr * 0.82, cy + Math.sin(a) * dr * 0.82)
      c.stroke()
      c.fillStyle = 'rgb(255 255 255 / 0.16)'
      c.beginPath()
      c.arc(mx, my, dr * 0.25, 0, 7)
      c.fill()
      kresliTeleso(c, 'mesiac', mx, my, dr * 0.15, Math.PI)
      // Odvrátená polovica Mesiaca je v tme, nech je vľavo od Zeme či vpravo.
      for (const [x1, y1, q] of [[mx, my, dr * 0.15], [cx, cy, dr * 0.27]] as const) {
        c.fillStyle = 'rgb(5 9 28 / 0.72)'
        c.beginPath()
        c.arc(x1, y1, q * 1.01, -Math.PI / 2, Math.PI / 2)
        c.fill()
      }
    })
    prekresli = x.znova
    return x.zrus
  }
  $effect(() => {
    void faza
    prekresli?.()
  })
  function posun(e: PointerEvent) {
    const b = platno!.getBoundingClientRect()
    const a = Math.atan2(e.clientY - b.top - cy, e.clientX - b.left - cx)
    const pred = meno
    faza = kruh(((Math.PI - a) * 180) / Math.PI)
    if (menoFazy(faza) !== pred) zahraj('vyber')
  }
  const kluce = (e: KeyboardEvent) => {
    const k = e.key === 'ArrowRight' || e.key === 'ArrowUp' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowDown' ? -1 : 0
    if (!k) return
    e.preventDefault()
    faza = kruh(Math.round(faza / 5) * 5 + k * 5)
    void pustil()
  }
  /** Koľko dní do splnu, zaokrúhlene. */
  const doSplnu = $derived(Math.round((kruh(180 - dnes) / 360) * 29.53))
</script>

<div class="fazy">
  {#if ciel}<p class="harok zadanie" role="status"><span>{t.nastav} <b>{obsah.fazy[ciel].nazov}</b></span><span class="cisla">{hotovych + 1}/{poradie.length}</span></p>
  {:else}<p class="harok zadanie"><span>{t.posunMesiac}</span></p>{/if}
  <div class="plocha">
    <div class="vesmir">
      <!-- svelte-ignore a11y_no_noninteractive_element_to_interactive_role -->
      <canvas {@attach pripoj} role="slider" tabindex="0" aria-label={obsah.mesiac.nazov} aria-valuemin="0" aria-valuemax="359" aria-valuenow={Math.round(faza)} aria-valuetext={obsah.fazy[meno].nazov} onpointerdown={(e) => ((e.currentTarget as Element).setPointerCapture(e.pointerId), (drzi = true), posun(e))} onpointermove={(e) => drzi && posun(e)} onpointerup={() => void pustil()} onpointercancel={() => (drzi = false)} onkeydown={kluce}></canvas>
      <span class="stitok hore">{t.zhora}</span>
    </div>
    <section class="harok okno">
      <div class="disk"><MesiacDisk {faza} popis={obsah.fazy[meno].nazov} /></div>
      <div class="text" aria-live="polite">
        <span class="male tlmene">{t.zOkna}</span>
        {#if ciel}<b>{sved} %</b>{:else}<b>{obsah.fazy[meno].nazov}</b><span>{obsah.fazy[meno].text}</span>{/if}
      </div>
    </section>
  </div>
  <div class="tlacidla">
    <button type="button" class="tl" onclick={() => ((poradie = []), (faza = dnes), zahraj('spat'))}>{t.dnesny}</button>
    <button type="button" class="tl hlavne" onclick={zacni}><IkonaHry meno="hviezdicka" />{t.ulohyFaz}</button>
  </div>
  {#if !ciel && Math.abs(rozdiel(faza, dnes)) < 1}<p class="harok dnes">{doSplnu === 0 || doSplnu >= 29 ? t.splnDnes : t.doSplnu(doSplnu)}</p>{/if}
  {#if vyhra}<Vyhra nadpis={t.vsetkoSedi} text={t.fazyPreco} pozriet={{ text: htxt().objavy.esteRaz, klik: zacni }} dalej={{ text: htxt().objavy.dalej, klik: () => ((vyhra = false), (poradie = [])) }} />{/if}
</div>

<style>
  .fazy {
    position: relative;
    display: flex;
    flex-direction: column;
    gap: 8px;
    overflow-y: auto;
  }
  .zadanie,
  .dnes {
    display: flex;
    flex: none;
    gap: 12px;
    justify-content: space-between;
    margin: 0;
    padding: 12px 18px;
    border-radius: 20px;
    line-height: 1.3;
  }
  .dnes {
    justify-content: center;
    text-align: center;
  }
  .plocha {
    display: flex;
    flex: 1 0 auto;
    flex-direction: column;
    gap: 8px;
    min-height: 340px;
  }
  .vesmir {
    position: relative;
    flex: 1;
    min-height: 190px;
    border-radius: 24px;
    box-shadow: var(--tien-2);
    overflow: hidden;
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
  .stitok {
    position: absolute;
    right: 10px;
    bottom: 10px;
    padding: 4px 12px;
    border-radius: 99px;
    background: #16204a;
    filter: var(--cf);
    color: #d7e2ff;
    font-size: 0.8125rem;
    font-weight: 600;
    pointer-events: none;
  }
  .okno {
    display: grid;
    flex: none;
    grid-template-columns: 132px 1fr;
    gap: 14px;
    align-items: center;
    min-height: 148px;
    padding: 8px 16px 8px 8px;
    border-radius: 24px;
  }
  .disk {
    height: 132px;
    border-radius: 18px;
    background: linear-gradient(#0a1030, #1c2860);
    filter: var(--cf);
    overflow: hidden;
  }
  .text {
    display: grid;
    gap: 3px;
    line-height: 1.3;
  }
  .text b {
    font-size: 1.1875rem;
  }
  .tlacidla {
    display: flex;
    flex: none;
    gap: 8px;
  }
  .tlacidla .tl {
    flex: 1;
  }
  @media (min-width: 900px), (orientation: landscape) and (max-height: 520px) {
    .plocha {
      flex: 1 1 0;
      flex-direction: row;
      min-height: 200px;
    }
    .okno {
      grid-template-rows: auto auto;
      grid-template-columns: 1fr;
      align-content: center;
      width: 260px;
      padding: 12px;
      text-align: center;
    }
    .disk {
      height: clamp(92px, 26vh, 230px);
    }
  }
  @media (orientation: landscape) and (max-height: 520px) {
    .plocha {
      min-height: 150px;
    }
    /* Vedľa seba, pod sebou by sa Mesiac ani text nezmestili. */
    .okno {
      grid-template-columns: 76px 1fr;
      gap: 10px;
      align-content: safe center;
      width: 284px;
      min-height: 0;
      padding: 8px 12px 8px 8px;
      overflow-y: auto;
      text-align: left;
    }
    .disk {
      height: 76px;
    }
    .vesmir {
      min-height: 0;
    }
    .dnes {
      display: none;
    }
  }
</style>
