<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Reversi: obkľúčené kamene sa preklopia vlnou. Hrá sa proti počítaču alebo vo dvojici. -->
<script lang="ts">
  import { onDestroy, tick, untrack } from 'svelte'
  import Bublina from '../doska/Bublina.svelte'
  import Hrac from '../doska/Hrac.svelte'
  import Stolik from '../doska/Stolik.svelte'
  import { superNaTahu } from '../doska/super.svelte'
  import { premysli } from '../hladanie'
  import { vybuch } from '../iskry'
  import { nahodaZo, novyZarodok } from '../nahoda'
  import Nastroj from '../Nastroj.svelte'
  import { pockaj } from '../pohyb'
  import type { Stol } from '../rozhranie'
  import { htxt } from '../texty.svelte'
  import { zahraj, zahrajSilno } from '../zvuky.svelte'
  import { CAS, type Farba, ina, najdiTah, novaPartia, otocene, type PartiaR, pocet, prehraj, tahaj, type Uroven } from './logika'
  import Plocha from './Plocha.svelte'

  interface Stav {
    readonly tahy: readonly number[]
  }
  let { stol }: { stol: Stol<Stav> } = $props()

  const t = $derived(htxt().reversi)
  const s = $derived(htxt().stol)
  const { hraci, ulozene, obtaznost, volby } = untrack(() => stol)
  const uroven = obtaznost as Uroven
  const sam = hraci.length === 1
  const ja: Farba = sam && volby['farba'] === 'biela' ? 2 : 1
  const r = nahodaZo(novyZarodok())

  let partia = $state.raw<PartiaR>((Array.isArray(ulozene?.tahy) ? prehraj(ulozene.tahy) : undefined) ?? novaPartia())
  let posledny = $state<number>()
  let rada = $state<number>()
  let otaca = $state(false)
  let sprava = $state<string>()
  let casSpravy: ReturnType<typeof setTimeout> | undefined
  let plocha: Plocha
  let stolik: HTMLElement
  let zije = true
  onDestroy(() => {
    zije = false
    clearTimeout(casSpravy)
  })

  const mojTah = $derived(!partia.koniec && !otaca && stol.bezi && (!sam || partia.naTahu === ja))
  const cierne = $derived(pocet(partia.doska, 1))
  const biele = $derived(pocet(partia.doska, 2))

  async function urob(p: number) {
    const nova = tahaj(partia, p)
    if (!nova) return zahraj('zle')
    const kto = partia.naTahu
    const o = otocene(partia.doska, p, kto)
    otaca = true
    rada = undefined
    posledny = p
    partia = nova
    sprava = undefined
    stol.uloz({ tahy: nova.tahy })
    await tick()
    const vlna = plocha.otoc(p, o, (i) => zije && zahraj('bod', Math.min(5, i)))
    await pockaj(170)
    if (zije) zahrajSilno('kamen', 8, kto - 1)
    await vlna
    if (!zije) return
    if (o.length >= 7) {
      const b = stolik.querySelector(`[data-pole="${p}"]`)?.getBoundingClientRect()
      if (b) vybuch(b.left + b.width / 2, b.top + b.height / 2, { pocet: 20, sila: 210 })
      zahraj('hviezda')
    }
    otaca = false
    if (nova.koniec) return skonci()
    if (nova.caka) {
      sprava = t.caka(hracFarby(ina(nova.naTahu)).meno)
      clearTimeout(casSpravy)
      casSpravy = setTimeout(() => (sprava = undefined), 2600)
    }
  }
  function skonci() {
    const text = t.vysledok(cierne, biele)
    if (cierne === biele) return stol.koniec({ vyhra: false, nadpis: s.remiza, text }, 900)
    const vitaz: Farba = cierne > biele ? 1 : 2
    stol.koniec({ vyhra: !sam || vitaz === ja, ...(sam ? {} : { nadpis: s.vyhral(hracFarby(vitaz).meno) }), text }, 900)
  }

  const pc = superNaTahu<number>({
    naTahu: () => sam && !partia.koniec && !otaca && partia.naTahu !== ja && stol.bezi,
    hladaj: () => najdiTah(partia, uroven, r),
    limit: CAS[uroven],
    urob: (p) => void urob(p),
  })

  /** Kto bol na ťahu po prvých `n` ťahoch. */
  const naTahuPo = (n: number) => prehraj(partia.tahy.slice(0, n))!.naTahu
  const daSaVratit = $derived(!otaca && !partia.koniec && partia.tahy.some((_, i) => !sam || naTahuPo(i) === ja))
  function vrat() {
    let n = partia.tahy.length - 1
    while (sam && n > 0 && naTahuPo(n) !== ja) n--
    partia = prehraj(partia.tahy.slice(0, n))!
    posledny = undefined
    rada = undefined
    zahraj('spat')
    stol.uloz({ tahy: partia.tahy })
  }
  let hlada = $state(false)
  async function porad() {
    if (!mojTah || hlada) return
    hlada = true
    const pre = partia
    const p = await premysli(najdiTah(pre, 'tazka', nahodaZo(1)), 600, () => !zije || partia !== pre)
    hlada = false
    if (p === undefined) return
    rada = p
    zahraj('pomoc')
  }

  const hracFarby = (f: Farba) => (sam ? (f === ja ? hraci[0]! : { meno: htxt().sach.pocitac, farba: 6 }) : hraci[f - 1]!)
  const dolnyJe: Farba = sam ? ja : 1
  const opis = (p: number) => `${'ABCDEFGH'[p & 7]}${(p >> 3) + 1}, ${[t.prazdne, t.cierny, t.biely][partia.doska[p]!]}${mojTah && partia.mozne.includes(p) ? `, ${htxt().sach.mozno}` : ''}`
</script>

{#snippet pas(f: Farba)}
  {@const h = hracFarby(f)}
  {@const n = f === 1 ? cierne : biele}
  <Hrac hrac={h} pocitac={sam && f !== ja} naTahu={!partia.koniec && partia.naTahu === f} premysla={pc.premysla && f !== ja} popis={s.naTahu(h.meno)}>
    <span class="ma">{#key n}<b class="cisla">{n}</b>{/key}<span class="kamienok" class:biely={f === 2} role="img" aria-label={f === 1 ? t.cierny : t.biely}></span></span>
  </Hrac>
{/snippet}

<div class="hra" bind:this={stolik}>
  <Stolik>
    {#snippet hore()}{@render pas(ina(dolnyJe))}{/snippet}
    {#snippet doska()}
      <div class="obal">
        <Plocha bind:this={plocha} doska={partia.doska} mozne={partia.mozne} farba={partia.naTahu} {posledny} {rada} tukni={(p) => void urob(p)} popis={opis} nazov={t.doska} nedotykat={!mojTah} />
        {#if sprava}<Bublina text={sprava} />{/if}
      </div>
    {/snippet}
    {#snippet dole()}{@render pas(dolnyJe)}{/snippet}
    {#snippet nastroje()}
      <Nastroj ikona="spat" text={s.vratit} klik={vrat} vypnute={!daSaVratit} />
      <Nastroj ikona="pomoc" text={s.pomoc} klik={porad} vypnute={!mojTah || hlada} />
    {/snippet}
  </Stolik>
</div>

<style>
  .hra {
    isolation: isolate;
    display: flex;
    flex: 1;
    min-height: 0;
  }
  .obal {
    position: relative;
  }
  .ma {
    display: flex;
    align-items: center;
    gap: 9px;
  }
  b {
    font-size: var(--p-4);
    font-weight: 720;
    animation: poskoc calc(var(--pohyb) * 1.2) var(--krivka);
  }
  .kamienok {
    width: 24px;
    height: 24px;
    border-radius: 50%;
    background: radial-gradient(circle at 34% 28%, #97a1ab, #2f3741 40%, #0e1013);
    box-shadow: 0 2px 0 #b9ad8c, 0 3px 4px rgb(0 0 0 / 0.45);
  }
  .biely {
    background: radial-gradient(circle at 34% 28%, #fff 20%, #f2ecdb 62%, #c5b994);
    box-shadow: 0 2px 0 #20262d, 0 3px 4px rgb(0 0 0 / 0.45);
  }
  @keyframes poskoc {
    40% {
      transform: scale(1.3);
    }
  }
  @media (prefers-reduced-motion: reduce) {
    b {
      animation-name: none;
    }
  }
</style>
