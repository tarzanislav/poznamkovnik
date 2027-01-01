<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Stôl s kartami pre hry jedného: rozdanie, lety kariet, ťuknutie a ťahanie, pomoc, späť a kaskáda pri výhre. Pravidlá
     dostane od hry (karty/pasians.ts), sám o žiadnej hre nič nevie. -->
<script lang="ts">
  import { onDestroy, untrack } from 'svelte'
  import { oznam } from '../../../lib/toasty.svelte'
  import { premysli } from '../hladanie'
  import { nahodaZo, novyZarodok } from '../nahoda'
  import Nastroj from '../Nastroj.svelte'
  import { animuj, malyPohyb, pockaj } from '../pohyb'
  import type { Stol } from '../rozhranie'
  import { htxt } from '../texty.svelte'
  import Udaj from '../Udaj.svelte'
  import { vybuch } from '../iskry'
  import { casom } from '../zaznam'
  import { zahraj, zahrajSilno } from '../zvuky.svelte'
  import Karta from './Karta.svelte'
  import { farba, hodnota, ZNAKY } from './karty'
  import Kresby from './Kresby.svelte'
  import { jeStav, najlepsieMiesto, type Pravidla, type Presun, type StavKariet, urob } from './pasians'

  interface Ulozene {
    readonly zarodok: number
    readonly stav: StavKariet
    readonly spat: readonly StavKariet[]
    readonly pomoci?: number
  }
  let { stol, pravidla: p, najviacKarta = 104 }: { stol: Stol<Ulozene>; pravidla: Pravidla; najviacKarta?: number } = $props()

  const t = $derived(htxt().karty)
  const s = $derived(htxt().stol)
  const { volby, ulozene } = untrack(() => stol)
  const zaklad = untrack(() => p)
  const zarodok = ulozene?.zarodok ?? novyZarodok()
  const zaciatok = zaklad.rozdaj(nahodaZo(zarodok), volby)
  const pokracuje = ulozene !== undefined && jeStav(ulozene.stav, zaciatok)

  let stav = $state.raw<StavKariet>(pokracuje ? ulozene.stav : zaciatok)
  let spat = $state.raw<readonly StavKariet[]>(pokracuje ? (ulozene.spat ?? []).filter((x) => jeStav(x, zaciatok)) : [])
  let [sirka, vyska] = $state([0, 0])
  let rozdava = $state(!pokracuje && !malyPohyb())
  /** Karty, ktoré práve letia; ležia nad ostatnými. */
  let leti = $state.raw<ReadonlySet<number>>(new Set())
  let rada = $state.raw<{ readonly karty: ReadonlySet<number>; readonly kopa: number; readonly tah?: Presun }>()
  let samoBezi = $state(false)
  let pomoci = ulozene?.pomoci ?? 0
  let hotovo = $state(false)
  let plocha: HTMLElement
  let zije = true
  onDestroy(() => (zije = false))

  // ─────────── rozloženie ───────────

  const medzera = $derived(Math.max(3, Math.min(14, sirka * 0.011)))
  const kw = $derived(Math.max(20, Math.min(najviacKarta, (sirka - medzera * (p.stlpcov + 1)) / p.stlpcov, vyska * 0.2)))
  const kh = $derived(kw * 1.4)
  const vlavo = $derived((sirka - p.stlpcov * kw - (p.stlpcov - 1) * medzera) / 2)
  const hore = $derived(Math.max(6, medzera))
  const druhyRad = $derived(hore + kh + Math.max(10, kw * 0.2))
  const xKopy = (i: number) => vlavo + p.miesta[i]!.stlpec * (kw + medzera)
  const yKopy = (i: number) => (p.miesta[i]!.rad === 0 ? hore : druhyRad)

  interface Miesto {
    readonly k: number
    readonly kopa: number
    readonly i: number
    readonly x: number
    readonly y: number
    readonly licom: boolean
    readonly vidno: boolean
  }
  const miesta = $derived.by(() => {
    const von = new Map<number, Miesto>()
    stav.kopy.forEach((kopa, n) => {
      const vejar = p.miesta[n]!.vejar
      const pocet = kopa.karty.length
      // Dlhý stĺpec sa stlačí, aby sa celý zmestil na stôl.
      const [rub, lic] = [kw * 0.2, kw * (vyska > kh * 9 ? 0.72 : vyska > kh * 7 ? 0.62 : 0.5)]
      const licom = Math.max(0, pocet - kopa.rubom - 1)
      const chce = Math.min(kopa.rubom, pocet - 1) * rub + licom * lic
      const stlac = vejar === 'dole' && chce > 0 ? Math.min(1, (vyska - yKopy(n) - kh - 8) / chce) : 1
      let y = yKopy(n)
      const prvaVidna = vejar === 'vpravo' ? pocet - Math.max(1, stav.vidno ?? 1) : 0
      kopa.karty.forEach((k, i) => {
        const x = xKopy(n) + (vejar === 'vpravo' ? Math.max(0, i - Math.max(0, prvaVidna)) * kw * 0.4 : vejar ? 0 : Math.min(3, (i / Math.max(1, pocet)) * 3))
        von.set(k, { k, kopa: n, i, x, y: vejar === 'dole' ? y : y - (vejar ? 0 : Math.min(3, (i / Math.max(1, pocet)) * 3)), licom: i >= kopa.rubom, vidno: vejar === 'dole' || i >= pocet - (vejar ? 4 : 3) })
        if (vejar === 'dole') y += (i < kopa.rubom ? rub : lic) * stlac
      })
    })
    return von
  })
  const karty = $derived([...miesta.values()])
  // Poradie prvkov sa nemení, inak by prehliadač rozbehnuté lety prerušil.
  const poradie = zaciatok.kopy.flatMap((k) => k.karty)
  const zasoba = zaklad.miesta.findIndex((_, i) => zaciatok.kopy[i]!.druh === 'zasoba')
  const odkialSaRozdava = $derived(zasoba >= 0 ? { x: xKopy(zasoba), y: yKopy(zasoba) } : { x: sirka / 2 - kw / 2, y: vyska + 10 })

  $effect(() => {
    if (!sirka || !rozdava) return
    void (async () => {
      zahraj('zamiesaj')
      await pockaj(60)
      rozdava = false
      oneskorenie = true
      await pockaj(poradie.length * 14 + 420)
      oneskorenie = false
    })()
  })
  let oneskorenie = $state(false)

  // ─────────── ťahy ───────────

  const menoKarty = (k: number) => {
    const z = ZNAKY[hodnota(k)]!
    return `${(t.figury as Readonly<Record<string, string>>)[z] ?? z} ${t.farby[`f${farba(k)}` as 'f0']}`
  }

  function zmen(novy: StavKariet, zvuk = true) {
    const pred = miesta
    const stary = stav
    stav = novy
    rada = undefined
    leti = new Set([...miesta.values()].filter((m) => pred.get(m.k)!.kopa !== m.kopa).map((m) => m.k))
    const moje = leti
    setTimeout(() => leti === moje && (leti = new Set()), 330)
    if (zvuk) {
      const naCiel = novy.kopy.some((k, i) => k.druh === 'ciel' && k.karty.length > stary.kopy[i]!.karty.length)
      const odkryta = karty.some((m) => m.licom && !pred.get(m.k)!.licom)
      zahraj(odkryta ? 'otoc' : 'poloz')
      if (naCiel) {
        const n = novy.kopy.findIndex((k, i) => k.druh === 'ciel' && k.karty.length > stary.kopy[i]!.karty.length)
        const [celkom, prirastok] = [novy.kopy.reduce((x, k) => x + (k.druh === 'ciel' ? k.karty.length : 0), 0), novy.kopy[n]!.karty.length - stary.kopy[n]!.karty.length]
        setTimeout(() => {
          if (!zije) return
          if (prirastok > 1) zahrajSilno('hviezda')
          else zahraj('bod', celkom)
          const o = plocha.getBoundingClientRect()
          vybuch(o.left + xKopy(n) + kw / 2, o.top + yKopy(n) + kh / 2, { pocet: prirastok > 1 ? 26 : 9, sila: prirastok > 1 ? 240 : 110, kruh: prirastok > 1 })
        }, malyPohyb() ? 0 : 210)
      }
    }
  }
  function zahrajTah(novy: StavKariet) {
    spat = [...spat.slice(-399), stav]
    zmen(novy)
    if (p.vyhra(stav)) void vyhra()
    else {
      uloz()
      void dokladaj()
    }
  }
  const uloz = () => stol.uloz({ zarodok, stav, spat: spat.slice(-30), pomoci })

  /**
   * Karty, ktoré už nikto nebude potrebovať, idú na cieľ samy; na konci hry všetky. Patria k ťahu, po ktorom prišli:
   * Vrátiť ich vezme späť naraz s ním, a keď sa stôl medzitým zmení, dokladanie prestane.
   */
  async function dokladaj(vsetko = false) {
    if (samoBezi) return
    samoBezi = true
    if (vsetko) spat = [...spat.slice(-399), stav]
    for (;;) {
      const dohra = p.dohraSa?.(stav) === true
      const krok = p.samoStale || dohra || vsetko ? p.samo?.(stav, dohra || vsetko) : undefined
      if (!krok) break
      const pred = stav
      await pockaj(dohra ? 95 : 260)
      if (!zije || hotovo || stav !== pred) return
      zmen(urob(p, stav, krok))
      if (p.vyhra(stav)) return void vyhra()
      uloz()
    }
    samoBezi = false
  }

  function tukni(m: Miesto) {
    if (samoBezi || hotovo) return
    if (stav.kopy[m.kopa]!.druh === 'zasoba') return zoZasoby()
    // Karta, ktorú práve ukázala pomoc, ide tam, kam ukázala.
    const kam = rada?.tah?.z === m.kopa && rada.tah.od === m.i ? rada.tah : najlepsieMiesto(p, stav, m.kopa, m.i)
    if (kam) return zahrajTah(urob(p, stav, kam))
    if (!m.licom) return
    zahraj('zle')
    void animuj(prvok(m.k)?.firstElementChild, [{ transform: 'none' }, { transform: 'translateX(-5%)' }, { transform: 'translateX(5%)' }, { transform: 'none' }], { duration: 200 })
  }
  function zoZasoby() {
    if (samoBezi || hotovo || !p.zoZasoby) return
    const novy = p.zoZasoby(stav, volby)
    if (novy) zahrajTah(novy)
    else {
      zahraj('zle')
      if (stav.kopy.some((k) => k.druh === 'zasoba' && k.karty.length > 0)) oznam(t.prazdnyStlpec)
    }
  }
  function vrat() {
    const pred = spat.at(-1)
    if (!pred || hotovo) return
    samoBezi = false
    spat = spat.slice(0, -1)
    zmen({ ...pred, tahy: stav.tahy + 1 }, false)
    zahraj('spat')
    uloz()
  }
  let hlada = $state(false)
  async function porad() {
    const pre = stav
    let r = p.rada(pre, volby)
    if (typeof r === 'object' && 'next' in r) {
      hlada = true
      r = await premysli(r, 6000, () => !zije || stav !== pre)
      hlada = false
      if (stav !== pre || !zije) return
    }
    if (!r) return void (zahraj('zle'), oznam(t.nietTahu))
    zahraj('pomoc')
    pomoci++
    rada = r === 'zasoba' ? { karty: new Set(stav.kopy[zasoba]!.karty.slice(-1)), kopa: zasoba } : { karty: new Set([...stav.kopy[r.z]!.karty.slice(r.od), ...stav.kopy[r.na]!.karty.slice(-1)]), kopa: r.na, tah: r }
    const moja = rada
    setTimeout(() => rada === moja && (rada = undefined), 2600)
  }
  const daSaDolozit = $derived(!samoBezi && p.samo?.(stav, true) !== undefined)

  // ─────────── prst a myš ───────────

  let tah = $state.raw<{ readonly karty: readonly number[]; readonly dx: number; readonly dy: number }>()
  let stlacene: { m: Miesto; x: number; y: number; ukazovatel: number; smie: boolean } | undefined
  function dole(e: PointerEvent, k: number) {
    if (stlacene || hotovo || e.button > 0) return
    const m = miesta.get(k)!
    stlacene = { m, x: e.clientX, y: e.clientY, ukazovatel: e.pointerId, smie: !samoBezi && p.smieVziat(stav, m.kopa, m.i) }
    ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
  }
  function pohyb(e: PointerEvent) {
    const z = stlacene
    if (!z?.smie || e.pointerId !== z.ukazovatel) return
    const [dx, dy] = [e.clientX - z.x, e.clientY - z.y]
    if (!tah && Math.hypot(dx, dy) < 6) return
    if (!tah) zahraj('vyber')
    tah = { karty: stav.kopy[z.m.kopa]!.karty.slice(z.m.i), dx, dy }
  }
  function pusti(e: PointerEvent) {
    const z = stlacene
    if (!z || e.pointerId !== z.ukazovatel) return
    stlacene = undefined
    const bolo = tah
    tah = undefined
    if (!bolo) return tukni(z.m)
    const [x, y] = [z.m.x + bolo.dx, z.m.y + bolo.dy]
    const ciele = stav.kopy
      .map((kopa, na) => {
        const posl = kopa.karty.at(-1)
        const yy = posl === undefined ? yKopy(na) : miesta.get(posl)!.y
        return { na, d: Math.abs(xKopy(na) - x), zvislo: y - yy }
      })
      .filter((c) => c.na !== z.m.kopa && c.d < kw * 0.85 && c.zvislo > -kh * 0.9 && c.zvislo < kh * 1.4 && p.smiePolozit(stav, { z: z.m.kopa, od: z.m.i, na: c.na }))
      .sort((a, b) => a.d - b.d)
    if (ciele[0]) return zahrajTah(urob(p, stav, { z: z.m.kopa, od: z.m.i, na: ciele[0].na }))
    leti = new Set(bolo.karty)
    setTimeout(() => (leti = new Set()), 300)
    zahraj('spat')
  }
  function zrus() {
    stlacene = undefined
    tah = undefined
  }
  const prvok = (k: number) => plocha.querySelector<HTMLElement>(`[data-k="${k}"]`)

  // ─────────── výhra ───────────

  /** Karty z cieľov poskáču po stole a vyletia von. */
  async function vyhra() {
    hotovo = true
    samoBezi = false
    const tahy = stav.tahy
    if (malyPohyb()) return stol.koniec({ vyhra: true, hodnota: tahy, pomoci }, 300)
    await pockaj(420)
    const rad = stav.kopy.flatMap((k) => (k.druh === 'ciel' ? [k.karty] : []))
    const n = Math.max(...rad.map((k) => k.length))
    let i = 0
    for (let h = 1; h <= n; h++) {
      for (const k of rad) {
        const id = k[k.length - h]
        if (id === undefined || i > 60) continue
        const m = miesta.get(id)!
        const kroky: Keyframe[] = []
        let [x, y, vy] = [m.x, m.y, -kh * (0.5 + Math.random() * 3)]
        const vx = (Math.random() < 0.5 ? -1 : 1) * sirka * (0.62 + Math.random() * 0.5)
        for (let c = 0; c <= 44; c++) {
          kroky.push({ transform: `translate(${x}px, ${y}px) rotate(${((x - m.x) / sirka) * 40}deg)` })
          x += vx * 0.045
          vy += vyska * 2.7 * 0.045
          y += vy * 0.045
          if (y > vyska - kh) [y, vy] = [vyska - kh, -Math.abs(vy) * 0.74]
        }
        const el = prvok(id)
        if (el) el.style.zIndex = String(3000 + i)
        el?.animate(kroky, { duration: 1980, delay: i * 48, fill: 'forwards', easing: 'linear' })
        if (i % 4 === 0) setTimeout(() => zije && zahraj('vyber'), i * 48)
        i++
      }
    }
    stol.koniec({ vyhra: true, hodnota: tahy, pomoci }, Math.min(3000, i * 48 + 700))
  }
</script>

<div class="stol">
  <Kresby />
  <div class="udaje">
    <Udaj ikona="hodiny" popis={s.cas} hodnota={casom(stol.sekund)} />
    <Udaj popis={s.tahy} hodnota={stav.tahy} />
  </div>
  <div class="sukno" bind:this={plocha} bind:clientWidth={sirka} bind:clientHeight={vyska} style:--kw="{kw}px" style:--kh="{kh}px">
    {#if sirka > 0}
      {#each stav.kopy as kopa, i (i)}
        {#if kopa.druh === 'zasoba'}
          <button type="button" class="miesto zasoba" class:rada={rada?.kopa === i} aria-label={t.zasoba(kopa.karty.length)} style:transform="translate({xKopy(i)}px, {yKopy(i)}px)" onclick={zoZasoby}>
            {#if p.zoZasoby?.(stav, volby)}<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12a7 7 0 1 0 2.2-5.1L4.800 9.200M4.500 4.800v4.500H9" /></svg>{/if}
          </button>
        {:else if p.miesta[i]!.vejar !== 'vpravo'}
          <span class="miesto" class:rada={rada?.kopa === i} style:transform="translate({xKopy(i)}px, {yKopy(i)}px)" aria-hidden="true">
            {#if kopa.druh === 'ciel'}<b>{p.zaciatokCiela}</b>{/if}
          </span>
        {/if}
      {/each}
      {#each poradie as k, n (k)}
        {@const m = miesta.get(k)!}
        {@const d = tah?.karty.includes(k) ? tah : undefined}
        {@const vzata = d !== undefined}
        {@const horna = m.licom && stav.kopy[m.kopa]!.druh !== 'zasoba' && (stav.kopy[m.kopa]!.druh === 'stol' || m.i === stav.kopy[m.kopa]!.karty.length - 1)}
        <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
        <div
          class="karta" class:vzata class:leti={leti.has(k)} class:rada={rada?.karty.has(k)} data-k={k}
          style:transform={rozdava ? `translate(${odkialSaRozdava.x}px, ${odkialSaRozdava.y}px)` : `translate(${m.x + (d?.dx ?? 0)}px, ${m.y + (d?.dy ?? 0)}px)`}
          style:z-index={(vzata ? 2000 : leti.has(k) ? 1000 : 1) + m.i} style:transition-delay={oneskorenie ? `${n * 14}ms` : undefined}
          style:visibility={m.vidno || hotovo || leti.has(k) ? undefined : 'hidden'}
          role={horna ? 'button' : 'presentation'} tabindex={horna ? 0 : undefined} aria-label={horna ? menoKarty(k) : undefined}
          onpointerdown={(e) => dole(e, k)} onpointermove={pohyb} onpointerup={pusti} onpointercancel={zrus}
          onkeydown={(e) => (e.key === 'Enter' || e.key === ' ') && horna && (e.preventDefault(), tukni(m))}
        >
          <div class="telo">{#key m.licom}<div class="strana"><Karta {k} licom={m.licom} /></div>{/key}</div>
        </div>
      {/each}
    {/if}
  </div>
  <div class="nastroje">
    <Nastroj ikona="spat" text={s.vratit} klik={vrat} vypnute={spat.length === 0 || hotovo} />
    <Nastroj ikona="pomoc" text={s.pomoc} klik={porad} vypnute={hotovo || samoBezi || hlada} />
    {#if p.samo}<Nastroj ikona="hore" text={t.dolozit} klik={() => void dokladaj(true)} vypnute={!daSaDolozit || hotovo} />{/if}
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
  /* Zamatový stôl v zelenej hry; svetlo padá zhora. */
  .sukno {
    position: relative;
    isolation: isolate;
    flex: 1;
    min-height: 0;
    overflow: hidden;
    border-radius: 20px;
    background:
      radial-gradient(120% 80% at 50% 0%, oklch(100% 0 0 / 0.2), transparent 60%),
      radial-gradient(140% 120% at 50% 40%, transparent 55%, oklch(15% 0.03 170 / 0.45)),
      repeating-linear-gradient(48deg, oklch(100% 0 0 / 0.014) 0 1px, transparent 1px 3px),
      linear-gradient(175deg, oklch(56% calc(0.085 * var(--cs)) 168), oklch(43% calc(0.075 * var(--cs)) 172));
    box-shadow: inset 0 2px 10px oklch(12% 0.03 170 / 0.45), inset 0 0 0 1px oklch(20% 0.03 170 / 0.35), var(--tien-1);
    touch-action: none;
  }
  :global([data-rezim='noc']) .sukno {
    background:
      radial-gradient(120% 80% at 50% 0%, oklch(100% 0 0 / 0.09), transparent 60%),
      radial-gradient(140% 120% at 50% 40%, transparent 50%, oklch(8% 0.02 170 / 0.5)),
      repeating-linear-gradient(48deg, oklch(100% 0 0 / 0.012) 0 1px, transparent 1px 3px),
      linear-gradient(175deg, oklch(37% calc(0.06 * var(--cs)) 170), oklch(27% calc(0.05 * var(--cs)) 174));
  }
  .miesto,
  .karta {
    position: absolute;
    top: 0;
    left: 0;
    width: var(--kw);
    height: var(--kh);
    min-height: 0;
  }
  .miesto {
    display: grid;
    place-items: center;
    padding: 0;
    border: 0;
    border-radius: calc(var(--kw) * 0.1);
    background: oklch(20% 0.03 170 / 0.18);
    box-shadow: inset 0 0 0 1.5px oklch(100% 0 0 / 0.26), inset 0 2px 5px oklch(12% 0.03 170 / 0.35);
    color: oklch(100% 0 0 / 0.42);
  }
  .miesto b {
    font-size: calc(var(--kw) * 0.5);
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
    box-shadow: inset 0 0 0 3px #ffe27a, 0 0 14px #ffe27a;
  }
  .karta {
    border-radius: calc(var(--kw) * 0.1);
    cursor: pointer;
    touch-action: none;
    transition: transform calc(var(--pohyb) * 1.2) cubic-bezier(0.25, 0.75, 0.3, 1);
  }
  .telo,
  .strana {
    position: absolute;
    inset: 0;
    border-radius: inherit;
    transition: transform var(--rychlo) var(--krivka);
  }
  .strana {
    border-radius: inherit;
    box-shadow: 0 1px 2px rgb(8 20 16 / 0.34);
    animation: otoc calc(var(--pohyb) * 0.83) var(--krivka);
  }
  .leti .strana {
    box-shadow: 0 10px 18px rgb(8 20 16 / 0.36);
  }
  .vzata {
    transition-duration: 0s;
    cursor: grabbing;
  }
  .vzata .strana {
    box-shadow: 0 16px 26px rgb(8 20 16 / 0.42);
  }
  .vzata .telo {
    transform: scale(1.06);
  }
  .karta.rada::after {
    position: absolute;
    inset: -2px;
    border-radius: calc(var(--kw) * 0.12);
    box-shadow: 0 0 0 3px #ffe27a, 0 0 16px 2px #ffcf4d;
    content: '';
    animation: ziar calc(var(--pohyb) * 2.6) ease-in-out infinite alternate;
  }
  .karta:focus-visible {
    outline: 3px solid #ffe27a;
    outline-offset: 1px;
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
