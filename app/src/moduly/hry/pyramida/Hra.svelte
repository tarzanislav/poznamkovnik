<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Pyramída: dvojice so súčtom 13 odlietajú na kôpku. Karty sú spoločné s Pasiansom, rozloženie je vlastné: na výšku je
     zásoba dole pri palci, na nízkom stole v prázdnych rohoch vedľa vrcholu. -->
<script lang="ts">
  import { onDestroy, untrack } from 'svelte'
  import { oznam } from '../../../lib/toasty.svelte'
  import { premysli } from '../hladanie'
  import { vybuch } from '../iskry'
  import Karta from '../karty/Karta.svelte'
  import { farba, hodnota, ZNAKY } from '../karty/karty'
  import Kresby from '../karty/Kresby.svelte'
  import { novyZarodok } from '../nahoda'
  import Nastroj from '../Nastroj.svelte'
  import { animuj, malyPohyb, pockaj } from '../pohyb'
  import type { Stol } from '../rozhranie'
  import { htxt } from '../texty.svelte'
  import Udaj from '../Udaj.svelte'
  import { casom } from '../zaznam'
  import { zahraj, zahrajSilno } from '../zvuky.svelte'
  import { jeCista, jeVolna, KARIET, MIESTA, najdiKrok, niecoIde, odober, platny, rozdaj, sila, smieOdobrat, type StavPyramidy, zoZasoby } from './logika'

  interface Ulozene {
    readonly stav: StavPyramidy
    readonly spat: readonly StavPyramidy[]
    readonly pomoci?: number
  }
  let { stol }: { stol: Stol<Ulozene> } = $props()

  const t = $derived(htxt().karty)
  const s = $derived(htxt().stol)
  const ulozene = untrack(() => stol.ulozene)
  const pokracuje = platny(ulozene?.stav)
  let stav = $state.raw<StavPyramidy>(pokracuje ? ulozene!.stav : rozdaj(novyZarodok()))
  let spat = $state.raw<readonly StavPyramidy[]>(pokracuje ? (ulozene!.spat ?? []).filter(platny) : [])
  let pomoci = ulozene?.pomoci ?? 0
  let [sirka, vyska] = $state([0, 0])
  let vybrata = $state<number>()
  let leti = $state.raw<ReadonlySet<number>>(new Set())
  let rada = $state.raw<ReadonlySet<number> | 'zasoba'>()
  let rozdava = $state(!pokracuje && !malyPohyb())
  let oneskorenie = $state(false)
  let hotovo = $state(false)
  let hlada = $state(false)
  let plocha: HTMLElement
  let zije = true
  onDestroy(() => (zije = false))

  // ─────────── rozloženie ───────────

  const chcena = $derived(Math.max(2, Math.min(12, sirka * 0.01)))
  const okraj = $derived(Math.max(4, chcena))
  /** Na najužšom telefóne sa susedia o bod či dva prekryjú, aby karta ostala dosť široká na prst. */
  const najviac = $derived(Math.max(44, Math.min(112, (sirka - 2 * okraj - 6 * chcena) / 7)))
  /** Pod pyramídu sa zmestí rad so zásobou, len keď karty nemusia byť menšie, než dovolí šírka. */
  const zasobaDole = $derived(vyska > najviac * 1.4 * 4.9 + 2 * okraj)
  const kw = $derived(Math.max(20, Math.min(najviac, (vyska - 2 * okraj) / (1.4 * (zasobaDole ? 4.9 : 3.7)))))
  const medzera = $derived(Math.min(chcena, (sirka - 2 * okraj - 7 * kw) / 6))
  const kh = $derived(kw * 1.4)
  /** Karty zásoby sú na vysokom telefóne väčšie. */
  const m = $derived(zasobaDole ? Math.max(1, Math.min(1.5, (vyska - 2 * okraj - kh * 4.3) / kh, 92 / kw)) : 1)
  const krok = $derived(Math.min(kh * 0.68, (vyska - 2 * okraj - kh - (zasobaDole ? kh * (m + 0.3) : 0)) / 6))
  const vyskaPyramidy = $derived(kh + 6 * krok)
  const volna = $derived(Math.max(0, vyska - vyskaPyramidy - (zasobaDole ? kh * m : 0)))
  const hore = $derived(zasobaDole ? volna * 0.36 : volna / 2)
  const yKop = $derived(zasobaDole ? vyska - kh * m - Math.max(okraj, volna * 0.26) : Math.min(hore, okraj + kh * 0.1))
  const vlavo = $derived((sirka - 7 * kw - 6 * medzera) / 2)
  const roztec = $derived(kw * m + Math.max(10, kw * 0.34))
  const kopy = $derived(
    zasobaDole
      ? { zasoba: sirka / 2 - roztec - (kw * m) / 2, odpad: sirka / 2 - (kw * m) / 2, odlozene: sirka / 2 + roztec - (kw * m) / 2 }
      : { zasoba: vlavo, odpad: vlavo + kw + medzera * 2, odlozene: vlavo + 6 * (kw + medzera) },
  )

  interface Miesto {
    readonly x: number
    readonly y: number
    readonly m: number
    readonly uhol: number
    readonly z: number
    readonly licom: boolean
    readonly vidno: boolean
    /** Dá sa na ňu ťuknúť. */
    readonly volna: boolean
    readonly zakryta: boolean
  }
  const miesta = $derived.by(() => {
    const von = new Map<number, Miesto>()
    stav.pyramida.forEach((k, n) => {
      if (k === null) return
      const { rad, i } = MIESTA[n]!
      const volna = jeVolna(stav, n)
      von.set(k, { x: sirka / 2 - ((rad + 1) * kw + rad * medzera) / 2 + i * (kw + medzera), y: hore + rad * krok, m: 1, uhol: 0, z: 10 + rad, licom: true, vidno: true, volna, zakryta: !volna })
    })
    const kopa = (karty: readonly number[], x: number, licom: boolean, naklon: number) =>
      karty.forEach((k, i) => {
        const posun = Math.min(3, (i / Math.max(1, karty.length)) * 3)
        von.set(k, { x: x + posun, y: yKop - posun, m, uhol: naklon ? ((k * 47) % 17) - 8 : 0, z: 1 + i, licom, vidno: i >= karty.length - 3, volna: licom && !naklon && i === karty.length - 1, zakryta: false })
      })
    kopa(stav.zasoba, kopy.zasoba, false, 0)
    kopa(stav.odpad, kopy.odpad, true, 0)
    kopa(stav.odlozene, kopy.odlozene, true, 1)
    return von
  })
  // Poradie prvkov sa nemení, inak by prehliadač rozbehnuté lety prerušil.
  const poradie = untrack(() => [...stav.pyramida, ...stav.zasoba, ...stav.odpad, ...stav.odlozene].filter((k) => k !== null))
  const ostava = $derived(stav.pyramida.filter((k) => k !== null).length)

  $effect(() => {
    if (!sirka || !rozdava) return
    void (async () => {
      zahraj('zamiesaj')
      await pockaj(60)
      rozdava = false
      oneskorenie = true
      await pockaj(KARIET * 32 + 420)
      oneskorenie = false
    })()
  })

  // ─────────── ťahy ───────────

  const prvok = (k: number) => plocha.querySelector<HTMLElement>(`[data-k="${k}"]`)
  const menoKarty = (k: number) => {
    const z = ZNAKY[hodnota(k)]!
    return `${(t.figury as Readonly<Record<string, string>>)[z] ?? z} ${t.farby[`f${farba(k)}` as 'f0']}`
  }
  const uloz = () => stol.uloz({ stav, spat: spat.slice(-30), pomoci })
  function zmen(novy: StavPyramidy, letia: readonly number[]) {
    stav = novy
    vybrata = undefined
    rada = undefined
    leti = new Set(letia)
    const moje = leti
    setTimeout(() => leti === moje && (leti = new Set()), 420)
  }
  function odloz(karty: readonly number[]) {
    const o = plocha.getBoundingClientRect()
    const body = karty.map((k) => miesta.get(k)!).map((x) => [o.left + x.x + (kw * x.m) / 2, o.top + x.y + (kh * x.m) / 2] as const)
    spat = [...spat.slice(-399), stav]
    zmen(odober(stav, karty), karty)
    for (const [x, y] of body) vybuch(x, y, { pocet: 11, sila: 130, kruh: karty.length === 1 })
    if (karty.length === 1) zahraj('bod', 5)
    else zahraj('dvojica', Math.floor((KARIET - ostava) / 6))
    if (jeCista(stav)) return void vyhra()
    uloz()
    if (!niecoIde(stav)) setTimeout(() => zije && !hotovo && !niecoIde(stav) && oznam(t.nietTahu), 600)
  }
  function tukni(k: number) {
    const x = miesta.get(k)!
    if (hotovo || oneskorenie || stav.odlozene.includes(k)) return
    if (!x.licom) return otocZasobu()
    if (!x.volna) {
      zahraj('zle')
      return void animuj(prvok(k)?.firstElementChild, [{ transform: 'none' }, { transform: 'translateX(-5%)' }, { transform: 'translateX(5%)' }, { transform: 'none' }], { duration: 200 })
    }
    if (sila(k) === 13) return odloz([k])
    if (vybrata === k) return void (vybrata = undefined)
    if (vybrata !== undefined && smieOdobrat(stav, [vybrata, k])) return odloz([vybrata, k])
    vybrata = k
    rada = undefined
    zahraj('vyber')
  }
  function otocZasobu() {
    if (hotovo || oneskorenie) return
    const novy = zoZasoby(stav)
    if (!novy) return zahraj('zle')
    const vybrataVPyramide = vybrata !== undefined && stav.pyramida.includes(vybrata) ? vybrata : undefined
    spat = [...spat.slice(-399), stav]
    zmen(novy, novy.odpad.slice(-1))
    // Vybratá karta počká, kým sa k nej nájde pár.
    vybrata = vybrataVPyramide
    zahraj(novy.odpad.length > 0 ? 'otoc' : 'zamiesaj')
    uloz()
  }
  function vrat() {
    const pred = spat.at(-1)
    if (!pred || hotovo) return
    spat = spat.slice(0, -1)
    zmen({ ...pred, tahy: stav.tahy + 1 }, stav.odlozene.slice(pred.odlozene.length))
    zahraj('spat')
    uloz()
  }
  async function porad() {
    const pre = stav
    hlada = true
    const r = await premysli(najdiKrok(pre), 4000, () => !zije || stav !== pre)
    hlada = false
    if (!r || stav !== pre) return
    if (!r.krok) return void (zahraj('zle'), oznam(t.nietTahu))
    zahraj('pomoc')
    pomoci++
    vybrata = undefined
    rada = r.krok === 'zasoba' ? 'zasoba' : new Set(r.krok)
    const moja = rada
    setTimeout(() => rada === moja && (rada = undefined), 2800)
    uloz()
  }

  /** Odložené karty vyletia z kôpky ako ohňostroj. */
  async function vyhra() {
    hotovo = true
    zahrajSilno('hviezda', [20, 40, 20])
    const tahy = stav.tahy
    if (malyPohyb()) return stol.koniec({ vyhra: true, hodnota: tahy, pomoci }, 300)
    await pockaj(480)
    if (!zije) return
    const karty = [...stav.odlozene].reverse().slice(0, 40)
    karty.forEach((k, i) => {
      const o = miesta.get(k)!
      const el = prvok(k)
      if (!el) return
      el.style.zIndex = String(3000 + i)
      const [vx, vy] = [(Math.random() - 0.5 - (o.x - sirka / 2) / sirka) * sirka * 1.5, -vyska * (1.15 + Math.random() * 0.75)]
      const kroky: Keyframe[] = Array.from({ length: 30 }, (_, c) => {
        const q = (c / 29) * 1.7
        return { transform: `translate(${o.x + vx * q}px, ${o.y + vy * q + vyska * 1.5 * q * q}px) rotate(${o.uhol + vx * q * 0.7}deg) scale(${m})` }
      })
      el.animate(kroky, { duration: 1700, delay: i * 34, fill: 'forwards', easing: 'linear' })
      if (i % 5 === 0) setTimeout(() => zije && zahraj('vyber'), i * 34)
    })
    stol.koniec({ vyhra: true, hodnota: tahy, pomoci }, karty.length * 34 + 900)
  }
</script>

<div class="stol">
  <Kresby />
  <div class="udaje">
    <Udaj ikona="hodiny" popis={s.cas} hodnota={casom(stol.sekund)} />
    <Udaj popis={htxt().mahjong.ostava} hodnota={ostava} skok />
  </div>
  <div class="sukno" bind:this={plocha} bind:clientWidth={sirka} bind:clientHeight={vyska} style:--kw="{kw}px" style:--kh="{kh}px">
    {#if sirka > 0}
      <button type="button" class="miesto" class:rada={rada === 'zasoba'} data-zasoba aria-label={t.zasoba(stav.zasoba.length)} style:transform="translate({kopy.zasoba}px, {yKop}px) scale({m})" onclick={otocZasobu}>
        {#if stav.zasoba.length === 0 && stav.odpad.length > 1}<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12a7 7 0 1 0 2.2-5.1L4.8 9.2M4.5 4.8v4.5H9" /></svg>{/if}
      </button>
      <span class="miesto" style:transform="translate({kopy.odpad}px, {yKop}px) scale({m})" aria-hidden="true"></span>
      <span class="miesto" style:transform="translate({kopy.odlozene}px, {yKop}px) scale({m})" aria-hidden="true"><b>13</b></span>
      {#each poradie as k, n (k)}
        {@const x = miesta.get(k)!}
        {@const v = vybrata === k}
        <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
        <div
          class="karta" class:vybrata={v} class:zakryta={x.zakryta} class:tichy={stav.odlozene.includes(k)} class:rada={rada === 'zasoba' ? !x.licom && x.z === stav.zasoba.length : rada?.has(k)} data-k={k}
          style:transform={rozdava ? `translate(${kopy.zasoba}px, ${yKop}px) scale(${m})` : `translate(${x.x}px, ${x.y}px) rotate(${x.uhol}deg) scale(${x.m})`}
          style:z-index={(leti.has(k) ? 1000 : 0) + x.z} style:transition-delay={oneskorenie && n < KARIET ? `${n * 32}ms` : undefined}
          style:visibility={x.vidno || hotovo || leti.has(k) ? undefined : 'hidden'}
          role={x.volna ? 'button' : 'presentation'} tabindex={x.volna ? 0 : undefined} aria-label={x.volna ? menoKarty(k) : undefined} aria-pressed={x.volna ? v : undefined}
          onclick={() => tukni(k)} onkeydown={(e) => (e.key === 'Enter' || e.key === ' ') && x.volna && (e.preventDefault(), tukni(k))}
        >
          <div class="telo">{#key x.licom}<div class="strana"><Karta {k} licom={x.licom} /></div>{/key}</div>
        </div>
      {/each}
    {/if}
  </div>
  <div class="nastroje">
    <Nastroj ikona="spat" text={s.vratit} klik={vrat} vypnute={spat.length === 0 || hotovo} />
    <Nastroj ikona="pomoc" text={s.pomoc} klik={porad} vypnute={hotovo || hlada} />
  </div>
</div>

<style>
  .stol {
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: 8px;
    min-height: 0;
  }
  .udaje,
  .nastroje {
    display: flex;
    justify-content: center;
    gap: 8px;
  }
  /* Púštny večer: pieskový stôl so svetlom nad vrcholom, aby sa líšil od zelených stolov. */
  .sukno {
    --s1: oklch(70% calc(0.085 * var(--cs)) 62);
    --s2: oklch(47% calc(0.085 * var(--cs)) 38);
    position: relative;
    isolation: isolate;
    flex: 1;
    min-height: 0;
    overflow: hidden;
    border-radius: 20px;
    background:
      radial-gradient(75% 48% at 50% 0%, oklch(94% calc(0.07 * var(--cs)) 85 / 0.5), transparent 72%),
      radial-gradient(140% 120% at 50% 40%, transparent 55%, oklch(18% 0.04 30 / 0.45)),
      repeating-linear-gradient(48deg, oklch(100% 0 0 / 0.02) 0 1px, transparent 1px 3px),
      linear-gradient(178deg, var(--s1), var(--s2));
    box-shadow: inset 0 2px 10px oklch(15% 0.04 35 / 0.45), inset 0 0 0 1px oklch(22% 0.04 35 / 0.35), var(--tien-1);
    touch-action: manipulation;
  }
  :global([data-rezim='noc']) .sukno {
    --s1: oklch(41% calc(0.06 * var(--cs)) 50);
    --s2: oklch(27% calc(0.05 * var(--cs)) 30);
    background:
      radial-gradient(75% 48% at 50% 0%, oklch(80% calc(0.07 * var(--cs)) 80 / 0.24), transparent 72%),
      radial-gradient(140% 120% at 50% 40%, transparent 50%, oklch(9% 0.02 30 / 0.5)),
      linear-gradient(178deg, var(--s1), var(--s2));
  }
  .miesto,
  .karta {
    position: absolute;
    top: 0;
    left: 0;
    width: var(--kw);
    height: var(--kh);
    min-height: 0;
    border-radius: calc(var(--kw) * 0.1);
    transform-origin: 0 0;
  }
  .miesto {
    display: grid;
    place-items: center;
    padding: 0;
    border: 0;
    background: oklch(20% 0.04 35 / 0.2);
    box-shadow: inset 0 0 0 1.5px oklch(100% 0 0 / 0.3), inset 0 2px 5px oklch(15% 0.04 35 / 0.35);
    color: oklch(100% 0 0 / 0.55);
  }
  .miesto b {
    font-size: calc(var(--kw) * 0.44);
    font-weight: 700;
  }
  .miesto svg {
    width: 56%;
    fill: none;
    stroke: currentColor;
    stroke-width: 2.2;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  .miesto.rada {
    box-shadow: 0 0 0 3px #ffe27a, 0 0 14px #ffe27a;
  }
  .karta {
    cursor: pointer;
    transition: transform calc(var(--pohyb) * 1.55) cubic-bezier(0.25, 0.75, 0.3, 1);
  }
  .tichy {
    pointer-events: none;
  }
  .telo,
  .strana {
    position: absolute;
    inset: 0;
    border-radius: inherit;
  }
  .telo {
    transition: transform var(--rychlo) var(--krivka);
  }
  .strana {
    box-shadow: 0 1px 2px rgb(30 12 4 / 0.34), 0 3px 7px rgb(30 12 4 / 0.2);
    animation: otoc calc(var(--pohyb) * 0.83) var(--krivka);
  }
  /* Zakrytá karta je v tieni, voľná svieti. */
  .strana::after {
    position: absolute;
    inset: 0;
    border-radius: inherit;
    background: oklch(30% 0.05 40 / 0.34);
    content: '';
    opacity: 0;
    pointer-events: none;
    transition: opacity calc(var(--pohyb) * 1.4);
  }
  .zakryta .strana::after {
    opacity: 1;
  }
  .vybrata .telo {
    transform: translateY(-9%) scale(1.05);
  }
  .vybrata .strana {
    box-shadow: 0 0 0 3px #ffe27a, 0 10px 18px rgb(30 12 4 / 0.45);
  }
  .karta.rada::after {
    position: absolute;
    inset: -2px;
    border-radius: calc(var(--kw) * 0.12);
    box-shadow: 0 0 0 3px #ffe27a, 0 0 16px 2px #ffcf4d;
    content: '';
    animation: ziar calc(var(--pohyb) * 2.6) ease-in-out infinite alternate;
  }
  .karta:focus-visible,
  .miesto:focus-visible {
    outline: 3px solid #ffe27a;
    outline-offset: 2px;
  }
  @media (hover: hover) {
    .karta:not(.zakryta, .vybrata):hover .telo {
      transform: translateY(-4%);
    }
  }
  /* Telefón naležato: stôl na celú výšku, ostatné vedľa neho. */
  @media (max-height: 480px) and (min-width: 600px) {
    .stol {
      display: grid;
      grid-template: 'stol udaje' auto 'stol nastroje' 1fr / minmax(0, 1fr) 112px;
    }
    .sukno {
      grid-area: stol;
    }
    .udaje {
      grid-area: udaje;
      flex-direction: column;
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
  @keyframes ziar {
    to {
      opacity: 0.35;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .karta.rada::after,
    .strana {
      animation-name: none;
    }
  }
</style>
