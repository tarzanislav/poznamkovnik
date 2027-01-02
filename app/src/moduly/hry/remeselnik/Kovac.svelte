<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Kováč: železo sa nahreje vo vyhni, kuje sa, kým žiari, a hotové sa ochladí vo vode. -->
<script lang="ts">
  import { onDestroy, untrack } from 'svelte'
  import { konfety } from '../iskry'
  import Odznova from '../objavy/Odznova.svelte'
  import { rozrobene } from '../objavy/rozrobene'
  import Vyhra from '../objavy/Vyhra.svelte'
  import { malyPohyb } from '../pohyb'
  import { htxt } from '../texty.svelte'
  import { zahraj, zahrajSilno } from '../zvuky.svelte'
  import { farbaZeleza, hviezdyKovaca, IZBA, MAKKE, type MenoVyrobku, poCase, SPALI, tvarPri, uder, VYROBKY } from './kovanie'
  import { ziveplatno } from './platno'

  let { co, splnil, dalej }: { co: MenoVyrobku; splnil: (v: MenoVyrobku, h: number) => void; dalej: () => void } = $props()
  const t = $derived(htxt().remeselnik)
  const vyrobok = untrack(() => VYROBKY[co])
  /** Rozkuté železo počká na návrat, len medzitým vychladne. */
  interface NaNakove {
    readonly praca: number
    readonly ohrevov: number
    readonly spalenych: number
  }
  const kluc = untrack(() => `kovac-${co}`)
  const minule = rozrobene.vezmi<NaNakove>(kluc)
  let teplota = $state(IZBA)
  let praca = $state(minule?.praca ?? 0)
  let vOhni = $state(false)
  let ohrevov = $state(minule?.ohrevov ?? 0)
  let spalenych = $state(minule?.spalenych ?? 0)
  let sprava = $state<'zacni' | 'kuj' | 'studene' | 'spalene' | 'kal' | 'para'>((minule?.praca ?? 0) >= 1 ? 'kal' : 'zacni')
  let stav = $state<'kuje' | 'kali' | 'hotovo'>('kuje')
  let vysledok = $state<1 | 2 | 3>(3)
  const hotove = $derived(praca >= 1)
  let zavrete = false
  onDestroy(() => {
    zavrete = true
    rozrobene.nechaj(kluc, stav !== 'kuje' || praca === 0 ? undefined : ({ praca, ohrevov, spalenych } satisfies NaNakove))
  })
  const nastav = (x: NaNakove) => (({ praca, ohrevov, spalenych } = x), (teplota = IZBA), (vOhni = false), (stav = 'kuje'), (sprava = praca >= 1 ? 'kal' : 'zacni'), (para = 0))
  const NOVE: NaNakove = { praca: 0, ohrevov: 0, spalenych: 0 }
  function odznova() {
    const pred = { praca, ohrevov, spalenych }
    nastav(NOVE)
    return () => nastav(pred)
  }

  let [poloha, kladivo, cas, para] = [0, 0, 0, 0]
  interface Iskra {
    x: number
    y: number
    vx: number
    vy: number
    z: number
    f: string
  }
  let iskry: Iskra[] = []
  const plamene = Array.from({ length: 26 }, (_, i) => ({ x: Math.sin(i * 7.7) * 0.5, f: i * 1.37, v: 0.5 + ((i * 13) % 10) / 14 }))
  let [ax, ay, m] = [0, 0, 1]

  function kresliKus(c: CanvasRenderingContext2D, x: number, y: number, k: number, uhol: number, T: number): void {
    const v = tvarPri(vyrobok, praca)
    const { rgb, ziar } = farbaZeleza(T)
    c.save()
    c.translate(x, y)
    c.rotate(uhol)
    c.scale(k, k)
    const cesta = (o: number) => {
      // Obrys: po jednej strane tam, po druhej späť.
      const [a, b]: [number, number][][] = [[], []]
      v.body.forEach(([px, py], i) => {
        const [p, q] = [v.body[Math.max(0, i - 1)]!, v.body[Math.min(v.body.length - 1, i + 1)]!]
        const d = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1
        const [nx, ny, h] = [-(q[1] - p[1]) / d, (q[0] - p[0]) / d, v.hrubka[i]! / 2 + o]
        a!.push([px + nx * h, py + ny * h])
        b!.push([px - nx * h, py - ny * h])
      })
      c.beginPath()
      ;[...a!, ...b!.reverse()].forEach(([px, py], i) => (i ? c.lineTo(px, py) : c.moveTo(px, py)))
      c.closePath()
    }
    c.lineJoin = 'round'
    if (ziar > 0) {
      c.shadowColor = `rgb(255 ${100 + 90 * ziar} 30 / ${ziar})`
      c.shadowBlur = 42 * ziar
    } else {
      c.shadowColor = 'rgb(0 0 0 / 0.5)'
      c.shadowBlur = 8
      c.shadowOffsetY = 4
    }
    cesta(0)
    const f = (s: number) => `rgb(${rgb.map((q) => Math.min(255, Math.round(q * s))).join(' ')})`
    c.fillStyle = f(0.82)
    c.fill()
    c.shadowBlur = 0
    c.shadowOffsetY = 0
    cesta(-2.5)
    c.fillStyle = f(1.06)
    c.fill()
    cesta(-5.5)
    c.fillStyle = f(1.3)
    c.globalAlpha = 0.55
    c.fill()
    c.globalAlpha = 1
    for (const [px, py] of v.diery ?? []) ((c.fillStyle = 'rgb(20 14 12 / 0.85)'), c.beginPath(), c.ellipse(px, py, 3.4, 3.4, 0, 0, 7), c.fill())
    c.restore()
  }

  const pripoj = (p: HTMLCanvasElement) =>
    ziveplatno(p, (c, w, h, dt) => {
      cas += dt
      if (stav === 'kuje') teplota = poCase(teplota, dt, vOhni)
      else if (stav === 'kali') teplota = teplota + (IZBA - teplota) * (1 - Math.exp(-dt * 2.6))
      if (vOhni && teplota > SPALI + 40 && Math.random() < dt * 9) spal()
      poloha += ((vOhni ? 0 : stav === 'kuje' ? 1 : 2) - poloha) * Math.min(1, dt * 7)
      kladivo = Math.max(0, kladivo - dt * 4.2)
      const { ziar } = farbaZeleza(teplota)
      // ── Tmavá dielňa ──
      const g = c.createLinearGradient(0, 0, 0, h)
      g.addColorStop(0, '#1b1518')
      g.addColorStop(1, '#3a2a24')
      c.fillStyle = g
      c.fillRect(0, 0, w, h)
      for (let y = 0; y < 7; y++) for (let x = -1; x < 12; x++) {
        const [bx, by, bw, bh] = [(x + (y % 2) / 2) * (w / 9), (y * h) / 9, w / 9 - 3, h / 9 - 3]
        c.fillStyle = `rgb(${96 + ((x * 17 + y * 31) % 18)} ${64 + ((x * 11 + y * 7) % 12)} 54 / 0.34)`
        c.beginPath()
        c.roundRect(bx, by, bw, bh, 4)
        c.fill()
      }
      const [ox, oy] = [w * 0.23, h * 0.56]
      const silaOhna = (vOhni ? 1 : 0.55) * (0.92 + Math.sin(cas * 9) * 0.05)
      for (const [x, y, r, a] of [[ox, oy, Math.max(w, h) * 0.62, 0.55 * silaOhna], [ax, ay, h * 0.42, 0.34 * ziar * (poloha > 0.5 ? 1 : 0)]] as const) {
        const z = c.createRadialGradient(x, y, 0, x, y, Math.max(1, r))
        z.addColorStop(0, `rgb(255 150 60 / ${a})`)
        z.addColorStop(1, 'rgb(255 110 30 / 0)')
        c.fillStyle = z
        c.fillRect(0, 0, w, h)
      }
      c.fillStyle = '#2a1e1a'
      c.fillRect(0, h * 0.86, w, h * 0.14)
      c.fillStyle = 'rgb(255 170 90 / 0.14)'
      c.fillRect(0, h * 0.86, w, 2)
      // ── Vyhňa ──
      const [vw, vh] = [Math.min(w * 0.36, 230), h * 0.3]
      c.fillStyle = '#4a3a36'
      c.beginPath()
      c.roundRect(ox - vw / 2, oy + 6, vw, vh, [10, 10, 4, 4])
      c.fill()
      for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) ((c.fillStyle = `rgb(${120 + ((x * 23 + y * 13) % 26)} 88 74 / 0.5)`), c.beginPath(), c.roundRect(ox - vw / 2 + 5 + ((x + (y % 2) * 0.4) * (vw - 10)) / 4.5, oy + 14 + (y * (vh - 14)) / 4, (vw - 20) / 4.6, (vh - 24) / 4.4, 4), c.fill())
      // Kapota, ktorá ťahá dym.
      c.fillStyle = '#33292a'
      c.beginPath()
      c.moveTo(ox - vw * 0.56, h * 0.2)
      c.lineTo(ox + vw * 0.56, h * 0.2)
      c.lineTo(ox + vw * 0.2, 0)
      c.lineTo(ox - vw * 0.2, 0)
      c.fill()
      c.fillStyle = 'rgb(255 160 80 / 0.2)'
      c.fillRect(ox - vw * 0.56, h * 0.2 - 3, vw * 1.12, 4)
      const uhlie = () => {
        for (let i = 0; i < 22; i++) {
          const [q, r] = [Math.sin(i * 5.1) * vw * 0.4, 7 + ((i * 7) % 6)]
          const z = 0.45 + 0.55 * Math.abs(Math.sin(cas * (1 + (i % 4) * 0.4) + i * 2)) * silaOhna
          c.fillStyle = `rgb(${70 + 180 * z} ${26 + 84 * z} ${18 + 14 * z})`
          c.beginPath()
          c.ellipse(ox + q, oy + 4 + Math.sin(i * 3.3) * 6, r * 1.2, r * 0.8, i, 0, 7)
          c.fill()
        }
      }
      c.globalCompositeOperation = 'lighter'
      for (const f of plamene) {
        const k = (cas * f.v * (vOhni ? 1.9 : 1.1) + f.f) % 1
        const r = vw * 0.13 * (1 - k) * (vOhni ? 1.25 : 0.9)
        const [px, py] = [ox + f.x * vw * 0.72 * (1 - k * 0.5) + Math.sin(cas * 5 + f.f * 3) * 5 * k, oy - k * h * (vOhni ? 0.34 : 0.2)]
        const z = c.createRadialGradient(px, py, 0, px, py, Math.max(1, r * 1.9))
        z.addColorStop(0, `rgb(255 ${190 - 120 * k} ${70 - 50 * k} / ${0.5 * (1 - k)})`)
        z.addColorStop(1, 'rgb(255 80 20 / 0)')
        c.fillStyle = z
        c.fillRect(px - r * 2, py - r * 2, r * 4, r * 4)
      }
      c.globalCompositeOperation = 'source-over'
      // ── Nákova na klátiku ──
      m = Math.min(w / 620, h / 470)
      ;[ax, ay] = [w * 0.67, h * 0.6]
      const s = Math.min(1.15, Math.max(0.5, m * 1.25))
      c.fillStyle = '#5c3e2a'
      c.beginPath()
      c.roundRect(ax - 74 * s, ay + 86 * s, 148 * s, h - ay, 8)
      c.fill()
      c.strokeStyle = 'rgb(20 10 4 / 0.4)'
      c.lineWidth = 2
      for (const q of [-44, -12, 24, 52]) (c.beginPath(), c.moveTo(ax + q * s, ay + 92 * s), c.lineTo(ax + (q + 4) * s, h), c.stroke())
      const kov = c.createLinearGradient(0, ay, 0, ay + 96 * s)
      for (const [q, f] of [[0, '#c3cad3'], [0.12, '#7d8692'], [0.5, '#4b525d'], [1, '#2b3038']] as const) kov.addColorStop(q, f)
      c.fillStyle = kov
      c.beginPath()
      c.moveTo(ax - 92 * s, ay)
      c.lineTo(ax + 92 * s, ay)
      c.quadraticCurveTo(ax + 150 * s, ay + 4 * s, ax + 182 * s, ay + 14 * s)
      c.quadraticCurveTo(ax + 140 * s, ay + 34 * s, ax + 84 * s, ay + 34 * s)
      c.quadraticCurveTo(ax + 44 * s, ay + 40 * s, ax + 42 * s, ay + 62 * s)
      c.lineTo(ax + 78 * s, ay + 90 * s)
      c.lineTo(ax - 78 * s, ay + 90 * s)
      c.lineTo(ax - 42 * s, ay + 62 * s)
      c.quadraticCurveTo(ax - 44 * s, ay + 40 * s, ax - 92 * s, ay + 30 * s)
      c.fill()
      c.fillStyle = `rgb(255 ${150 + 60 * ziar} 90 / ${0.5 * ziar * (poloha > 0.5 ? 1 : 0)})`
      c.fillRect(ax - 92 * s, ay, 184 * s, 5 * s)
      // ── Vedro s vodou ──
      const [qx, qy] = [w * 0.9, h * 0.86]
      const q = 46 * s
      // ── Kus ──
      const stvr = co === 'hacik' || co === 'podkova' ? 0.72 : 1
      const miesta = [[ox + vw * 0.08, oy - 8, 0.62 * s], [ax - 6 * s, ay - 13 * s, 1.02 * s * stvr], [qx, qy - 20 * s, 0.5 * s]] as const
      const i0 = Math.min(1, Math.floor(poloha))
      const kk = poloha - i0
      const [A, B] = [miesta[i0]!, miesta[i0 + 1]!]
      const [kx, ky, kz] = [A[0] + (B[0] - A[0]) * kk, A[1] + (B[1] - A[1]) * kk - Math.sin(kk * Math.PI) * h * 0.12, A[2] + (B[2] - A[2]) * kk]
      // Ohnuté kusy ležia na nákove zbokv; kreslia sa trochu sploštené, aby ležali.
      c.save()
      if (stvr < 1 && poloha <= 1.02) {
        c.translate(kx, ky)
        c.scale(1, 1 - 0.42 * Math.min(1, poloha) * praca)
        c.translate(-kx, -ky)
      }
      kresliKus(c, kx, ky, kz, poloha < 0.5 ? -0.12 : 0, teplota)
      c.restore()
      uhlie()
      const dr = c.createLinearGradient(qx - q, 0, qx + q, 0)
      dr.addColorStop(0, '#9a6a42')
      dr.addColorStop(0.35, '#c89058')
      dr.addColorStop(1, '#5a3a22')
      c.fillStyle = dr
      c.beginPath()
      c.moveTo(qx - q, qy - 20 * s)
      c.lineTo(qx + q, qy - 20 * s)
      c.lineTo(qx + q * 0.82, qy + 44 * s)
      c.lineTo(qx - q * 0.82, qy + 44 * s)
      c.fill()
      c.fillStyle = '#3c424c'
      for (const o of [-8, 24]) c.fillRect(qx - q * 0.97, qy + o * s, q * 1.94, 6 * s)
      c.fillStyle = stav === 'kali' ? 'rgb(150 205 235)' : '#4f86a8'
      c.beginPath()
      c.ellipse(qx, qy - 20 * s, q, 9 * s, 0, 0, 7)
      c.fill()
      if (stav === 'kali') {
        para = Math.min(1, para + dt * 0.55)
        for (let i = 0; i < 16; i++) {
          const k = (cas * 0.8 + i / 16) % 1
          const r = (16 + k * 60) * s
          const [px, py] = [qx + Math.sin(i * 4.4 + cas) * 26 * s, qy - 24 * s - k * h * 0.5]
          const z = c.createRadialGradient(px, py, 0, px, py, r)
          z.addColorStop(0, `rgb(240 246 252 / ${0.42 * (1 - k) * (1 - para * 0.5)})`)
          z.addColorStop(1, 'rgb(240 246 252 / 0)')
          c.fillStyle = z
          c.fillRect(px - r, py - r, 2 * r, 2 * r)
        }
      }
      // ── Kladivo ──
      if (stav === 'kuje' && !vOhni) {
        const u = -0.95 + Math.sin(Math.min(1, (1 - kladivo) * 1.6) * Math.PI * 0.5) * (kladivo > 0 ? 0 : 0) + (kladivo > 0.55 ? (1 - kladivo) / 0.45 : kladivo / 0.55) * 0.95 * (kladivo > 0 ? 1 : 0)
        c.save()
        c.translate(ax + 168 * s, ay - 34 * s)
        c.rotate(-u - 0.05 - (kladivo > 0 ? 0 : 0))
        const rucka = c.createLinearGradient(0, -6, 0, 8)
        rucka.addColorStop(0, '#d8a466')
        rucka.addColorStop(1, '#8a5a30')
        c.fillStyle = rucka
        c.beginPath()
        c.roundRect(-170 * s, -6 * s, 190 * s, 12 * s, 6 * s)
        c.fill()
        const hl = c.createLinearGradient(-196 * s, 0, -146 * s, 0)
        hl.addColorStop(0, '#aab2bd')
        hl.addColorStop(1, '#4a515c')
        c.fillStyle = hl
        c.beginPath()
        c.roundRect(-194 * s, -34 * s, 44 * s, 66 * s, 7 * s)
        c.fill()
        c.restore()
      }
      // ── Iskry ──
      c.globalCompositeOperation = 'lighter'
      iskry = iskry.filter((i) => (i.z -= dt) > 0)
      for (const i of iskry) {
        i.x += i.vx * dt
        i.y += i.vy * dt
        i.vy += 620 * dt
        c.strokeStyle = i.f
        c.globalAlpha = Math.min(1, i.z * 2.4)
        c.lineWidth = 2
        c.beginPath()
        c.moveTo(i.x, i.y)
        c.lineTo(i.x - i.vx * 0.025, i.y - i.vy * 0.025)
        c.stroke()
      }
      c.globalAlpha = 1
      c.globalCompositeOperation = 'source-over'
    })

  const vystrel = (kolko: number, x: number, y: number) => {
    if (malyPohyb()) return
    for (let i = 0; i < kolko; i++) {
      const [u, v] = [Math.random() * Math.PI, 130 + Math.random() * 330]
      iskry.push({ x, y, vx: Math.cos(u) * v * (Math.random() < 0.5 ? 1 : -1), vy: -Math.sin(u) * v, z: 0.3 + Math.random() * 0.5, f: ['#ffd27a', '#ffb04a', '#fff0c0'][i % 3]! })
    }
  }
  function spal() {
    if (sprava !== 'spalene') spalenych++
    sprava = 'spalene'
    vystrel(5, ax * 0.34, ay * 0.9)
  }
  function doOhna(ano: boolean) {
    if (stav !== 'kuje' || vOhni === ano) return
    if (ano && teplota < 700) ohrevov++
    vOhni = ano
    if (ano) ((sprava = 'zacni'), zahraj('pumpa'))
    else sprava = teplota >= MAKKE[0] ? 'kuj' : 'studene'
  }
  function buchni() {
    if (stav !== 'kuje' || vOhni || hotove) return
    const u = uder(teplota)
    kladivo = 1
    setTimeout(() => {
      zahraj(u.co === 'studene' ? 'zle' : 'nakova')
      if (u.co !== 'studene') vystrel(u.co === 'spalene' ? 40 : 16, ax, ay - 12)
    }, 105)
    praca = Math.min(1, praca + u.posun)
    teplota = Math.max(IZBA, teplota - 9)
    if (u.co === 'spalene') spalenych++
    sprava = praca >= 1 ? 'kal' : u.co === 'dobre' ? 'kuj' : u.co
  }
  function zakal() {
    if (!hotove || stav !== 'kuje') return
    stav = 'kali'
    sprava = 'para'
    vOhni = false
    zahraj('para')
    vysledok = hviezdyKovaca(ohrevov, spalenych)
    setTimeout(() => {
      stav = 'hotovo'
      splnil(co, vysledok)
      if (zavrete) return
      zahrajSilno('vyhra', [30, 50])
      konfety()
    }, 2200)
  }
  const miesto = $derived(Math.min(100, Math.max(0, ((teplota - 20) / 1400) * 100)))
</script>

<div class="kovac">
  <div class="okno">
    <canvas {@attach pripoj} aria-hidden="true" onpointerdown={buchni}></canvas>
    <p class="harok stitok" role="status">{t.kovacSprava[sprava]}</p>
  </div>
  <div class="harok paky">
    <div class="teplomer" role="img" aria-label="{t.teplota}: {Math.round(teplota / 10) * 10} °C">
      <span class="pas"><i class="zona"></i><i class="rucka" style:left="{miesto}%"></i></span><b class="cisla">{Math.round(teplota / 10) * 10} °C</b>
    </div>
    <div class="praca" role="progressbar" aria-label={t.hotove} aria-valuenow={Math.round(praca * 100)} aria-valuemin="0" aria-valuemax="100"><i style:width="{praca * 100}%"></i></div>
    <div class="rad">
      <button type="button" class="tl ohen" aria-pressed={vOhni} disabled={stav !== 'kuje' || hotove} onclick={() => doOhna(!vOhni)}>{vOhni ? t.naNakovu : t.doOhna}</button>
      {#if hotove}<button type="button" class="tl hlavne" disabled={stav !== 'kuje'} onclick={zakal}>{t.zakalit}</button>
      {:else}<button type="button" class="tl hlavne" disabled={vOhni || stav !== 'kuje'} onclick={buchni}>{t.udri}</button>{/if}
      <Odznova zacate={praca > 0} zacni={odznova} vypnute={stav !== 'kuje'} />
    </div>
  </div>
  {#if stav === 'hotovo'}<Vyhra nadpis={'★'.repeat(vysledok) + '☆'.repeat(3 - vysledok)} text={t.vyrobky[co].text} pozriet={{ text: htxt().objavy.esteRaz, klik: () => nastav(NOVE) }} dalej={{ text: htxt().objavy.dalej, klik: dalej }} />{/if}
</div>

<style>
  .kovac {
    position: relative;
    display: flex;
    flex-direction: column;
    gap: 8px;
    overflow-y: auto;
  }
  .okno {
    position: relative;
    flex: 1;
    min-height: 240px;
    border-radius: 24px;
    box-shadow: var(--tien-2);
    overflow: hidden;
  }
  canvas {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    touch-action: manipulation;
  }
  .stitok {
    position: absolute;
    top: 10px;
    right: 10px;
    left: 10px;
    width: fit-content;
    max-width: calc(100% - 20px);
    margin: 0 auto;
    padding: 8px 16px;
    border-radius: 18px;
    font-size: 0.9375rem;
    line-height: 1.3;
    text-align: center;
  }
  .paky {
    display: grid;
    flex: none;
    gap: 10px;
    padding: 12px;
    border-radius: 22px;
  }
  .teplomer {
    display: flex;
    gap: 12px;
    align-items: center;
  }
  .teplomer b {
    width: 4.6em;
    text-align: right;
  }
  .pas {
    position: relative;
    flex: 1;
    height: 16px;
    border-radius: 99px;
    background: linear-gradient(90deg, #5c626c, #58444a 38%, #9a2a18 52%, #e4561a 66%, #ffa035 78%, #ffe07a 89%, #fff8e0);
    box-shadow: inset 0 1px 3px #0006;
  }
  .zona {
    position: absolute;
    top: -4px;
    bottom: -4px;
    left: 59.3%;
    width: 28.6%;
    border: 3px solid #3fa85f;
    border-radius: 10px;
  }
  .rucka {
    position: absolute;
    top: 50%;
    width: 12px;
    height: 30px;
    border: 3px solid #fff;
    border-radius: 7px;
    background: #2a2f38;
    box-shadow: 0 2px 5px #0007;
    translate: -50% -50%;
  }
  .praca {
    height: 10px;
    border-radius: 99px;
    background: var(--papier-2);
    overflow: hidden;
  }
  .praca i {
    display: block;
    height: 100%;
    border-radius: inherit;
    background: linear-gradient(90deg, #e6a23c, #f5cf6a);
    transition: width var(--rychlo) ease-out;
  }
  .rad {
    display: flex;
    gap: 8px;
  }
  .rad .tl {
    flex: 1 1 0;
    min-width: 0;
    min-height: 56px;
    padding-inline: 8px;
    font-size: 1.0625rem;
  }
  .ohen[aria-pressed='true'] {
    background: linear-gradient(#f59a3a, #d8571c);
    color: #2a0f02;
  }
  @media (orientation: landscape) and (max-height: 520px) {
    .kovac {
      flex-direction: row;
    }
    .okno {
      min-height: 0;
    }
    .paky {
      align-content: center;
      width: min(340px, 44%);
    }
  }
</style>
