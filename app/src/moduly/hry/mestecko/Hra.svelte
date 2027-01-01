<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Mestečko: stavba na políčko, mesiac za mesiacom, dvanásť úloh až po hrad. Nedá sa prehrať a každý krok sa dá vrátiť. -->
<script lang="ts">
  import { tick, untrack } from 'svelte'
  import { spat } from '../../../lib/cesta.svelte'
  import { txt } from '../../../lib/vzhlad.svelte'
  import Ikona from '../../../prvky/Ikona.svelte'
  import Okno from '../../../prvky/Okno.svelte'
  import IkonaHry from '../IkonaHry.svelte'
  import { konfety } from '../iskry'
  import { novyZarodok } from '../nahoda'
  import Nastroj from '../Nastroj.svelte'
  import { naEsc } from '../objavy/listok'
  import { malyPohyb } from '../pohyb'
  import { htxt } from '../texty.svelte'
  import Ram from '../tvorive/Ram.svelte'
  import { nacitaj, ukladac, ulozObrazok } from '../tvorive/ulozenie'
  import { pripravZvuky, zahraj } from '../zvuky.svelte'
  import { Kamera } from './kamera.svelte'
  import { N, STRED } from './krajina'
  import { kresliSvet, kresliUkazku, naPlatne, podBodom, SIRKA, VYSKA_SVETA, type Zive } from './kresli'
  import { chybaDomu, dalsiMesiac, type Druh, DRUHY, hotovo, MIESTA, mozeStat, novy, obdobie, odomknuta, popis, postav, prehlad, rozbal, staciNa, type Stav, type Surovina, SUROVINY, ULOHY, vKalendari, vynos, zbal, zburaj } from './logika'
  import { type Nad, Pohyblive } from './pohyblive'
  import ObrazokSuroviny from './Surovina.svelte'

  const t = $derived(htxt().mestecko)
  let s = $state.raw<Stav>()
  let vratne = $state.raw<readonly Stav[]>([])
  /** Čo sa ide stavať a ktorá stavba je otvorená. */
  let stavia = $state<Druh>()
  let otvorena = $state<number>()
  let podMysou = $state<number>()
  /** Políčko vybrané klávesnicou. */
  let kurzor = $state(STRED)
  let klavesy = $state(false)
  let sprava = $state('')
  let rozpis = $state<Surovina | 'ludia'>()
  let pytaSa = $state(false)
  let oslava = $state.raw<{ readonly uloha: number; readonly nove: readonly Druh[] }>()
  let bubliny = $state.raw<readonly { readonly id: number; readonly i: number; readonly co: Surovina | 'ludia'; readonly kolko: number; readonly po: number }[]>([])

  const uklad = ukladac('mestecko')
  void nacitaj('mestecko').then((x) => (s = rozbal(x) ?? novy(novyZarodok())))
  $effect(() => () => uklad.hned())
  const p = $derived(s && prehlad(s))
  const cas = $derived(s && obdobie(s.mesiac))
  const mesiac = $derived(s ? new Intl.DateTimeFormat(txt().kod, { month: 'long', timeZone: 'UTC' }).format(Date.UTC(2024, vKalendari(s.mesiac), 15)) : '')
  const kratko = (n: number): string => (n < 10_000 ? String(n) : new Intl.NumberFormat(txt().kod, { notation: 'compact' }).format(n))
  const cislo = (n: number): string => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '0')

  // ── Nočný vzhľad ──
  let noc = $state(false)
  $effect(() => {
    const zisti = () => (noc = document.documentElement.dataset['rezim'] === 'noc')
    zisti()
    const o = new MutationObserver(zisti)
    o.observe(document.documentElement, { attributes: true, attributeFilter: ['data-rezim'] })
    return () => o.disconnect()
  })

  // ── Mapa ──
  const kamera = new Kamera()
  let platno = $state<HTMLCanvasElement>()
  let stare = $state<HTMLCanvasElement>()
  let vrstva = $state<HTMLCanvasElement>()
  let zive: Zive = { dym: [], mlyny: [] }
  let predtym: string | undefined
  $effect(() => {
    if (!platno || !s || !kamera.m) return
    const sirka = Math.round(SIRKA * kamera.m)
    // Medzi obdobiami sa krajina prelína.
    if (stare && predtym && predtym !== `${cas}${noc}` && platno.width === sirka && !malyPohyb()) {
      stare.width = platno.width
      stare.height = platno.height
      stare.getContext('2d')!.drawImage(platno, 0, 0)
      stare.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 900, easing: 'ease-in-out', fill: 'forwards' })
    }
    predtym = `${cas}${noc}`
    if (platno.width !== sirka) ((platno.width = sirka), (platno.height = Math.round(VYSKA_SVETA * kamera.m)))
    zive = kresliSvet(platno.getContext('2d')!, s, kamera.m, noc)
    untrack(() => pohyblive?.zmena())
  })
  let pohyblive: Pohyblive | undefined
  const nad = $derived<Nad | undefined>(
    s && p
      ? {
          stav: s,
          stavia,
          vybrane: klavesy ? kurzor : (podMysou ?? otvorena),
          stoja: p.stoja,
          noc,
          m: kamera.m,
        }
      : undefined,
  )
  $effect(() => {
    if (!vrstva) return
    const v = (pohyblive = new Pohyblive(vrstva, () => zive))
    return () => ((pohyblive = undefined), v.koniec())
  })
  $effect(() => {
    if (nad) pohyblive?.ukaz(nad)
  })

  // ── Ťahy ──
  function prejdi(novyStav: Stav, predosly: Stav) {
    vratne = [...vratne.slice(-39), predosly]
    s = novyStav
    uklad.zmena(() => zbal(novyStav))
    if (novyStav.uloha > predosly.uloha) {
      const nove = DRUHY.filter((d) => odomknuta(novyStav, d) && !odomknuta(predosly, d))
      oslava = { uloha: novyStav.uloha - 1, nove }
      stavia = undefined
      zahraj(hotovo(novyStav) ? 'vyhra' : 'hviezda', 1)
      if (!malyPohyb()) konfety()
    }
  }
  function polozNa(i: number) {
    if (!s || !stavia) return
    const d = stavia
    const po = postav(s, i, d)
    if (!po) {
      const preco = s.budovy[i] ? t.obsadene : d === 'rybar' && mozeStat(s, i, 'dom') ? t.lenPriVode : t.nedaSa
      ;((sprava = preco), zahraj('zle'))
      return
    }
    pripravZvuky()
    zahraj('poloz')
    pohyblive?.prach(i)
    sprava = t.postavene(t.stavby[d].nazov)
    prejdi(po, s)
    if (stavia && (popis(d).raz || !staciNa(po, d))) stavia = undefined
    podMysou = undefined
  }
  let dalsieId = 0
  function mesiacDalej() {
    if (!s || oslava) return
    pripravZvuky()
    const { stav, udalosti } = dalsiMesiac(s)
    const pred = s
    otvorena = undefined
    zahraj(udalosti.vyrastli.length ? 'rast' : 'otoc')
    bubliny = [
      ...udalosti.prijmy.map((q, n) => ({ id: ++dalsieId, i: q.i, co: q.co, kolko: q.kolko, po: n * 50 })),
      ...(udalosti.prisli ? [{ id: ++dalsieId, i: STRED, co: 'ludia' as const, kolko: udalosti.prisli, po: 420 }] : []),
    ]
    sprava = udalosti.chyba.includes('jedlo') ? t.chybaJedlo : udalosti.chyba.includes('drevo') ? t.chybaDrevo : udalosti.vyrastli.length ? t.domVyrastol : ''
    prejdi(stav, pred)
    for (const i of udalosti.vyrastli) pohyblive?.prach(i)
  }
  function krokSpat() {
    const q = vratne.at(-1)
    if (!q) return
    vratne = vratne.slice(0, -1)
    s = q
    otvorena = undefined
    sprava = ''
    uklad.zmena(() => zbal(q))
    zahraj('spat')
  }
  function buraj() {
    if (!s || otvorena === undefined) return
    const q = zburaj(s, otvorena)
    if (!q) return
    pohyblive?.prach(otvorena)
    otvorena = undefined
    zahraj('zamiesaj')
    prejdi(q, s)
  }
  function vyberStavbu(d: Druh) {
    pripravZvuky()
    zahraj('vyber')
    otvorena = undefined
    sprava = ''
    stavia = stavia === d ? undefined : d
  }
  const VYSOKE: Partial<Record<Druh, number>> = { hrad: 0.9, radnica: 0.9, mlyn: 0.6, skola: 0.5, dom: 0.42, pole: 0, park: 0.1, studna: 0.3, namestie: 0.2 }
  function klik(x: number, y: number) {
    if (!s) return
    klavesy = false
    if (stavia) {
      const i = podBodom(x, y)
      if (i >= 0) polozNa(i)
      return
    }
    // Ťuknutie na strechu patrí stavbe, ktorá stojí pred políčkom pod ňou.
    const i = [0.5, 0.25, 0].map((d) => [d, podBodom(x, y + d)] as const).find(([d, j]) => j >= 0 && s!.budovy[j] && (VYSOKE[s!.budovy[j].druh] ?? 0.35) >= d)?.[1]
    otvorena = i === otvorena ? undefined : i
    sprava = ''
    if (i !== undefined) zahraj('vyber')
  }

  // ── Klávesnica ──
  const reci = $derived.by(() => {
    if (!klavesy || !s) return ''
    const b = s.budovy[kurzor]
    const co = b ? t.stavby[b.druh].nazov : t.zem[s.zem[kurzor]!]
    return t.policko(Math.floor(kurzor / N) + 1, (kurzor % N) + 1, co)
  })
  function kluc(e: KeyboardEvent) {
    const d = ({ ArrowLeft: [0, 1], ArrowRight: [0, -1], ArrowUp: [-1, 0], ArrowDown: [1, 0] } as Record<string, readonly [number, number]>)[e.key]
    if (d) {
      const [x, y] = [Math.min(N - 1, Math.max(0, (kurzor % N) + d[0])), Math.min(N - 1, Math.max(0, Math.floor(kurzor / N) + d[1]))]
      kurzor = y * N + x
      klavesy = true
    } else if (e.key === 'Enter' || e.key === ' ') {
      if (stavia) polozNa(kurzor)
      else otvorena = s?.budovy[kurzor] ? kurzor : undefined
      klavesy = true
    } else if (e.key === 'Escape' && (stavia || otvorena !== undefined)) ((stavia = undefined), (otvorena = undefined))
    else return
    e.preventDefault()
  }

  const ponuka = $derived(s ? [...DRUHY].sort((a, b) => popis(a).od - popis(b).od) : [])
  const ukazka = (d: Druh) => (c: HTMLCanvasElement) => {
    c.width = 240
    c.height = 192
    $effect(() => {
      if (cas) kresliUkazku(c, { druh: d, uroven: 0 }, cas)
    })
  }
  const vidno = (c: HTMLElement) => {
    $effect(() => {
      if (stavia && c.dataset['druh'] === stavia) void tick().then(() => c.scrollIntoView({ block: 'nearest', inline: 'nearest' }))
    })
  }
  const bublina = (po: number) => (c: HTMLElement) => {
    const a = c.animate([{ opacity: 0, translate: '0 30%', scale: 0.7 }, { opacity: 1, translate: '0 -10%', scale: 1, offset: 0.2 }, { opacity: 1, translate: '0 -45%', offset: 0.7 }, { opacity: 0, translate: '0 -90%' }], { duration: malyPohyb() ? 1200 : 1500, delay: malyPohyb() ? 0 : po, easing: 'ease-out', fill: 'both' })
    return () => a.cancel()
  }
  $effect(() => {
    if (!bubliny.length) return
    const c = setTimeout(() => (bubliny = []), 2000 + bubliny.length * 50)
    return () => clearTimeout(c)
  })
  const uloha = $derived(s && ULOHY[s.uloha])
  const obr = () => {
    const o = document.createElement('canvas')
    const m = 210
    o.width = Math.round(SIRKA * m)
    o.height = Math.round(VYSKA_SVETA * m)
    const pom = document.createElement('canvas')
    pom.width = o.width
    pom.height = o.height
    kresliSvet(pom.getContext('2d')!, s!, m, noc)
    const k = o.getContext('2d')!
    const g = k.createLinearGradient(0, 0, 0, o.height)
    g.addColorStop(0, noc ? '#141b46' : '#a9daf3')
    g.addColorStop(1, noc ? '#3a3f78' : '#f4f3e4')
    k.fillStyle = g
    k.fillRect(0, 0, o.width, o.height)
    k.drawImage(pom, 0, 0)
    return o
  }
  /** Z čoho je číslo v hornom riadku. */
  const riadky = $derived.by(() => {
    if (!s || !p || !rozpis || rozpis === 'ludia') return []
    const r: [string, number][] = []
    for (const d of ['namestie', ...DRUHY] as const) {
      const n = s.budovy.reduce((q, b, i) => q + (b?.druh === d && !p.stoja.has(i) ? (vynos(s!, i, d)[rozpis as Surovina] ?? 0) : 0), 0)
      if (n) r.push([t.stavby[d].nazov, n])
    }
    if (rozpis === 'jedlo') r.push([t.jedia, -p.jedia])
    if (rozpis === 'drevo' && p.kuria) r.push([t.kuria, -p.kuria])
    return r
  })
</script>

<svelte:document onvisibilitychange={() => document.visibilityState === 'hidden' && uklad.hned()} />

{#snippet cena(d: Druh)}
  <span class="cena">{#each SUROVINY as q (q)}{#if popis(d).cena[q]}<span class:malo={s && s.sklad[q] < popis(d).cena[q]!}><ObrazokSuroviny co={q} v={15} />{popis(d).cena[q]}</span>{/if}{/each}</span>
{/snippet}

<Ram id="mestecko" nazov={htxt().hry['mestecko']!.nazov} spat={() => spat('hry')} nova={pytaSa ? { otazka: t.novaOtazka, text: t.novaText, ano: () => ((pytaSa = false), (vratne = []), (stavia = undefined), (otvorena = undefined), (sprava = ''), (s = novy(novyZarodok())), uklad.zmena(() => zbal(s!)), zahraj('zamiesaj')), nie: () => (pytaSa = false) } : undefined}>
  {#if s && p}
    <div class="mesto">
      <div class="sklad">
        {#each ['ludia', ...SUROVINY] as const as q (q)}
          <button type="button" onclick={() => ((rozpis = q), zahraj('vyber'))} aria-label="{t.suroviny[q]}: {q === 'ludia' ? `${s.ludia} / ${p.miest}` : `${s.sklad[q]}, ${t.zaMesiac} ${cislo(p.zmena[q])}`}">
            <ObrazokSuroviny co={q} v={22} />
            <span class="stav">
              <b class="cisla">{kratko(q === 'ludia' ? s.ludia : s.sklad[q])}</b>
              <small class="cisla" class:menej={q !== 'ludia' && p.zmena[q] < 0}>{q === 'ludia' ? `/ ${p.miest}` : cislo(p.zmena[q])}</small>
            </span>
          </button>
        {/each}
      </div>

      <!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
      <div class="scena {cas}" class:noc role="group" aria-label={t.mapa} tabindex="0" data-uloha={s.uloha} onkeydown={kluc} onblur={() => (klavesy = false)} {@attach kamera.pripoj({ klik, nad: (x, y) => (podMysou = stavia && x !== undefined ? ((i) => (i >= 0 ? i : undefined))(podBodom(x, y!)) : undefined) })}>
        <div class="svet" style={kamera.styl}>
          <canvas bind:this={platno}></canvas>
          <canvas bind:this={stare} class="stare"></canvas>
          <canvas bind:this={vrstva}></canvas>
          {#each bubliny as b (b.id)}
            {@const [x, y] = naPlatne((b.i % N) + 0.5, Math.floor(b.i / N) + 0.5, 0.9)}
            <span class="bublina cisla" style:left="{(x / SIRKA) * 100}%" style:top="{(y / VYSKA_SVETA) * 100}%" {@attach bublina(b.po)}>+{b.kolko}<ObrazokSuroviny co={b.co} v={16} /></span>
          {/each}
        </div>
        <span class="datum">{t.datum(mesiac, Math.floor(s.mesiac / 12) + 1)}</span>
        <div class="lupa">
          <button type="button" aria-label={t.priblizit} onclick={() => kamera.priblizOk(1.35)}><IkonaHry meno="plus" /></button>
          <button type="button" aria-label={t.oddialit} onclick={() => kamera.priblizOk(1 / 1.35)}><IkonaHry meno="minus" /></button>
        </div>
        <button type="button" class="dalej" onclick={mesiacDalej}>{t.dalsiMesiac}<IkonaHry meno="vpravo" velkost={20} /></button>
        {#if sprava}<p class="sprava" role="status">{sprava}</p>{/if}
        <span class="pre-citacku" aria-live="polite">{reci}</span>
      </div>

      <div class="panel">
        <div class="lista">
          {#if stavia}
            <div class="opis"><b>{t.stavby[stavia].nazov}</b><span>{t.stavby[stavia].veta}{popis(stavia).ludia ? ` ${t.praca(popis(stavia).ludia)}` : ''}</span></div>
            <button type="button" class="tl-ikona" aria-label={txt().spolocne.zrusit} onclick={() => (stavia = undefined)}><Ikona meno="zavriet" /></button>
          {:else if otvorena !== undefined && s.budovy[otvorena]}
            {@const b = s.budovy[otvorena]!}
            {@const chyba = chybaDomu(s, otvorena)}
            <div class="opis">
              <b>{b.druh === 'dom' ? t.domy[b.uroven] : t.stavby[b.druh].nazov}</b>
              <span>
                {#if b.druh === 'dom'}{t.byva(MIESTA[b.uroven])} {chyba.length ? t.vyrastie(chyba.map((d) => t.stavby[d].nazov).join(', ')) : b.uroven < 2 ? t.onedlho : ''}
                {:else if p.stoja.has(otvorena)}{t.stoji}
                {:else}{t.stavby[b.druh].veta}{/if}
              </span>
            </div>
            {#if b.druh !== 'namestie'}<button type="button" class="tl" onclick={buraj}>{t.zburat}</button>{/if}
          {:else if uloha}
            {@const mam = Math.min(uloha.ciel, uloha.mam(s))}
            <span class="poradie cisla">{s.uloha + 1}</span>
            <div class="opis"><b>{t.ulohy[uloha.id as keyof typeof t.ulohy].co}</b><span>{t.ulohy[uloha.id as keyof typeof t.ulohy].ako}</span></div>
            {#if uloha.ciel > 1}<span class="kolko cisla" style:--mam={mam / uloha.ciel}>{mam}/{uloha.ciel}</span>{/if}
          {:else}
            <div class="opis"><b>{t.vsetko}</b><span>{t.vsetkoVeta}</span></div>
          {/if}
        </div>

        <ul class="ponuka">
          {#each ponuka as d (d)}
            {@const zamknute = !odomknuta(s, d)}
            {@const je = popis(d).raz && s.budovy.some((b) => b?.druh === d)}
            <li {@attach vidno} data-druh={d}>
              <button type="button" class:zamknute class:draho={!zamknute && !staciNa(s, d)} aria-pressed={stavia === d} disabled={zamknute || je} onclick={() => (staciNa(s!, d) ? vyberStavbu(d) : ((sprava = t.nemasDost), (stavia = undefined), zahraj('zle')))}>
                <canvas {@attach ukazka(d)} aria-hidden="true"></canvas>
                <span class="meno">{t.stavby[d].nazov}</span>
                {#if zamknute}<span class="cena">{t.neskor}</span>{:else if je}<span class="cena">{t.stoji1}</span>{:else}{@render cena(d)}{/if}
              </button>
            </li>
          {/each}
        </ul>

        <div class="nastroje">
          <Nastroj ikona="spat" text={htxt().stol.vratit} vypnute={vratne.length === 0} klik={krokSpat} />
          <Nastroj ikona="stiahnut" text={txt().spolocne.ulozit} klik={() => void ulozObrazok('mestecko', obr)} />
          <Nastroj ikona="novy" text={t.nova} klik={() => (pytaSa = true)} />
        </div>
      </div>

      {#if oslava}
        {@const u = ULOHY[oslava.uloha]!}
        <div class="zaclona">
          <div class="harok" role="dialog" aria-label={t.splnene} {@attach naEsc(() => (oslava = undefined))}>
            <h2>{hotovo(s) ? t.vyhra : t.splnene}</h2>
            <p>{hotovo(s) ? t.vyhraVeta : t.ulohy[u.id as keyof typeof t.ulohy].hotovo}</p>
            {#if SUROVINY.some((q) => u.odmena[q])}<p class="odmena">{t.odmena}: {#each SUROVINY as q (q)}{#if u.odmena[q]}<span class="cisla"><ObrazokSuroviny co={q} v={22} />+{u.odmena[q]}</span>{/if}{/each}</p>{/if}
            {#if oslava.nove.length}
              <p class="nove-nadpis">{t.nove}</p>
              <ul class="nove">{#each oslava.nove as d (d)}<li><canvas {@attach ukazka(d)} aria-hidden="true"></canvas>{t.stavby[d].nazov}</li>{/each}</ul>
            {/if}
            <button type="button" class="tl hlavne siroke" {@attach (b: HTMLElement) => b.focus({ preventScroll: true })} onclick={() => ((oslava = undefined), zahraj('vyber'))}>{t.dalej}</button>
          </div>
        </div>
      {/if}
    </div>
  {/if}
</Ram>

{#if rozpis && s && p}
  <Okno nadpis={t.suroviny[rozpis]} zavri={() => (rozpis = undefined)}>
    {#if rozpis === 'ludia'}
      <dl><div><dt>{t.byvaju}</dt><dd class="cisla">{s.ludia}</dd></div><div><dt>{t.miesta}</dt><dd class="cisla">{p.miest}</dd></div><div><dt>{t.praceJe}</dt><dd class="cisla">{p.prace}</dd></div></dl>
      <p class="rada">{t.radaLudia}</p>
    {:else}
      <dl>{#each riadky as [co, n] (co)}<div><dt>{co}</dt><dd class="cisla" class:menej={n < 0}>{cislo(n)}</dd></div>{/each}<div class="spolu"><dt>{t.zaMesiac}</dt><dd class="cisla" class:menej={p.zmena[rozpis] < 0}>{cislo(p.zmena[rozpis])}</dd></div></dl>
      <p class="rada">{t.rady[rozpis]}</p>
    {/if}
  </Okno>
{/if}

<style>
  .mesto {
    position: relative;
    display: flex;
    flex-direction: column;
    gap: 8px;
    height: 100%;
    min-height: 470px;
  }
  .sklad {
    display: flex;
    gap: 2px;
    padding: 2px 4px;
    border-radius: 18px;
    background: var(--papier);
    box-shadow: var(--hrana), var(--tien-1);
  }
  .sklad button {
    display: flex;
    flex: 1 1 auto;
    align-items: center;
    justify-content: center;
    gap: 5px;
    min-width: 44px;
    min-height: 48px;
    padding: 0 2px;
    border: 0;
    border-radius: 14px;
    background: none;
    color: var(--text);
  }
  .stav {
    display: grid;
    min-width: 24px;
    line-height: 1.1;
    text-align: left;
  }
  .sklad b {
    font-size: min(1.0625rem, 4.6vw);
  }
  .sklad small {
    color: var(--text-2);
    font-size: min(0.8125rem, 4vw);
    font-weight: 560;
    white-space: nowrap;
  }
  .sklad .menej,
  dd.menej {
    color: var(--chyba);
  }
  .scena {
    position: relative;
    flex: 1;
    min-height: 200px;
    overflow: hidden;
    border-radius: 22px;
    background: radial-gradient(60% 40% at 78% 8%, rgb(255 255 255 / 0.7), transparent), linear-gradient(#9fd6f2, #d8eef3 55%, #f5f1dc);
    box-shadow: inset 0 0 0 1px rgb(40 60 90 / 0.08), var(--tien-1);
    filter: var(--cf);
    touch-action: none;
    cursor: pointer;
  }
  .leto {
    background: radial-gradient(60% 40% at 78% 8%, rgb(255 255 255 / 0.65), transparent), linear-gradient(#7cc5ee, #c4e7f2 55%, #f8f0d2);
  }
  .jesen {
    background: radial-gradient(60% 40% at 78% 8%, rgb(255 250 230 / 0.7), transparent), linear-gradient(#b3cfdf, #ecdcc0 60%, #f2cfa2);
  }
  .zima {
    background: radial-gradient(60% 40% at 78% 8%, rgb(255 255 255 / 0.8), transparent), linear-gradient(#b3cbe2, #dbe7f2 60%, #eef2f8);
  }
  .noc {
    background: radial-gradient(30% 24% at 82% 12%, rgb(255 244 200 / 0.28), transparent), linear-gradient(#0f1538, #262d62 60%, #4a4a86);
  }
  .svet {
    position: absolute;
    top: 0;
    left: 0;
    transform-origin: 0 0;
  }
  .svet canvas {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    pointer-events: none;
  }
  .stare {
    opacity: 0;
  }
  .bublina {
    position: absolute;
    display: flex;
    align-items: center;
    gap: 2px;
    margin: -14px 0 0 -24px;
    padding: 2px 7px 2px 8px;
    border-radius: 99px;
    background: #fff;
    box-shadow: 0 2px 8px rgb(30 30 60 / 0.28);
    color: #2c2640;
    font-size: 0.875rem;
    font-weight: 720;
    pointer-events: none;
  }
  .datum,
  .sprava {
    position: absolute;
    left: 10px;
    top: 10px;
    margin: 0;
    padding: 6px 13px;
    border-radius: 99px;
    background: var(--papier);
    box-shadow: var(--tien-1);
    color: var(--text);
    font-size: 0.875rem;
    font-weight: 640;
    pointer-events: none;
  }
  .datum::first-letter {
    text-transform: uppercase;
  }
  .sprava {
    top: 48px;
    right: 10px;
    width: fit-content;
    border-radius: 14px;
    font-weight: 500;
  }
  .lupa {
    position: absolute;
    bottom: 10px;
    left: 10px;
    display: grid;
    gap: 6px;
  }
  .lupa button {
    display: grid;
    place-items: center;
    width: 44px;
    height: 44px;
    border: 0;
    border-radius: 14px;
    background: var(--papier);
    box-shadow: var(--tien-2);
    color: var(--text);
  }
  .dalej {
    position: absolute;
    right: 10px;
    bottom: 10px;
    display: flex;
    align-items: center;
    gap: 4px;
    min-height: 50px;
    padding: 0 12px 0 18px;
    border: 0;
    border-radius: 18px;
    background: var(--lesk-pera), var(--pero);
    box-shadow: var(--tien-2);
    color: var(--na-pere);
    font-size: 1rem;
    font-weight: 660;
  }
  .dalej:active {
    box-shadow: var(--vtlacene);
  }
  .panel {
    display: grid;
    gap: 8px;
    min-width: 0;
  }
  .lista {
    display: flex;
    align-items: center;
    gap: 10px;
    min-height: 62px;
    padding: 8px 12px;
    border-radius: 18px;
    background: var(--papier);
    box-shadow: var(--hrana), var(--tien-1);
  }
  .opis {
    display: grid;
    flex: 1;
    gap: 1px;
    min-width: 0;
  }
  .opis b {
    font-size: 1rem;
    line-height: 1.2;
  }
  .opis span {
    color: var(--text-2);
    font-size: 0.875rem;
    line-height: 1.25;
    text-wrap: pretty;
  }
  .lista .tl {
    flex: none;
    min-height: 44px;
  }
  .poradie {
    display: grid;
    flex: none;
    place-items: center;
    width: 32px;
    height: 32px;
    border-radius: 50%;
    background: var(--pero);
    color: var(--na-pere);
    font-weight: 720;
  }
  .kolko {
    display: grid;
    flex: none;
    place-items: center;
    width: 48px;
    height: 48px;
    border-radius: 50%;
    background: radial-gradient(closest-side, var(--papier) 78%, transparent 80%), conic-gradient(var(--pero) calc(var(--mam) * 1turn), var(--papier-3, var(--papier-2)) 0);
    font-size: 0.8125rem;
    font-weight: 700;
  }
  .ponuka {
    display: flex;
    gap: 8px;
    margin: 0 -8px;
    padding: 2px 8px 6px;
    overflow-x: auto;
    list-style: none;
    scrollbar-width: none;
    overscroll-behavior-x: contain;
    scroll-padding: 12px;
  }
  .ponuka li {
    flex: none;
  }
  .ponuka button {
    display: grid;
    justify-items: center;
    gap: 1px;
    width: 92px;
    height: 100%;
    padding: 2px 4px 6px;
    border: 3px solid transparent;
    border-radius: 18px;
    background: var(--papier);
    box-shadow: var(--hrana), var(--tien-1);
    color: var(--text);
  }
  .ponuka canvas {
    display: block;
    width: 80px;
    height: 64px;
    filter: var(--cf);
  }
  .ponuka button[aria-pressed='true'] {
    border-color: var(--pero);
  }
  .ponuka .zamknute canvas {
    filter: grayscale(1);
    opacity: 0.35;
  }
  .ponuka button:disabled {
    cursor: default;
  }
  .draho canvas {
    opacity: 0.6;
  }
  /* Slovo dlhšie ako obrázok (Каменоломня) presahuje na obe strany rovnako. */
  .meno {
    justify-self: center;
    width: min-content;
    min-width: 100%;
    font-size: 0.8125rem;
    font-weight: 620;
    line-height: 1.1;
  }
  .zamknute .meno {
    color: var(--text-2);
  }
  .cena {
    display: flex;
    flex-wrap: wrap;
    gap: 1px 5px;
    justify-content: center;
    color: var(--text-2);
    font-size: 0.8125rem;
    font-weight: 600;
    line-height: 1.2;
  }
  .cena span {
    display: flex;
    align-items: center;
    gap: 1px;
  }
  .malo {
    color: var(--chyba);
  }
  .nastroje {
    display: flex;
    gap: 8px;
    justify-content: center;
  }
  .zaclona {
    position: absolute;
    inset: 0;
    z-index: 5;
    display: grid;
    place-items: center;
    padding: 12px;
  }
  .harok {
    display: grid;
    gap: 10px;
    justify-items: center;
    width: min(100%, 380px);
    max-height: 100%;
    overflow-y: auto;
    padding: 20px;
    border-radius: 26px;
    background: var(--papier);
    box-shadow: var(--hrana), var(--tien-3, var(--tien-2));
    text-align: center;
  }
  .harok h2,
  .harok p {
    margin: 0;
  }
  .harok h2 {
    font-size: var(--p-5);
  }
  .harok p {
    color: var(--text-2);
    text-wrap: pretty;
  }
  .harok .odmena,
  .odmena span {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 4px;
    color: var(--text);
    font-weight: 680;
  }
  .harok .odmena {
    gap: 10px;
  }
  .harok .nove-nadpis {
    color: var(--text);
    font-weight: 640;
  }
  .nove {
    display: flex;
    flex-wrap: wrap;
    gap: 6px 16px;
    justify-content: center;
    margin: 0;
    padding: 0;
    font-weight: 600;
    list-style: none;
  }
  .nove canvas {
    display: block;
    width: 120px;
    height: 96px;
    margin: 0 auto;
  }
  dl {
    display: grid;
    gap: 8px;
    margin: 0;
  }
  dl div {
    display: flex;
    justify-content: space-between;
    gap: 16px;
  }
  dt,
  dd {
    margin: 0;
  }
  dd {
    font-weight: 680;
  }
  .spolu {
    padding-top: 8px;
    border-top: 1px solid var(--ciara);
    font-weight: 680;
  }
  .rada {
    margin: 14px 0 0;
    color: var(--text-2);
    text-wrap: pretty;
  }
  .pre-citacku {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
  }
  /* Na šírku je mapa vľavo a ponuka vpravo. */
  @media (orientation: landscape) and (max-height: 560px), (min-width: 900px) {
    .mesto {
      display: grid;
      grid-template: auto 1fr / minmax(0, 1fr) clamp(250px, 32%, 400px);
      min-height: 0;
    }
    .sklad,
    .scena {
      grid-column: 1;
      min-height: 0;
    }
    .lupa {
      display: flex;
    }
    .panel {
      grid-row: 1 / 3;
      grid-column: 2;
      grid-template-rows: auto minmax(0, 1fr) auto;
      min-height: 0;
    }
    .ponuka {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(92px, 1fr));
      align-content: start;
      margin: 0;
      padding: 2px;
      overflow: hidden auto;
    }
    .ponuka button {
      width: 100%;
    }
  }
  /* Telefón naležato: širší panel, aby úloha mala menej riadkov a stavby tri stĺpce. */
  @media (orientation: landscape) and (max-height: 480px) and (max-width: 899px) {
    .mesto {
      grid-template-columns: minmax(0, 1fr) clamp(250px, 41%, 300px);
    }
    .lista {
      gap: 8px;
      min-height: 52px;
      padding: 5px 10px;
    }
    .opis b {
      font-size: 0.9375rem;
    }
    .opis span {
      font-size: 0.8125rem;
    }
    .ponuka canvas {
      width: 70px;
      height: 56px;
    }
  }
</style>
