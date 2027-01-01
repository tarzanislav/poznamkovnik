<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Go na drevenej doske: kamene zo skla a bridlice, zobraté letia do misky. Po dvoch pasoch sa spočíta územie, mŕtve
     kamene navrhne počítač a ľudia ich môžu ťuknutím opraviť. Kto hrá prvý raz, začne tromi úlohami (Skola.svelte). -->
<script lang="ts">
  import { onDestroy, tick, untrack } from 'svelte'
  import { vzhlad } from '../../../lib/vzhlad.svelte'
  import Bublina from '../doska/Bublina.svelte'
  import Hrac from '../doska/Hrac.svelte'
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
  import DoskaGo from './DoskaGo.svelte'
  import { celok, type Farba, ina, KOMI, PAS, type PartiaGo, precoNie, prehraj, skupina, tahaj, zaciatok, zrataj } from './logika'
  import Miska from './Miska.svelte'
  import { najdiTah, type Navrh, odhadniMrtve, SILA, type UrovenGo, vzdavaSa } from './pocitac'
  import Skola from './Skola.svelte'

  interface Stav {
    readonly tahy: readonly number[]
    /** Pri počítaní: ktoré kamene sú označené ako mŕtve. */
    readonly mrtve?: readonly number[]
  }
  let { stol }: { stol: Stol<Stav> } = $props()

  const t = $derived(htxt().go)
  const s = $derived(htxt().stol)
  const { hraci, ulozene, obtaznost, volby } = untrack(() => stol)
  const sam = hraci.length === 1
  const uci = sam && obtaznost === 'uvod'
  const uroven = (obtaznost === 'uvod' ? 'lahka' : obtaznost) as UrovenGo
  const N = volby['doska'] === 'm13' ? 13 : 9
  const komi = KOMI[N]!
  const ja: Farba = sam && volby['farba'] === 'biela' ? 2 : 1
  const r = nahodaZo(novyZarodok())

  /** Zobraté kamene, ktoré už do misky nedoletia, lebo sa partia prehrala odznova. */
  const bezLetu = (h: PartiaGo): PartiaGo => ({ ...h, kamene: h.kamene.map((k) => (k.prec === undefined ? k : { ...k, prec: -1 })) })
  const odznova = (tahy: readonly number[]) => bezLetu(prehraj(N, tahy) ?? zaciatok(N))
  let partia = $state.raw<PartiaGo>(odznova(Array.isArray(ulozene?.tahy) ? ulozene.tahy : []))
  let mrtve = $state.raw<ReadonlySet<number> | undefined>(untrack(() => (partia.pasov >= 2 && Array.isArray(ulozene?.mrtve) ? new Set(ulozene.mrtve) : undefined)))
  let rada = $state<number>()
  let vzdane = $state<Farba>()
  let sprava = $state<string>()
  let casSpravy: ReturnType<typeof setTimeout> | undefined
  let plocha = $state<HTMLElement>()!
  let zije = true
  onDestroy(() => {
    zije = false
    clearTimeout(casSpravy)
  })

  const rata = $derived(partia.pasov >= 2)
  const hra = $derived(!rata && vzdane === undefined)
  const mojTah = $derived(hra && stol.bezi && (!sam || partia.naTahu === ja))
  const skore = $derived(rata && mrtve ? zrataj(partia.doska, N, mrtve, komi) : undefined)
  /** Začiatočníkovi sa ukáže, komu ostáva jediná voľnosť. */
  const ohrozene = $derived.by(() => {
    const v = new Set<number>()
    if (!sam || uroven !== 'lahka' || !hra) return v
    for (const k of partia.kamene) if (k.prec === undefined && !v.has(k.pole)) {
      const g = skupina(partia.doska, N, k.pole)
      if (g.volnosti.size === 1) for (const p of g.kamene) v.add(p)
    }
    return v
  })

  function povedz(text: string) {
    sprava = text
    clearTimeout(casSpravy)
    casSpravy = setTimeout(() => (sprava = undefined), 2600)
  }
  const uloz = () => stol.uloz({ tahy: partia.tahy, ...(rata && mrtve ? { mrtve: [...mrtve] } : {}) })

  async function urob(p: number) {
    const nova = tahaj(partia, p)
    if (!nova) return
    const kto = partia.naTahu
    rada = undefined
    partia = nova
    uloz()
    if (p === PAS) {
      zahraj('spat')
      povedz(t.pasuje(hracFarby(kto).meno))
      return
    }
    sprava = undefined
    const zobrate = nova.kamene.filter((k) => k.prec === nova.tahy.length)
    await tick()
    if (zobrate.length > 0) void doMisky(zobrate.map((k) => k.id), kto)
    await pockaj(190)
    if (!zije) return
    zahraj('kamen', kto - 1)
    if (zobrate.length > 0) {
      const o = plocha.querySelector(`[data-pole="${p}"]`)?.getBoundingClientRect()
      if (o) vybuch(o.left + o.width / 2, o.top + o.height / 2, { pocet: 8 + Math.min(16, zobrate.length * 3), sila: 130 })
      await pockaj(300)
      if (zije) zahrajSilno('miska', 14, zobrate.length)
    }
  }
  /** Zobraté kamene sa zdvihnú a oblúkom odletia do misky toho, kto ich vzal. */
  async function doMisky(id: readonly number[], kto: Farba) {
    const m = plocha.querySelector(`[data-miska="${kto}"] svg`)?.getBoundingClientRect()
    if (!m) return
    await Promise.all(id.map((x, i) => {
      const telo = plocha.querySelector(`[data-kamen="${x}"] .telo`)
      const o = telo?.getBoundingClientRect()
      if (!telo || !o) return
      const [dx, dy] = [m.left + m.width / 2 - o.left - o.width / 2, m.top + m.height * 0.3 - o.top - o.height / 2]
      return animuj(telo, [
        { transform: 'none', opacity: 1 },
        { transform: 'translateY(-26%) scale(1.22)', opacity: 1, offset: 0.24 },
        { transform: `translate(${dx * 0.55}px, ${dy * 0.55 - 24}px) scale(1.05)`, opacity: 1, offset: 0.64 },
        { transform: `translate(${dx}px, ${dy}px) scale(${Math.min(1, 13 / o.width)})`, opacity: 0.9 },
      ], { duration: 560, delay: 130 + i * 38, fill: 'both', easing: 'ease-in-out' })
    }))
    if (zije) partia = { ...partia, kamene: partia.kamene.map((k) => (id.includes(k.id) ? { ...k, prec: -1 } : k)) }
  }

  function tukni(p: number) {
    if (rata) {
      if (!mrtve || !stol.bezi || partia.doska[p] === 0) return
      const c = celok(partia.doska, N, p)
      const nove = new Set(mrtve)
      const von = nove.has(p)
      for (const q of c) von ? nove.delete(q) : nove.add(q)
      mrtve = nove
      zahraj(von ? 'kamen' : 'otoc')
      return uloz()
    }
    if (!mojTah) return
    const proti = precoNie(partia, p)
    if (!proti) return void urob(p)
    zahraj('zle')
    if (proti !== 'obsadene') povedz(t[proti])
  }

  const pc = superNaTahu<Navrh>({
    naTahu: () => !uci && sam && hra && partia.naTahu !== ja && stol.bezi,
    hladaj: () => najdiTah(partia, uroven, r),
    limit: SILA[uroven].limit,
    urob: (n) => {
      if (uroven !== 'lahka' && vzdavaSa(partia, n)) {
        vzdane = ina(ja)
        povedz(t.vzdal(hracFarby(vzdane).meno))
        return stol.koniec({ vyhra: true, text: t.vzdal(hracFarby(vzdane).meno) }, 1200)
      }
      void urob(n.tah)
    },
  })

  // Po dvoch pasoch počítač navrhne, ktoré kamene už neprežijú.
  $effect(() => {
    if (!rata || mrtve) return
    const h = untrack(() => partia)
    let zrusene = false
    void premysli(odhadniMrtve(h, r), 2500, () => zrusene || !zije).then((m) => {
      if (zrusene || !zije) return
      mrtve = m ?? new Set()
      zahraj('zamiesaj')
      uloz()
    })
    return () => (zrusene = true)
  })

  const cislo = (x: number) => x.toLocaleString(vzhlad.teraz.jazyk)
  function spocitaj() {
    if (!skore) return
    const vitaz: Farba = skore.cierny > skore.biely ? 1 : 2
    stol.koniec({ vyhra: !sam || vitaz === ja, ...(sam ? {} : { nadpis: s.vyhral(hracFarby(vitaz).meno) }), text: t.vysledok(cislo(skore.cierny), cislo(skore.biely), cislo(komi)) }, 300)
  }
  function hrajDalej() {
    partia = odznova(partia.tahy.slice(0, -2))
    // Súper, ktorý pasoval, by pasoval zas; na ťahu je ten, kto chce hrať.
    if (sam && partia.naTahu !== ja) partia = tahaj(partia, PAS)!
    mrtve = undefined
    zahraj('spat')
    uloz()
  }
  function vrat() {
    let n = partia.tahy.length - 1
    if (sam) while (n > 0 && (n % 2 === 0 ? 1 : 2) !== ja) n--
    partia = odznova(partia.tahy.slice(0, Math.max(0, n)))
    rada = undefined
    zahraj('spat')
    uloz()
  }
  let hlada = $state(false)
  async function porad() {
    if (!mojTah || hlada) return
    hlada = true
    const pre = partia
    const n = await premysli(najdiTah(pre, 'tazka', nahodaZo(7)), 1300, () => !zije || partia !== pre)
    hlada = false
    if (!n) return
    zahraj('pomoc')
    if (n.tah === PAS) povedz(t.radimPas)
    else rada = n.tah
  }
  let naozaj = $state(false)
  function vzdaj() {
    if (!naozaj) {
      naozaj = true
      setTimeout(() => (naozaj = false), 3000)
      return
    }
    const kto = sam ? ja : partia.naTahu
    vzdane = kto
    stol.koniec({ vyhra: !sam, ...(sam ? {} : { nadpis: s.vyhral(hracFarby(ina(kto)).meno) }), text: t.vzdal(hracFarby(kto).meno) }, 200)
  }

  const hracFarby = (f: Farba) => (sam ? (f === ja ? hraci[0]! : { meno: htxt().sach.pocitac, farba: 6 }) : hraci[f - 1]!)
  const dolnyJe: Farba = sam ? ja : 1
  const opis = (p: number) => `${'ABCDEFGHJKLMN'[p % N]}${N - Math.floor(p / N)}, ${partia.doska[p] === 1 ? t.cierny : partia.doska[p] === 2 ? t.biely : t.prazdne}${mrtve?.has(p) ? `, ${t.mrtvy}` : ''}`
  const posledny = $derived(partia.tahy.findLast((x) => x !== PAS))
</script>

{#snippet pas(f: Farba)}
  {@const h = hracFarby(f)}
  <Hrac hrac={h} pocitac={sam && f !== ja} naTahu={hra && partia.naTahu === f} premysla={pc.premysla && f !== ja} popis={s.naTahu(h.meno)}>
    <span class="ma" data-miska={f}>
      <span class="kamienok" class:sklo={f === 2} role="img" aria-label={f === 1 ? t.cierny : t.biely}></span>
      {#if skore}<b class="body cisla">{cislo(f === 1 ? skore.cierny : skore.biely)}</b>
      {:else}<Miska f={ina(f)} pocet={partia.zajal[f]} popis={htxt().sach.zobrate(partia.zajal[f])} />{/if}
    </span>
  </Hrac>
{/snippet}

{#if uci}
  <Skola stol={stol as never} />
{:else}
  <div class="hra" bind:this={plocha}>
    <Stolik pomer={0.955}>
      {#snippet hore()}{@render pas(ina(dolnyJe))}{/snippet}
      {#snippet doska()}
        <div class="obal">
          <DoskaGo
            n={N} kamene={partia.kamene} tah={partia.tahy.length} farba={partia.naTahu} {tukni} popis={opis} nazov={t.doska} nedotykat={rata ? !mrtve : !mojTah}
            {posledny} {rada} {ohrozene} pan={skore?.pan} {rata} {mrtve}
          />
          {#if rata}<Bublina dole text={mrtve ? t.mrtve : t.ratam} />{:else if sprava}<Bublina text={sprava} />{/if}
        </div>
      {/snippet}
      {#snippet dole()}{@render pas(dolnyJe)}{/snippet}
      {#snippet nastroje()}
        {#if rata}
          <Nastroj ikona="spat" text={t.hrajDalej} klik={hrajDalej} />
          <button type="button" class="tl hlavne" disabled={!mrtve} onclick={spocitaj}>{t.spocitat}</button>
        {:else}
          <Nastroj ikona="spat" text={s.vratit} klik={vrat} vypnute={!hra || partia.tahy.length <= (sam && ja === 2 ? 1 : 0)} />
          <Nastroj ikona="pomoc" text={s.pomoc} klik={porad} vypnute={!mojTah || hlada} />
          <Nastroj ikona="vpravo" text={t.pas} klik={() => void urob(PAS)} vypnute={!mojTah} />
          <Nastroj ikona="vlajka" text={naozaj ? t.naozaj : t.vzdat} klik={vzdaj} stlacene={naozaj} vypnute={!hra || partia.tahy.length < 2} />
        {/if}
      {/snippet}
    </Stolik>
  </div>
{/if}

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
    gap: 10px;
  }
  .kamienok {
    width: 17px;
    height: 17px;
    border-radius: 50%;
    background: radial-gradient(circle at 34% 28%, #97a1ab, #343a41 42%, #0e1013);
    box-shadow: 0 1px 2px rgb(0 0 0 / 0.45);
  }
  .sklo {
    background: radial-gradient(circle at 34% 28%, #fff 20%, #dfe8ed 62%, #93a7b3);
  }
  .body {
    min-width: 2.2em;
    font-size: var(--p-4);
    font-weight: 720;
    text-align: right;
  }
  .tl {
    flex: 1 1 0;
    max-width: 220px;
    min-height: 52px;
  }
</style>
