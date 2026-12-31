<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Šach: proti počítaču alebo dvaja pri jednom zariadení. Ukladá sa len zoznam ťahov, z neho sa všetko dopočíta. -->
<script lang="ts">
  import { onDestroy, untrack } from 'svelte'
  import Doska, { type Znacka } from '../doska/Doska.svelte'
  import { premysli } from '../doska/hladanie'
  import Hrac from '../doska/Hrac.svelte'
  import Stolik from '../doska/Stolik.svelte'
  import { vybuch } from '../iskry'
  import { novyZarodok, nahodaZo } from '../nahoda'
  import Nastroj from '../Nastroj.svelte'
  import { obrazokHry, pripravObrazky } from '../obrazky'
  import { animuj, malyPohyb, pockaj } from '../pohyb'
  import type { Stol } from '../rozhranie'
  import { htxt } from '../texty.svelte'
  import { zahraj, zahrajSilno } from '../zvuky.svelte'
  import Figura from './Figura.svelte'
  import { type Figurka, menoPola, naPole, type Partia, poleKrala, prehraj } from './partia'
  import { CAS, najdiTah, type Uroven } from './pocitac'
  import { CENA, DAMA, type Farba, JAZDEC, KRAL, kam, odkial, premena, STRELEC, type Tah, VEZA } from './pravidla'

  interface Stav {
    readonly tahy: readonly Tah[]
    readonly otocena?: boolean
  }
  let { stol }: { stol: Stol<Stav> } = $props()

  const t = $derived(htxt().sach)
  const s = $derived(htxt().stol)

  const { hraci, ulozene, obtaznost, volby } = untrack(() => stol)
  const sam = hraci.length === 1
  /** Farba človeka, keď hrá proti počítaču. */
  const ja: Farba = sam && volby['farba'] === 'cierna' ? -1 : 1
  const r = nahodaZo(novyZarodok())

  let partia = $state.raw<Partia>((ulozene && Array.isArray(ulozene.tahy) ? prehraj(ulozene.tahy) : undefined) ?? prehraj([])!)
  let otocena = $state(ulozene?.otocena ?? ja === -1)
  let vybrane = $state<number>()
  let rada = $state.raw<Tah>()
  let premenaTahu = $state.raw<readonly Tah[]>()
  let premysla = $state(false)
  let posledna = $state<number>()
  let padol = $state(false)
  let stolik: HTMLElement
  let zije = true
  let kolo = 0
  onDestroy(() => {
    zije = false
    kolo++
  })

  const FIGURY = [1, 2, 3, 4, 5, 6].flatMap((f) => [f, -f])
  const MENA = ['', 'pesiak', 'jazdec', 'strelec', 'veza', 'dama', 'kral'] as const
  void pripravObrazky(FIGURY.map((f) => obrazokHry(`${MENA[Math.abs(f)]}-${f > 0 ? 'biela' : 'cierna'}`) ?? ''))

  const mojTah = $derived(!partia.koniec && (!sam || partia.naTahu === ja))
  const zVybraneho = $derived(vybrane === undefined ? [] : partia.mozne.filter((m) => naPole(odkial(m)) === vybrane))
  const znacky = $derived.by(() => {
    const z: Record<number, Znacka[]> = {}
    const daj = (p: number, co: Znacka) => (z[p] ??= []).push(co)
    const posl = partia.tahy.at(-1)
    if (posl !== undefined) {
      daj(naPole(odkial(posl)), 'odkial')
      daj(naPole(kam(posl)), 'kam')
    }
    if (partia.vSachu) daj(poleKrala(partia), 'sach')
    if (vybrane !== undefined) daj(vybrane, 'vybrane')
    for (const p of new Set(zVybraneho.map((m) => naPole(kam(m))))) daj(p, partia.figurky.some((f) => f.pole === p && !f.zobrata) || (naPole(kam(zVybraneho.find((m) => naPole(kam(m)) === p)!)) === p && zVybraneho.some((m) => naPole(kam(m)) === p && m >> 17 === 1)) ? 'branie' : 'ciel')
    if (rada !== undefined) for (const p of [odkial(rada), kam(rada)]) daj(naPole(p), 'rada')
    return z
  })
  const figury = $derived(partia.figurky.map((f) => ({ ...f, prec: f.zobrata === true })))
  const naPoli = (p: number): Figurka | undefined => partia.figurky.find((f) => f.pole === p && !f.zobrata)
  const menoFigury = (f: number) => `${f > 0 ? t.biela : t.cierna} ${t.figury[MENA[Math.abs(f)] as 'kral']}`

  /** Zobraté figúrky od najcennejšej a o koľko pešiakov je kto vpredu. */
  const zobral = (kto: Farba) => partia.zobrate.filter((f) => Math.sign(f) === -kto).sort((a, b) => CENA[Math.abs(b)]! - CENA[Math.abs(a)]!)
  const BODY = [0, 1, 3, 3, 5, 9, 0]
  const naskok = $derived(partia.figurky.reduce((n, f) => n + (f.zobrata ? 0 : Math.sign(f.f) * BODY[Math.abs(f.f)]!), 0))

  function uloz() {
    stol.uloz({ tahy: partia.tahy, otocena })
  }

  function urob(m: Tah) {
    const [z, na] = [naPole(odkial(m)), naPole(kam(m))]
    const ide = naPoli(z)!
    const pred = partia.zobrate.length
    const nova = prehraj([...partia.tahy, m])
    if (!nova) return
    kolo++
    partia = nova
    posledna = ide.id
    vybrane = undefined
    rada = undefined
    uloz()
    const padla = partia.zobrate.length > pred
    setTimeout(() => {
      if (!zije) return
      if (padla) {
        zahrajSilno('poloz', 14)
        iskry(na, partia.zobrate.at(-1)! > 0 ? ['#f6d79a', '#e0b063'] : ['#b56b3f', '#7a3f22'])
      } else zahraj('poloz')
      if (partia.vSachu && !partia.koniec) zahrajSilno('zle', [20, 40, 20])
      if (premena(m)) {
        zahraj('hviezda')
        iskry(na)
      }
    }, malyPohyb() ? 0 : 230)
    if (partia.koniec) void skonci()
  }
  function iskry(pole: number, farby?: readonly string[]) {
    const o = stolik.querySelector(`[data-pole="${pole}"]`)?.getBoundingClientRect()
    if (o) vybuch(o.left + o.width / 2, o.top + o.height / 2, { pocet: 12, sila: 120, ...(farby ? { farby, tvar: 'bublina' as const, velkost: 4, kruh: false } : {}) })
  }

  async function skonci() {
    const vitaz = partia.koniec === 'mat' ? (-partia.naTahu as Farba) : undefined
    await pockaj(420)
    if (!zije) return
    if (vitaz !== undefined) padol = true
    const meno = vitaz === undefined ? '' : hracFarby(vitaz).meno
    stol.koniec(
      vitaz === undefined
        ? { vyhra: false, nadpis: s.remiza, text: t.remizy[partia.koniec as 'pat'] }
        : { vyhra: !sam || vitaz === ja, nadpis: t.mat, text: sam ? (vitaz === ja ? t.vyhralSi : t.vyhralPocitac) : s.vyhral(meno) },
      1300,
    )
  }

  function skus(z: number, na: number): boolean {
    const m = partia.mozne.filter((x) => naPole(odkial(x)) === z && naPole(kam(x)) === na)
    if (m.length === 0) return false
    if (m.length > 1) premenaTahu = m
    else urob(m[0]!)
    return true
  }
  function tukni(p: number) {
    if (!mojTah || premenaTahu) return
    if (vybrane !== undefined && vybrane !== p && skus(vybrane, p)) return
    const f = naPoli(p)
    if (f && Math.sign(f.f) === partia.naTahu && vybrane !== p) {
      vybrane = p
      zahraj('vyber')
    } else vybrane = undefined
  }
  function pusti(z: number, na: number): boolean {
    if (skus(z, na)) return true
    vybrane = undefined
    zahraj('spat')
    return false
  }
  const smieTahat = (p: number) => {
    const f = naPoli(p)
    if (!mojTah || premenaTahu || !f || Math.sign(f.f) !== partia.naTahu) return false
    return true
  }

  // Na ťahu je počítač.
  $effect(() => {
    if (!sam || partia.koniec || partia.naTahu === ja || !stol.bezi) return
    const moje = ++kolo
    const { tahy } = partia
    premysla = true
    void (async () => {
      const [m] = await Promise.all([pockaj(350).then(() => premysli(najdiTah(tahy, obtaznost as Uroven, r), CAS[obtaznost as Uroven], () => moje !== kolo)), pockaj(750)])
      if (moje !== kolo) return
      premysla = false
      if (m !== undefined) urob(m)
    })()
    return () => {
      if (moje === kolo) kolo++
      premysla = false
    }
  })

  function vrat() {
    let n = partia.tahy.length - 1
    // Proti počítaču sa vracia až po vlastný ťah.
    if (sam) while (n > 0 && (n % 2 === 0 ? 1 : -1) !== ja) n--
    kolo++
    posledna = undefined
    vybrane = undefined
    rada = undefined
    partia = prehraj(partia.tahy.slice(0, Math.max(0, n)))!
    zahraj('spat')
    uloz()
  }
  const daSaVratit = $derived(!partia.koniec && partia.tahy.length > (sam && ja === -1 ? 1 : 0))

  let hlada = $state(false)
  async function porad() {
    if (!mojTah || hlada) return
    hlada = true
    const { tahy } = partia
    const m = await premysli(najdiTah(tahy, 'tazka', nahodaZo(tahy.length)), 700, () => !zije || partia.tahy !== tahy)
    hlada = false
    if (m === undefined) return
    rada = m
    vybrane = undefined
    zahraj('pomoc')
  }
  function otoc() {
    otocena = !otocena
    posledna = undefined
    zahraj('otoc')
    if (partia.tahy.length > 0) uloz()
  }

  const hracFarby = (f: Farba) => (sam ? (f === ja ? hraci[0]! : { meno: t.pocitac, farba: 6 }) : f === 1 ? hraci[0]! : hraci[1]!)
  const hornyJe = $derived<Farba>(otocena ? 1 : -1)
  $effect(() => {
    if (padol) void animuj(stolik.querySelector('.padol'), [{ transform: 'none' }, { transform: 'rotate(98deg) translate(6%, 4%)' }, { transform: 'rotate(84deg) translate(4%, 8%)' }], { duration: 620, easing: 'ease-in', fill: 'forwards' })
  })
</script>

{#snippet pas(f: Farba)}
  {@const h = hracFarby(f)}
  {@const n = naskok * f}
  <Hrac hrac={h} pocitac={sam && f !== ja} naTahu={!partia.koniec && partia.naTahu === f} premysla={premysla && f !== ja} popis={s.naTahu(h.meno)}>
    <span class="zobrate" role="img" aria-label={t.zobrate(zobral(f).length)}>
      {#each zobral(f) as x, i (i)}<span class:nova={x !== zobral(f)[i - 1]}><Figura f={x} /></span>{/each}
    </span>
    {#if n > 0}<b class="cisla">+{n}</b>{/if}
  </Hrac>
{/snippet}

<div class="hra" bind:this={stolik}>
  <Stolik>
    {#snippet hore()}{@render pas(hornyJe)}{/snippet}
    {#snippet doska()}
      <div class="obal">
        <Doska
          {figury} {znacky} {tukni} {smieTahat} {pusti} chyt={(p) => (vybrane = p)} {otocena} {posledna} nedotykat={!mojTah} nazov={t.doska}
          popis={(p) => `${menoPola(p)}${naPoli(p) ? `, ${menoFigury(naPoli(p)!.f)}` : ''}${znacky[p]?.some((z) => z === 'ciel' || z === 'branie') ? `, ${t.mozno}` : ''}`}
        >
          {#snippet figura(f: Figurka)}<span class="drevena" class:padol={padol && f.f === KRAL * partia.naTahu}><Figura f={f.f} /></span>{/snippet}
        </Doska>
        {#if premenaTahu}
          {@const moznosti = premenaTahu}
          <div class="premena" role="dialog" aria-label={t.premena}>
            <div class="karta">
              <p>{t.premena}</p>
              <div class="vyber">
                {#each [DAMA, VEZA, STRELEC, JAZDEC] as c, i (c)}
                  <!-- svelte-ignore a11y_autofocus -->
                  <button
                    type="button" autofocus={i === 0} aria-label={t.figury[MENA[c] as 'kral']}
                    onclick={() => {
                      const m = moznosti.find((x) => premena(x) === c)!
                      premenaTahu = undefined
                      urob(m)
                    }}><Figura f={c * partia.naTahu} /></button>
                {/each}
              </div>
            </div>
          </div>
        {/if}
      </div>
    {/snippet}
    {#snippet dole()}{@render pas(-hornyJe as Farba)}{/snippet}
    {#snippet nastroje()}
      <Nastroj ikona="spat" text={s.vratit} klik={vrat} vypnute={!daSaVratit} />
      <Nastroj ikona="pomoc" text={s.pomoc} klik={porad} vypnute={!mojTah || hlada} />
      <Nastroj ikona="znova" text={t.otocit} klik={otoc} />
    {/snippet}
  </Stolik>
</div>

<style>
  .hra {
    display: flex;
    flex: 1;
    min-height: 0;
  }
  .obal {
    position: relative;
  }
  /* Obrázky majú okolo figúrky prázdno, preto sú o niečo väčšie ako políčko a nohou stoja v jeho dolnej tretine. */
  .drevena {
    position: absolute;
    inset: -20% -10% 6%;
    transform-origin: 50% 88%;
  }
  .zobrate {
    display: flex;
  }
  .zobrate > span {
    position: relative;
    width: 24px;
    height: 24px;
    margin-left: -15px;
  }
  .zobrate > .nova {
    margin-left: -7px;
  }
  b {
    margin-left: 6px;
    font-size: var(--p-2);
    font-weight: 700;
  }
  .premena {
    position: absolute;
    inset: 0;
    z-index: 5;
    display: grid;
    place-items: center;
    border-radius: 2.2%;
    background: rgb(20 10 4 / 0.42);
    animation: ukaz calc(var(--pohyb) * 0.67);
  }
  .karta {
    padding: 14px 16px 16px;
    border-radius: 24px;
    background: var(--povrch), var(--papier);
    box-shadow: var(--hrana), var(--tien-3);
    text-align: center;
    animation: vyskoc calc(var(--pohyb) * 1.1) cubic-bezier(0.2, 1.5, 0.4, 1);
  }
  .karta p {
    margin-bottom: 10px;
    font-weight: 640;
  }
  .vyber {
    display: flex;
    gap: 8px;
  }
  .vyber button {
    position: relative;
    width: clamp(56px, 17vw, 78px);
    aspect-ratio: 1;
    border: 0;
    border-radius: 16px;
    background: linear-gradient(#a9c0a4, #86a283);
    box-shadow: var(--hrana), var(--tien-2);
  }
  .vyber button:active {
    box-shadow: var(--vtlacene);
  }
  @keyframes ukaz {
    from {
      opacity: 0;
    }
  }
  @keyframes vyskoc {
    from {
      opacity: 0;
      transform: scale(0.8);
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .premena,
    .karta {
      animation-name: none;
    }
  }
</style>
