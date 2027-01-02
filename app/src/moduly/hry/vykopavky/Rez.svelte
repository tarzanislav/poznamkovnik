<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Rez zemou: posúva sa prstom od dneška po vznik Zeme. Hore sú hodiny, ktoré ukazujú, koľko by bolo, keby celé dejiny
     Zeme trvali jeden deň, a pásik dejín v správnom pomere. Vrstvy sa kreslia, až keď sa k nim človek blíži. -->
<script lang="ts">
  import { onMount, tick, untrack } from 'svelte'
  import { obrazokHry } from '../obrazky'
  import { htxt } from '../texty.svelte'
  import { zbierka } from '../objavy/zbierka.svelte'
  import { malyPohyb } from '../pohyb'
  import IkonaHry from '../IkonaHry.svelte'
  import { kedy } from './cas'
  import { type IdObdobia, nalezyObdobia, OBDOBIA, type Obdobie, type ObsahVykopavok, VEK_ZEME } from './data'
  import Krajina from './Krajina.svelte'
  import { hlbkaVeku, hodiny, type Pas, vekVHlbke } from './logika'
  import type { IdNalezu } from './nalezy'
  import Obraz from './Obraz.svelte'
  import { kresliVrstvu } from './vrstva'

  let { obsah, posun = $bindable(0), skoc = $bindable(), kopat, otvor }: {
    obsah: ObsahVykopavok
    posun: number
    skoc: IdObdobia | undefined
    kopat: (id: IdNalezu) => void
    otvor: (kam: 'muzeum' | 'ludia' | 'poradie' | 'kviz') => void
  } = $props()

  const t = $derived(htxt().vykopavky)
  let rolka = $state<HTMLDivElement>()
  let vek = $state(0)
  let blizko = $state.raw<ReadonlySet<string>>(new Set())
  let pasy: readonly Pas[] = []
  /** Ktorou čiarou okna sa meria hĺbka. */
  const CIARA = 0.42

  function zmeraj() {
    if (!rolka) return
    pasy = [...rolka.querySelectorAll<HTMLElement>('[data-vrstva]')].map((v, i) => ({ hore: v.offsetTop, dole: v.offsetTop + v.offsetHeight, po: OBDOBIA[i]!.po, od: OBDOBIA[i]!.od }))
    precitaj()
  }
  let caka = 0
  function precitaj() {
    caka = 0
    if (!rolka) return
    posun = rolka.scrollTop
    vek = vekVHlbke(rolka.scrollTop + rolka.clientHeight * CIARA, pasy)
  }
  const posunute = () => (caka ||= requestAnimationFrame(precitaj))

  onMount(() => {
    const r = rolka!
    const strazca = new ResizeObserver(zmeraj)
    strazca.observe(r)
    const oko = new IntersectionObserver((z) => {
      const s = new Set(blizko)
      for (const x of z) s[x.isIntersecting ? 'add' : 'delete']((x.target as HTMLElement).dataset['vrstva'] ?? 'povrch')
      blizko = s
    }, { root: r, rootMargin: '500px 0px' })
    for (const v of r.querySelectorAll('[data-vrstva], .povrch')) oko.observe(v)
    void tick().then(() => {
      r.scrollTop = untrack(() => posun)
      zmeraj()
    })
    return () => (strazca.disconnect(), oko.disconnect(), cancelAnimationFrame(caka))
  })
  function naVek(v: number, hladko = true) {
    rolka?.scrollTo({ top: hlbkaVeku(v, pasy) - rolka.clientHeight * CIARA, behavior: hladko && !malyPohyb() ? 'smooth' : 'auto' })
  }
  $effect(() => {
    if (!skoc) return
    const o = OBDOBIA.find((x) => x.id === skoc)
    skoc = undefined
    if (o) void tick().then(() => naVek((o.od + o.po) / 2, false))
  })

  // ── pásik dejín: vľavo vznik Zeme, vpravo dnešok ──
  let taha = false
  function naPasiku(e: PointerEvent) {
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect()
    naVek(VEK_ZEME * (1 - Math.max(0, Math.min(1, (e.clientX - r.left) / r.width))), false)
  }
  const cas = $derived(hodiny(vek))
  const [h, m] = $derived(cas.split(':').map(Number) as [number, number])

  /** Vrstva do plátna; horný okraj je zvlnený a leží na vrstve nad ňou. */
  const vrstva = (o: Obdobie, i: number) => (p: HTMLCanvasElement) => {
    const nakresli = () => {
      const [w, v] = [p.clientWidth, p.clientHeight]
      if (!w || !v) return
      const d = Math.min(2, devicePixelRatio || 1)
      p.width = Math.round(w * d)
      p.height = Math.round(v * d)
      const k = p.getContext('2d')!
      k.scale(d, d)
      const okraj = () => {
        for (let x = 0; x <= w + 12; x += 12) k.lineTo(x, 15 + Math.sin(x * 0.014 + i * 1.7) * 8 + Math.sin(x * 0.041 + i) * 4)
      }
      k.beginPath()
      k.moveTo(0, v)
      k.lineTo(0, 15)
      okraj()
      k.lineTo(w, v)
      k.closePath()
      k.clip()
      kresliVrstvu(k, w, v, o.f, o.textura, i * 97 + 5)
      // tieň vrstvy nad ňou a svetlá hrana
      for (const [s, f] of [[46, 'rgba(20,10,4,0.1)'], [28, 'rgba(20,10,4,0.13)'], [13, 'rgba(20,10,4,0.2)'], [4, 'rgba(255,246,222,0.5)']] as const) {
        k.beginPath()
        okraj()
        k.strokeStyle = f
        k.lineWidth = s
        k.stroke()
      }
      // tmavšie boky, aby zem pôsobila hlboko
      const b = k.createLinearGradient(0, 0, w, 0)
      b.addColorStop(0, 'rgba(16,8,2,0.26)')
      b.addColorStop(0.12, 'rgba(16,8,2,0)')
      b.addColorStop(0.88, 'rgba(16,8,2,0)')
      b.addColorStop(1, 'rgba(16,8,2,0.34)')
      k.fillStyle = b
      k.fillRect(0, 0, w, v)
    }
    let sirka = 0
    let vyska = 0
    const s = new ResizeObserver(() => {
      if (p.clientWidth === sirka && p.clientHeight === vyska) return
      ;[sirka, vyska] = [p.clientWidth, p.clientHeight]
      nakresli()
    })
    s.observe(p)
    return () => s.disconnect()
  }
</script>

<div class="rez">
  <div class="harok panel">
    <svg class="hodiny" viewBox="0 0 64 64" aria-hidden="true">
      <circle cx="32" cy="32" r="30" class="telo" /><circle cx="32" cy="32" r="25" class="cifernik" />
      {#each { length: 12 } as _, i (i)}<path d="M32 {i % 3 ? 10.5 : 9}V13.500" transform="rotate({i * 30} 32 32)" class="dielik" />{/each}
      <path d="M32 34V19" transform="rotate({(h % 12) * 30 + m / 2} 32 32)" class="mala" /><path d="M32 35V12.500" transform="rotate({m * 6} 32 32)" class="velka" /><circle cx="32" cy="32" r="2.600" class="stred" />
    </svg>
    <p><b>{kedy(vek)}</b><span class="tlmene">{t.denZeme} <strong class="cisla">{cas}</strong></span></p>
    <!-- Pásik je skratka pre prst; klávesnicou sa rez posúva šípkami. -->
    <div class="pasik" aria-hidden="true" onpointerdown={(e) => ((taha = true), e.currentTarget.setPointerCapture(e.pointerId), naPasiku(e))} onpointermove={(e) => taha && naPasiku(e)} onpointerup={() => (taha = false)} onpointercancel={() => (taha = false)}>
      <span class="draha">{#each [...OBDOBIA].reverse() as o (o.id)}<i style:flex-grow={o.od - o.po} style:background="linear-gradient({o.f[0]}, {o.f[2]})"></i>{/each}</span>
      <span class="bezec" style:left="{(1 - vek / VEK_ZEME) * 100}%"></span>
    </div>
  </div>

  <div class="okno">
    <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
    <div class="rolka" bind:this={rolka} onscroll={posunute} tabindex="0" role="region" aria-label={t.mierka}>
      <section class="povrch">
        {#if blizko.has('povrch') || blizko.size === 0}<Krajina id="povrch" />{/if}
        <div class="harok uvod"><p>{t.zaciatok}</p><button type="button" class="tl hlavne" onclick={() => naVek(1.3)}>{t.doHlbky}<IkonaHry meno="dole" velkost={22} /></button></div>
      </section>
      {#each OBDOBIA as o, i (o.id)}
        {@const text = obsah.obdobia[o.id]}
        {@const nalezy = nalezyObdobia(o.id)}
        <section class="vrstva" data-vrstva={o.id} style:--f0={o.f[0]} style:--f1={o.f[1]} style:--f2={o.f[2]} style:z-index={i + 1}>
          {#if blizko.has(o.id)}<canvas {@attach vrstva(o, i)} aria-hidden="true"></canvas>{/if}
          <div class="vnutro">
            <div class="svet">{#if blizko.has(o.id)}<Krajina id={o.id} />{/if}</div>
            <div class="harok karta">
              <span class="era">{t.ery[o.era]}</span>
              <h2>{text.nazov}</h2>
              <p class="kedy">{text.kedy}</p>
              <p>{text.text}</p>
            </div>
            {#if nalezy.length > 0}
              <ul>
                {#each nalezy as n, j (n.id)}
                  {@const ma = zbierka.ma('vykopavky', n.id)}
                  <li><button type="button" class="jama" class:ma onclick={() => kopat(n.id)} aria-label={ma ? obsah.nalezy[n.id].nazov : t.nalezisko(text.nazov, j + 1)}>
                    <span class="diera">
                      {#if blizko.has(o.id)}
                        {#if ma}<span class="nalez"><Obraz id={n.id} /></span>
                        {:else}
                          <svg viewBox="0 0 120 90" aria-hidden="true">
                            <ellipse cx="60" cy="80" rx="54" ry="8" fill="rgb(0 0 0 / 0.42)" />
                            <path d="M8 76Q14 44 40 38Q58 22 78 36Q104 42 112 76Q60 92 8 76Z" fill={o.f[2]} /><path d="M12 72Q20 46 42 42Q58 28 76 40Q88 44 92 54Q60 60 12 72Z" fill={o.f[1]} /><path d="M22 62Q30 47 46 45Q56 36 66 41Q46 48 22 62Z" fill={o.f[0]} />
                            {#if n.kost}<g transform="rotate({-24 + j * 13} 62 44)"><path d="M56 46L60 16q-7 -6 -1 -10q5 -3 7 2q5 -4 8 1q3 6 -5 8L68 46Z" fill="#f4e5c2" stroke="#8a6a42" stroke-width="1.500" stroke-linejoin="round" /><path d="M60 42L63 18" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity="0.7" /></g>
                            {:else}<g transform="rotate({-16 + j * 11} 62 48)"><path d="M38 50Q36 22 54 16Q76 8 84 26Q88 40 82 52Z" fill="#b9a98e" stroke="#6f5c42" stroke-width="1.500" stroke-linejoin="round" /><path d="M41 46Q40 25 55 20Q66 15 75 20Q56 24 48 48Z" fill="#e6d9be" /><path d="M47 41q14 -7 33 -4M50 31q12 -6 30 -3M58 21l4 9M72 29l-3 8" stroke="#6f5c42" stroke-width="2" stroke-linecap="round" fill="none" opacity="0.7" /></g>{/if}
                            <path d="M40 60q12 -10 22 -6q14 -8 24 4q-22 12 -46 2Z" fill={o.f[1]} /><circle cx="30" cy="70" r="4" fill={o.f[0]} /><circle cx="92" cy="70" r="5" fill={o.f[0]} opacity="0.8" /><circle cx="78" cy="76" r="3" fill={o.f[0]} />
                          </svg>
                        {/if}
                      {/if}
                    </span>
                    <span class="meno">{ma ? obsah.nalezy[n.id].nazov : t.kopat}</span>
                  </button></li>
                {/each}
              </ul>
            {/if}
          </div>
          {#if i === OBDOBIA.length - 1}
            <div class="harok dno"><b>{t.koniec}</b><button type="button" class="tl" onclick={() => rolka?.scrollTo({ top: 0, behavior: malyPohyb() ? 'auto' : 'smooth' })}><IkonaHry meno="hore" velkost={22} />{t.naPovrch}</button></div>
          {/if}
        </section>
      {/each}
    </div>
    <span class="ciarka" aria-hidden="true"></span>
  </div>

  <nav class="dole">
    {#each [['muzeum', 'nalez-lebka', t.muzeum], ['ludia', 'nalez-klin', t.ludia], ['poradie', 'nalez-amonit', t.poradie], ['kviz', 'titul-kviz', htxt().objavy.kviz]] as const as [kam, obraz, text] (kam)}
      <button type="button" onclick={() => otvor(kam)}><img src={obrazokHry(obraz)} alt="" draggable="false" /><span>{text}</span></button>
    {/each}
  </nav>
</div>

<style>
  .rez {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .panel {
    display: grid;
    grid-template-columns: auto 1fr;
    gap: 2px 12px;
    align-items: center;
    flex: none;
    padding: 8px 14px 10px 10px;
    border-radius: 20px;
  }
  .hodiny {
    width: 54px;
    height: 54px;
    filter: var(--cf);
  }
  .telo {
    fill: #b5773c;
    stroke: #7c4a20;
    stroke-width: 1.5;
  }
  .cifernik {
    fill: #fff8e8;
  }
  .dielik {
    stroke: #8a6a42;
    stroke-width: 1.8;
    stroke-linecap: round;
  }
  .mala,
  .velka {
    stroke: #3a2717;
    stroke-width: 4;
    stroke-linecap: round;
  }
  .velka {
    stroke: #c8502e;
    stroke-width: 2.4;
  }
  .stred {
    fill: #3a2717;
  }
  .panel p {
    display: grid;
    margin: 0;
    line-height: 1.25;
  }
  .panel b {
    font-size: var(--p-4);
    line-height: 1.15;
  }
  .panel span {
    font-size: min(0.8125rem, 15px);
  }
  strong {
    color: var(--text);
    font-weight: 680;
    white-space: nowrap;
  }
  .pasik {
    position: relative;
    grid-column: 1 / -1;
    padding: 11px 0 9px;
    margin: 0 2px 0 4px;
    cursor: pointer;
    touch-action: none;
  }
  .draha {
    display: flex;
    height: 12px;
    overflow: hidden;
    border-radius: 99px;
    box-shadow: 0 1px 2px rgb(0 0 0 / 0.3), inset 0 0 0 1px rgb(0 0 0 / 0.18);
    filter: var(--cf);
  }
  .draha i {
    flex: 0 1 0;
    min-width: 1px;
  }
  .bezec {
    position: absolute;
    top: 5px;
    width: 10px;
    height: 24px;
    margin-left: -5px;
    border: 2px solid #7c4a20;
    border-radius: 6px;
    background: #fff6e2;
    box-shadow: 0 2px 4px rgb(0 0 0 / 0.35);
  }
  .okno {
    position: relative;
    flex: 1;
    min-height: 0;
    overflow: hidden;
    border-radius: 24px;
    box-shadow: var(--tien-2);
  }
  .rolka {
    position: absolute;
    inset: 0;
    overflow: hidden auto;
    overscroll-behavior: contain;
    filter: var(--cf);
  }
  .rolka:focus-visible {
    outline-offset: -4px;
  }
  /* Kde sa práve meria hĺbka. */
  .ciarka {
    position: absolute;
    top: 42%;
    right: 0;
    width: 15px;
    height: 20px;
    margin-top: -10px;
    background: #fff6e2;
    clip-path: polygon(100% 0, 100% 100%, 0 50%);
    filter: drop-shadow(0 2px 2px rgb(0 0 0 / 0.5));
    pointer-events: none;
  }
  .povrch {
    position: relative;
    display: grid;
    align-items: end;
    min-height: min(330px, 62cqh);
    height: 300px;
    padding: 14px 14px 40px;
    background: #cfeaf2;
  }
  .uvod {
    position: relative;
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
    align-items: center;
    justify-content: space-between;
    align-self: start;
    width: min(100%, 560px);
    margin-inline: auto;
    padding: 10px 10px 10px 16px;
    border-radius: 18px;
  }
  .uvod p {
    flex: 1 1 170px;
    margin: 0;
    font-weight: 560;
    line-height: 1.3;
  }
  .vrstva {
    position: relative;
    margin-top: -26px;
    padding: 44px 14px 54px;
  }
  .vrstva:not(:has(canvas)) {
    background: var(--f1);
  }
  canvas {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
  }
  .vnutro {
    position: relative;
    display: grid;
    gap: 14px;
    width: min(100%, 940px);
    margin-inline: auto;
  }
  /* Okno do sveta: vysekané v kameni, svetlo padá zhora zľava. */
  .svet {
    position: relative;
    height: 178px;
    overflow: hidden;
    border: 5px solid color-mix(in oklab, var(--f2) 78%, #120a04);
    border-radius: 46% 54% 40% 60% / 22% 26% 20% 24%;
    background: var(--f0);
    box-shadow:
      0 2px 0 2px color-mix(in oklab, var(--f0) 80%, #fff),
      0 8px 18px rgb(0 0 0 / 0.4);
    isolation: isolate;
  }
  .svet::after {
    position: absolute;
    inset: 0;
    border-radius: inherit;
    box-shadow: inset 5px 9px 16px rgb(14 6 0 / 0.55);
    content: '';
  }
  .karta {
    display: grid;
    gap: 3px;
    padding: 14px 16px 15px;
    border-radius: 20px;
  }
  .karta p {
    margin: 0;
    line-height: 1.4;
  }
  .karta h2 {
    margin: 0;
    font-size: var(--p-5, 1.6rem);
    line-height: 1.1;
  }
  .era {
    justify-self: start;
    padding: 3px 10px 4px;
    border-radius: 99px;
    background: color-mix(in oklab, var(--f1) 30%, var(--papier));
    color: var(--text);
    font-size: 0.8125rem;
    font-weight: 620;
    line-height: 1.2;
  }
  .karta .kedy {
    margin-bottom: 4px;
    color: var(--text-2);
    font-weight: 620;
  }
  ul {
    display: flex;
    flex-wrap: wrap;
    gap: 12px 10px;
    justify-content: center;
    margin: 0;
    padding: 0;
    list-style: none;
  }
  li {
    flex: 0 1 calc((100% - 20px) / 3);
    min-width: 92px;
    max-width: 150px;
  }
  .jama {
    display: grid;
    gap: 0;
    justify-items: center;
    width: 100%;
    padding: 0;
    border: 0;
    background: none;
    color: var(--text);
    cursor: pointer;
  }
  .diera {
    position: relative;
    display: grid;
    place-items: center;
    width: 100%;
    aspect-ratio: 1.12;
    border-radius: 48% 52% 46% 54% / 52% 48% 54% 46%;
    background: radial-gradient(90% 80% at 62% 70%, color-mix(in oklab, var(--f2) 86%, #000), color-mix(in oklab, var(--f2) 45%, #000));
    box-shadow:
      inset 5px 8px 14px rgb(10 4 0 / 0.75),
      inset -2px -3px 5px color-mix(in oklab, var(--f0) 45%, transparent),
      1px 3px 0 color-mix(in oklab, var(--f0) 75%, #fff);
  }
  .diera svg {
    /* Tieň je nakreslený: filter na prvkoch mimo výrezu kreslí vo WebKite čierny štvorec do rohu stránky. */
    width: 84%;
    transition: transform var(--pohyb) var(--krivka);
  }
  .nalez {
    width: 84%;
    background: radial-gradient(46% 14% at 50% 84%, rgb(0 0 0 / 0.55), transparent);
    aspect-ratio: 1;
  }
  .meno {
    position: relative;
    display: grid;
    align-items: center;
    min-height: 34px;
    max-width: 100%;
    margin-top: -12px;
    padding: 4px 12px 5px;
    border-radius: 14px;
    background: var(--lesk), var(--papier);
    box-shadow: var(--hrana), var(--tien-2);
    font-size: min(0.875rem, 15px);
    font-weight: 620;
    line-height: 1.15;
    overflow-wrap: anywhere;
    hyphens: auto;
  }
  .jama:not(.ma) .meno {
    background: var(--lesk-pera), var(--pero);
    color: var(--na-pere);
  }
  .jama:active .meno {
    transform: translateY(1px);
  }
  @media (hover: hover) {
    .jama:hover .diera svg {
      transform: translateY(-3px) scale(1.05);
    }
  }
  .dno {
    position: relative;
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
    align-items: center;
    justify-content: space-between;
    width: min(100%, 560px);
    margin: 22px auto 0;
    padding: 10px 10px 10px 16px;
    border-radius: 18px;
  }
  .dole {
    display: flex;
    flex: none;
    gap: 6px;
    justify-content: center;
  }
  .dole button {
    display: grid;
    flex: 1 1 0;
    justify-items: center;
    align-content: start;
    gap: 1px;
    min-width: 0;
    max-width: 200px;
    min-height: 62px;
    padding: 4px 3px 6px;
    border: 0;
    border-radius: 16px;
    background: var(--lesk), var(--papier);
    box-shadow: var(--hrana), var(--tien-2);
    color: var(--text-2);
    font-size: min(0.8125rem, 3.4vw);
    font-weight: 600;
    line-height: 1.1;
    cursor: pointer;
  }
  .dole button:active {
    box-shadow: var(--vtlacene);
    transform: translateY(1px);
  }
  .dole img {
    width: 40px;
    height: 40px;
    object-fit: contain;
    filter: var(--cf);
  }
  @container (min-width: 700px) {
    .vnutro {
      grid-template-columns: 1fr 1fr;
    }
    .svet {
      height: auto;
      min-height: 210px;
    }
    ul {
      grid-column: 1 / -1;
    }
  }
  .okno {
    container: rez / size;
  }
  @media (min-width: 900px) {
    .dole button {
      display: flex;
      align-items: center;
      justify-content: center;
      min-height: 52px;
      gap: 8px;
      font-size: 0.9375rem;
    }
  }
  /* Telefón naležato: hodiny a tlačidlá vľavo, zem na celú výšku. */
  @media (max-height: 520px) and (min-width: 560px) {
    .rez {
      display: grid;
      grid-template: 'panel okno' auto 'dole okno' 1fr / 232px 1fr;
    }
    .panel {
      grid-area: panel;
      align-self: start;
    }
    .okno {
      grid-area: okno;
    }
    .dole {
      display: grid;
      grid-area: dole;
      grid-template-columns: 1fr 1fr;
      align-content: start;
    }
  }
</style>
