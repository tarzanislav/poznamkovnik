<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Čo sem nepatrí: v dobovom výjave sú veci, ktoré vtedy ešte neboli. Na menšom displeji sa výjav posúva. -->
<script lang="ts">
  import { untrack } from 'svelte'
  import IkonaHry from '../IkonaHry.svelte'
  import { konfety, vybuch } from '../iskry'
  import { rozrobene } from '../objavy/rozrobene'
  import { zbierka } from '../objavy/zbierka.svelte'
  import { malyPohyb } from '../pohyb'
  import { htxt } from '../texty.svelte'
  import { zahraj, zahrajSilno } from '../zvuky.svelte'
  import Kresbicka from './Kresbicka.svelte'
  import { nepatri, SIRKA_VYJAVU, type VecVyjavu, votrelci, VYJAVY, VYSKA_VYJAVU } from './logika'
  import { pripojPlatno } from './platno'
  import { postup } from './postup.svelte'
  import { vec } from './predmety'
  import type { ObsahHistorika } from './typy'
  import { kresliHybne, kresliNajdene, kresliNehybne, podPrstom } from './vyjavy'

  let { obsah, kde = $bindable() }: { obsah: ObsahHistorika; kde?: number | undefined } = $props()
  const t = $derived(htxt().historik)
  const v = $derived(kde === undefined ? undefined : VYJAVY[kde])
  const o = $derived(v && obsah.vyjavy[v.id]!)
  const hladam = $derived(v ? votrelci(v) : [])
  let najdene = $state.raw<readonly string[]>([])
  const casy = new Map<string, number>()
  let posledna = $state.raw<{ readonly id: string; readonly zle: boolean } | 'sedi'>()
  let napoveda = $state<string>()

  let sirka = $state(340)
  let vyska = $state(420)
  let okno = $state<HTMLElement>()
  /** Na výšku vyplní celú výšku a posúva sa, na šírku je vidieť celý naraz. */
  const m = $derived(Math.max(0.8, sirka > vyska * 0.95 ? Math.min(sirka / SIRKA_VYJAVU, vyska / VYSKA_VYJAVU) : vyska / VYSKA_VYJAVU))
  const hotovo = $derived(hladam.length > 0 && najdene.length === hladam.length)

  function otvor(i: number | undefined) {
    // Čo človek v tomto výjave už našiel, ostane nájdené, kým ho nedokončí.
    najdene = (i !== undefined && rozrobene.vezmi<readonly string[]>(`vyjav-${VYJAVY[i]!.id}`)) || []
    casy.clear()
    for (const id of najdene) casy.set(id, performance.now() - 9000)
    posledna = undefined
    napoveda = undefined
    kde = i
  }
  $effect(() => {
    void kde
    untrack(() => {
      if (okno) okno.scrollLeft = (okno.scrollWidth - okno.clientWidth) / 2
    })
  })
  const nahlad = (i: number) => (p: HTMLCanvasElement) =>
    pripojPlatno(p, (c, w, h) => {
      const k = Math.max(w / SIRKA_VYJAVU, h / VYSKA_VYJAVU)
      c.translate((w - SIRKA_VYJAVU * k) / 2, (h - VYSKA_VYJAVU * k) * 0.94)
      c.scale(k, k)
      kresliNehybne(c, VYJAVY[i]!)
    }).zrus

  let prekresli: (() => void) | undefined
  const pripoj = (p: HTMLCanvasElement) => {
    const vyjav = untrack(() => v!)
    let nehybne: HTMLCanvasElement | undefined
    const x = pripojPlatno(p, (c, w, h, cas, ostrost) => {
      if (nehybne?.width !== c.canvas.width || nehybne.height !== c.canvas.height) {
        nehybne = document.createElement('canvas')
        nehybne.width = c.canvas.width
        nehybne.height = c.canvas.height
        const n = nehybne.getContext('2d')!
        n.scale((w / SIRKA_VYJAVU) * ostrost, (h / VYSKA_VYJAVU) * ostrost)
        kresliNehybne(n, vyjav)
      }
      c.drawImage(nehybne, 0, 0, w, h)
      c.scale(w / SIRKA_VYJAVU, h / VYSKA_VYJAVU)
      kresliHybne(c, vyjav, malyPohyb() ? 1 : cas)
      for (const q of vyjav.veci) {
        const od = q.id && casy.get(q.id)
        if (od) kresliNajdene(c, q, malyPohyb() ? 9 : (performance.now() - od) / 1000)
        if (napoveda && napoveda === q.id) {
          const r = 62 + Math.sin(cas * 4) * 7
          const g = c.createRadialGradient(q.x, (q.y ?? 0) - 24, r * 0.5, q.x, (q.y ?? 0) - 24, r)
          g.addColorStop(0, 'rgb(255 240 150 / 0)')
          g.addColorStop(0.7, 'rgb(255 236 130 / 0.75)')
          g.addColorStop(1, 'rgb(255 236 130 / 0)')
          c.fillStyle = g
          c.fillRect(q.x - r, (q.y ?? 0) - 24 - r, r * 2, r * 2)
        }
      }
    }, true)
    prekresli = x.znova
    return () => ((prekresli = undefined), x.zrus())
  }
  $effect(() => {
    void [najdene, napoveda]
    untrack(() => prekresli?.())
  })

  function tukni(x: VecVyjavu | undefined, e: MouseEvent) {
    if (!v || !x) return
    if (!x.id) {
      posledna = 'sedi'
      zahraj('vyber')
      return
    }
    const zle = nepatri(v, x)
    posledna = { id: x.id, zle }
    if (!zle || najdene.includes(x.id)) {
      zahraj('vyber')
      return
    }
    napoveda = undefined
    casy.set(x.id, performance.now())
    najdene = [...najdene, x.id]
    rozrobene.nechaj(`vyjav-${v.id}`, najdene.length < hladam.length ? najdene : undefined)
    zbierka.objav('historik', `vyjav-${v.id}-${x.id}`)
    vybuch(e.clientX, e.clientY, { pocet: 20, sila: 210, tvar: 'hviezda', velkost: 5 })
    if (najdene.length === hladam.length) {
      postup.vyjav(v.id)
      zahrajSilno('vyhra')
      const tento = v
      setTimeout(() => okno && v === tento && konfety(), 350)
    } else zahraj('dvojica', najdene.length)
  }
  function naPlatne(e: MouseEvent) {
    const b = (e.currentTarget as Element).getBoundingClientRect()
    if (v) tukni(podPrstom(v, (e.clientX - b.left) / m, (e.clientY - b.top) / m), e)
  }
  let vlavo = $state(false)
  let vpravo = $state(false)
  function kraje() {
    if (!okno) return
    vlavo = okno.scrollLeft > 12
    vpravo = okno.scrollLeft < okno.scrollWidth - okno.clientWidth - 12
  }
  $effect(() => {
    void [m, kde, sirka]
    untrack(kraje)
  })
  const posun = (k: number) => okno?.scrollBy({ left: k * okno.clientWidth * 0.7, behavior: malyPohyb() ? 'auto' : 'smooth' })
  function pomoz() {
    const x = hladam.find((q) => !najdene.includes(q.id!))
    if (!x || !okno) return
    napoveda = x.id
    zahraj('pomoc')
    okno.scrollTo({ left: x.x * m - okno.clientWidth / 2, top: (x.y ?? 0) * m - okno.clientHeight / 2, behavior: malyPohyb() ? 'auto' : 'smooth' })
  }
</script>

{#if v && o}
  <div class="vyjav">
    <div class="javisko">
    <div class="okno" bind:this={okno} bind:clientWidth={sirka} bind:clientHeight={vyska} onscroll={kraje}>
      {#key v.id}
        <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
        <div class="svet" style:width="{SIRKA_VYJAVU * m}px" style:height="{VYSKA_VYJAVU * m}px" onclick={naPlatne}>
          <canvas {@attach pripoj} aria-hidden="true"></canvas>
          {#each v.veci.filter((x) => x.id) as x (x)}
            {@const q = vec(x.vec)}
            {@const [w, h] = [Math.max(46, q.w * (x.k ?? 1) * m), Math.max(46, q.h * (x.k ?? 1) * m)]}
            <button type="button" aria-label={o.veci[x.id!]!.nazov} aria-pressed={najdene.includes(x.id!)} style:left="{x.x * m - w / 2}px" style:top="{(x.y ?? 0) * m - h}px" style:width="{w}px" style:height="{h}px" onclick={(e) => e.detail === 0 && (e.stopPropagation(), tukni(x, e))}></button>
          {/each}
        </div>
      {/key}
    </div>
    {#if vlavo}<button type="button" class="tl-ikona kraj vlavo" aria-label={t.skorVlavo} onclick={() => posun(-1)}><IkonaHry meno="vlavo" /></button>{/if}
    {#if vpravo}<button type="button" class="tl-ikona kraj vpravo" aria-label={t.skorVpravo} onclick={() => posun(1)}><IkonaHry meno="vpravo" /></button>{/if}
    </div>
    <section class="harok lista">
      <div class="popis" aria-live="polite">
        {#if posledna === 'sedi'}<p>{t.toPatri}</p>
        {:else if posledna}<p><b>{o.veci[posledna.id]!.nazov}</b> {o.veci[posledna.id]!.text}</p>
        {:else}<p>{t.najdi(hladam.length)}</p>{/if}
      </div>
      <div class="dole">
        <ul aria-label={t.najdenych(najdene.length, hladam.length)}>{#each hladam as x (x.id)}<li class:ma={najdene.includes(x.id!)}>{#if najdene.includes(x.id!)}<Kresbicka meno={x.vec} farba="#f4d98a" />{:else}<span aria-hidden="true">?</span>{/if}</li>{/each}</ul>
        {#if hotovo}<button type="button" class="tl hlavne" onclick={() => (kde! + 1 < VYJAVY.length ? otvor(kde! + 1) : otvor(undefined))}>{kde! + 1 < VYJAVY.length ? t.dalsiVyjav : htxt().objavy.hotovo}</button>
        {:else}<button type="button" class="tl" onclick={pomoz}><IkonaHry meno="pomoc" />{htxt().stol.pomoc}</button>{/if}
      </div>
    </section>
  </div>
{:else}
  <div class="zoznam">
    {#each VYJAVY as x, i (x.id)}
      <button type="button" class="harok dlazdica" onclick={() => (zahraj('vyber'), otvor(i))}>
        <span class="nahlad"><canvas {@attach nahlad(i)} aria-hidden="true"></canvas></span>
        <span class="text"><b>{obsah.vyjavy[x.id]!.nazov}</b><span class="tlmene">{#if postup.vyjavy.includes(x.id)}<span class="fajka" aria-hidden="true">✓</span> {t.hotovyVyjav}{:else}{t.veciKusov(votrelci(x).length)}{/if}</span></span>
      </button>
    {/each}
  </div>
{/if}

<style>
  .vyjav {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .javisko {
    position: relative;
    flex: 1;
    min-width: 0;
    min-height: 0;
  }
  .kraj {
    position: absolute;
    top: 50%;
    border-radius: 50%;
    background: var(--papier);
    box-shadow: var(--tien-2);
    translate: 0 -50%;
  }
  .vlavo {
    left: 8px;
  }
  .vpravo {
    right: 8px;
  }
  .okno {
    display: grid;
    height: 100%;
    border-radius: 24px;
    overflow: auto;
    overscroll-behavior: contain;
    scrollbar-width: none;
  }
  .okno::-webkit-scrollbar {
    display: none;
  }
  .svet {
    position: relative;
    margin: auto;
    border-radius: 24px;
    box-shadow: var(--tien-2);
    overflow: clip;
    cursor: pointer;
  }
  .svet canvas {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    border-radius: 24px;
    filter: var(--cf);
  }
  .svet button {
    position: absolute;
    border: 0;
    border-radius: 16px;
    background: none;
    cursor: pointer;
  }
  .svet button:focus-visible {
    outline: 3px solid #fff;
    box-shadow: 0 0 0 3px #1c2450;
  }
  .lista {
    display: grid;
    flex: none;
    gap: 8px;
    padding: 10px 12px 12px 16px;
    border-radius: 22px;
  }
  .popis {
    display: grid;
    align-items: center;
    min-height: 4.1em;
    line-height: 1.34;
  }
  .popis p {
    margin: 0;
    text-wrap: pretty;
  }
  .popis b {
    display: block;
    font-size: 1.0625rem;
  }
  .dole {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    align-items: center;
    justify-content: space-between;
  }
  ul {
    display: flex;
    gap: 7px;
    margin: 0;
    padding: 0;
    list-style: none;
  }
  li {
    display: grid;
    place-items: center;
    width: 44px;
    height: 44px;
    border: 2px dashed var(--text-3);
    border-radius: 50%;
    color: var(--text-3);
    font-weight: 700;
    overflow: hidden;
  }
  .ma {
    border: 3px solid #e3a613;
  }
  .dole .tl {
    flex: 0 1 auto;
    margin-left: auto;
  }
  .zoznam {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(100%, 19rem), 1fr));
    gap: 12px;
  }
  .dlazdica {
    display: grid;
    padding: 8px;
    border: 0;
    border-radius: 24px;
    color: var(--text);
    text-align: left;
  }
  .nahlad {
    display: block;
    height: 168px;
    border-radius: 18px;
    overflow: hidden;
  }
  .nahlad canvas {
    display: block;
    width: 100%;
    height: 100%;
    filter: var(--cf);
  }
  .text {
    display: grid;
    padding: 10px 10px 6px;
    line-height: 1.3;
  }
  .text b {
    font-size: 1.0625rem;
  }
  .fajka {
    display: inline-grid;
    place-items: center;
    width: 20px;
    height: 20px;
    border-radius: 50%;
    background: #2f9e62;
    color: #fff;
    font-size: 0.75rem;
    font-weight: 800;
  }
  @media (max-width: 360px) {
    ul {
      gap: 4px;
    }
    li {
      width: 36px;
      height: 36px;
    }
    .dole {
      gap: 4px;
    }
    .dole .tl {
      padding-inline: 12px;
    }
    .lista {
      gap: 4px;
      padding: 6px 10px 10px 14px;
    }
  }
  @media (min-width: 900px) {
    .vyjav {
      flex-direction: row;
      align-items: center;
    }
    .javisko {
      align-self: stretch;
    }
    .lista {
      gap: 16px;
      width: 290px;
      padding: 18px;
    }
    .dole .tl {
      width: 100%;
    }
  }
  @media (max-height: 480px) and (min-width: 600px) {
    .vyjav {
      flex-direction: row;
    }
    .lista {
      align-content: space-between;
      align-self: stretch;
      width: 32%;
      padding: 12px;
    }
    li {
      width: 36px;
      height: 36px;
    }
    .dole .tl {
      width: 100%;
    }
  }
</style>
