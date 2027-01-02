<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Obloha nad hlavou: kam sa človek otočí, to vidí. Hviezdy, Mesiac a planéty sú tam, kde v tú chvíľu naozaj sú. -->
<script lang="ts">
  import { untrack } from 'svelte'
  import { hodina } from '../../../lib/cas'
  import { txt } from '../../../lib/vzhlad.svelte'
  import Ikona from '../../../prvky/Ikona.svelte'
  import IkonaHry from '../IkonaHry.svelte'
  import { konfety, vybuch } from '../iskry'
  import { cele, nahodaZo, novyZarodok } from '../nahoda'
  import { zbierka } from '../objavy/zbierka.svelte'
  import { malyPohyb } from '../pohyb'
  import { htxt } from '../texty.svelte'
  import { zahraj, zahrajSilno } from '../zvuky.svelte'
  import { HVIEZDY, hviezdySuhvezdia, MENA_SUHVEZDI, type MenoHviezdy, PLEJADY, SLAVNE, stredSuhvezdia, SUHVEZDIA, type Suhvezdie } from './hviezdy'
  import { kresliMesiac, kresliTeleso, pripojPlatno } from './kresli'
  import { dniOd2000, mesiac, type Miesto, mliecna, naNebi, type NaNebi, type Planeta, PLANETY, premietni, rozdiel, smerPlanety } from './obloha'
  import type { ObsahAstronoma } from './typy'

  let { obsah, miesto, kde, ukaz }: { obsah: ObsahAstronoma; miesto: Miesto; kde: string; /** Súhvezdie, na ktoré sa má obloha natočiť hneď po otvorení. */ ukaz?: Suhvezdie | undefined } = $props()
  const t = $derived(htxt().astronom)
  const DEG = 180 / Math.PI

  // Noc sa začína o 17. hodine a končí o 7. ráno; keď je práve tma, začne sa teraz.
  const zaciatokNoci = (() => {
    const d = new Date()
    if (d.getHours() < 12) d.setDate(d.getDate() - 1)
    return d.setHours(17, 0, 0, 0)
  })()
  const DLZKA = 14 * 60
  const teraz = (Date.now() - zaciatokNoci) / 60_000
  let minuta = $state(teraz >= 90 && teraz <= DLZKA - 60 ? Math.round(teraz) : 240)
  const ms = $derived(zaciatokNoci + minuta * 60_000)
  const d = $derived(dniOd2000(ms))
  let pohlad = $state.raw<NaNebi>({ vyska: 32, strana: 180 })
  let zorne = $state(74)

  type Vec = { readonly druh: 'suhvezdie'; readonly id: Suhvezdie } | { readonly druh: 'hviezda'; readonly id: MenoHviezdy } | { readonly druh: 'planeta'; readonly id: Exclude<Planeta, 'zem'> } | { readonly druh: 'mesiac'; readonly id: 'mesiac' }
  let vybrane = $state.raw<Vec>()
  let hladane = $state.raw<Vec>()
  let najdene = $state(0)
  const smer = (v: Vec): NaNebi => naNebi(v.druh === 'suhvezdie' ? stredSuhvezdia(v.id) : v.druh === 'hviezda' ? HVIEZDY[v.id] : v.druh === 'planeta' ? smerPlanety(v.id, d) : mesiac(d).smer, miesto, d)
  const popis = (v: Vec): { readonly nazov: string; readonly text: string } => (v.druh === 'suhvezdie' ? obsah.suhvezdia[v.id] : v.druh === 'hviezda' ? obsah.hviezdy[v.id]! : v.druh === 'planeta' ? obsah.planety[v.id] : obsah.mesiac)

  // ── Kresba ──
  const PRACH = (() => {
    const r = nahodaZo(2027)
    return Array.from({ length: 1100 }, () => ({ ra: r() * 360, dec: Math.asin(r() * 2 - 1) * DEG, jas: r() }))
  })()
  const MLIECNA = Array.from({ length: 120 }, (_, i) => {
    const r = nahodaZo(i + 5)
    const l = i * 3
    return { ...mliecna(l, r() * 8 - 4), sila: 0.35 + 0.65 * Math.exp(-(rozdiel(l, 10) ** 2) / 5200) + r() * 0.2, sirka: 7 + r() * 6 }
  })
  interface Stitok {
    readonly kluc: string
    readonly text: string
    readonly x: number
    readonly y: number
    readonly druh: 'strana' | 'suhvezdie' | 'teleso'
    readonly zlaty?: boolean
  }
  let stitky = $state.raw<readonly Stitok[]>([])
  let ciele: { v: Vec; x: number; y: number; r: number }[] = []
  let R = 300
  const zmes = (a: readonly number[], b: readonly number[], k: number) => `rgb(${a.map((x, i) => Math.round(x + (b[i]! - x) * k)).join(' ')})`

  function nakresli(c: CanvasRenderingContext2D, w: number, h: number): void {
    R = Math.min(w, h * 1.1) / (4 * Math.tan((zorne / 4 / 180) * Math.PI))
    const slnko = naNebi(smerPlanety('slnko', d), miesto, d)
    const noc = Math.min(1, Math.max(0, (-slnko.vyska + 2) / 14))
    const g = c.createLinearGradient(0, 0, 0, h)
    g.addColorStop(0, zmes([70, 140, 205], [7, 11, 32], noc))
    g.addColorStop(0.62, zmes([245, 170, 120], [22, 32, 74], Math.min(1, noc * 1.25)))
    g.addColorStop(1, zmes([255, 205, 140], [52, 56, 104], noc))
    c.fillStyle = g
    c.fillRect(0, 0, w, h)
    const na = (s: NaNebi): readonly [number, number] | undefined => {
      const p = premietni(s, pohlad)
      return p && [w / 2 + p[0] * R, h / 2 + p[1] * R]
    }
    const vidno = (p: readonly [number, number] | undefined, o = 30): p is readonly [number, number] => !!p && p[0] > -o && p[0] < w + o && p[1] > -o && p[1] < h + o
    for (const m of MLIECNA) {
      const p = na(naNebi(m, miesto, d))
      const q = (m.sirka / DEG) * R
      if (!vidno(p, q)) continue
      const z = c.createRadialGradient(p[0], p[1], 0, p[0], p[1], q)
      z.addColorStop(0, `rgb(176 190 255 / ${0.17 * m.sila * noc})`)
      z.addColorStop(1, 'rgb(150 165 245 / 0)')
      c.fillStyle = z
      c.fillRect(p[0] - q, p[1] - q, 2 * q, 2 * q)
    }
    for (const s of PRACH) {
      const p = na(naNebi(s, miesto, d))
      if (!vidno(p, 0)) continue
      c.fillStyle = `rgb(220 228 255 / ${(0.12 + s.jas * 0.3) * noc})`
      c.fillRect(p[0], p[1], 0.8 + s.jas * 0.6, 0.8 + s.jas * 0.6)
    }
    const nove: Stitok[] = []
    ciele = []
    const miestaHviezd = new Map(Object.values(HVIEZDY).map((s) => [s.id, na(naNebi(s, miesto, d))]))
    c.lineCap = 'round'
    for (const s of MENA_SUHVEZDI) {
      const zlate = vybrane?.id === s
      const ma = zbierka.ma('astronom', s)
      c.strokeStyle = zlate ? 'rgb(255 214 90 / 0.95)' : hladane ? 'rgb(150 180 255 / 0.1)' : `rgb(150 185 255 / ${0.42 * Math.max(0.3, noc)})`
      c.lineWidth = zlate ? 2.6 : 1.5
      for (const [a, b] of SUHVEZDIA[s]) {
        const [p, q] = [miestaHviezd.get(a), miestaHviezd.get(b)]
        if (!p || !q || (!vidno(p, 200) && !vidno(q, 200))) continue
        const dl = Math.hypot(q[0] - p[0], q[1] - p[1])
        const o = Math.min(7, dl / 4) / dl
        c.beginPath()
        c.moveTo(p[0] + (q[0] - p[0]) * o, p[1] + (q[1] - p[1]) * o)
        c.lineTo(q[0] - (q[0] - p[0]) * o, q[1] - (q[1] - p[1]) * o)
        c.stroke()
      }
      const stred = naNebi(stredSuhvezdia(s), miesto, d)
      const p = na(stred)
      if (stred.vyska > 2 && vidno(p, -20)) {
        ciele.push({ v: { druh: 'suhvezdie', id: s }, x: p[0], y: p[1], r: 46 })
        if (!hladane) nove.push({ kluc: s, text: obsah.suhvezdia[s].nazov, x: p[0], y: p[1], druh: 'suhvezdie', zlaty: zlate || ma })
      }
      for (const m of hviezdySuhvezdia(s)) {
        const q = miestaHviezd.get(m)
        if (vidno(q)) ciele.push({ v: { druh: 'suhvezdie', id: s }, x: q[0], y: q[1], r: 24 })
      }
    }
    for (const s of Object.values(HVIEZDY)) {
      const p = miestaHviezd.get(s.id)
      if (!vidno(p)) continue
      const r = Math.max(0.9, 3.5 - s.jas * 0.68)
      const f = s.farba === 'o' ? '255 196 140' : s.farba === 'm' ? '186 208 255' : '255 250 238'
      c.globalAlpha = Math.max(0.05, Math.min(1, noc * 1.5 - s.jas * 0.1))
      const z = c.createRadialGradient(p[0], p[1], 0, p[0], p[1], r * 4)
      z.addColorStop(0, `rgb(${f} / 0.6)`)
      z.addColorStop(1, `rgb(${f} / 0)`)
      c.fillStyle = z
      c.fillRect(p[0] - r * 4, p[1] - r * 4, r * 8, r * 8)
      c.fillStyle = `rgb(${f})`
      c.beginPath()
      c.arc(p[0], p[1], r, 0, 7)
      c.fill()
      c.globalAlpha = 1
      if ((SLAVNE as readonly string[]).includes(s.id)) ciele.push({ v: { druh: 'hviezda', id: s.id }, x: p[0], y: p[1], r: 15 })
    }
    const plej = na(naNebi(PLEJADY, miesto, d))
    if (vidno(plej)) {
      c.fillStyle = `rgb(205 220 255 / ${0.9 * noc})`
      for (const [x, y] of [[0, 0], [-5, 2], [4, -3], [7, 3], [-2, -5], [2, 5]] as const) (c.beginPath(), c.arc(plej[0] + x, plej[1] + y, 1, 0, 7), c.fill())
    }
    const m = mesiac(d)
    for (const id of PLANETY) {
      if (id === 'zem' || id === 'uran' || id === 'neptun') continue
      const p = na(naNebi(smerPlanety(id, d), miesto, d))
      if (!vidno(p)) continue
      const z = c.createRadialGradient(p[0], p[1], 0, p[0], p[1], 22)
      z.addColorStop(0, 'rgb(255 236 190 / 0.5)')
      z.addColorStop(1, 'rgb(255 236 190 / 0)')
      c.fillStyle = z
      c.fillRect(p[0] - 22, p[1] - 22, 44, 44)
      kresliTeleso(c, id, p[0], p[1], 7)
      ciele.push({ v: { druh: 'planeta', id }, x: p[0], y: p[1], r: 26 })
      if (!hladane) nove.push({ kluc: id, text: obsah.planety[id].nazov, x: p[0], y: p[1] + (nove.some((q) => q.druh === 'teleso' && Math.abs(q.x - p[0]) < 64 && Math.abs(q.y - p[1] - 24) < 22) ? -22 : 24), druh: 'teleso' })
    }
    const pm = na(naNebi(m.smer, miesto, d))
    if (vidno(pm, 60)) {
      const ps = na(slnko)
      kresliMesiac(c, pm[0], pm[1], 17, m.faza, ps ? Math.atan2(ps[1] - pm[1], ps[0] - pm[0]) - (m.faza <= 180 ? 0 : Math.PI) : 0)
      ciele.push({ v: { druh: 'mesiac', id: 'mesiac' }, x: pm[0], y: pm[1], r: 30 })
      if (!hladane) nove.push({ kluc: 'mesiac', text: obsah.mesiac.nazov, x: pm[0], y: pm[1] + 34, druh: 'teleso' })
    }
    zem(c, w, h, na, noc)
    for (const [i, s] of t.strany.entries()) {
      const p = na({ vyska: -5, strana: i * 45 })
      if (vidno(p, 10)) nove.push({ kluc: `s${i}`, text: s, x: p[0], y: Math.min(h - 18, p[1]), druh: 'strana' })
    }
    // Čo zakrýva zem, na to sa nedá ťuknúť ani to nemá popis.
    const obzor = (x: number, y: number) => {
      for (let a = -90; a < 90; a += 6) {
        const [p, q] = [na({ vyska: 1.5, strana: pohlad.strana + a }), na({ vyska: 1.5, strana: pohlad.strana + a + 6 })]
        if (p && q && x >= p[0] && x <= q[0]) return y < p[1] + ((q[1] - p[1]) * (x - p[0])) / (q[0] - p[0] || 1)
      }
      return y < h
    }
    ciele = ciele.filter((q) => obzor(q.x, q.y))
    stitky = nove.filter((q) => q.druh === 'strana' || (q.y > (vybrane ? 120 : 20) && q.y < h - 12 && obzor(q.x, q.y)))
  }
  /** Kopce a stromy na obzore. */
  function zem(c: CanvasRenderingContext2D, w: number, h: number, na: (s: NaNebi) => readonly [number, number] | undefined, noc: number): void {
    const vyska = (a: number, k: number) => (Math.sin((a * 3 + k * 40) / DEG) * 1.4 + Math.sin((a * 7 + k * 90) / DEG) * 0.8 + Math.sin((a * 16) / DEG) * 0.35) * (k ? 1 : 1.5) + (k ? -1.2 : 1.6)
    for (const [k, den, tma] of [[0, [120, 150, 140], [20, 30, 58]], [1, [60, 96, 72], [9, 17, 30]]] as const) {
      c.fillStyle = zmes(den, tma, noc)
      c.beginPath()
      let prvy = true
      for (let a = -100; a <= 100; a += 1.5) {
        const p = na({ vyska: vyska(pohlad.strana + a, k), strana: pohlad.strana + a })
        if (!p) continue
        if (prvy) c.moveTo(p[0], p[1])
        else c.lineTo(p[0], p[1])
        prvy = false
      }
      c.lineTo(w + 900, h + 900)
      c.lineTo(-900, h + 900)
      c.fill()
      if (k === 0) continue
      for (let i = 0; i < 90; i++) {
        const a = i * 4 + Math.sin(i * 12.9) * 1.7
        if (Math.abs(rozdiel(a, pohlad.strana)) > 75 || Math.sin(i * 7.3) < -0.25) continue
        const [p, q] = [na({ vyska: vyska(a, 1) - 0.4, strana: a }), na({ vyska: vyska(a, 1) + 2.6 + Math.sin(i * 3.1) * 1.1, strana: a })]
        if (!p || !q) continue
        const s = (p[1] - q[1]) * 0.24
        c.beginPath()
        for (const [o, r] of [[0, 0.42], [0.3, 0.72], [0.6, 1]] as const) {
          const y = q[1] + (p[1] - q[1]) * o
          c.moveTo(q[0], y)
          c.lineTo(q[0] + s * r, y + (p[1] - q[1]) * 0.42)
          c.lineTo(q[0] - s * r, y + (p[1] - q[1]) * 0.42)
        }
        c.fill()
      }
    }
  }

  let prekresli: (() => void) | undefined
  let platnoPrvok: HTMLCanvasElement | undefined
  const pripoj = (p: HTMLCanvasElement) => {
    platnoPrvok = p
    const x = pripojPlatno(p, nakresli)
    prekresli = x.znova
    return () => ((prekresli = undefined), x.zrus())
  }
  $effect(() => {
    void [d, pohlad, zorne, vybrane, hladane, obsah, miesto, t]
    untrack(() => prekresli?.())
  })

  // ── Otáčanie ──
  let prsty = new Map<number, readonly [number, number]>()
  let cesta = 0
  const oto = (dx: number, dy: number) => {
    const k = DEG / R
    pohlad = { strana: (((pohlad.strana - (dx * k) / Math.max(0.35, Math.cos(pohlad.vyska / DEG))) % 360) + 360) % 360, vyska: Math.min(82, Math.max(14, pohlad.vyska + dy * k)) }
  }
  const priblizenie = (k: number) => (zorne = Math.min(110, Math.max(28, zorne * k)))
  let let_ = 0
  function dole(e: PointerEvent) {
    cancelAnimationFrame(let_)
    ;(e.currentTarget as Element).setPointerCapture(e.pointerId)
    prsty.set(e.pointerId, [e.clientX, e.clientY])
    if (prsty.size === 1) cesta = 0
  }
  function pohyb(e: PointerEvent) {
    const pred = prsty.get(e.pointerId)
    if (!pred) return
    if (prsty.size === 2) {
      const druhy = [...prsty].find(([id]) => id !== e.pointerId)![1]
      const [a, b] = [Math.hypot(pred[0] - druhy[0], pred[1] - druhy[1]), Math.hypot(e.clientX - druhy[0], e.clientY - druhy[1])]
      if (a > 10 && b > 10) priblizenie(a / b)
      cesta = 99
    } else {
      cesta += Math.hypot(e.clientX - pred[0], e.clientY - pred[1])
      if (cesta > 6) oto(e.clientX - pred[0], e.clientY - pred[1])
    }
    prsty.set(e.pointerId, [e.clientX, e.clientY])
  }
  function hore(e: PointerEvent) {
    if (!prsty.delete(e.pointerId) || cesta > 6 || e.type === 'pointercancel') return
    const b = platnoPrvok!.getBoundingClientRect()
    const [x, y] = [e.clientX - b.left, e.clientY - b.top]
    const blizko = ciele.map((q) => ({ q, v: Math.hypot(q.x - x, q.y - y) / q.r })).filter((q) => q.v < 1)
    if (hladane) {
      const h = hladane
      if (blizko.some(({ q }) => q.v.id === h.id)) trafil(h, e.clientX, e.clientY)
      else zahraj('zle')
      return
    }
    // Hviezda a planéta majú prednosť pred súhvezdím, v ktorom sú.
    const v = blizko.sort((a, c) => Number(a.q.v.druh === 'suhvezdie') - Number(c.q.v.druh === 'suhvezdie') || a.v - c.v)[0]?.q.v
    vyber(v)
  }
  function vyber(v: Vec | undefined) {
    vybrane = v
    if (!v) return
    zahraj('vyber')
    if (v.druh !== 'hviezda') zbierka.objav('astronom', v.id)
    if (smer(v).vyska > 5) kamSaPozriet(v)
  }
  function kamSaPozriet(v: Vec): void {
    const [od, kam] = [pohlad, smer(v)]
    const ciel = { vyska: Math.min(75, Math.max(22, kam.vyska + 3)), strana: kam.strana }
    const zaciatok = performance.now()
    cancelAnimationFrame(let_)
    const krok = (ted: number) => {
      const k = malyPohyb() ? 1 : Math.min(1, (ted - zaciatok) / 1100)
      const s = k * k * (3 - 2 * k)
      pohlad = { vyska: od.vyska + (ciel.vyska - od.vyska) * s, strana: (od.strana + rozdiel(ciel.strana, od.strana) * s + 360) % 360 }
      if (k < 1) let_ = requestAnimationFrame(krok)
    }
    let_ = requestAnimationFrame(krok)
  }

  // Čo práve nie je nad obzorom, tomu sa posunie čas na chvíľu, keď je v túto noc najvyššie.
  untrack(() => {
    if (!ukaz) return
    const v: Vec = { druh: 'suhvezdie', id: ukaz }
    if (smer(v).vyska < 20) {
      const c = stredSuhvezdia(ukaz)
      const vyska = (m: number) => naNebi(c, miesto, dniOd2000(zaciatokNoci + m * 60_000)).vyska
      minuta = Array.from({ length: DLZKA / 15 - 15 }, (_, i) => 60 + i * 15).reduce((a, b) => (vyska(b) > vyska(a) ? b : a))
    }
    const s = smer(v)
    pohlad = { vyska: Math.min(75, Math.max(22, s.vyska - 2)), strana: s.strana }
    vybrane = v
  })

  // ── Hľadanie ──
  const nahoda = nahodaZo(novyZarodok())
  const naHladanie = $derived<readonly Vec[]>([
    ...MENA_SUHVEZDI.map((id): Vec => ({ druh: 'suhvezdie', id })),
    ...(['venusa', 'mars', 'jupiter', 'saturn'] as const).map((id): Vec => ({ druh: 'planeta', id })),
    { druh: 'mesiac', id: 'mesiac' },
  ].filter((v) => smer(v as Vec).vyska > (v.druh === 'suhvezdie' ? 16 : 7)) as Vec[])
  function dalsie() {
    const moznosti = naHladanie.filter((v) => v.id !== hladane?.id && v.id !== vybrane?.id)
    vybrane = undefined
    hladane = moznosti[cele(moznosti.length, nahoda)]
    zahraj('otoc')
  }
  function trafil(v: Vec, x: number, y: number) {
    hladane = undefined
    vybrane = v
    najdene++
    zbierka.objav('astronom', v.id)
    zahrajSilno('hviezda')
    vybuch(x, y, { pocet: 26, sila: 260, tvar: 'hviezda', velkost: 6 })
    if (najdene % 5 === 0) konfety()
  }
  const kluce = (e: KeyboardEvent) => {
    const [x, y] = ({ ArrowLeft: [60, 0], ArrowRight: [-60, 0], ArrowUp: [0, 50], ArrowDown: [0, -50] } as Record<string, readonly [number, number]>)[e.key] ?? [0, 0]
    if (x || y) (e.preventDefault(), oto(x, y))
    else if (e.key === '+') priblizenie(0.85)
    else if (e.key === '-') priblizenie(1.18)
  }
  const opis = $derived.by(() => {
    const v = hladane ?? vybrane
    return v ? t.strany[Math.round(smer(v).strana / 45) % 8]! : ''
  })
</script>

<div class="obloha">
  <div class="okno">
    <!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions, a11y_no_interactive_element_to_noninteractive_role -->
    <canvas {@attach pripoj} tabindex="0" role="img" aria-label={t.platno} onpointerdown={dole} onpointermove={pohyb} onpointerup={hore} onpointercancel={hore} onkeydown={kluce} onwheel={(e) => (e.preventDefault(), priblizenie(e.deltaY > 0 ? 1.08 : 0.92))}></canvas>
    <div class="stitky" aria-hidden="true">{#each stitky as s (s.kluc)}<span class={s.druh} class:zlaty={s.zlaty} style:translate="{s.x}px {s.y}px"><b>{s.text}</b></span>{/each}</div>
    {#if hladane}
      <p class="harok uloha" role="status">{t.najdi} <b>{popis(hladane).nazov}</b></p>
    {:else if vybrane}
      {@const v = vybrane}
      <section class="harok karta" role="status">
        <div><b>{popis(v).nazov}</b><span class="tlmene">{smer(v).vyska > 0 ? t.kdeJe(opis, Math.round(smer(v).vyska)) : t.podObzorom}</span></div>
        <p>{popis(v).text}</p>
        <button type="button" class="tl-ikona" aria-label={txt().spolocne.zavriet} onclick={() => (vybrane = undefined)}><Ikona meno="zavriet" /></button>
      </section>
    {/if}
    <div class="lupa"><button type="button" class="tl-ikona" aria-label={t.blizsie} onclick={() => priblizenie(0.75)}>+</button><button type="button" class="tl-ikona" aria-label={t.dalej} onclick={() => priblizenie(1.33)}>−</button></div>
  </div>
  <div class="harok ovladanie">
    <label><span class="cas cisla">{hodina(ms, txt())}</span><input type="range" min="0" max={DLZKA} step="5" bind:value={minuta} aria-label={t.cas} aria-valuetext={hodina(ms, txt())} /></label>
    <div class="tlacidla">
      {#if hladane}<button type="button" class="tl" onclick={() => (kamSaPozriet(hladane!), zahraj('pomoc'))}><IkonaHry meno="pomoc" />{htxt().stol.pomoc}</button><button type="button" class="tl" onclick={() => (hladane = undefined)}>{t.dost}</button>
      {:else}<button type="button" class="tl hlavne" disabled={naHladanie.length < 2} onclick={dalsie}><IkonaHry meno="hviezdicka" />{vybrane && najdene > 0 ? t.hladatDalsie : t.hladat}</button>{/if}
      <span class="kde male tlmene">{kde}</span>
    </div>
  </div>
</div>

<style>
  .obloha {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .okno {
    position: relative;
    flex: 1;
    min-height: 220px;
    border-radius: 24px;
    box-shadow: var(--tien-2);
    overflow: hidden;
  }
  canvas {
    display: block;
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    filter: var(--cf);
    touch-action: none;
    cursor: grab;
  }
  canvas:active {
    cursor: grabbing;
  }
  .stitky {
    position: absolute;
    inset: 0;
    pointer-events: none;
  }
  .stitky span {
    position: absolute;
    top: 0;
    left: 0;
  }
  .stitky b {
    display: block;
    padding: 2px 9px;
    border-radius: 99px;
    background: #16204a;
    color: #d7e2ff;
    font-size: 0.75rem;
    font-weight: 620;
    line-height: 1.35;
    white-space: nowrap;
    translate: -50% -50%;
  }
  .stitky .zlaty b {
    background: #4a3a0c;
    color: #ffe08a;
  }
  .stitky .teleso b {
    background: #fff3d6;
    color: #4a3408;
  }
  .stitky .strana b {
    min-width: 34px;
    padding: 5px 10px;
    background: #f5f7ff;
    color: #17204a;
    font-size: 0.875rem;
    font-weight: 760;
    text-align: center;
  }
  .uloha {
    position: absolute;
    top: 10px;
    left: 50%;
    margin: 0;
    padding: 10px 20px;
    border-radius: 99px;
    white-space: nowrap;
    translate: -50% 0;
  }
  .karta {
    position: absolute;
    top: 10px;
    right: 10px;
    left: 10px;
    display: grid;
    gap: 4px;
    max-width: 460px;
    margin: 0 auto;
    padding: 12px 52px 12px 16px;
    border-radius: 20px;
    line-height: 1.35;
  }
  .karta div {
    display: flex;
    flex-wrap: wrap;
    gap: 0 10px;
    align-items: baseline;
  }
  .karta div b {
    font-size: 1.125rem;
  }
  .karta div span {
    font-size: 0.875rem;
  }
  .karta p {
    margin: 0;
    font-size: 0.9375rem;
  }
  .karta button {
    position: absolute;
    top: 4px;
    right: 4px;
  }
  .lupa {
    position: absolute;
    right: 10px;
    bottom: 10px;
    display: grid;
    gap: 6px;
  }
  .lupa button {
    border-radius: 14px;
    background: var(--papier);
    box-shadow: var(--tien-1);
    font-size: 1.5rem;
    font-weight: 600;
  }
  .ovladanie {
    display: grid;
    flex: none;
    grid-template-columns: minmax(0, 1fr);
    gap: 8px;
    padding: 10px 14px;
    border-radius: 20px;
  }
  label {
    display: flex;
    gap: 12px;
    align-items: center;
  }
  .cas {
    min-width: 3.6em;
    font-size: 1.25rem;
    font-weight: 700;
  }
  input {
    flex: 1;
    min-width: 0;
    min-height: 44px;
    accent-color: var(--pero);
  }
  .tlacidla {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    align-items: center;
  }
  .tlacidla .tl {
    flex: 1 1 auto;
  }
  .kde {
    flex: 0 1 auto;
    margin-left: auto;
    text-align: right;
    line-height: 1.2;
  }
  @media (orientation: landscape) and (max-height: 520px) {
    .ovladanie {
      display: flex;
      align-items: center;
      padding-block: 4px;
    }
    label {
      flex: 1;
    }
    .okno {
      min-height: 150px;
    }
  }
</style>
