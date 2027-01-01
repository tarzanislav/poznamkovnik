<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Had na lúke. Pravidlá sú v logika.ts, kreslenie v kresli.ts; tu je čas, ovládanie a oživenie. -->
<script lang="ts">
  import { onMount, untrack } from 'svelte'
  import { vzhlad } from '../../../lib/vzhlad.svelte'
  import IkonaHry from '../IkonaHry.svelte'
  import { vybuch } from '../iskry'
  import { nahodaZo, novyZarodok } from '../nahoda'
  import { nacitajObrazok, obrazokHry } from '../obrazky'
  import { animuj, malyPohyb } from '../pohyb'
  import type { Stol } from '../rozhranie'
  import { htxt } from '../texty.svelte'
  import Udaj from '../Udaj.svelte'
  import { zahraj, zahrajSilno } from '../zvuky.svelte'
  import { type Hltok, miera, type Miera, nakresliHada, nakresliLuku } from './kresli'
  import { krok, novaHra, otoc, OVOCIE, platny, rozmery, type Smer, SMERY, type StavHada, trvanieKroku } from './logika'
  import { farbyOvocia, nacitajOvocie } from './ovocie'
  import { nakresliZivot } from './zivot'

  let { stol }: { stol: Stol<StavHada> } = $props()

  const t = $derived(htxt().had)
  const r = nahodaZo(novyZarodok())
  const pokoj = malyPohyb()
  const prstom = matchMedia('(any-pointer: coarse)').matches

  let miesto: HTMLElement
  let platno: HTMLCanvasElement
  let k: CanvasRenderingContext2D

  let stav: StavHada | undefined
  let body = $state(0)
  let dlzka = $state(4)
  /** Had čaká na prvý pohyb. */
  let caka = $state(true)
  let koniec = $state(false)

  let m: Miera = { d: 20, okraj: 13, sirka: 1, vyska: 1 }
  let ostrost = 1
  let pismo = 'sans-serif'
  /** Lúka je pod hadom na vlastnom plátne a kreslí sa len pri zmene rozmeru, inak by ju lacný telefón prekresľoval 60-krát za sekundu. */
  let podklad: HTMLCanvasElement
  let obrazLuky: HTMLImageElement | undefined
  let ovocie: ReadonlyMap<string, HTMLImageElement> = new Map()

  let p = 1
  let hltky: Hltok[] = []
  let uhol = 0
  let napisy: { x: number; y: number; text: string; zije: number; velky: boolean }[] = []
  /** Kedy pribudlo ovocie a hviezda, aby na lúke vyrástli. */
  let narodene = 0
  let hviezdaOd = 0
  let naraz = 0
  let cas = 0
  let odklad = 0
  let snimka = 0
  let naposledy = 0
  let noc = false
  /** Keď zariadenie nestíha 60 snímok, uberie sa najprv ostrosť hada a potom motýle; pohyb musí ostať plynulý. */
  let jakost = 2
  let priemer = 16

  function zmer() {
    if (!stav) return
    const { width, height } = miesto.getBoundingClientRect()
    if (width < 40 || height < 40) return
    m = miera(width, height, stav)
    const jemne = Math.min(3, devicePixelRatio || 1)
    // Hada treba kresliť 60-krát za sekundu, na veľkej obrazovke preto stačí o kúsok menej bodov než stojacej lúke.
    ostrost = Math.min(2, jemne, Math.sqrt(1_900_000 / (m.sirka * m.vyska))) * [0.5, 0.7, 1][jakost]!
    for (const [p, bodov] of [[platno, ostrost], [podklad, jemne]] as const) {
      p.width = Math.round(m.sirka * bodov)
      p.height = Math.round(m.vyska * bodov)
      p.style.width = `${m.sirka}px`
      p.style.height = `${m.vyska}px`
    }
    podklad.style.borderRadius = `${m.d * 0.8}px`
    pismo = getComputedStyle(platno).fontFamily
    noc = document.documentElement.dataset.rezim === 'noc'
    nakresliLuku(podklad, stav, m, jemne, noc, obrazLuky)
    kresli()
  }

  const stred = (b: { x: number; y: number }) => ({ x: m.okraj + (b.x + 0.5) * m.d, y: m.okraj + (b.y + 0.5) * m.d })
  function iskri(b: { x: number; y: number }, farby: readonly string[], pocet: number, sila: number) {
    const o = platno.getBoundingClientRect()
    const s = stred(b)
    vybuch(o.left + s.x, o.top + s.y, { farby, pocet, sila, velkost: m.d * 0.13 })
  }

  function vec(meno: string, b: { x: number; y: number }, od: number, sila = 1) {
    const o = ovocie.get(meno)
    if (!o) return
    const { x, y } = stred(b)
    const vek = Math.min(1, (cas - od) / 0.45)
    // Vyskočí s malým prekmitom a potom jemne dýcha.
    const rast = pokoj ? 1 : vek < 1 ? 1 + 2.6 * (vek - 1) ** 3 + 1.6 * (vek - 1) ** 2 : 1 + Math.sin(cas * 3.1) * 0.035
    const nad = pokoj ? 0 : (1 + Math.sin(cas * 3.1)) * m.d * 0.035
    const q = m.d * 1.24 * sila * Math.max(0, rast)
    k.fillStyle = `rgb(16 52 28 / ${0.3 - nad / m.d})`
    k.beginPath()
    k.ellipse(x + m.d * 0.05, y + m.d * 0.43, q * 0.36, q * 0.13, 0, 0, 7)
    k.fill()
    k.drawImage(o, x - q / 2, y - q * 0.54 - nad, q, q)
  }

  function kresli() {
    if (!stav) return
    k.setTransform(ostrost, 0, 0, ostrost, 0, 0)
    k.clearRect(0, 0, m.sirka, m.vyska)
    const { ovocie: o, hviezda } = stav
    vec(o.druh, o, narodene)
    if (hviezda) {
      const s = stred(hviezda)
      const g = k.createRadialGradient(s.x, s.y, 0, s.x, s.y, m.d * 1.25)
      g.addColorStop(0, 'rgb(255 240 150 / 0.85)')
      g.addColorStop(1, 'rgb(255 230 120 / 0)')
      k.fillStyle = g
      k.fillRect(s.x - m.d * 1.25, s.y - m.d * 1.25, m.d * 2.5, m.d * 2.5)
      // Oblúk ukazuje, ako dlho tu ešte bude.
      k.strokeStyle = '#ffb21f'
      k.lineWidth = m.d * 0.1
      k.lineCap = 'round'
      k.beginPath()
      k.arc(s.x, s.y, m.d * 0.78, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * hviezda.ostava) / 42)
      k.stroke()
      vec('hviezda', hviezda, hviezdaOd, 1.06)
    }
    const h = stav.telo[0]!
    const ciel = hviezda ?? o
    const daleko = Math.hypot(ciel.x - h.x, ciel.y - h.y)
    nakresliHada(k, stav, m, p, {
      hltky, uhol,
      papula: koniec ? 0 : Math.max(0, Math.min(1, (2.6 - daleko) / 1.6)),
      jazyk: koniec || daleko < 2.6 ? 0 : Math.max(0, Math.sin(cas * 1.7) - 0.72) * 3.5,
      zmurk: cas % 3.7 < 0.13,
      spi: koniec,
      pohlad: Math.atan2(ciel.y - h.y, ciel.x - h.x),
    })
    if (naraz) hviezdicky(h)
    if (!pokoj && jakost > 0) nakresliZivot(k, cas, m.sirka, m.vyska, m.d, noc)
    k.textAlign = 'center'
    for (const n of napisy) {
      const q = n.zije / 0.95
      const s = stred(n)
      k.globalAlpha = q > 0.6 ? (1 - q) / 0.4 : 1
      k.font = `800 ${m.d * (n.velky ? 0.95 : 0.72) * Math.min(1, 0.5 + q * 4)}px ${pismo}`
      k.lineWidth = m.d * 0.17
      k.lineJoin = 'round'
      k.strokeStyle = 'rgb(20 60 34 / 0.85)'
      k.fillStyle = n.velky ? '#ffe37a' : '#ffffff'
      const y = s.y - m.d * (0.5 + (pokoj ? 0.4 : 1.5 * (1 - (1 - q) ** 3)))
      k.strokeText(n.text, s.x, y)
      k.fillText(n.text, s.x, y)
    }
    k.globalAlpha = 1
  }

  /** Po náraze krúžia nad hlavou hviezdičky. */
  function hviezdicky(h: { x: number; y: number }) {
    const s = stred(h)
    k.fillStyle = '#ffd84d'
    k.strokeStyle = '#c98412'
    k.lineWidth = m.d * 0.03
    for (let i = 0; i < 3; i++) {
      const u = (cas - naraz) * 4 + (i * Math.PI * 2) / 3
      const [x, y] = [s.x + Math.cos(u) * m.d * 0.62, s.y - m.d * 0.5 + Math.sin(u) * m.d * 0.2]
      k.beginPath()
      for (let j = 0; j < 10; j++) {
        const [a, b] = [(j * Math.PI) / 5 - Math.PI / 2, m.d * (j % 2 ? 0.08 : 0.17)]
        k.lineTo(x + Math.cos(a) * b, y + Math.sin(a) * b)
      }
      k.closePath()
      k.fill()
      k.stroke()
    }
  }

  function posun() {
    const pred = stav!
    const { stav: novy, udalost } = krok(pred, r)
    stav = novy
    for (const h of hltky) h.kde += 1
    if (udalost === 'naraz') return narazil()
    p = 0
    hltky = hltky.filter((h) => h.kde < novy.telo.length)
    body = novy.body
    dlzka = novy.telo.length + novy.rast
    if (udalost === 'ovocie' || udalost === 'plno') {
      const { ovocie: zjedene } = pred
      if (!pokoj) hltky.push({ kde: 0 })
      napisy.push({ ...zjedene, text: '+10', zije: 0, velky: false })
      zahraj('bod', novy.zjedene - 1)
      navigator.vibrate?.(12)
      iskri(zjedene, farbyOvocia(zjedene.druh), 14, m.d * 7)
      narodene = cas + 0.08
      if (novy.hviezda && !pred.hviezda) {
        hviezdaOd = cas
        zahraj('pomoc')
      }
      if (udalost === 'plno') {
        koniec = true
        stol.koniec({ vyhra: true, hodnota: novy.body })
      }
    } else if (udalost === 'hviezda') {
      if (!pokoj) hltky.push({ kde: 0 })
      napisy.push({ ...pred.hviezda!, text: '+50', zije: 0, velky: true })
      zahrajSilno('hviezda', [15, 30, 15])
      iskri(pred.hviezda!, farbyOvocia('hviezda'), 26, m.d * 10)
    }
  }

  function narazil() {
    koniec = true
    naraz = cas
    zahrajSilno('zle', [60, 40, 90])
    iskri(stav!.telo[0]!, ['#fff6c9', '#ffd84d', '#8bd06a'], 18, m.d * 7)
    for (const p of [platno, podklad]) void animuj(p, [0, -7, 6, -4, 3, 0].map((x) => ({ transform: `translate(${x}px, ${x / 2}px)` })), { duration: 380, easing: 'linear' })
    stol.koniec({ vyhra: false, hodnota: stav!.body, nadpis: t.prehra }, 1500)
  }

  function bez(teraz: number) {
    snimka = requestAnimationFrame(bez)
    const dt = Math.min(0.06, (teraz - naposledy) / 1000)
    priemer += (Math.min(100, teraz - naposledy) - priemer) * 0.02
    naposledy = teraz
    if (priemer > 27 && jakost > 0 && document.visibilityState === 'visible') {
      jakost--
      priemer = 16
      zmer()
    }
    cas += dt
    if (stav && !caka && !koniec && stol.bezi) {
      if (odklad > 0) odklad -= dt
      else {
        p += (dt * 1000) / (trvanieKroku(stol.obtaznost, stav.zjedene) * (pokoj ? 1.25 : 1))
        // Náraz sa ohlási, až keď hlava do prekážky naozaj dôjde.
        if (p >= 1) {
          const zvysok = Math.min(0.9, p - 1)
          p = 1
          posun()
          if (!koniec) p = zvysok
        }
      }
    }
    if (stav) {
      const [dx, dy] = SMERY[p < 0.55 || stav.obraty.length === 0 ? stav.smer : stav.obraty[0]!]
      const rozdiel = ((Math.atan2(dy, dx) - uhol + Math.PI * 3) % (Math.PI * 2)) - Math.PI
      uhol += rozdiel * Math.min(1, dt * 17)
    }
    for (const n of napisy) n.zije += dt
    napisy = napisy.filter((n) => n.zije < 0.95)
    kresli()
  }

  function chod(smer: Smer) {
    if (!stav || koniec || !stol.bezi) return
    if (caka) {
      caka = false
      // Prvý ťah dozadu by had nevedel urobiť, vyrazí teda dopredu.
      p = 1
    }
    stav = otoc(stav, smer)
  }

  const KLAVESY: Readonly<Record<string, Smer>> = { ArrowUp: 'hore', ArrowDown: 'dole', ArrowLeft: 'vlavo', ArrowRight: 'vpravo', KeyW: 'hore', KeyS: 'dole', KeyA: 'vlavo', KeyD: 'vpravo' }
  function klaves(e: KeyboardEvent) {
    const smer = KLAVESY[e.code]
    if (!smer || !stol.bezi || e.ctrlKey || e.altKey || e.metaKey) return
    e.preventDefault()
    chod(smer)
  }

  /** Ťah prstom: smer platí hneď, ako je jasný, a bez zdvihnutia prsta sa dá zahnúť znova. */
  let prst: { id: number; x: number; y: number } | undefined
  function pohni(e: PointerEvent) {
    if (prst?.id !== e.pointerId) return
    const [dx, dy] = [e.clientX - prst.x, e.clientY - prst.y]
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 18) return
    if (Math.abs(dx) !== Math.abs(dy)) chod(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'vpravo' : 'vlavo') : dy > 0 ? 'dole' : 'hore')
    prst = { id: e.pointerId, x: e.clientX, y: e.clientY }
  }

  onMount(() => {
    k = platno.getContext('2d', { alpha: true })!
    const { ulozene } = stol
    const { width, height } = miesto.getBoundingClientRect()
    // Starší had mohol mať na lúke jahodu alebo pomaranč.
    if (platny(ulozene)) stav = OVOCIE.includes(ulozene.ovocie.druh) ? ulozene : { ...ulozene, ovocie: { ...ulozene.ovocie, druh: 'jablko' } }
    else {
      const rozmer = rozmery(width, height)
      stav = novaHra(rozmer.stlpcov, rozmer.riadkov, stol.volby['okraj'] === 'volny', r)
    }
    body = stav.body
    dlzka = stav.telo.length + stav.rast
    const [dx, dy] = SMERY[stav.smer]
    uhol = Math.atan2(dy, dx)
    let zije = true
    void Promise.all([nacitajOvocie(), nacitajObrazok(obrazokHry('luka'))]).then(([o, l]) => {
      if (!zije) return
      ovocie = o
      obrazLuky = l
      zmer()
    })
    zmer()
    const strazca = new ResizeObserver(zmer)
    strazca.observe(miesto)
    naposledy = performance.now()
    snimka = requestAnimationFrame(bez)
    return () => {
      zije = false
      strazca.disconnect()
      cancelAnimationFrame(snimka)
      uloz()
    }
  })
  // Deň a noc majú inú lúku.
  $effect(() => {
    void vzhlad.teraz
    untrack(zmer)
  })

  const uloz = () => {
    if (stav && !koniec && (stav.zjedene > 0 || !caka)) stol.uloz(stav)
  }
  let bezal = false
  $effect(() => {
    const { bezi } = stol
    untrack(() => {
      if (bezi && bezal === false) odklad = 0.55
      if (!bezi && bezal) uloz()
      bezal = bezi
    })
  })
</script>

<svelte:window onkeydown={klaves} />

<div
  class="had"
  role="presentation"
  onpointerdown={(e) => {
    if (!(e.target as Element).closest('button')) prst = { id: e.pointerId, x: e.clientX, y: e.clientY }
  }}
  onpointermove={pohni}
  onpointerup={() => (prst = undefined)}
  onpointercancel={() => (prst = undefined)}
>
  <div class="udaje">
    <Udaj popis={htxt().stol.body} hodnota={body} skok />
    <Udaj popis={t.dlzka} hodnota={dlzka} />
  </div>
  <div class="miesto" bind:this={miesto}>
    <canvas class="luka" bind:this={podklad} aria-hidden="true"></canvas>
    <canvas bind:this={platno} aria-label={t.plocha}></canvas>
    {#if caka}<p class="rada">{prstom ? t.zacni : t.zacniSipkami}</p>{/if}
  </div>
  <div class="smery">
    {#each ['hore', 'vlavo', 'dole', 'vpravo'] as const as s (s)}
      <button type="button" class={s} aria-label={t[s]} onpointerdown={() => chod(s)} onclick={(e) => e.detail === 0 && chod(s)}><IkonaHry meno={s} velkost={34} /></button>
    {/each}
  </div>
</div>

<style>
  .had {
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: 8px;
    min-height: 0;
    touch-action: none;
  }
  .udaje {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 8px;
  }
  .miesto {
    position: relative;
    display: grid;
    flex: 1;
    place-items: center;
    min-width: 0;
    min-height: 0;
    overflow: hidden;
  }
  canvas {
    position: absolute;
    filter: var(--cf);
    font-family: var(--pismo);
  }
  .luka {
    box-shadow: var(--tien-2);
  }
  .rada {
    position: absolute;
    bottom: 22%;
    max-width: 80%;
    padding: 10px 18px;
    border-radius: 999px;
    background: var(--papier);
    box-shadow: var(--hrana), var(--tien-3);
    font-weight: 620;
    text-align: center;
    pointer-events: none;
  }
  .smery {
    display: none;
    grid-template: 'x hore y' 58px 'vlavo dole vpravo' 58px / 84px 84px 84px;
    gap: 8px;
    justify-content: center;
  }
  @media (any-pointer: coarse) {
    .smery {
      display: grid;
    }
  }
  .hore {
    grid-area: hore;
  }
  .dole {
    grid-area: dole;
  }
  .vlavo {
    grid-area: vlavo;
  }
  .vpravo {
    grid-area: vpravo;
  }
  button {
    display: grid;
    place-items: center;
    padding: 0;
    border: 0;
    border-radius: 18px;
    background: var(--lesk), var(--papier);
    box-shadow: var(--hrana), var(--tien-2);
    color: var(--pero);
    touch-action: none;
  }
  button:active {
    background: var(--pero-jemne);
    box-shadow: var(--vtlacene);
    transform: translateY(1px);
  }
  /* Nízky displej: tlačidlá vedľa lúky. */
  @media (max-height: 560px) and (min-width: 560px) {
    .had {
      display: grid;
      grid-template: auto minmax(0, 1fr) / minmax(0, 1fr) auto;
    }
    .miesto {
      grid-row: 1 / 3;
    }
    .udaje {
      flex-direction: column;
      grid-column: 2;
    }
    .smery {
      grid-template-columns: repeat(3, 62px);
      align-content: end;
    }
  }
  @media (max-height: 640px) and (max-width: 559px) {
    .smery {
      grid-template-rows: 48px 48px;
      gap: 6px;
    }
  }
  @keyframes vznasaj {
    to {
      transform: translateY(-7px);
    }
  }
  @media (prefers-reduced-motion: no-preference) {
    .rada {
      animation: vznasaj calc(var(--pohyb) * 7) ease-in-out infinite alternate;
    }
  }
</style>
