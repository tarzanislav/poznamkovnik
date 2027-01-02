<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Potrubie: dieliky rúr sa otáčajú, kým voda zo studne neobíde celú záhradu. Generátor a úvaha sú v logika.ts. -->
<script lang="ts">
  import { onMount } from 'svelte'
  import { vybuchZ } from '../iskry'
  import { nahodaZo, novyZarodok } from '../nahoda'
  import Nastroj from '../Nastroj.svelte'
  import { obrazokHry, pripravObrazky } from '../obrazky'
  import type { Stol } from '../rozhranie'
  import { htxt } from '../texty.svelte'
  import Udaj from '../Udaj.svelte'
  import { casom } from '../zaznam'
  import { zahraj, zahrajSilno } from '../zvuky.svelte'
  import { KVETY, PUK, STUDNA } from './kresby'
  import { hotovo, kamPomoct, nadvazuje, novePotrubie, otoc, otocDielik, platny, pomoz, ramien, type StavPotrubia, type VelkostPotrubia, VELKOSTI, zaplav } from './logika'

  let { stol }: { stol: Stol<StavPotrubia> } = $props()

  const t = $derived(htxt().potrubie)
  const s = $derived(htxt().stol)
  void pripravObrazky([PUK, STUDNA, ...KVETY])
  const pozadie = obrazokHry('dvor')

  /** Dielik sa kreslí v základnom otočení a potom sa otáča: koniec hore, rovný zhora dole, roh hore a vpravo, tri bez ľavého. */
  const ZAKLADY = [1, 5, 3, 7, 15] as const
  const zaklad = (d: number): number => ZAKLADY.find((z) => [0, 1, 2, 3].some((k) => otoc(z, k) === d))!
  const otocenie = (d: number): number => [0, 1, 2, 3].find((k) => otoc(zaklad(d), k) === d)!

  let stav = $state.raw<StavPotrubia>()
  /** Koľkokrát je ktorý dielik otočený na obrazovke; nezaokrúhľuje sa, aby sa nikdy nepretočil naspäť cez celý kruh. */
  let uhly = $state.raw<readonly number[]>([])
  /** Čo sa otočilo: políčko a smer. */
  let predtym = $state.raw<readonly (readonly [number, 1 | -1])[]>([])
  let vyhrate = $state(false)
  let vybrane = $state(0)
  /** Od akej hĺbky voda práve tečie ďalej; políčka za ňou sa plnia postupne. */
  let odHlbky = $state(0)
  let plocha = $state<HTMLElement>()
  let zahrada = $state<HTMLElement>()
  let sirka = $state(0)
  let vyska = $state(0)

  onMount(() => {
    const u = stol.ulozene
    const velkost = (stol.obtaznost in VELKOSTI ? stol.obtaznost : 'mala') as VelkostPotrubia
    const { a, b } = VELKOSTI[velkost]
    const o = plocha!.getBoundingClientRect()
    const nova = platny(u) ? u : novePotrubie(velkost, Math.min(o.width / b, o.height / a) > Math.min(o.width / a, o.height / b), nahodaZo(novyZarodok()))
    uhly = nova.teraz.map(otocenie)
    vybrane = nova.zdroj
    stav = nova
    zahraj('zamiesaj')
  })

  const w = $derived(stav?.w ?? 5)
  const h = $derived(stav?.h ?? 6)
  const f = $derived(Math.max(24, Math.min(92, Math.floor(Math.min((sirka - 26) / w, (vyska - 28) / h)))))
  const voda = $derived(stav && zaplav(w, h, stav.teraz, stav.zdroj))
  const kvetov = $derived(stav ? stav.teraz.filter((d) => ramien(d) === 1).length : 0)
  const rozkvitnutych = $derived(stav && voda ? stav.teraz.filter((d, i) => ramien(d) === 1 && voda.hlbka[i]! >= 0).length : 0)
  const okraj = $derived(Math.min(118, Math.max((sirka - w * f) / 2, (vyska - h * f) / 2) - 24))
  const OZDOBY = (['ruza-4', 'krhla', 'tulipan-4', 'lampas'] as const).map(obrazokHry)
  $effect(() => {
    if (okraj >= 56 && !pozadie) void pripravObrazky(OZDOBY.filter((o) => o !== undefined))
  })
  const prvok = (i: number) => zahrada?.children[i] as HTMLElement | undefined

  function zmen(novy: StavPotrubia) {
    if (!stav || !voda) return
    const pred = voda
    stav = novy
    const po = zaplav(w, h, novy.teraz, novy.zdroj)
    const pribudli = po.hlbka.flatMap((x, j) => (x >= 0 && pred.hlbka[j]! < 0 ? [j] : []))
    odHlbky = Math.min(...pribudli.map((j) => po.hlbka[j]!), 99)
    const kvitne = pribudli.filter((j) => ramien(novy.teraz[j]!) === 1)
    if (hotovo(novy)) {
      vyhrate = true
      const pomoci = novy.pomoci
      zahrajSilno('rast', [20, 40, 20, 40, 60])
      for (const [k, j] of novy.teraz.flatMap((d, x) => (ramien(d) === 1 ? [x] : [])).entries()) setTimeout(() => vybuchZ(prvok(j), { pocet: 10, sila: f * 2.4, velkost: f * 0.05, kruh: false, farby: ['#ffe28f', '#ff9ab0', '#ffffff'] }), 200 + k * 90)
      return stol.koniec({ vyhra: true, pomoci }, 2200)
    }
    if (kvitne.length > 0) zahraj('dvojica', Math.min(4, kvitne.length))
    else if (pribudli.length > 2) zahraj('voda')
    else zahraj('vyber')
    for (const j of kvitne) setTimeout(() => vybuchZ(prvok(j), { pocet: 9, sila: f * 2, velkost: f * 0.045, kruh: false, farby: ['#ffe28f', '#bfe9ff', '#ffffff'] }), (po.hlbka[j]! - odHlbky) * 55 + 120)
    stol.uloz(novy)
  }

  function otocit(i: number, smer: 1 | -1 = 1) {
    vybrane = i
    if (!stav || !stol.bezi || vyhrate) return
    const novy = otocDielik(stav, i, smer)
    if (novy === stav) return zahraj('zle')
    uhly = uhly.with(i, uhly[i]! + smer)
    predtym = [...predtym.slice(-200), [i, smer]]
    zmen(novy)
  }
  function vrat() {
    const posledny = predtym.at(-1)
    if (!posledny || !stav || !stol.bezi || vyhrate) return
    const [i, smer] = posledny
    predtym = predtym.slice(0, -1)
    uhly = uhly.with(i, uhly[i]! - smer)
    vybrane = i
    zmen(otocDielik(stav, i, smer === 1 ? -1 : 1))
    zahraj('spat')
  }
  function pomozMi() {
    if (!stav || !stol.bezi || vyhrate) return
    const i = kamPomoct(stav)
    if (i === undefined) return
    const novy = pomoz(stav, i)
    const kolko = [1, 2, 3].find((k) => otoc(stav!.teraz[i]!, k) === novy.teraz[i])!
    uhly = uhly.with(i, uhly[i]! + kolko)
    // Dielik od Pomoci drží pevne, staršie otočenia toho istého sa už vrátiť nedajú.
    predtym = predtym.filter(([j]) => j !== i)
    vybrane = i
    zahraj('pomoc')
    zmen(novy)
  }

  function klaves(e: KeyboardEvent) {
    if (!stav || e.altKey) return
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') return e.preventDefault(), vrat()
    if (e.ctrlKey || e.metaKey || !stol.bezi) return
    const smer = ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] } as const)[e.key]
    if (!smer) return
    e.preventDefault()
    vybrane = ((Math.floor(vybrane / w) + smer[1] + h) % h) * w + (((vybrane % w) + smer[0] + w) % w)
    prvok(vybrane)?.focus({ preventScroll: true })
  }

  /** Ramená v základnom otočení a či nimi voda priteká; podľa toho prúd tečie dnu alebo von. */
  function ramena(i: number, d: number) {
    const z = zaklad(d)
    return [0, 1, 2, 3].filter((r) => z & (1 << r)).map((r) => {
      const smer = (((r + uhly[i]!) % 4) + 4) % 4
      return { r, dnu: voda?.odkial[i] === smer, kvapka: !nadvazuje(w, h, stav!.teraz, i, smer) }
    })
  }
  /** Cesta rúry v základnom otočení. */
  const CESTY: Readonly<Record<number, string>> = { 1: 'M50 52V-1', 5: 'M50 101V-1', 3: 'M50-1V22Q50 50 78 50H101', 7: 'M50-1V101M50 50H101', 15: 'M50-1V101M-1 50H101' }
  const PRUDY = ['M50 50V0', 'M50 50H100', 'M50 50V100', 'M50 50H0'] as const
  const KAM = [[50, 5], [95, 50], [50, 95], [5, 50]] as const

  const popis = (i: number): string => {
    const d = stav!.teraz[i]!
    const smery = [t.hore, t.vpravo, t.dole, t.vlavo].filter((_, k) => d & (1 << k)).join(', ')
    return [t.policko(Math.floor(i / w) + 1, (i % w) + 1), i === stav!.zdroj ? t.studna : ramien(d) === 1 ? t.kvet : t.rura, smery, voda!.hlbka[i]! >= 0 ? t.mokre : t.suche, stav!.pevne.includes(i) ? t.pevne : ''].filter(Boolean).join(', ')
  }
</script>

<svelte:window onkeydown={klaves} />

<div class="potrubie">
  <div class="udaje">
    <Udaj popis={s.cas} ikona="hodiny" hodnota={casom(stol.sekund)} />
    <Udaj popis={t.kvety} hodnota="{rozkvitnutych} / {kvetov}" skok />
    {#if stav && stav.pomoci > 0}<Udaj popis={s.pomoc} ikona="pomoc" hodnota={stav.pomoci} />{/if}
  </div>

  <div class="plocha" class:obraz={pozadie} style:--obraz={pozadie ? `url("${pozadie}")` : undefined} bind:this={plocha} bind:clientWidth={sirka} bind:clientHeight={vyska}>
    {#if okraj >= 56 && !pozadie}
      {#each OZDOBY as o, i (i)}{#if o}<img class="ozdoba o{i}" src={o} alt="" draggable="false" style:width="{okraj}px" />{/if}{/each}
    {/if}
    <div class="mriezka" class:vyhrate class:stoji={!stol.bezi && !vyhrate} bind:this={zahrada} role="group" aria-label={t.zahrada} style:--f="{f}px" style:grid-template-columns="repeat({w}, var(--f))">
      {#if stav && voda}
        {#each stav.teraz as d, i (i)}
          {@const mokre = voda.hlbka[i]! >= 0}
          {@const cesta = CESTY[zaklad(d)]}
          <button
            type="button"
            class="policko"
            class:mokre
            class:tmave={((i % w) + Math.floor(i / w)) % 2 === 1}
            class:pevne={stav.pevne.includes(i)}
            style:--d={mokre ? Math.min(16, Math.max(0, voda.hlbka[i]! - odHlbky)) : 0}
            tabindex={vybrane === i ? 0 : -1}
            aria-label={popis(i)}
            onclick={(e) => otocit(i, e.shiftKey ? -1 : 1)}
            oncontextmenu={(e) => (e.preventDefault(), e.button === 2 && otocit(i, -1))}
          >
            <span class="pazit"></span>
            <svg class="rura" viewBox="0 0 100 100" style:rotate="{(uhly[i] ?? 0) * 90}deg" aria-hidden="true">
              <path class="obrys" d={cesta} />
              <path class="telo" d={cesta} />
              <path class="lesk" d={cesta} />
              <path class="vnutro" d={cesta} />
              <path class="voda" d={cesta} />
              {#each ramena(i, d) as x (x.r)}
                <path class="spoj" d="M36 7H64" transform="rotate({x.r * 90} 50 50)" />
                {#if mokre}<path class="prud" class:dnu={x.dnu} d={PRUDY[x.r]} />{/if}
                {#if mokre && x.kvapka}<circle class="kvapka" cx={KAM[x.r]![0]} cy={KAM[x.r]![1]} r="9" />{/if}
              {/each}
            </svg>
            {#if i === stav.zdroj}<img class="vec studna" src={STUDNA} alt="" draggable="false" />
            {:else if ramien(d) === 1}
              <img class="vec puk" src={PUK} alt="" draggable="false" />
              <img class="vec kvet" src={KVETY[(i * 7 + Math.floor(i / w)) % KVETY.length]} alt="" draggable="false" />
            {/if}
          </button>
        {/each}
      {/if}
    </div>
  </div>
  <p class="len-citacka" role="status">{stav ? t.stav(rozkvitnutych, kvetov) : ''}</p>

  <div class="nastroje">
    <Nastroj ikona="spat" text={s.vratit} klik={vrat} vypnute={predtym.length === 0} />
    <Nastroj ikona="pomoc" text={s.pomoc} klik={pomozMi} />
  </div>
</div>

<style>
  .potrubie {
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: 8px;
    min-height: 0;
  }
  .udaje,
  .nastroje {
    display: flex;
    flex: none;
    flex-wrap: wrap;
    justify-content: center;
    gap: 8px;
  }
  /* Dvor z dlaždíc, v ňom kamenný múrik okolo záhrady. */
  .plocha {
    --d1: oklch(86% calc(0.035 * var(--cs)) 78);
    --d2: oklch(82% calc(0.04 * var(--cs)) 72);
    --spara: oklch(70% calc(0.035 * var(--cs)) 70 / 0.6);
    /* Suchá zem a po poliatí zelená tráva. */
    --s1: oklch(84% calc(0.07 * var(--cs)) 92);
    --s2: oklch(81% calc(0.072 * var(--cs)) 90);
    --z1: oklch(77% calc(0.15 * var(--cs)) 134);
    --z2: oklch(73% calc(0.15 * var(--cs)) 137);
    --rura: oklch(80% calc(0.022 * var(--cs)) 250);
    --rura-o: oklch(42% calc(0.035 * var(--cs)) 255);
    --rura-v: oklch(61% calc(0.03 * var(--cs)) 255);
    --voda: oklch(67% calc(0.15 * var(--cs)) 236);
    --svetlo: 0.4;
    position: relative;
    display: grid;
    flex: 1;
    place-items: center;
    min-height: 0;
    overflow: hidden;
    border-radius: 22px;
    background:
      radial-gradient(90% 60% at 20% 0%, oklch(100% 0 0 / var(--svetlo)), transparent),
      repeating-linear-gradient(0deg, var(--spara) 0 1.5px, transparent 1.5px 44px),
      repeating-linear-gradient(90deg, var(--spara) 0 1.5px, transparent 1.5px 44px),
      repeating-linear-gradient(90deg, var(--d1) 0 44px, var(--d2) 44px 88px);
    box-shadow: inset 0 0 0 1px oklch(30% 0.04 70 / 0.16), inset 0 2px 0 oklch(100% 0 0 / calc(var(--svetlo) * 0.8));
  }
  .plocha.obraz {
    background: var(--obraz) center / cover;
  }
  :global([data-rezim='noc']) .plocha {
    --d1: oklch(32% calc(0.022 * var(--cs)) 262);
    --d2: oklch(29.5% calc(0.022 * var(--cs)) 264);
    --spara: oklch(20% calc(0.02 * var(--cs)) 262 / 0.7);
    --s1: oklch(38% calc(0.035 * var(--cs)) 88);
    --s2: oklch(36% calc(0.035 * var(--cs)) 86);
    --z1: oklch(44% calc(0.085 * var(--cs)) 145);
    --z2: oklch(41% calc(0.085 * var(--cs)) 148);
    --rura: oklch(69% calc(0.022 * var(--cs)) 250);
    --rura-o: oklch(20% calc(0.025 * var(--cs)) 258);
    --rura-v: oklch(44% calc(0.025 * var(--cs)) 256);
    --voda: oklch(68% calc(0.14 * var(--cs)) 234);
    --svetlo: 0.07;
  }
  .ozdoba {
    position: absolute;
    aspect-ratio: 1;
    object-fit: contain;
    filter: saturate(var(--cs)) drop-shadow(0 4px 4px oklch(20% 0.05 70 / 0.35));
    pointer-events: none;
  }
  :global([data-rezim='noc']) .ozdoba {
    filter: saturate(var(--cs)) brightness(0.76) drop-shadow(0 4px 4px oklch(5% 0.03 262 / 0.5));
  }
  .o0 {
    top: 8px;
    left: 10px;
  }
  .o1 {
    right: 10px;
    bottom: 8px;
  }
  .o2 {
    top: 8px;
    right: 12px;
  }
  .o3 {
    bottom: 8px;
    left: 14px;
  }
  .mriezka {
    position: relative;
    display: grid;
    border-radius: 7px;
    background: var(--s2);
    box-shadow: 0 0 0 2px oklch(42% calc(0.02 * var(--cs)) 262), 0 0 0 9px oklch(77% calc(0.012 * var(--cs)) 262), 0 0 0 10px oklch(50% calc(0.02 * var(--cs)) 262), 0 8px 18px 8px oklch(25% 0.04 70 / 0.38);
    touch-action: manipulation;
  }
  :global([data-rezim='noc']) .mriezka {
    box-shadow: 0 0 0 2px oklch(17% calc(0.02 * var(--cs)) 262), 0 0 0 9px oklch(47% calc(0.018 * var(--cs)) 262), 0 0 0 10px oklch(22% calc(0.02 * var(--cs)) 262), 0 8px 18px 8px oklch(6% 0.03 262 / 0.6);
  }
  .policko {
    --cakaj: calc(var(--d) * var(--pohyb) * 0.23);
    position: relative;
    width: var(--f);
    height: var(--f);
    padding: 0;
    overflow: hidden;
    border: 0;
    border-radius: 0;
    background: var(--s1);
    box-shadow: inset 0 0 0 0.5px oklch(35% 0.05 90 / 0.28);
    cursor: pointer;
  }
  .tmave {
    background: var(--s2);
  }
  /* Políčko po poliatí ožije: zo suchej zeme je tráva. */
  .pazit {
    position: absolute;
    inset: 0;
    background: radial-gradient(circle at 30% 20%, oklch(100% 0 0 / 0.2), transparent 60%), var(--z1);
    opacity: 0;
    transition: opacity var(--pohyb);
  }
  .tmave .pazit {
    background: radial-gradient(circle at 30% 20%, oklch(100% 0 0 / 0.16), transparent 60%), var(--z2);
  }
  .mokre .pazit {
    opacity: 1;
    transition-delay: var(--cakaj);
  }
  .rura {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    overflow: visible;
    transition: rotate var(--rychlo) cubic-bezier(0.3, 1.5, 0.5, 1);
  }
  .rura path {
    fill: none;
    stroke-linejoin: round;
  }
  .rura .obrys {
    stroke: var(--rura-o);
    stroke-width: 33;
  }
  .rura .telo {
    stroke: var(--rura);
    stroke-width: 28;
  }
  .rura .lesk {
    stroke: oklch(100% 0 0 / 0.42);
    stroke-width: 22;
  }
  .rura .vnutro {
    stroke: var(--rura-v);
    stroke-width: 15;
  }
  .rura .voda {
    stroke: var(--voda);
    stroke-width: 15;
    opacity: 0;
    transition: opacity var(--rychlo);
  }
  .mokre .rura .voda {
    opacity: 1;
    transition-delay: var(--cakaj);
  }
  .rura .spoj {
    stroke: var(--rura-o);
    stroke-width: 6;
    stroke-linecap: round;
  }
  /* Odlesky plávajú po prúde. Kreslia sa po krokoch, aby lacný telefón nesekal. */
  .rura .prud {
    stroke: oklch(97% 0.03 220);
    stroke-dasharray: 8 17;
    stroke-linecap: round;
    stroke-width: 3.6;
    opacity: 0.8;
    animation: tecie calc(var(--pohyb) * 6) steps(13) infinite;
  }
  .rura .prud.dnu {
    animation-direction: reverse;
  }
  .stoji .rura .prud {
    animation-play-state: paused;
  }
  @keyframes tecie {
    from {
      stroke-dashoffset: 25;
    }
    to {
      stroke-dashoffset: 0;
    }
  }
  .kvapka {
    fill: var(--voda);
    stroke: oklch(98% 0.02 220);
    stroke-width: 2.5;
  }
  .vec {
    position: absolute;
    inset: 12% 14% 16%;
    width: 72%;
    height: 72%;
    filter: saturate(var(--cs)) drop-shadow(0 2px 2px oklch(20% 0.05 90 / 0.4));
    pointer-events: none;
  }
  .studna {
    inset: 12%;
    width: 76%;
    height: 76%;
  }
  .puk {
    transition: opacity var(--rychlo);
  }
  .kvet {
    opacity: 0;
    transform: scale(0.45);
    transform-origin: 50% 88%;
    transition: opacity var(--rychlo), transform var(--pohyb) cubic-bezier(0.2, 1.7, 0.4, 1);
  }
  .mokre .puk {
    opacity: 0;
    transition-delay: var(--cakaj);
  }
  .mokre .kvet {
    opacity: 1;
    transform: none;
    transition-delay: var(--cakaj);
  }
  .vyhrate .kvet {
    animation: kyv calc(var(--pohyb) * 3) ease-in-out 3 alternate;
  }
  @keyframes kyv {
    from {
      rotate: -5deg;
    }
    to {
      rotate: 6deg;
    }
  }
  /* Dielik od Pomoci drží pevne. */
  .mriezka:not(.vyhrate) .pevne::after {
    position: absolute;
    inset: 2px;
    border: 2.5px solid oklch(80% calc(0.165 * var(--cs)) 84);
    border-radius: 14%;
    content: '';
  }
  @media (hover: hover) {
    .policko:hover {
      filter: brightness(1.06);
    }
  }
  .policko:focus-visible {
    z-index: 3;
    outline: 3px solid var(--pero);
    outline-offset: -1px;
    box-shadow: 0 0 0 5px oklch(99% 0 0 / 0.9);
  }
  @media (min-width: 900px), (max-height: 560px) and (min-width: 560px) {
    .potrubie {
      display: grid;
      grid-template: auto minmax(0, 1fr) / minmax(0, 1fr) clamp(140px, 17%, 190px);
      gap: 14px 18px;
    }
    .plocha {
      grid-row: 1 / 3;
    }
    .udaje,
    .nastroje {
      flex-direction: column;
      flex-wrap: nowrap;
      align-items: center;
      grid-column: 2;
      justify-content: start;
    }
    .nastroje > :global(*) {
      flex: 0 0 auto;
      width: 132px;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .rura .prud {
      display: none;
    }
  }
</style>
