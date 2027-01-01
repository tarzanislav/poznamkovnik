<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Stôl pre Prší a Sedmu: súperi hore, v strede zásoba a kôpka, dole ruka hráča vo vejári. Každá karta je jeden prvok,
     ktorý len mení miesto, preto všetky ťahy letia plynulo. -->
<script lang="ts" module>
  import type { Hrac as H } from '../rozhranie'
  export interface Pri extends H {
    readonly karty: readonly number[]
    /** Čo má pri mene: počet kariet alebo body. */
    readonly udaj: string
    /** Karty, ktoré vyhral; ležia rubom pri mene. */
    readonly zobrate?: readonly number[]
    readonly poznamka?: string
  }
</script>

<script lang="ts">
  import { type Snippet, untrack } from 'svelte'
  import { obrazokZvierata } from '../../../lib/zvierata'
  import { malyPohyb } from '../pohyb'
  import { htxt } from '../texty.svelte'
  import Karta from './Karta.svelte'
  import { BALIK, farba, hodnota } from './karty'
  import Kresby from './Kresby.svelte'

  let { hraci, zasoba, kopa, hratelne, hraj, naTahu, tahaj, stred, podKartami, nastroje, kopaPodlaHraca = false, zlata }: {
    /** Prvý je človek. */
    hraci: readonly Pri[]
    zasoba: readonly number[]
    kopa: readonly { readonly k: number; readonly kto: number }[]
    hratelne: readonly number[]
    hraj: (k: number) => void
    naTahu: number
    /** Ťuknutie na zásobu; bez neho sa ťukať nedá. */
    tahaj?: (() => void) | undefined
    stred?: Snippet
    podKartami?: Snippet
    nastroje: Snippet
    /** Sedma: každý kladie kartu na svoju stranu kôpky. */
    kopaPodlaHraca?: boolean
    /** Karta, ktorá kôpku práve drží. */
    zlata?: number | undefined
  } = $props()

  const t = $derived(htxt().sedmove)
  let [W, V] = $state([0, 0])
  let rozdane = $state(malyPohyb())
  $effect(() => {
    if (W && !untrack(() => rozdane)) requestAnimationFrame(() => requestAnimationFrame(() => (rozdane = true)))
  })

  const superov = $derived(hraci.length - 1)
  const kw = $derived(Math.max(44, Math.min(112, W * 0.205, V * 0.155)))
  const kh = $derived(kw * 1.4)
  const xSupera = (i: number) => (W * (i - 0.5)) / superov
  const MALA = 0.56
  const stredY = $derived(kw * 0.9 + (V - kw * 0.9 - kh * 1.12) / 2)

  interface Miesto { readonly x: number; readonly y: number; readonly r: number; readonly m: number; readonly z: number; readonly licom: boolean; readonly vidno: boolean; readonly ruka?: true }
  /** O koľko je krajná karta vejára nižšie ako stredná. */
  const obluk = (n: number, s: number) => Math.abs(s) ** 1.7 * (22 / Math.max(6, n) ** 1.2)
  const nahodne = (k: number, n: number) => (((k * 53 + 17) % 21) - 10) / (10 / n)
  const miesta = $derived.by(() => {
    const von = new Map<number, Miesto>()
    const [sx, sy] = [W / 2 - kw * (kopaPodlaHraca ? 1.75 : 1.16), stredY - kh / 2]
    zasoba.forEach((k, i) => von.set(k, { x: sx + Math.min(5, i * 0.35), y: sy - Math.min(5, i * 0.35), r: 0, m: 1, z: i, licom: false, vidno: i > zasoba.length - 5 || i < 2 }))
    const [kx, ky] = [W / 2 + (kopaPodlaHraca ? kw * 0.05 : kw * 0.16), stredY - kh / 2]
    kopa.forEach(({ k, kto }, i) => {
      const kolo = Math.floor(i / hraci.length)
      const smer = [[0, 0.3], [superov === 1 ? 0 : -0.44, superov === 1 ? -0.3 : 0], [0, -0.3], [0.44, 0]][kto]!
      von.set(k, kopaPodlaHraca
        ? { x: kx + smer[0]! * kw + kolo * kw * 0.34, y: ky + smer[1]! * kh * 0.8 + kolo * 5, r: nahodne(k, 5), m: 1, z: 40 + i, licom: true, vidno: true }
        : { x: kx + nahodne(k, 4), y: ky + nahodne(k * 7, 4), r: nahodne(k, 9), m: 1, z: 40 + i, licom: true, vidno: i > kopa.length - 6 })
    })
    hraci.forEach((h, kto) => {
      const n = h.karty.length
      if (kto === 0) {
        const krok = Math.min(kw * 0.9, n > 1 ? (W - kw - 20) / (n - 1) : 0)
        h.karty.forEach((k, i) => {
          const s = i - (n - 1) / 2
          const u = Math.min(3.2, 26 / Math.max(1, n))
          von.set(k, { x: W / 2 - kw / 2 + s * krok, y: V - kh - 12 - obluk(n, (n - 1) / 2) - (kw * n) / 70 + obluk(n, s), r: s * u, m: 1, z: 100 + i, licom: true, vidno: true, ruka: true })
        })
      } else {
        const [x, krok] = [xSupera(kto), Math.min(kw * 0.3, n > 1 ? ((W / superov) * 0.84 - kw * MALA) / (n - 1) : 0)]
        h.karty.forEach((k, i) => {
          const s = i - (n - 1) / 2
          von.set(k, { x: x - kw / 2 + s * krok, y: 46 - (kh * (1 - MALA)) / 2 - Math.abs(s) ** 1.6 * 0.9, r: -s * Math.min(5, 30 / n), m: MALA, z: 10 + i, licom: false, vidno: true })
        })
      }
      h.zobrate?.forEach((k, i) => von.set(k, kto === 0
        ? { x: W - kw * 0.84, y: V - kh * 2.1 - Math.min(5, i * 0.3), r: nahodne(k, 8), m: 0.5, z: i, licom: false, vidno: i > h.zobrate!.length - 4 }
        : { x: xSupera(kto) + (superov === 1 ? W * 0.3 : kw * 0.1), y: 50 - (kh * 0.5) / 2 + (superov === 1 ? 0 : kh * 0.52), r: nahodne(k, 8), m: 0.42, z: i, licom: false, vidno: i > h.zobrate!.length - 4 }))
    })
    return von
  })
  /** Karta, ktorá práve zmenila miesto, letí nad ostatnými. */
  let leti = $state.raw<ReadonlySet<number>>(new Set())
  let pred = new Map<number, string>()
  const kde = (m: Miesto) => (m.ruka ? 'r' : m.licom ? 'k' : m.m === 1 ? 'z' : `${m.m}${Math.round(m.y)}`)
  $effect(() => {
    const teraz = new Map([...miesta].map(([k, m]) => [k, kde(m)]))
    const nove = new Set([...teraz].filter(([k, x]) => pred.size > 0 && pred.get(k) !== x).map(([k]) => k))
    pred = teraz
    if (nove.size === 0) return
    leti = nove
    const c = setTimeout(() => (leti = new Set()), 420)
    return () => clearTimeout(c)
  })

  const meno = (k: number) => t.karta((t.hodnoty as Readonly<Record<string, string>>)[`h${hodnota(k)}`]!, (t.farby as Readonly<Record<string, string>>)[`f${farba(k)}`]!)
</script>

{#snippet kto(h: Pri, i: number)}
  <div class="kto f{h.farba}" class:naTahu={naTahu === i} class:ja={i === 0}>
    <span class="tvar">{#if obrazokZvierata(h.zviera)}<img src={obrazokZvierata(h.zviera)} alt="" draggable="false" />{:else}{h.meno.slice(0, 1).toLocaleUpperCase()}{/if}</span>
    <span class="mena"><b>{h.meno}</b>{#if h.poznamka}<small>{h.poznamka}</small>{/if}</span>
    {#if h.udaj}<span class="udaj cisla">{h.udaj}</span>{/if}
    <span class="len-citacka" aria-live="polite">{naTahu === i ? htxt().stol.naTahu(h.meno) : ''}</span>
  </div>
{/snippet}

<div class="obal">
  <Kresby />
  <div class="sukno" bind:clientWidth={W} bind:clientHeight={V} style:--kw="{kw}px" style:--kh="{kh}px">
    <div class="superi" class:traja={superov === 3} style:grid-template-columns="repeat({superov}, minmax(0, 1fr))">{#each hraci.slice(1) as h, i (i)}<div>{@render kto(h, i + 1)}</div>{/each}</div>
    {#if W > 0}
      {#if tahaj}<button type="button" class="tahaj" aria-label={t.zasoba(zasoba.length)} onclick={tahaj} style:transform="translate({W / 2 - kw * (kopaPodlaHraca ? 1.75 : 1.16)}px, {stredY - kh / 2}px)"></button>{/if}
      {#each BALIK as k (k)}
        {@const m = miesta.get(k)!}
        {@const moja = m.ruka === true}
        {@const ide = moja && hratelne.includes(k)}
        <button
          type="button" class="karta" class:ide class:nejde={moja && naTahu === 0 && !ide} class:leti={leti.has(k)} class:zlata={zlata === k} tabindex={moja ? 0 : -1} aria-hidden={m.licom ? undefined : true} aria-label={m.licom ? meno(k) : undefined}
          aria-disabled={moja && !ide ? true : undefined} style:transform={rozdane ? `translate(${m.x}px, ${m.y}px) rotate(${m.r}deg) scale(${m.m})` : `translate(${W / 2 - kw / 2}px, ${stredY - kh / 2}px)`}
          style:z-index={m.z + (leti.has(k) ? 200 : 0)} style:visibility={m.vidno || leti.has(k) ? undefined : 'hidden'} style:pointer-events={moja ? undefined : 'none'} onclick={() => moja && hraj(k)}
        ><span class="telo">{#key m.licom}<span class="strana"><Karta {k} licom={m.licom} /></span>{/key}</span></button>
      {/each}
      <div class="stred" style:top="{stredY + kh * (kopaPodlaHraca ? 0.76 : 0.5) + 10}px">{@render stred?.()}</div>
      <div class="pod" style:bottom="{kh + 40}px">{@render podKartami?.()}</div>
    {/if}
  </div>
  {@render kto(hraci[0]!, 0)}
  <div class="nastroje">{@render nastroje()}</div>
</div>

<style>
  .obal {
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: 8px;
    width: 100%;
    max-width: 980px;
    min-height: 0;
    margin: 0 auto;
  }
  .sukno {
    position: relative;
    isolation: isolate;
    flex: 1;
    min-height: 0;
    overflow: hidden;
    border-radius: 20px;
    background:
      radial-gradient(70% 46% at 50% 48%, oklch(100% 0 0 / 0.16), transparent 70%),
      radial-gradient(140% 120% at 50% 40%, transparent 55%, oklch(15% 0.03 170 / 0.45)),
      repeating-linear-gradient(48deg, oklch(100% 0 0 / 0.014) 0 1px, transparent 1px 3px),
      linear-gradient(175deg, oklch(56% calc(0.085 * var(--cs)) 168), oklch(43% calc(0.075 * var(--cs)) 172));
    box-shadow: inset 0 2px 10px oklch(12% 0.03 170 / 0.45), inset 0 0 0 1px oklch(20% 0.03 170 / 0.35), var(--tien-1);
    touch-action: manipulation;
  }
  :global([data-rezim='noc']) .sukno {
    background:
      radial-gradient(70% 46% at 50% 48%, oklch(100% 0 0 / 0.07), transparent 70%),
      radial-gradient(140% 120% at 50% 40%, transparent 50%, oklch(8% 0.02 170 / 0.5)),
      repeating-linear-gradient(48deg, oklch(100% 0 0 / 0.012) 0 1px, transparent 1px 3px),
      linear-gradient(175deg, oklch(37% calc(0.06 * var(--cs)) 170), oklch(27% calc(0.05 * var(--cs)) 174));
  }
  .superi {
    position: absolute;
    inset: 6px 6px auto;
    display: grid;
    justify-items: center;
    gap: 6px;
  }
  .superi > div {
    min-width: 0;
    max-width: 100%;
  }
  .kto {
    display: flex;
    align-items: center;
    gap: 7px;
    min-width: 0;
    min-height: 36px;
    padding: 3px 10px 3px 4px;
    border-radius: 14px;
    background: var(--papier);
    box-shadow: var(--hrana), var(--tien-1);
    color: var(--text-2);
    transition: box-shadow var(--pohyb), color var(--pohyb);
  }
  .ja {
    align-self: center;
    min-width: min(100%, 250px);
    min-height: 44px;
  }
  .naTahu {
    box-shadow: var(--hrana), var(--tien-2), 0 0 0 2.5px #ffd257;
    color: var(--text);
  }
  .tvar {
    display: grid;
    flex: none;
    place-items: center;
    width: 30px;
    height: 30px;
    border-radius: 10px;
    background: var(--f-plocha);
    font-size: min(1em, 16px);
    font-weight: 700;
    line-height: 1;
  }
  .tvar img {
    width: 26px;
    filter: var(--cf);
  }
  .traja .kto {
    gap: 5px;
    padding-right: 8px;
  }
  .mena {
    display: grid;
    flex: 1;
    min-width: 0;
    line-height: 1.1;
  }
  .mena b {
    overflow: hidden;
    font-size: min(var(--p-2), 3.9vw);
    font-weight: 640;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  small {
    overflow: hidden;
    font-size: min(0.72rem, 3.2vw);
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .udaj {
    font-size: min(var(--p-2), 4vw);
    font-weight: 700;
  }
  .karta,
  .tahaj {
    position: absolute;
    top: 0;
    left: 0;
    width: var(--kw);
    height: var(--kh);
    min-width: 0;
    min-height: 0;
    padding: 0;
    border: 0;
    border-radius: calc(var(--kw) * 0.1);
    background: none;
  }
  .tahaj {
    z-index: 39;
    cursor: pointer;
  }
  .karta {
    transition: transform calc(var(--pohyb) * 1.7) cubic-bezier(0.25, 0.75, 0.3, 1);
  }
  .telo,
  .strana {
    position: absolute;
    inset: 0;
    border-radius: inherit;
    transition: transform var(--rychlo) var(--krivka), filter var(--pohyb);
  }
  .strana {
    box-shadow: 0 2px 4px rgb(8 20 16 / 0.34);
    animation: otoc calc(var(--pohyb) * 1.2) var(--krivka);
  }
  .zlata .telo {
    box-shadow: 0 0 0 3px #ffd257, 0 0 16px rgb(255 210 87 / 0.75);
  }
  .leti .strana {
    box-shadow: 0 12px 20px rgb(8 20 16 / 0.36);
  }
  .ide {
    cursor: pointer;
  }
  .ide .telo {
    box-shadow: 0 0 0 2.5px #ffd257, 0 6px 12px rgb(8 20 16 / 0.35);
    transform: translateY(-12%);
  }
  .nejde .telo {
    filter: brightness(0.72) saturate(0.8);
  }
  @media (hover: hover) {
    .ide:hover .telo {
      transform: translateY(-20%);
    }
  }
  .karta:focus-visible,
  .tahaj:focus-visible {
    outline: 3px solid #ffe27a;
    outline-offset: 2px;
  }
  .stred,
  .pod {
    position: absolute;
    left: 50%;
    z-index: 260;
    display: grid;
    justify-items: center;
    width: max-content;
    max-width: 94%;
    transform: translateX(-50%);
  }
  .nastroje {
    display: flex;
    justify-content: center;
    gap: 8px;
  }
  /* Telefón naležato: stôl na celú výšku, ostatné vedľa neho. */
  @media (max-height: 480px) and (min-width: 600px) {
    .obal {
      display: grid;
      grid-template: 'stol ja' auto 'stol nastroje' 1fr / minmax(0, 1fr) 150px;
    }
    .sukno {
      grid-area: stol;
    }
    .ja {
      grid-area: ja;
      align-self: start;
      min-width: 0;
    }
    .nastroje {
      grid-area: nastroje;
      flex-direction: column;
      justify-content: end;
    }
    .nastroje :global(button) {
      flex: 0 0 auto;
      max-width: none;
    }
  }
  @keyframes otoc {
    from {
      transform: scaleX(0.04);
    }
  }
</style>
