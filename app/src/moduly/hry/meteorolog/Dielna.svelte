<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Dielňa počasia: štyri páky a krajina, ktorá na ne hneď odpovie. Buď voľne, alebo podľa zadania. -->
<script lang="ts">
  import { untrack } from 'svelte'
  import IkonaHry from '../IkonaHry.svelte'
  import { konfety } from '../iskry'
  import Vyhra from '../objavy/Vyhra.svelte'
  import { zbierka } from '../objavy/zbierka.svelte'
  import { malyPohyb } from '../pohyb'
  import { htxt } from '../texty.svelte'
  import { aparatura, zahraj, zahrajSilno, zvuk } from '../zvuky.svelte'
  import { jav, type Nastavenie, ULOHY_M, zakladna } from './pocasie'
  import { Scena } from './scena'
  import type { ObsahMeteorologa } from './typy'

  let { obsah, uloha, splnil, dalej, volne }: { obsah: ObsahMeteorologa; uloha: number | undefined; splnil: (id: string) => void; dalej: (() => void) | undefined; volne: () => void } = $props()
  const t = $derived(htxt().meteorolog)
  const u = untrack(() => (uloha === undefined ? undefined : ULOHY_M[uloha]))
  const zaciatok: Nastavenie = u?.od ?? { teplota: 21, vlhkost: 48, stupa: 2, vietor: 1, noc: false }
  let teplota = $state(zaciatok.teplota)
  let vlhkost = $state(zaciatok.vlhkost)
  let stupa = $state(zaciatok.stupa)
  let vietor = $state(zaciatok.vietor)
  let noc = $state(zaciatok.noc)
  const n = $derived<Nastavenie>({ teplota, vlhkost, stupa, vietor, noc })
  const j = $derived(jav(n))
  let rada = $state(false)
  let vyhra = $state(false)

  // ── Scéna ──
  let hlas: { readonly dazd: GainNode; readonly vietor: GainNode; readonly koniec: () => void } | undefined
  /** Dážď a vietor sú ten istý šum cez rôzne filtre. Pustí sa, až keď človek na niečo ťukne. */
  function pustiHlas() {
    const a = aparatura()
    if (hlas || !a) return
    const z = a.c.createBufferSource()
    z.buffer = a.sum
    z.loop = true
    const vetva = (druh: BiquadFilterType, f: number, q: number) => {
      const [p, g] = [a.c.createBiquadFilter(), a.c.createGain()]
      p.type = druh
      p.frequency.value = f
      p.Q.value = q
      g.gain.value = 0
      z.connect(p).connect(g).connect(a.kam)
      return g
    }
    hlas = { dazd: vetva('highpass', 1400, 0.3), vietor: vetva('bandpass', 260, 0.9), koniec: () => (z.stop(), z.disconnect()) }
    z.start()
    hlasnost()
  }
  function hlasnost() {
    const a = aparatura()
    if (!hlas || !a) return
    const d = { dazd: 0.11, burka: 0.16, krupy: 0.18, dazdSoSnehom: 0.06, duha: 0.05 }[j as string] ?? 0
    hlas.dazd.gain.setTargetAtTime(zvuk.zapnuty ? d : 0, a.c.currentTime, 0.5)
    hlas.vietor.gain.setTargetAtTime(zvuk.zapnuty ? [0, 0.03, 0.14, 0.34][vietor]! : 0, a.c.currentTime, 0.6)
  }
  const pokojne = malyPohyb()
  const scena = new Scena(() => setTimeout(() => zahraj('hrom'), 700 + Math.random() * 900), pokojne)
  untrack(() => scena.nastav(n, j, true))
  $effect(() => {
    scena.nastav(n, j)
    void zvuk.zapnuty
    untrack(() => (pustiHlas(), hlasnost()))
  })
  $effect(() => () => hlas?.koniec())
  const pripoj = (p: HTMLCanvasElement) => {
    const c = p.getContext('2d')!
    let pred = performance.now()
    let ramec = requestAnimationFrame(function kresli(ted) {
      ramec = requestAnimationFrame(kresli)
      const dt = (ted - pred) / 1000
      // Tridsať obrázkov za sekundu stačí a šetrí batériu.
      if (dt < 0.03) return
      pred = ted
      const [w, h, m] = [p.clientWidth, p.clientHeight, Math.min(2, devicePixelRatio || 1)]
      if (!w || !h) return
      if (p.width !== Math.round(w * m) || p.height !== Math.round(h * m)) ((p.width = Math.round(w * m)), (p.height = Math.round(h * m)))
      c.setTransform(m, 0, 0, m, 0, 0)
      scena.krok(Math.min(0.12, dt) * (pokojne ? 0.25 : 1))
      scena.kresli(c, w, h)
    })
    return () => cancelAnimationFrame(ramec)
  }

  // ── Objavy a úloha: jav musí chvíľu vydržať, aby ho bolo aj vidno. ──
  $effect(() => {
    const teraz = j
    const cas = setTimeout(() => {
      const nove = zbierka.objav('meteorolog', teraz)
      if (u) {
        if (teraz === u.id && !vyhra) {
          vyhra = true
          splnil(u.id)
          zahrajSilno('vyhra', [30, 50])
          konfety()
        }
      } else if (nove) zahraj('hviezda')
    }, 1500)
    return () => clearTimeout(cas)
  })
  const oblaky = $derived(stupa > 0 && j !== 'jasno')
</script>

<div class="dielna">
  <div class="okno">
    <canvas {@attach pripoj} aria-hidden="true"></canvas>
    <p class="harok stitok" role="status">
      {#if u}<span>{t.urob} <b>{obsah.javy[u.id].uloha}</b></span>{#if rada}<span class="rada">{obsah.javy[u.id].rada}</span>{/if}
      {:else}<b>{obsah.javy[j].nazov}</b><span>{obsah.javy[j].text}</span>{/if}
    </p>
    {#if oblaky}<p class="zaklad cisla">{t.zakladna(zakladna(teplota, vlhkost))}</p>{/if}
  </div>
  <div class="harok paky">
    <label><span>{t.teplota}</span><input type="range" class="teplo" min="-15" max="35" bind:value={teplota} aria-valuetext="{teplota} °C" /><b class="cisla">{teplota < 0 ? `−${-teplota}` : teplota} °C</b></label>
    <label><span>{t.vlhkost}</span><input type="range" class="voda" min="10" max="100" step="2" bind:value={vlhkost} aria-valuetext="{vlhkost} %" /><b class="cisla">{vlhkost} %</b></label>
    <div class="volba" role="radiogroup" aria-label={t.vzduch}><span>{t.vzduch}</span>{#each t.stupa as s, i (i)}<button type="button" role="radio" aria-checked={stupa === i} onclick={() => ((stupa = i), zahraj('vyber'))}>{s}</button>{/each}</div>
    <div class="volba" role="radiogroup" aria-label={t.vietor}><span>{t.vietor}</span>{#each t.vetry as s, i (i)}<button type="button" role="radio" aria-checked={vietor === i} onclick={() => ((vietor = i), zahraj('vyber'))}>{s}</button>{/each}</div>
    <div class="spodok">
      <button type="button" class="tl" aria-pressed={noc} onclick={() => ((noc = !noc), zahraj('otoc'))}>{noc ? t.noc : t.den}</button>
      {#if u}<button type="button" class="tl" aria-pressed={rada} onclick={() => ((rada = !rada), zahraj('pomoc'))}><IkonaHry meno="pomoc" />{htxt().stol.pomoc}</button>{/if}
    </div>
  </div>
  {#if vyhra && u}<Vyhra nadpis={obsah.javy[u.id].nazov} text={obsah.javy[u.id].text} pozriet={{ text: t.pozriet, klik: () => (vyhra = false) }} dalej={dalej ? { text: htxt().objavy.dalej, klik: dalej } : { text: t.volne, klik: volne }} />{/if}
</div>

<style>
  .dielna {
    position: relative;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .okno {
    position: relative;
    flex: 1;
    min-height: 220px;
    border-radius: 24px;
    box-shadow: var(--tien-2);
    overflow: hidden;
  }
  canvas {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
  }
  .stitok {
    position: absolute;
    top: 10px;
    right: 10px;
    left: 10px;
    display: grid;
    gap: 2px;
    width: fit-content;
    max-width: min(460px, calc(100% - 20px));
    margin: 0 auto;
    padding: 9px 16px;
    border-radius: 18px;
    font-size: 0.9375rem;
    line-height: 1.3;
    text-align: center;
  }
  .stitok b {
    font-size: 1.0625rem;
  }
  .rada {
    color: var(--text-2, var(--text));
  }
  .zaklad {
    position: absolute;
    bottom: 10px;
    left: 10px;
    margin: 0;
    padding: 4px 12px;
    border-radius: 99px;
    background: var(--papier);
    box-shadow: var(--tien-1);
    color: var(--text);
    font-size: 0.8125rem;
  }
  .paky {
    display: grid;
    flex: none;
    grid-template-columns: minmax(0, 1fr);
    gap: 4px;
    padding: 8px 12px;
    border-radius: 22px;
  }
  label {
    display: grid;
    grid-template-columns: 5.8em minmax(0, 1fr) 3.6em;
    gap: 8px;
    align-items: center;
    font-size: 0.9375rem;
  }
  label b {
    text-align: right;
  }
  input {
    width: 100%;
    min-height: 44px;
    margin: 0;
    appearance: none;
    background: none;
  }
  input::-webkit-slider-runnable-track {
    height: 12px;
    border-radius: 99px;
    background: var(--draha);
    box-shadow: inset 0 1px 3px #0004;
  }
  input::-moz-range-track {
    height: 12px;
    border-radius: 99px;
    background: var(--draha);
    box-shadow: inset 0 1px 3px #0004;
  }
  input::-webkit-slider-thumb {
    width: 28px;
    height: 28px;
    margin-top: -8px;
    appearance: none;
    border: 3px solid #fff;
    border-radius: 50%;
    background: var(--gombik);
    box-shadow: 0 2px 6px #0006;
  }
  input::-moz-range-thumb {
    width: 24px;
    height: 24px;
    border: 3px solid #fff;
    border-radius: 50%;
    background: var(--gombik);
    box-shadow: 0 2px 6px #0006;
  }
  .teplo {
    --draha: linear-gradient(90deg, #7a8cf0, #6cc4f2 28%, #8fdcc0 42%, #ffe07a 62%, #ff9b4a 80%, #ec4a3a);
    --gombik: #e2583e;
  }
  .voda {
    --draha: linear-gradient(90deg, #f0dcb0, #bfe2ea 45%, #5cb2ec 75%, #2b6fd0);
    --gombik: #2f7fd6;
  }
  .volba {
    display: flex;
    gap: 4px;
    align-items: center;
  }
  .volba span {
    flex: none;
    width: 4.2em;
    font-size: 0.9375rem;
  }
  .volba button {
    flex: 1 1 auto;
    min-width: min-content;
    overflow-wrap: normal;
    min-height: 44px;
    padding: 2px 6px;
    border: 0;
    border-radius: 14px;
    background: var(--papier-2);
    color: var(--text);
    font-size: min(0.875rem, 3.6vw);
    font-weight: 600;
    line-height: 1.1;
  }
  .volba [aria-checked='true'] {
    background: var(--pero);
    color: var(--na-pere);
  }
  .spodok {
    display: flex;
    gap: 8px;
    padding-top: 2px;
  }
  .spodok .tl {
    flex: 1;
  }
  @media (max-height: 640px) {
    .dielna {
      overflow-y: auto;
    }
  }
  @media (min-width: 900px), (orientation: landscape) and (max-height: 520px) {
    .dielna {
      flex-direction: row;
      overflow: visible;
    }
    .paky {
      align-content: center;
      width: min(380px, 48%);
      overflow-y: auto;
    }
  }
  @media (orientation: landscape) and (max-height: 520px) {
    .okno {
      min-height: 0;
    }
    .paky {
      align-content: start;
    }
  }
</style>
