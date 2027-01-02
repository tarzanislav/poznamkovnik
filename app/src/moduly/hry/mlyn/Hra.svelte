<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Mlyn na drevenej doske s vyrytými čiarami. Kameň z ruky priletí od svojho hráča, hotový mlyn sa rozsvieti a potom sa
     ťukne na súperov kameň, ktorý sa berie. -->
<script lang="ts">
  import { onDestroy, untrack } from 'svelte'
  import { BUK, drazka, drevo, JAVOR, lak, ORECH, platno, ram, TEAK } from '../doska/drevo'
  import Hrac from '../doska/Hrac.svelte'
  import Kamen from '../doska/Kamen.svelte'
  import Stolik from '../doska/Stolik.svelte'
  import { superNaTahu } from '../doska/super.svelte'
  import { premysli } from '../hladanie'
  import { vybuch } from '../iskry'
  import { nahodaZo, novyZarodok } from '../nahoda'
  import Nastroj from '../Nastroj.svelte'
  import { animuj, pockaj } from '../pohyb'
  import type { Stol } from '../rozhranie'
  import { htxt } from '../texty.svelte'
  import { zahraj, zahrajSilno } from '../zvuky.svelte'
  import { BODOV, BODY, CAS, type Farba, MLYNY, najdiTah, naDoske, type Partia, prehraj, skace, type Tah, type Uroven, type Zapis } from './logika'

  interface Stav {
    readonly tahy: readonly Zapis[]
  }
  let { stol }: { stol: Stol<Stav> } = $props()

  const t = $derived(htxt().mlyn)
  const ts = $derived(htxt().sach)
  const s = $derived(htxt().stol)
  const { hraci, ulozene, obtaznost, volby } = untrack(() => stol)
  const uroven = obtaznost as Uroven
  const sam = hraci.length === 1
  const ja: Farba = sam && volby['farba'] === 'tmava' ? -1 : 1
  const r = nahodaZo(novyZarodok())
  /** Krajná čiara a vzdialenosť bodov v podiele strany dosky. */
  const [KRAJ, KROK] = [0.085, 0.83 / 6]
  const miesto = (p: number) => BODY[p]!.map((x) => (KRAJ + x * KROK) * 100) as [number, number]

  let partia = $state.raw<Partia>((ulozene && Array.isArray(ulozene.tahy) ? prehraj(ulozene.tahy) : undefined) ?? prehraj([])!)
  let vybrane = $state<number>()
  /** Kameň už stojí v mlyne a čaká sa, ktorý súperov sa zoberie. */
  let caka = $state.raw<{ readonly z: number; readonly na: number }>()
  let rada = $state.raw<Tah>()
  let posledny = $state<number>()
  let tahany = $state.raw<{ readonly p: number; readonly x: number; readonly y: number }>()
  let zameriava = $state(4)
  let plocha: HTMLElement
  let zije = true
  onDestroy(() => (zije = false))

  const naTahu = $derived(partia.x.f)
  const mojTah = $derived(!partia.koniec && (!sam || naTahu === ja))
  const vRuke = (f: Farba) => partia.x.ruka[f === 1 ? 0 : 1] - (caka && caka.z < 0 && f === naTahu ? 1 : 0)
  const kladie = $derived(partia.x.ruka[naTahu === 1 ? 0 : 1] > 0)
  const ciele = $derived(mojTah && !caka && vybrane !== undefined ? new Set(partia.mozne.filter((m) => m.z === vybrane).map((m) => m.na)) : new Set<number>())
  const naBranie = $derived(mojTah && caka ? new Set(partia.mozne.filter((m) => m.z === caka!.z && m.na === caka!.na).map((m) => m.berie)) : new Set<number>())

  const kamene = $derived.by(() => {
    if (!caka) return partia.kamene
    const { z, na } = caka
    return z < 0 ? [...partia.kamene, { id: partia.tahy.length, f: naTahu, pole: na }] : partia.kamene.map((k) => (k.pole === z && !k.prec ? { ...k, pole: na } : k))
  })
  const obsah = $derived(new Map(kamene.flatMap((k) => ('prec' in k && k.prec ? [] : [[k.pole, k] as const]))))
  /** Mlyn, ktorý práve vznikol. */
  const ziari = $derived.by(() => {
    const na = caka?.na ?? partia.tahy.at(-1)?.[1]
    if (na === undefined || (!caka && partia.tahy.at(-1)![2] < 0)) return []
    return MLYNY.filter((m) => m.includes(na) && m.every((p) => obsah.get(p)?.f === obsah.get(na)?.f))
  })

  function kresli(k: CanvasRenderingContext2D, w: number, h: number) {
    const ramu = w * 0.022
    const bod = (i: number) => (KRAJ + i * KROK) * w
    ram(k, w, h, ramu, ORECH, 11)
    drevo(k, ramu, ramu, w - 2 * ramu, h - 2 * ramu, TEAK, 21, false, Math.max(4, w * 0.012))
    // Vkladané pásy medzi štvorcami: každý z iného dreva.
    for (const [i, d, zvislo] of [[0, JAVOR, false], [1, BUK, true], [2, TEAK, false]] as const) {
      const [o, v] = [bod(i), bod(6 - i) - bod(i)]
      drevo(k, o, o, v, v, d, 31 + i, zvislo, Math.max(4, w * 0.011))
      drazka(k, o, o, v, v, w * 0.008)
    }
    // Hviezda z dvoch driev uprostred.
    const [c, R] = [w / 2, KROK * w * 0.72]
    for (let i = 0; i < 16; i++) {
      const u = (Math.floor(i / 2) * Math.PI) / 4
      const strana = i % 2 ? 1 : -1
      k.fillStyle = (i % 2) ? '#f0dfbd' : '#4c2c18'
      k.beginPath()
      k.moveTo(c, c)
      const dlzka = Math.floor(i / 2) % 2 ? R * 0.68 : R
      k.lineTo(c + Math.cos(u) * dlzka, c + Math.sin(u) * dlzka)
      k.lineTo(c + Math.cos(u + (strana * Math.PI) / 8) * R * 0.36, c + Math.sin(u + (strana * Math.PI) / 8) * R * 0.36)
      k.closePath()
      k.globalAlpha = 0.82
      k.fill()
      k.globalAlpha = 1
    }
    // Ryté čiary: tmavá ryha a svetlá spodná hrana.
    const sirka = Math.max(2.4, w * 0.0095)
    for (const [posun, farba, hrubka] of [[sirka * 0.55, 'rgba(255,240,208,0.7)', sirka], [0, 'rgba(44,20,6,0.92)', sirka]] as const) {
      k.strokeStyle = farba
      k.lineWidth = hrubka
      k.lineJoin = 'round'
      for (const i of [0, 1, 2]) k.strokeRect(bod(i), bod(i) + posun, bod(6 - i) - bod(i), bod(6 - i) - bod(i))
      k.beginPath()
      for (const [a, b] of [[1, 7], [16, 22], [9, 11], [12, 14]] as const) {
        k.moveTo(bod(BODY[a]![0]), bod(BODY[a]![1]) + posun)
        k.lineTo(bod(BODY[b]![0]), bod(BODY[b]![1]) + posun)
      }
      k.stroke()
    }
    // Jamky s mosadzným krúžkom.
    for (const [x, y] of BODY) {
      const [px, py, q] = [bod(x), bod(y), w * 0.021]
      k.fillStyle = '#e9bd5f'
      k.beginPath()
      k.arc(px, py, q * 1.28, 0, 7)
      k.fill()
      k.strokeStyle = 'rgba(60,28,4,0.75)'
      k.lineWidth = 0.9
      k.stroke()
      const g = k.createRadialGradient(px, py + q * 0.5, 0, px, py, q)
      g.addColorStop(0, '#6d4020')
      g.addColorStop(1, '#2a1206')
      k.fillStyle = g
      k.beginPath()
      k.arc(px, py, q, 0, 7)
      k.fill()
    }
    lak(k, w, h)
  }

  // ─────────── ťahy ───────────

  const stredBodu = (p: number) => {
    const o = plocha.getBoundingClientRect()
    const [x, y] = miesto(p)
    return [o.left + (x / 100) * o.width, o.top + (y / 100) * o.height] as const
  }
  const triesky = (f: number) => ({ pocet: 14, sila: 130, farby: f > 0 ? ['#f6d79a', '#e0b063'] : ['#b56b3f', '#7a3f22'], tvar: 'bublina' as const, velkost: 4, kruh: false })

  function dokonci(m: Tah) {
    const f = naTahu
    const nova = prehraj([...partia.tahy, [m.z, m.na, m.berie]])
    if (!nova) return
    caka = undefined
    vybrane = undefined
    rada = undefined
    partia = nova
    if (m.berie >= 0) {
      zahrajSilno('spat', 14)
      vybuch(...stredBodu(m.berie), triesky(-f))
    }
    stol.uloz({ tahy: partia.tahy })
    if (partia.koniec) skonci()
  }
  /** Položí alebo posunie kameň; keď vznikne mlyn, čaká sa na branie. `false` = taký ťah nie je. */
  function poloz(z: number, na: number): boolean {
    const m = partia.mozne.filter((x) => x.z === z && x.na === na)
    if (m.length === 0) return false
    posledny = z < 0 ? partia.tahy.length : obsah.get(z)!.id
    rada = undefined
    if (m[0]!.berie < 0) {
      dokonci(m[0]!)
      setTimeout(() => zije && zahraj('poloz'), 150)
      return true
    }
    vybrane = undefined
    caka = { z, na }
    zahrajSilno('dvojica', [12, 30, 12], 2)
    for (const p of ziari.flat()) vybuch(...stredBodu(p), { pocet: 7, sila: 110, kruh: false })
    return true
  }
  function skonci() {
    const { koniec } = partia
    if (koniec === 'opakovanie' || koniec === 'bezBrania') return stol.koniec({ vyhra: false, nadpis: s.remiza, text: t.remizy[koniec] }, 1100)
    const vitaz = -naTahu as Farba
    stol.koniec({ vyhra: !sam || vitaz === ja, ...(sam ? {} : { nadpis: s.vyhral(hracFarby(vitaz).meno) }), text: koniec === 'malo' ? t.malo : t.bezTahu }, 1100)
  }
  function tukni(p: number) {
    if (!mojTah) return
    if (caka) {
      const m = partia.mozne.find((x) => x.z === caka!.z && x.na === caka!.na && x.berie === p)
      return m ? dokonci(m) : zahraj('zle')
    }
    if (kladie) {
      if (!poloz(-1, p)) zahraj('zle')
      return
    }
    if (obsah.get(p)?.f === naTahu) {
      if (!partia.mozne.some((m) => m.z === p)) return void ((vybrane = undefined), zahraj('zle'))
      vybrane = vybrane === p ? undefined : p
      return zahraj('vyber')
    }
    if (vybrane === undefined) return
    if (!poloz(vybrane, p)) {
      vybrane = undefined
      zahraj('zle')
    }
  }

  const pc = superNaTahu<Tah>({
    naTahu: () => sam && !partia.koniec && !caka && naTahu !== ja && stol.bezi,
    hladaj: () => najdiTah(partia.x, uroven, r),
    limit: CAS[uroven],
    urob: (m) => {
      poloz(m.z, m.na)
      if (!caka) return
      // Človek najprv uvidí mlyn a až potom, čo mu súper zobral.
      const moje = caka
      void pockaj(850).then(() => zije && caka === moje && dokonci(m))
    },
  })

  function vrat() {
    zahraj('spat')
    posledny = undefined
    vybrane = undefined
    rada = undefined
    if (caka && mojTah) return void (caka = undefined)
    caka = undefined
    let n = partia.tahy.length - 1
    if (sam) while (n > 0 && (n % 2 === 0 ? 1 : -1) !== ja) n--
    partia = prehraj(partia.tahy.slice(0, Math.max(0, n)))!
    stol.uloz({ tahy: partia.tahy })
  }
  let hlada = $state(false)
  async function porad() {
    if (!mojTah || hlada) return
    hlada = true
    const pre = partia
    const m = await premysli(najdiTah(pre.x, 'tazka', nahodaZo(1)), 600, () => !zije || partia !== pre)
    hlada = false
    if (!m) return
    caka = undefined
    vybrane = undefined
    rada = m
    zahraj('pomoc')
  }

  // ─────────── prst, myš a klávesnica ───────────

  let stlacene: { readonly p: number; readonly x: number; readonly y: number; readonly ukazovatel: number; readonly smie: boolean } | undefined
  function bodZ(e: PointerEvent): number | undefined {
    const o = plocha.getBoundingClientRect()
    const [x, y] = [((e.clientX - o.left) / o.width - KRAJ) / KROK, ((e.clientY - o.top) / o.height - KRAJ) / KROK]
    const naj = BODY.map(([a, b], p) => ({ p, d: Math.hypot(a - x, b - y) })).sort((a, b) => a.d - b.d)[0]!
    return naj.d < 0.62 ? naj.p : undefined
  }
  function stlac(e: PointerEvent) {
    const p = bodZ(e)
    if (!mojTah || stlacene || e.button > 0 || p === undefined) return
    stlacene = { p, x: e.clientX, y: e.clientY, ukazovatel: e.pointerId, smie: !caka && !kladie && partia.mozne.some((m) => m.z === p) }
    plocha.setPointerCapture(e.pointerId)
  }
  function pohyb(e: PointerEvent) {
    const z = stlacene
    if (!z?.smie || e.pointerId !== z.ukazovatel) return
    if (!tahany && Math.hypot(e.clientX - z.x, e.clientY - z.y) < 7) return
    vybrane = z.p
    const o = plocha.getBoundingClientRect()
    tahany = { p: z.p, x: ((e.clientX - o.left) / o.width) * 100, y: ((e.clientY - o.top) / o.height) * 100 }
  }
  function pusti(e: PointerEvent) {
    const z = stlacene
    if (!z || e.pointerId !== z.ukazovatel) return
    stlacene = undefined
    const na = bodZ(e)
    if (!tahany) return void (na === z.p && ((zameriava = na), tukni(na)))
    tahany = undefined
    if (na !== undefined && na !== z.p && poloz(z.p, na)) return
    vybrane = undefined
    zahraj('spat')
  }
  function zrus() {
    stlacene = undefined
    tahany = undefined
  }
  function klaves(e: KeyboardEvent) {
    const smer = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]
    if (!smer) return
    e.preventDefault()
    const [x, y] = BODY[zameriava]!
    const dalsi = BODY.map(([a, b], p) => ({ p, pozdlz: (a - x) * smer[0]! + (b - y) * smer[1]!, bokom: Math.abs((a - x) * smer[1]!) + Math.abs((b - y) * smer[0]!) })).filter((b) => b.pozdlz > 0).sort((a, b) => a.pozdlz + a.bokom * 2.5 - b.pozdlz - b.bokom * 2.5)[0]
    if (!dalsi) return
    zameriava = dalsi.p
    plocha.querySelector<HTMLElement>(`[data-bod="${zameriava}"]`)?.focus()
  }

  /** Nový kameň priletí od hráča, ktorému patrí. */
  const prilet = (f: Farba, id: number) => (e: HTMLElement) => {
    if (id !== posledny || untrack(() => partia.tahy.length) > id + 1) return
    void animuj(e, [{ transform: `translateY(${f === dolny ? 260 : -260}%) scale(1.5)`, opacity: 0 }, { opacity: 1, offset: 0.4 }, { transform: 'none' }], { duration: 340 })
  }

  const dolny: Farba = ja
  const hracFarby = (f: Farba) => (sam ? (f === ja ? hraci[0]! : { meno: ts.pocitac, farba: 6 }) : f === 1 ? hraci[0]! : hraci[1]!)
  const opis = (p: number) => {
    const [x, y] = BODY[p]!
    const k = obsah.get(p)
    return [`${'abcdefg'[x]}${7 - y}`, k ? (k.f === 1 ? t.svetly : t.tmavy) : '', ciele.has(p) ? ts.mozno : '', naBranie.has(p) ? t.vezmi : ''].filter(Boolean).join(', ')
  }
</script>

{#snippet pas(f: Farba)}
  {@const h = hracFarby(f)}
  {@const moj = !partia.koniec && naTahu === f}
  <Hrac hrac={h} pocitac={sam && f !== ja} naTahu={moj} premysla={pc.premysla && f !== ja} popis={`${s.naTahu(h.meno)}${caka && mojTah ? `. ${t.vezmi}` : ''}`}>
    {#if moj && mojTah && caka}<b class="vyzva">{t.vezmi}</b>
    {:else if vRuke(f) > 0}<span class="ruka" role="img" aria-label={t.vRuke(vRuke(f))}>{#each { length: vRuke(f) } as _, i (i)}<span><Kamen {f} /></span>{/each}</span>
    {:else}<span class="pocet cisla" role="img" aria-label={t.naDoske(naDoske(partia.x.d, f))}>{#if skace({ ...partia.x, f })}<b class="vyzva">{t.skace}</b>{/if}<span class="maly"><Kamen {f} /></span>{naDoske(partia.x.d, f)}</span>{/if}
  </Hrac>
{/snippet}

<Stolik>
  {#snippet hore()}{@render pas(-dolny as Farba)}{/snippet}
  {#snippet doska()}
    <!-- Body sú tlačidlá, udalosti prsta patria celej doske, aby sa dalo aj ťahať. -->
    <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
    <div class="doska" class:nie={!mojTah} data-moj={mojTah || undefined} bind:this={plocha} role="group" aria-label={t.doska} onpointerdown={stlac} onpointermove={pohyb} onpointerup={pusti} onpointercancel={zrus} onkeydown={klaves}>
      <canvas {@attach platno(kresli)} aria-hidden="true"></canvas>
      <svg viewBox="0 0 100 100" aria-hidden="true">
        {#each ziari as m (m.join())}
          {@const [[x1, y1], [x2, y2]] = [miesto(m[0]), miesto(m[2])]}
          <path class="ziara" d="M{x1} {y1}L{x2} {y2}" /><path class="ziara jadro" d="M{x1} {y1}L{x2} {y2}" />
        {/each}
      </svg>
      {#each { length: BODOV } as _, p (p)}
        {@const [x, y] = miesto(p)}
        <button
          type="button" class="bod" class:ciel={ciele.has(p)} class:branie={naBranie.has(p)} class:vybrane={vybrane === p} class:volny={mojTah && kladie && !caka && !obsah.has(p)}
          class:rada={rada && (rada.z === p || rada.na === p || rada.berie === p)} class:odkial={!rada && !caka && partia.tahy.at(-1)?.[0] === p}
          data-bod={p} data-rada={rada ? (rada.z === p ? 1 : rada.na === p ? 2 : rada.berie === p ? 3 : undefined) : undefined}
          style:left="{x}%" style:top="{y}%" tabindex={p === zameriava ? 0 : -1} aria-label={opis(p)} aria-pressed={vybrane === p || undefined}
          onclick={(e) => e.detail === 0 && tukni(p)} onfocus={() => (zameriava = p)}
        ></button>
      {/each}
      {#each kamene as k (k.id)}
        {@const ide = tahany?.p === k.pole && !('prec' in k && k.prec) ? tahany : undefined}
        {@const [x, y] = ide ? [ide.x, ide.y] : miesto(k.pole)}
        <span class="figura" class:prec={'prec' in k && k.prec} class:tahana={ide} class:leti={posledny === k.id} class:hore={vybrane === k.pole && !ide} style:left="{x}%" style:top="{y}%" aria-hidden="true">
          <i></i><span class="telo" {@attach prilet(k.f, k.id)}><Kamen f={k.f} /></span>
        </span>
      {/each}
    </div>
  {/snippet}
  {#snippet dole()}{@render pas(dolny)}{/snippet}
  {#snippet nastroje()}
    <Nastroj ikona="spat" text={s.vratit} klik={vrat} vypnute={!!partia.koniec || (!caka && partia.tahy.length <= (sam && ja === -1 ? 1 : 0))} />
    <Nastroj ikona="pomoc" text={s.pomoc} klik={porad} vypnute={!mojTah || hlada} />
  {/snippet}
</Stolik>

<style>
  .doska {
    position: relative;
    isolation: isolate;
    width: 100%;
    aspect-ratio: 1;
    border-radius: 2.2%;
    box-shadow: 0 1px 0 rgb(255 235 200 / 0.35) inset, 0 2px 3px rgb(30 15 5 / 0.35), 0 14px 26px -8px rgb(30 15 5 / 0.5);
    cursor: pointer;
    filter: var(--cf);
    container-type: inline-size;
    touch-action: none;
  }
  .nie {
    cursor: default;
  }
  canvas,
  svg {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    border-radius: inherit;
  }
  :global([data-rezim='noc']) canvas {
    filter: brightness(0.8) saturate(0.92);
  }
  .ziara {
    fill: none;
    stroke: #ffc531;
    stroke-width: 4.4;
    stroke-linecap: round;
    stroke-opacity: 0.5;
    animation: ziar calc(var(--pohyb) * 3.4) ease-in-out infinite alternate;
  }
  .jadro {
    stroke: #fff3c0;
    stroke-width: 1.7;
    stroke-opacity: 1;
  }
  .bod {
    position: absolute;
    width: 13.8%;
    min-width: 44px;
    height: 13.8%;
    min-height: 44px;
    margin: 0;
    padding: 0;
    border: 0;
    border-radius: 50%;
    background: none;
    cursor: inherit;
    transform: translate(-50%, -50%);
  }
  .bod::after {
    position: absolute;
    inset: 0;
    margin: auto;
    border-radius: 50%;
    content: '';
    pointer-events: none;
  }
  .odkial::after {
    width: 46%;
    height: 46%;
    box-shadow: 0 0 0 2.5px rgb(255 226 110 / 0.85);
  }
  .ciel::after {
    width: 40%;
    height: 40%;
    background: radial-gradient(circle at 36% 30%, rgb(255 252 232), rgb(255 219 104) 58%, rgb(222 160 40));
    box-shadow: 0 1px 3px rgb(30 15 0 / 0.5);
    animation: vyrast calc(var(--pohyb) * 0.83) var(--krivka) backwards;
  }
  .branie {
    z-index: 30;
  }
  .branie::after {
    inset: -1%;
    border: max(3px, 0.8cqw) solid rgb(240 78 56);
    box-shadow: 0 0 0 1.5px rgb(255 240 220 / 0.9), inset 0 0 0 1.5px rgb(255 240 220 / 0.9);
    animation: vyrast calc(var(--pohyb) * 0.83) var(--krivka) backwards;
  }
  .rada {
    z-index: 31;
  }
  .rada::after {
    inset: -2%;
    width: auto;
    height: auto;
    background: none;
    box-shadow: 0 0 0 max(3px, 0.8cqw) #4ba3ff, 0 0 0 max(5px, 1.2cqw) rgb(225 241 255 / 0.95), 0 0 16px 4px rgb(75 163 255 / 0.7);
    animation: ziar calc(var(--pohyb) * 3.4) ease-in-out infinite alternate;
  }
  @media (hover: hover) {
    .volny:hover::after {
      width: 46%;
      height: 46%;
      background: rgb(255 236 170 / 0.7);
      box-shadow: 0 0 10px rgb(255 226 110 / 0.9);
    }
    .ciel:hover::after {
      transform: scale(1.2);
    }
  }
  .bod:focus-visible {
    z-index: 32;
    outline: 3px solid #1d63d8;
    outline-offset: -2px;
    box-shadow: inset 0 0 0 4px #fff;
  }
  .figura {
    position: absolute;
    z-index: 10;
    width: 14.4%;
    height: 14.4%;
    margin: -7.2% 0 0 -7.2%;
    pointer-events: none;
    transition: left calc(var(--pohyb) * 1.2) cubic-bezier(0.3, 0.7, 0.25, 1), top calc(var(--pohyb) * 1.2) cubic-bezier(0.3, 0.7, 0.25, 1);
  }
  .leti {
    z-index: 20;
  }
  .tahana {
    z-index: 40;
    transition-duration: 0s;
  }
  .telo {
    position: absolute;
    inset: 0;
    transition: transform calc(var(--pohyb) * 0.67) var(--krivka), opacity calc(var(--pohyb) * 0.75);
  }
  i {
    position: absolute;
    left: 12%;
    bottom: 1%;
    width: 84%;
    height: 40%;
    border-radius: 50%;
    background: radial-gradient(closest-side, rgb(25 12 0 / 0.66), rgb(25 12 0 / 0.3) 55%, transparent);
    transition: transform calc(var(--pohyb) * 0.67) var(--krivka), opacity calc(var(--pohyb) * 0.75);
  }
  .hore .telo {
    filter: drop-shadow(0 0 5px #ffe27a) drop-shadow(0 0 2px #ffe27a);
    transform: translateY(-9%) scale(1.1);
  }
  .tahana .telo {
    transform: translateY(-34%) scale(1.3);
  }
  .tahana i {
    opacity: 0.65;
    transform: translate(10%, 14%) scale(1.1);
  }
  .prec .telo {
    opacity: 0;
    transform: scale(0.5) rotate(12deg);
  }
  .prec i {
    opacity: 0;
  }
  .ruka,
  .maly {
    filter: var(--cf);
  }
  .ruka {
    display: flex;
    padding-left: 12px;
  }
  .ruka > span {
    position: relative;
    width: 23px;
    height: 23px;
    margin-left: -11px;
  }
  .pocet {
    display: flex;
    align-items: center;
    gap: 5px;
    color: var(--text);
    font-weight: 660;
  }
  .maly {
    position: relative;
    width: 26px;
    height: 26px;
  }
  .vyzva {
    color: var(--text);
    font-size: min(var(--p-2), 3.9vw);
    font-weight: 640;
  }
  @keyframes vyrast {
    from {
      opacity: 0;
      transform: scale(0.3);
    }
  }
  @keyframes ziar {
    to {
      opacity: 0.5;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .figura,
    .telo,
    i {
      transition-duration: 0s;
    }
    .ziara,
    .bod::after {
      animation-name: none;
    }
  }
</style>
