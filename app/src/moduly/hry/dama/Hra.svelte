<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Dáma na drevenej doske. Pri viacnásobnom braní sa skáče po jednom políčku; kto musí brať, tomu sa kamene ukážu. -->
<script lang="ts">
  import { onDestroy, untrack } from 'svelte'
  import Doska, { type Znacka } from '../doska/Doska.svelte'
  import Hrac from '../doska/Hrac.svelte'
  import Stolik from '../doska/Stolik.svelte'
  import { superNaTahu } from '../doska/super.svelte'
  import { premysli } from '../hladanie'
  import { vybuch } from '../iskry'
  import { nahodaZo, novyZarodok } from '../nahoda'
  import Nastroj from '../Nastroj.svelte'
  import { malyPohyb, pockaj } from '../pohyb'
  import type { Stol } from '../rozhranie'
  import { htxt } from '../texty.svelte'
  import { zahraj, zahrajSilno } from '../zvuky.svelte'
  import Kamen from '../doska/Kamen.svelte'
  import { CAS, type Farba, type Kamen as K, najdiTah, type Partia, prehraj, type Tah, type Uroven } from './logika'

  interface Stav {
    readonly tahy: readonly (readonly number[])[]
  }
  let { stol }: { stol: Stol<Stav> } = $props()

  const t = $derived(htxt().dama)
  const ts = $derived(htxt().sach)
  const s = $derived(htxt().stol)
  const { hraci, ulozene, obtaznost, volby } = untrack(() => stol)
  const uroven = obtaznost as Uroven
  const sam = hraci.length === 1
  const ja: Farba = sam && volby['farba'] === 'tmava' ? -1 : 1
  const r = nahodaZo(novyZarodok())

  let partia = $state.raw<Partia>((ulozene && Array.isArray(ulozene.tahy) ? prehraj(ulozene.tahy) : undefined) ?? prehraj([])!)
  let otocena = $state(ja === -1)
  /** Doteraz preskákaná cesta; prvé je políčko kameňa. */
  let cesta = $state.raw<readonly number[]>([])
  /** Ťah, ktorý sa práve prehráva po skokoch. */
  let skace = $state.raw<{ readonly id: number; readonly pole: number; readonly prec: ReadonlySet<number> }>()
  let posledna = $state<number>()
  let rada = $state.raw<Tah>()
  let stolik: HTMLElement
  let zije = true
  onDestroy(() => (zije = false))

  const mojTah = $derived(!partia.koniec && !skace && (!sam || partia.naTahu === ja))
  const hru = $derived(cesta.length > 0 ? partia.mozne.filter((m) => cesta.every((p, i) => m.cesta[i] === p)) : [])
  const musi = $derived(mojTah && (partia.mozne[0]?.brania.length ?? 0) > 0)

  /** Kamene tak, ako ich práve vidno: uprostred skákania stojí kameň na medzipolíčku. */
  const kamene = $derived.by(() => {
    if (skace) return partia.kamene.map((k) => (k.id === skace!.id ? { ...k, pole: skace!.pole } : skace!.prec.has(k.pole) && !k.prec ? { ...k, prec: true as const } : k))
    if (cesta.length > 1) {
      const zobrate = hru[0]!.brania.slice(0, cesta.length - 1)
      return partia.kamene.map((k) => (k.prec ? k : k.pole === cesta[0] ? { ...k, pole: cesta.at(-1)! } : zobrate.includes(k.pole) ? { ...k, prec: true as const } : k))
    }
    return partia.kamene
  })
  const naPoli = (p: number) => kamene.find((k) => k.pole === p && !k.prec)

  const znacky = $derived.by(() => {
    const z: Record<number, Znacka[]> = {}
    const daj = (p: number, co: Znacka) => (z[p] ??= []).push(co)
    const posl = partia.tahy.at(-1)
    if (posl && !skace && cesta.length === 0) {
      daj(posl[0]!, 'odkial')
      daj(posl.at(-1)!, 'kam')
    }
    if (cesta.length > 0) {
      daj(cesta.at(-1)!, 'vybrane')
      for (const p of new Set(hru.map((m) => m.cesta[cesta.length]!))) daj(p, 'ciel')
      for (const p of new Set(hru.flatMap((m) => m.brania.slice(cesta.length - 1, cesta.length)))) daj(p, 'branie')
    } else if (musi) for (const p of new Set(partia.mozne.map((m) => m.cesta[0]!))) daj(p, 'musi')
    if (rada) for (const p of rada.cesta) daj(p, 'rada')
    return z
  })

  function iskry(pole: number, farby?: readonly string[]) {
    const o = stolik.querySelector(`[data-pole="${pole}"]`)?.getBoundingClientRect()
    if (o) vybuch(o.left + o.width / 2, o.top + o.height / 2, { pocet: 12, sila: 120, ...(farby ? { farby, tvar: 'bublina' as const, velkost: 4, kruh: false } : {}) })
  }
  const triesky = (f: number) => (f > 0 ? ['#f6d79a', '#e0b063'] : ['#b56b3f', '#7a3f22'])

  /** Zahrá ťah od skoku `odSkoku`; predošlé skoky človek už urobil sám. */
  async function urob(m: Tah, odSkoku = 1) {
    const ide = partia.kamene.find((k) => k.pole === m.cesta[0] && !k.prec)!
    rada = undefined
    posledna = ide.id
    const prec = new Set(m.brania.slice(0, odSkoku - 1))
    for (let i = odSkoku; i < m.cesta.length; i++) {
      const berie = m.brania[i - 1]
      if (berie !== undefined) prec.add(berie)
      posledna = undefined
      skace = { id: ide.id, pole: m.cesta[i]!, prec: new Set(prec) }
      cesta = []
      await Promise.resolve()
      posledna = ide.id
      await pockaj(250)
      if (!zije) return
      if (berie === undefined) zahraj('poloz')
      else {
        zahrajSilno('poloz', 12)
        iskry(berie, triesky(-ide.f))
      }
      if (i < m.cesta.length - 1) await pockaj(170)
    }
    const nova = prehraj([...partia.tahy, m.cesta])
    skace = undefined
    cesta = []
    if (!nova || !zije) return
    const zmena = Math.abs(ide.f) === 1 && Math.abs(nova.kamene.find((k) => k.id === ide.id)!.f) === 2
    partia = nova
    if (zmena) {
      zahrajSilno('hviezda')
      iskry(m.cesta.at(-1)!)
    } else if (m.brania.length > 1) zahraj('dvojica', m.brania.length)
    stol.uloz({ tahy: partia.tahy })
    if (partia.koniec) skonci()
  }
  function skonci() {
    const vitaz = partia.koniec === 'bezTahu' ? (-partia.naTahu as Farba) : undefined
    if (vitaz === undefined) return stol.koniec({ vyhra: false, nadpis: s.remiza, text: t.remizy[partia.koniec as 'opakovanie'] }, 1100)
    const maCim = partia.kamene.some((k) => !k.prec && Math.sign(k.f) === partia.naTahu)
    stol.koniec({ vyhra: !sam || vitaz === ja, ...(sam ? {} : { nadpis: s.vyhral(hracFarby(vitaz).meno) }), text: maCim ? t.bezTahu : t.bezKamenov }, 1100)
  }

  function skus(na: number): boolean {
    const m = hru.filter((x) => x.cesta[cesta.length] === na)
    // Na koniec jednoznačnej cesty sa dá ťuknúť rovno.
    const cele = m.length === 0 ? hru.filter((x) => x.cesta.at(-1) === na) : []
    if (cele.length === 1) return (void urob(cele[0]!, cesta.length), true)
    if (m.length === 0) return false
    if (m.every((x) => x.cesta.length === cesta.length + 1)) void urob(m[0]!, cesta.length)
    else {
      const berie = m[0]!.brania[cesta.length - 1]
      const id = partia.kamene.find((k) => k.pole === cesta[0] && !k.prec)!
      posledna = undefined
      cesta = [...cesta, na]
      setTimeout(() => {
        if (!zije) return
        zahraj('poloz')
        if (berie !== undefined) iskry(berie, triesky(-id.f))
      }, malyPohyb() ? 0 : 200)
    }
    return true
  }
  function tukni(p: number) {
    if (!mojTah) return
    if (cesta.length > 0 && p !== cesta.at(-1) && skus(p)) return
    // Rozbehnuté viacnásobné branie sa už nedá opustiť.
    if (cesta.length > 1) return zahraj('zle')
    const k = naPoli(p)
    if (k && Math.sign(k.f) === partia.naTahu && cesta[0] !== p) {
      if (!partia.mozne.some((m) => m.cesta[0] === p)) return void ((cesta = []), zahraj('zle'))
      cesta = [p]
      zahraj('vyber')
    } else cesta = []
  }
  const smieTahat = (p: number) => mojTah && (cesta.length > 1 ? p === cesta.at(-1) : partia.mozne.some((m) => m.cesta[0] === p))
  function pusti(_: number, na: number): boolean {
    if (skus(na)) return true
    if (cesta.length === 1) cesta = []
    zahraj('spat')
    return false
  }

  const pc = superNaTahu<Tah>({
    naTahu: () => sam && !partia.koniec && !skace && partia.naTahu !== ja && stol.bezi,
    hladaj: () => najdiTah(partia.doska, partia.naTahu, uroven, r),
    limit: CAS[uroven],
    urob: (m) => void urob(m),
  })

  function vrat() {
    if (cesta.length > 1) return void ((cesta = []), zahraj('spat'))
    let n = partia.tahy.length - 1
    if (sam) while (n > 0 && (n % 2 === 0 ? 1 : -1) !== ja) n--
    posledna = undefined
    cesta = []
    rada = undefined
    partia = prehraj(partia.tahy.slice(0, Math.max(0, n)))!
    zahraj('spat')
    stol.uloz({ tahy: partia.tahy })
  }
  let hlada = $state(false)
  async function porad() {
    if (!mojTah || hlada) return
    hlada = true
    const pre = partia
    const m = await premysli(najdiTah(pre.doska, pre.naTahu, 'tazka', nahodaZo(1)), 600, () => !zije || partia !== pre)
    hlada = false
    if (!m || cesta.length > 1) return
    cesta = []
    rada = m
    zahraj('pomoc')
  }

  const hracFarby = (f: Farba) => (sam ? (f === ja ? hraci[0]! : { meno: ts.pocitac, farba: 6 }) : f === 1 ? hraci[0]! : hraci[1]!)
  const hornyJe = $derived<Farba>(otocena ? 1 : -1)
  const zobral = (f: Farba) => kamene.filter((k) => k.prec && Math.sign(k.f) === -f).length
  const opis = (f: number) => `${f > 0 ? t.svetly : t.tmavy}, ${Math.abs(f) === 2 ? t.dama : t.kamen}`
</script>

{#snippet pas(f: Farba)}
  {@const h = hracFarby(f)}
  <Hrac hrac={h} pocitac={sam && f !== ja} naTahu={!partia.koniec && partia.naTahu === f} premysla={pc.premysla && f !== ja} popis={`${s.naTahu(h.meno)}${musi ? `. ${t.musiBrat}` : ''}`}>
    <span class="zobrate" role="img" aria-label={ts.zobrate(zobral(f))}>{#each { length: zobral(f) } as _, i (i)}<span><Kamen f={-f} /></span>{/each}</span>
  </Hrac>
{/snippet}

<div class="hra" bind:this={stolik}>
  <Stolik>
    {#snippet hore()}{@render pas(hornyJe)}{/snippet}
    {#snippet doska()}
      <Doska
        figury={kamene} {znacky} {tukni} {smieTahat} {pusti} {otocena} {posledna} nedotykat={!mojTah} nazov={t.doska}
        chyt={(p) => cesta.length < 2 && (cesta = [p])}
        popis={(p) => `${'abcdefgh'[p & 7]}${8 - (p >> 3)}${naPoli(p) ? `, ${opis(naPoli(p)!.f)}` : ''}${znacky[p]?.includes('ciel') ? `, ${ts.mozno}` : ''}${znacky[p]?.includes('musi') ? `, ${t.musiBrat}` : ''}`}
      >
        {#snippet figura(k: K)}<Kamen f={k.f} />{/snippet}
      </Doska>
    {/snippet}
    {#snippet dole()}{@render pas(-hornyJe as Farba)}{/snippet}
    {#snippet nastroje()}
      <Nastroj ikona="spat" text={s.vratit} klik={vrat} vypnute={!!partia.koniec || !!skace || (cesta.length < 2 && partia.tahy.length <= (sam && ja === -1 ? 1 : 0))} />
      <Nastroj ikona="pomoc" text={s.pomoc} klik={porad} vypnute={!mojTah || hlada} />
      <Nastroj ikona="znova" text={ts.otocit} klik={() => ((otocena = !otocena), (posledna = undefined), zahraj('otoc'))} />
    {/snippet}
  </Stolik>
</div>

<style>
  .hra {
    display: flex;
    flex: 1;
    min-height: 0;
  }
  .zobrate {
    display: flex;
    padding-left: 10px;
  }
  .zobrate > span {
    position: relative;
    width: 20px;
    height: 20px;
    margin-left: -9px;
  }
</style>
