<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Hydraulika: nad zemou zariadenia, pod ňou potrubie, ktoré si človek skladá. Počíta logika.ts, úlohy sú v ulohy.ts. -->
<script lang="ts">
  import { onMount, tick, untrack } from 'svelte'
  import { vzhlad } from '../../../lib/vzhlad.svelte'
  import IkonaHry from '../IkonaHry.svelte'
  import { konfety } from '../iskry'
  import Nastroj from '../Nastroj.svelte'
  import MapaUloh from '../objavy/MapaUloh.svelte'
  import Vyhra from '../objavy/Vyhra.svelte'
  import { malyPohyb } from '../pohyb'
  import type { Stol } from '../rozhranie'
  import { htxt } from '../texty.svelte'
  import { uklad } from '../ulozene'
  import { zahraj, zahrajSilno } from '../zvuky.svelte'
  import Diel from './Diel.svelte'
  import { bez, DRUHY, type Druh, type Hrana, kluc, krok, type Krok, naDoske, naHrane, naPolicku, oprav, otoc, overPotrubie, podRozvadzacom, poloz, prepni, praskni, type Prvok, RIADKOV, type Rozvod, STLPCOV, tlakBremena, uzol } from './logika'
  import { ostavaH, pomocH, Strazca, ULOHY_H, VOLNY_H } from './ulohy'
  import Zariadenie from './Zariadenie.svelte'

  type Kde = 'mapa' | 'volny' | number
  interface StavHydrauliky {
    readonly kde: Kde
    readonly potrubia: Readonly<Record<string, readonly Prvok[]>>
  }
  let { stol }: { stol: Stol<StavHydrauliky> } = $props()

  const t = $derived(htxt().hydraulika)
  const u = $props.id()
  const KROK = 1 / 60
  const [X, Y] = [(x: number) => 50 + x * 100, (y: number) => 315 + y * 82]

  let hotove = $state.raw<readonly string[]>([])
  const postup = uklad('m17.hydraulika.postup', (x) => {
    if (Array.isArray(x)) hotove = [...new Set([...hotove, ...x.filter((i): i is string => typeof i === 'string')])]
  })
  let kde = $state<Kde>('mapa')
  let potrubia: Record<string, readonly Prvok[]> = {}
  let prvky = $state.raw<readonly Prvok[]>([])
  let predtym = $state.raw<readonly (readonly Prvok[])[]>([])
  let nastroj = $state<Druh | 'guma'>('hadica')
  let vybrana = $state<string>()
  let pumpuje = $state(false)
  let piesty = $state.raw<Readonly<Record<string, number>>>({})
  let k = $state.raw<Krok>({ stav: { poloha: {} }, tlak: new Map(), prietok: new Map(), rychlost: {} })
  let straz: Strazca | undefined
  let vyhra = $state(false)
  let rozbite = $state(false)
  let sprava = $state('')
  let zle = $state(false)
  let kurzor = $state.raw<Hrana>({ x: 2, y: 2, smer: 0 })
  let klavesnica = $state(false)

  const uloha = $derived(typeof kde === 'number' ? ULOHY_H[kde] : undefined)
  const zadanie = $derived(uloha && t.zadania[uloha.id as keyof typeof t.zadania])
  const rozvod = $derived.by((): Rozvod => {
    const r = uloha?.rozvod ?? VOLNY_H
    return { ...r, zariadenia: r.zariadenia.map((z) => (piesty[z.id] ? { ...z, plocha: piesty[z.id]! } : z)) }
  })
  const moznePiesty = $derived(uloha ? uloha.piesty : [10, 20, 40])
  const druhy = $derived(DRUHY.filter((d) => d === 'hadica' || !uloha || uloha.polica[d]))
  const vybrany = $derived(prvky.find((p) => kluc(p) === vybrana))

  onMount(() => {
    const s = stol.ulozene
    if (s && typeof s === 'object' && s.potrubia && typeof s.potrubia === 'object') {
      for (const [id, v] of Object.entries(s.potrubia)) {
        const dobre = overPotrubie(v)
        if (dobre) potrubia[id] = dobre
      }
      if (s.kde === 'volny' || (typeof s.kde === 'number' && ULOHY_H[s.kde])) otvor(s.kde)
    }
    void postup.nacitaj()
  })

  // Späť z úlohy ide na zoznam úloh, nie preč z aktivity.
  $effect(() => stol.vyssie(kde === 'mapa' ? undefined : () => otvor('mapa')))

  function uloz() {
    if (kde !== 'mapa') potrubia[uloha?.id ?? 'volny'] = oprav(prvky)
    stol.uloz({ kde, potrubia: { ...potrubia } })
  }
  function odZaciatku() {
    k = { stav: { poloha: {} }, tlak: new Map(), prietok: new Map(), rychlost: {} }
    pumpuje = false
    rozbite = false
    zle = false
    sprava = ''
    straz = uloha && new Strazca(uloha)
    prvky = oprav(prvky)
  }
  function otvor(kam: Kde) {
    kde = kam
    prvky = kam === 'mapa' ? [] : (potrubia[typeof kam === 'number' ? ULOHY_H[kam]!.id : 'volny'] ?? [])
    predtym = []
    piesty = {}
    vybrana = undefined
    vyhra = false
    nastroj = 'hadica'
    odZaciatku()
    uloz()
  }
  function nastav(nove: readonly Prvok[], historia = true): boolean {
    if (nove === prvky) return false
    if (historia) predtym = [...predtym.slice(-59), prvky]
    prvky = nove
    if (!zle) sprava = ''
    uloz()
    return true
  }
  function vrat() {
    const p = predtym.at(-1)
    if (!p) return
    predtym = predtym.slice(0, -1)
    nastav(p, false)
    zahraj('spat')
  }

  // ── Čas: počíta sa pevným krokom, kreslí sa raz za snímku; keď sa nič nehýbe, nerobí sa nič. ──
  const hybe = $derived(pumpuje || Object.values(k.rychlost).some((r) => Math.abs(r) > 1e-4) || [...k.prietok.values()].some((q) => Math.abs(q) > 1e-4))
  $effect(() => {
    if (!stol.bezi || kde === 'mapa' || vyhra) return
    // Po každej zmene potrubia alebo ventilu treba aspoň jeden výpočet.
    void prvky
    void rozvod
    untrack(() => posun(KROK))
    if (!hybe) return
    let [snimka, naposledy, zvysok] = [0, performance.now(), 0]
    const bez_ = (teraz: number) => {
      snimka = requestAnimationFrame(bez_)
      zvysok += Math.min(0.1, (teraz - naposledy) / 1000)
      naposledy = teraz
      const n = Math.floor(zvysok / KROK)
      zvysok -= n * KROK
      if (n > 0) untrack(() => posun(n * KROK))
    }
    snimka = requestAnimationFrame(bez_)
    return () => cancelAnimationFrame(snimka)
  })
  function posun(s: number) {
    for (let cas = 0; cas < s - 1e-9; cas += KROK) {
      k = krok(rozvod, prvky, k.stav, pumpuje, KROK)
      if (k.praskla) {
        prvky = praskni(prvky, k.praskla)
        zle = true
        sprava = t.praskla
        zahrajSilno('zle', [60, 40, 120])
        return
      }
      const v = straz?.posun(k, pumpuje, KROK)
      if (v === 'krok') zahraj('bod')
      else if (v === 'pokazene') {
        rozbite = true
        zle = true
        sprava = t.rozbite
        zahrajSilno('zle', 80)
      } else if (v === 'hotove' && uloha) {
        void hotovo(uloha.id)
        return
      }
    }
  }
  async function hotovo(id: string) {
    vyhra = true
    if (!hotove.includes(id)) {
      hotove = [...hotove, id]
      void postup.uloz(() => hotove)
    }
    await tick()
    zahrajSilno('vyhra', [30, 50, 30])
    konfety()
  }
  // Pumpa tiká, kým tlačí.
  $effect(() => {
    if (!pumpuje || !stol.bezi || vyhra) return
    const c = setInterval(() => zahraj('pumpa'), 520)
    return () => clearInterval(c)
  })

  // ── Kladenie ──
  let plocha = $state<SVGSVGElement>()
  let tah: { uzol: readonly [number, number]; posunul: boolean; pred: readonly Prvok[] } | undefined

  function bod(e: PointerEvent): readonly [number, number] {
    const m = plocha!.getScreenCTM()!
    return [((e.clientX - m.e) / m.a - 50) / 100, ((e.clientY - m.f) / m.d - 315) / 82]
  }
  function hranaPri([x, y]: readonly [number, number]): Hrana | undefined {
    let naj: Hrana | undefined
    let d = 0.42
    for (const smer of [0, 1] as const) {
      const h: Hrana = smer === 0 ? { x: Math.floor(x), y: Math.round(y), smer } : { x: Math.round(x), y: Math.floor(y), smer }
      if (!naDoske(h)) continue
      const [pozdlz, napriec] = smer === 0 ? [x - h.x, y - h.y] : [y - h.y, x - h.x]
      const v = Math.abs(napriec) + Math.max(0, Math.abs(pozdlz - 0.5) - 0.38)
      if (v < d) ((d = v), (naj = h))
    }
    return naj
  }
  const policko = ([x, y]: readonly [number, number]) => naPolicku(prvky, Math.floor(x), Math.floor(y))

  function pouzi(h: Hrana, rozvadzac = naPolicku(prvky, h.x, h.y)) {
    const p = (podRozvadzacom(prvky, h) ? rozvadzac : undefined) ?? naHrane(prvky, h)
    if (nastroj === 'guma') {
      if (p && nastav(bez(prvky, p))) zahraj('spat')
      return
    }
    if (p && p.druh !== 'hadica') {
      vybrana = kluc(p)
      if (p.druh === 'ventil' || p.druh === 'rozvadzac') nastav(prepni(prvky, p), false)
      zahraj('vyber')
      return
    }
    if (p && nastroj === 'hadica') {
      // Prvé ťuknutie na hadicu ju zmeria, druhé odoberie.
      if (vybrana === kluc(p)) ((vybrana = undefined), nastav(bez(prvky, p)), zahraj('spat'))
      else ((vybrana = kluc(p)), zahraj('vyber'))
      return
    }
    if (ostavaH(uloha, prvky, nastroj) <= 0) {
      sprava = t.uzNemas
      return
    }
    const kam = nastroj === 'rozvadzac' ? [[h.x, h.y], [h.x - (h.smer === 1 ? 1 : 0), h.y - (h.smer === 0 ? 1 : 0)]].map(([x, y]): Prvok => ({ druh: 'rozvadzac', x: x!, y: y!, smer: 0 })) : [{ druh: nastroj, x: h.x, y: h.y, smer: h.smer }]
    for (const novy of kam) {
      const nove = poloz(prvky, novy)
      if (!nastav(nove)) continue
      vybrana = novy.druh === 'hadica' ? undefined : kluc(novy)
      zahraj('poloz')
      if (ostavaH(uloha, prvky, nastroj) <= 0) nastroj = 'hadica'
      return
    }
    sprava = t.nezmesti
  }
  function dole(e: PointerEvent) {
    if (e.button !== 0 || vyhra) return
    const b = bod(e)
    klavesnica = false
    plocha!.setPointerCapture(e.pointerId)
    tah = { uzol: [Math.max(0, Math.min(STLPCOV - 1, Math.round(b[0]))), Math.max(0, Math.min(RIADKOV - 1, Math.round(b[1])))], posunul: false, pred: prvky }
  }
  function pohyb(e: PointerEvent) {
    if (!tah || (nastroj !== 'hadica' && nastroj !== 'guma')) return
    const b = bod(e)
    if (b[1] < -0.55) return
    if (nastroj === 'guma') {
      const h = hranaPri(b)
      const p = h && naHrane(prvky, h)
      if (p && (tah.posunul || Math.hypot(b[0] - tah.uzol[0], b[1] - tah.uzol[1]) > 0.6) && nastav(bez(prvky, p), false)) ((tah.posunul = true), zahraj('vyber'))
      return
    }
    let uz: readonly [number, number] = tah.uzol
    for (let i = 0; i < 12; i++) {
      const [ux, uy]: readonly [number, number] = uz
      const [dx, dy] = [b[0] - ux, b[1] - uy]
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 0.62) return
      const vodorovne = Math.abs(dx) >= Math.abs(dy)
      const [nx, ny]: readonly [number, number] = vodorovne ? [ux + Math.sign(dx), uy] : [ux, uy + Math.sign(dy)]
      if (nx < 0 || ny < 0 || nx >= STLPCOV || ny >= RIADKOV) return
      const h: Hrana = vodorovne ? { x: Math.min(ux, nx), y: uy, smer: 0 } : { x: ux, y: Math.min(uy, ny), smer: 1 }
      if (!naHrane(prvky, h) && nastav(poloz(prvky, { druh: 'hadica', ...h }), false)) zahraj('vyber')
      uz = [nx, ny]
      tah = { ...tah, uzol: uz, posunul: true }
      vybrana = undefined
    }
  }
  function hore(e: PointerEvent) {
    if (!tah) return
    const { posunul, pred } = tah
    tah = undefined
    if (posunul) {
      if (pred !== prvky) predtym = [...predtym.slice(-59), pred]
      return
    }
    const b = bod(e)
    if (b[1] < -0.5) {
      tukniZariadenie(b[0])
      return
    }
    const r = policko(b)
    const h = r ? { x: r.x, y: r.y, smer: 0 as const } : hranaPri(b)
    if (h) ((kurzor = h), pouzi(h, r))
  }
  /** Ťuknutie nad zemou: povie, čo zariadenie potrebuje, a ak smie, vymení piest. */
  function tukniZariadenie(x: number) {
    const z = rozvod.zariadenia.find((v) => Math.abs(x - v.x - (v.typ === 'koleso' || v.typ === 'most' ? 0.5 : 0)) < 0.85)
    if (!z) return
    if (z.typ === 'koleso') {
      sprava = t.kolesoVeta
      return
    }
    if (moznePiesty && (k.stav.poloha[z.id] ?? 0) < 0.02) {
      const plochaPiestu = moznePiesty[(moznePiesty.indexOf(z.plocha) + 1) % moznePiesty.length]!
      piesty = { ...piesty, [z.id]: plochaPiestu }
      zahraj('otoc')
      sprava = t.piest(plochaPiestu, cislo(tlakBremena({ ...z, plocha: plochaPiestu }), 0))
    } else sprava = t.treba(cislo(z.kg, 0), cislo(tlakBremena(z), 0))
    zle = false
  }
  const stred = (h: Hrana) => [h.x + (h.smer === 0 ? 0.5 : 0), h.y + (h.smer === 1 ? 0.5 : 0)] as const
  function klaves(e: KeyboardEvent) {
    const smer = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowUp: [0, -1] }[e.key]
    if (smer) {
      e.preventDefault()
      klavesnica = true
      const [cx, cy] = stred(kurzor)
      let d = Infinity
      for (let y = 0; y < RIADKOV; y++)
        for (let x = 0; x < STLPCOV; x++)
          for (const s of [0, 1] as const) {
            const h: Hrana = { x, y, smer: s }
            if (!naDoske(h)) continue
            const [dx, dy] = [stred(h)[0] - cx, stred(h)[1] - cy]
            const [vpred, bok] = smer[0] ? [dx * smer[0]!, Math.abs(dy)] : [dy * smer[1]!, Math.abs(dx)]
            if (vpred > 0.1 && vpred + bok * 2.2 < d) ((d = vpred + bok * 2.2), (kurzor = h))
          }
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      klavesnica = true
      pouzi(kurzor)
    } else if (e.key === 'Delete' || e.key === 'Backspace') {
      e.preventDefault()
      const p = naHrane(prvky, kurzor)
      if (p) nastav(bez(prvky, p))
    } else if (e.key.toLowerCase() === 'p') pumpuj()
  }
  function pumpuj() {
    if (prvky.some((p) => p.prasknute) || rozbite) odZaciatku()
    pumpuje = !pumpuje
    zahraj('vyber')
  }
  function pomoz() {
    if (!uloha) return
    const p = pomocH(uloha, prvky)
    if (!p) {
      sprava = uloha.piesty ? t.skusPiest : t.sedi
      return
    }
    zahraj('pomoc')
    nastav(p.prvky)
    vybrana = p.vec.druh === 'hadica' ? undefined : kluc(p.vec)
  }

  const cislo = (x: number, miest: number) => new Intl.NumberFormat(vzhlad.teraz.jazyk, { maximumFractionDigits: miest, minimumFractionDigits: miest }).format(x)
  const tlakPri = (p: Prvok) => k.tlak.get(uzol(p.x, p.y)) ?? 0
  const prietokCez = (p: Prvok) => Math.abs(k.prietok.get(p.druh === 'rozvadzac' ? `${kluc(p)}P` : kluc(p)) ?? 0)
  const meranie = (p: Prvok) => t.meranie(cislo(Math.max(0, tlakPri(p)), 0), cislo(prietokCez(p) * 60, 1))
  const farba = (tlak: number) => `color-mix(in oklab, #ff5a4f ${Math.round(Math.max(0, Math.min(1, tlak / 150)) * 100)}%, #3f86cf)`
  function tok(q: number) {
    return Math.abs(q) < 0.0015 ? undefined : { naspat: q < 0, cas: Math.max(0.35, Math.min(3, 0.35 / Math.abs(q) / 2)) }
  }
  const tlakPumpy = $derived(Math.max(0, k.tlak.get(uzol(rozvod.pumpa.x, RIADKOV - 1)) ?? 0))
  /** Koľko oleja chýba v nádrži: čo je práve vo valcoch. */
  const hladina = $derived(1 - 0.55 * Math.min(1, rozvod.zariadenia.reduce((n, z) => n + (z.typ === 'koleso' ? 0 : (k.stav.poloha[z.id] ?? 0) * z.plocha), 0) / 60))
  const nazovPrvku = (p: Prvok | undefined) => (p ? `${t.suciastky[p.druh]}${p.druh === 'ventil' ? `, ${p.zapnute ? t.otvoreny : t.zatvoreny}` : ''}` : t.prazdne)
  const pokoj = malyPohyb()
</script>

<svg class="definicie" aria-hidden="true">
  <defs>
    <filter id="{u}-tien" x="-30%" y="-40%" width="160%" height="190%"><feDropShadow dx="0" dy="4" stdDeviation="3.500" flood-color="#0a1420" flood-opacity="0.42" /></filter>
    <linearGradient id="{u}-ocel" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f4f8fb" /><stop offset="0.45" stop-color="#b6c3cd" /><stop offset="1" stop-color="#748593" /></linearGradient>
    <linearGradient id="{u}-ocelzvislo" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#8697a4" /><stop offset="0.35" stop-color="#f4f8fb" /><stop offset="1" stop-color="#6d7e8c" /></linearGradient>
    <linearGradient id="{u}-valec" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#4b7fae" /><stop offset="0.3" stop-color="#a9d3f2" /><stop offset="0.6" stop-color="#5d95c6" /><stop offset="1" stop-color="#2b5680" /></linearGradient>
    <linearGradient id="{u}-chrom" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#7f8d98" /><stop offset="0.35" stop-color="#fff" /><stop offset="0.65" stop-color="#c0cbd3" /><stop offset="1" stop-color="#6b7883" /></linearGradient>
    <linearGradient id="{u}-chromciara" gradientUnits="userSpaceOnUse" x1="0" y1="-80" x2="0" y2="0"><stop offset="0" stop-color="#fff" /><stop offset="1" stop-color="#aab6bf" /></linearGradient>
    <linearGradient id="{u}-mosadz" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffeab5" /><stop offset="0.4" stop-color="#e6b052" /><stop offset="1" stop-color="#9c641b" /></linearGradient>
    <linearGradient id="{u}-zlta" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe17a" /><stop offset="1" stop-color="#eda51c" /></linearGradient>
    <linearGradient id="{u}-cervena" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff8479" /><stop offset="0.5" stop-color="#e23b45" /><stop offset="1" stop-color="#9f1a2e" /></linearGradient>
    <linearGradient id="{u}-zelezo" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#66727d" /><stop offset="0.35" stop-color="#4a5560" /><stop offset="1" stop-color="#252d35" /></linearGradient>
    <linearGradient id="{u}-drevo" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#eec287" /><stop offset="1" stop-color="#a86d33" /></linearGradient>
    <linearGradient id="{u}-kamen" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f0e4ca" /><stop offset="1" stop-color="#b7a683" /></linearGradient>
    <linearGradient id="{u}-obloha" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--ob1)" /><stop offset="1" stop-color="var(--ob2)" /></linearGradient>
    <linearGradient id="{u}-zem" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--ze1)" /><stop offset="1" stop-color="var(--ze2)" /></linearGradient>
  </defs>
</svg>

{#if kde === 'mapa'}
  <MapaUloh nadpis={t.ulohy} hotovych={t.hotovych(hotove.length, ULOHY_H.length)} ulohy={ULOHY_H.map((x) => ({ id: x.id, nazov: t.zadania[x.id as keyof typeof t.zadania].nazov }))} {hotove} otvor={(i) => (otvor(i), zahraj('vyber'))} volny={{ nazov: t.volny, veta: t.volnyVeta, otvor: () => (otvor('volny'), zahraj('vyber')) }} />
{:else}
  <div class="hydraulika">
    <div class="lava">
      <div class="harok zadanie">
        <button type="button" class="spat" aria-label={t.naUlohy} onclick={() => ((kde = 'mapa'), (pumpuje = false), uloz())}><IkonaHry meno="vlavo" /></button>
        <p><b>{zadanie ? `${(kde as number) + 1}. ${zadanie.nazov}` : t.volny}</b><span>{zadanie ? zadanie.co : t.volnyVeta}</span></p>
      </div>
      <div class="plocha">
        <!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
        <svg class="rez" viewBox="0 0 600 742" bind:this={plocha} tabindex="0" role="application" aria-label={t.doska} onpointerdown={dole} onpointermove={pohyb} onpointerup={hore} onpointercancel={() => (tah = undefined)} onkeydown={klaves} onblur={() => (klavesnica = false)}>
          <clipPath id="{u}-orez"><rect width="600" height="742" rx="32" /></clipPath>
          <g clip-path="url(#{u}-orez)">
            <rect width="600" height="275" fill="url(#{u}-obloha)" />
            <circle cx="520" cy="60" r="30" class="slnko" />
            <g transform="translate(0 -35)"><path d="M0 232Q90 168 190 220T400 214T600 226V310H0Z" class="kopec vzadu" /><path d="M0 262Q140 214 290 256T600 250V310H0Z" class="kopec" /></g>
            <rect y="263" width="600" height="480" fill="url(#{u}-zem)" /><path d="M0 312V298H600V312Q585 322 570 312T540 312T510 312T480 312T450 312T420 312T390 312T360 312T330 312T300 312T270 312T240 312T210 312T180 312T150 312T120 312T90 312T60 312T30 312T0 312Z" class="trava" transform="translate(0 -35)" />
            {#each [[70, 398, 9], [214, 470, 6], [330, 402, 7], [548, 452, 9], [140, 596, 7], [452, 560, 6], [256, 640, 9], [560, 690, 7], [36, 690, 6]] as const as [cx, cy, r] (cx)}<ellipse {cx} {cy} rx={r * 1.5} ry={r} class="kamienok" />{/each}
          </g>
          {#each { length: RIADKOV } as _, y (y)}{#each { length: STLPCOV } as _, x (x)}<circle cx={X(x)} cy={Y(y)} r="6.500" class="uzol" />{/each}{/each}

          <!-- pumpa a nádrž pod potrubím -->
          <g transform="translate({X(rozvod.pumpa.x)} {Y(4)})">
            <path d="M0 0V24" stroke="#2a5d93" stroke-width="18" /><g filter="url(#{u}-tien)"><rect x="-50" y="20" width="100" height="66" rx="16" fill="url(#{u}-valec)" stroke="#274b6d" stroke-width="1.500" /><rect x="-43" y="26" width="86" height="8" rx="4" fill="#fff" opacity="0.4" /></g>
            <circle cx="-22" cy="56" r="19" fill="#fffdf6" stroke="url(#{u}-mosadz)" stroke-width="5" /><path d="M-22 56V43" stroke="#d8303c" stroke-width="3.500" stroke-linecap="round" transform="rotate({-120 + Math.min(1, tlakPumpy / 300) * 240} -22 56)" /><circle cx="-22" cy="56" r="3" fill="#27333d" />
            <g class="motor" class:ide={pumpuje && !pokoj}><circle cx="24" cy="56" r="18" fill="url(#{u}-mosadz)" stroke="#7a4f14" stroke-width="1.500" /><path d="M24 42V70M10 56H38" stroke="#7a4f14" stroke-width="5" stroke-linecap="round" /></g>
          </g>
          <g transform="translate({X(rozvod.nadrz)} {Y(4)})">
            <path d="M0 0V34" stroke="#2a5d93" stroke-width="18" /><g filter="url(#{u}-tien)"><rect x="-52" y="22" width="104" height="66" rx="12" fill="#e6f2f8" stroke="#8fa9b8" stroke-width="3" /></g>
            <rect x="-48" y={84 - 54 * hladina} width="96" height={54 * hladina} rx="8" fill="#f2a93b" /><path d="M-44 {84 - 54 * hladina}H44" stroke="#ffe0a3" stroke-width="4" stroke-linecap="round" /><path d="M-42 30V76" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity="0.7" />
          </g>
          {#each rozvod.zariadenia as z (z.id)}<g transform="translate({X(z.x)} 265)"><Zariadenie {z} poloha={k.stav.poloha[z.id] ?? 0} {u} popis={t.kg(cislo(z.kg, 0))} {rozbite} /></g>{/each}

          {#each prvky.filter((p) => p.druh === 'hadica') as p (kluc(p))}
            {@const d = `M${X(p.x)} ${Y(p.y)}${p.smer === 0 ? 'h100' : 'v82'}`}
            <path {d} class="hadica obrys" class:vybrana={kluc(p) === vybrana} /><path {d} class="hadica" style:stroke={farba(tlakPri(p))} /><path {d} class="hadica lesk" transform="translate(-3 -4)" />
            {#if p.prasknute}<g transform="translate({X(p.x) + (p.smer === 0 ? 50 : 0)} {Y(p.y) + (p.smer === 1 ? 41 : 0)})"><path d="M0-24 7-8 24-12 12 2 22 18 4 11-6 26-9 8-26 10-13-3-22-18-6-9Z" fill="#ffcf4d" stroke="#d8303c" stroke-width="3" stroke-linejoin="round" /></g>{/if}
          {/each}
          {#each prvky.filter((p) => p.druh !== 'hadica') as p (kluc(p))}
            <g transform="translate({X(p.x)} {Y(p.y)}){p.smer === 1 ? ' rotate(90) scale(0.82 1)' : ''}{p.otocene ? ' rotate(180 50 0)' : ''}{p.druh === 'rozvadzac' ? ' scale(1 0.863)' : ''}">
              {#if kluc(p) === vybrana}<rect x={p.druh === 'rozvadzac' ? -24 : -4} y={p.druh === 'rozvadzac' ? -23 : -34} width={p.druh === 'rozvadzac' ? 148 : 108} height={p.druh === 'rozvadzac' ? 141 : 68} rx="22" class="vyber" />{/if}
              <Diel druh={p.druh} zapnute={!!p.zapnute} {u} />
            </g>
          {/each}
          {#each prvky.filter((p) => p.druh !== 'rozvadzac') as p (kluc(p))}{@const q = tok(k.prietok.get(kluc(p)) ?? 0)}
            {#if q}<path d="M{X(p.x)} {Y(p.y)}{p.smer === 0 ? 'h100' : 'v82'}" class="prud" class:naspat={q.naspat} style:animation-duration="{q.cas.toFixed(1)}s" />{/if}
          {/each}
          {#if klavesnica}<path d="M{X(kurzor.x)} {Y(kurzor.y)}{kurzor.smer === 0 ? 'h100' : 'v82'}" class="kurzor" />{/if}
        </svg>
      </div>
      <p class="len-citacka" aria-live="polite">{klavesnica ? nazovPrvku(naHrane(prvky, kurzor)) : ''}</p>
      <div class="info" role="status">
        {#if sprava}<p class="harok" class:zle>{sprava}</p>
        {:else if vybrany}<p class="harok"><b>{t.suciastky[vybrany.druh]}</b><span class="cisla">{meranie(vybrany)}</span></p>{/if}
        {#if vybrany && (vybrany.druh === 'spatny' || vybrany.druh === 'poistny')}<button type="button" class="maly" onclick={() => (nastav(otoc(prvky, vybrany)), zahraj('otoc'))}>{t.otocit}</button>{/if}
        {#if zle}<button type="button" class="maly" onclick={() => (odZaciatku(), zahraj('poloz'))}>{t.opravit}</button>{/if}
      </div>
    </div>

    <div class="prava">
      <button type="button" class="pumpa" class:ide={pumpuje} aria-pressed={pumpuje} onclick={pumpuj}><IkonaHry meno={pumpuje ? 'zastavit' : 'hrat'} velkost={26} />{pumpuje ? t.stop : t.pumpuj}</button>
      <div class="polica" role="radiogroup" aria-label={t.polica}>
        {#each druhy as d (d)}
          {@const n = ostavaH(uloha, prvky, d)}
          <button type="button" role="radio" aria-checked={nastroj === d} disabled={n <= 0} onclick={() => ((nastroj = d), (vybrana = undefined), zahraj('vyber'))}>
            <svg viewBox={d === 'rozvadzac' ? '-30 -28 160 152' : d === 'poistny' ? '-4 -56 108 84' : '-4 -44 108 84'} aria-hidden="true"><Diel druh={d} {u} /></svg><span>{t.suciastky[d]}</span>{#if Number.isFinite(n)}<i class="cisla">{n}</i>{/if}
          </button>
        {/each}
      </div>
      <div class="nastroje">
        <Nastroj ikona="spat" text={htxt().stol.vratit} klik={vrat} vypnute={predtym.length === 0} />
        <Nastroj ikona="guma" text={t.guma} klik={() => ((nastroj = nastroj === 'guma' ? 'hadica' : 'guma'), (vybrana = undefined), zahraj('vyber'))} stlacene={nastroj === 'guma'} />
        <Nastroj ikona="znova" text={t.odznova} klik={() => (odZaciatku(), zahraj('spat'))} />
        {#if uloha}<Nastroj ikona="pomoc" text={htxt().stol.pomoc} klik={pomoz} />{/if}
      </div>
    </div>
    {#if vyhra && uloha && zadanie}
      <Vyhra nadpis={t.funguje} text={zadanie.preco} pozriet={{ text: t.pozriet, klik: () => ((vyhra = false), (straz = undefined)) }} dalej={(kde as number) + 1 < ULOHY_H.length ? { text: t.dalsia, klik: () => otvor((kde as number) + 1) } : { text: t.volny, klik: () => otvor('volny') }} />
    {/if}
  </div>
{/if}

<style>
  /* Prechody oblohy a zeme čítajú farby odtiaľto. */
  .definicie {
    --ob1: #7cc4ee;
    --ob2: #e6f5f4;
    --ze1: #7a5438;
    --ze2: #3f2a1c;
    position: absolute;
    width: 0;
    height: 0;
  }
  .hydraulika {
    position: relative;
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: 8px;
    min-height: 0;
  }
  .lava {
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: 6px;
    min-height: 0;
  }
  .prava {
    display: flex;
    flex: none;
    flex-direction: column;
    gap: 8px;
    min-width: 0;
  }
  .zadanie {
    display: flex;
    flex: none;
    gap: 4px;
    align-items: center;
    padding: 6px 14px 6px 4px;
    border-radius: 18px;
  }
  .zadanie p {
    display: grid;
    min-width: 0;
    margin: 0;
    line-height: 1.25;
  }
  .zadanie b {
    font-weight: 680;
  }
  .zadanie span {
    color: var(--text-2);
    font-size: min(0.9375rem, 4.2vw);
  }
  .spat {
    display: grid;
    flex: none;
    place-items: center;
    width: 44px;
    height: 44px;
    border: 0;
    border-radius: 14px;
    background: none;
    color: var(--text);
  }
  .plocha {
    display: grid;
    flex: 1;
    place-items: center;
    min-height: 0;
    container-type: size;
  }
  .rez {
    display: block;
    width: min(100cqw, 80.8cqh);
    height: auto;
    aspect-ratio: 600 / 742;
    border-radius: 20px;
    box-shadow: var(--tien-2);
    filter: var(--cf);
    touch-action: none;
    cursor: pointer;
  }
  :global([data-rezim='noc']) .definicie {
    --ob1: #16264a;
    --ob2: #3d5578;
    --ze1: #4a3424;
    --ze2: #231811;
  }
  .slnko {
    fill: #fff3b8;
  }
  .kopec {
    fill: #8fcf8a;
  }
  .vzadu {
    fill: #b5dfc0;
  }
  .trava {
    fill: #5fae4c;
  }
  :global([data-rezim='noc']) .kopec {
    fill: #2f5d4d;
  }
  :global([data-rezim='noc']) .vzadu {
    fill: #35586b;
  }
  :global([data-rezim='noc']) .trava {
    fill: #356b3c;
  }
  .kamienok {
    fill: #c9a887;
    opacity: 0.28;
  }
  .uzol {
    fill: #2a1a10;
    stroke: #e0b25c;
    stroke-width: 3;
    opacity: 0.85;
  }
  .hadica {
    fill: none;
    stroke-width: 15;
    stroke-linecap: round;
  }
  .obrys {
    stroke: #140c07;
    stroke-width: 20;
  }
  .obrys.vybrana {
    stroke: #ffe08a;
    stroke-width: 24;
  }
  .lesk {
    stroke: #fff;
    stroke-width: 3;
    opacity: 0.45;
  }
  .prud {
    fill: none;
    stroke: #fff3c4;
    stroke-width: 6;
    stroke-linecap: round;
    stroke-dasharray: 8 16;
    pointer-events: none;
  }
  @media (prefers-reduced-motion: no-preference) {
    .prud {
      animation: tecie calc(var(--pohyb) * 4) linear infinite;
    }
    .prud.naspat {
      animation-direction: reverse;
    }
    .motor.ide {
      animation: toc calc(var(--pohyb) * 4) linear infinite;
    }
  }
  .motor {
    transform-origin: 24px 56px;
  }
  @keyframes tecie {
    to {
      stroke-dashoffset: -24;
    }
  }
  @keyframes toc {
    to {
      transform: rotate(360deg);
    }
  }
  .vyber {
    fill: rgb(255 255 255 / 0.12);
    stroke: #ffe08a;
    stroke-width: 4;
    stroke-dasharray: 12 8;
  }
  .kurzor {
    fill: none;
    stroke: #fff;
    stroke-width: 32;
    stroke-linecap: round;
    opacity: 0.35;
  }
  .info {
    display: flex;
    flex: none;
    gap: 8px;
    align-items: center;
    justify-content: center;
    min-height: 44px;
  }
  .info p {
    display: flex;
    flex-wrap: wrap;
    gap: 2px 12px;
    align-items: baseline;
    justify-content: center;
    min-width: 0;
    margin: 0;
    padding: 8px 14px;
    border-radius: 16px;
    font-size: min(0.9375rem, 4.2vw);
    line-height: 1.25;
  }
  .info .zle {
    color: var(--chyba);
    font-weight: 600;
  }
  .maly {
    flex: none;
    min-height: 44px;
    padding: 6px 16px;
    border: 0;
    border-radius: 999px;
    background: var(--lesk-pera), var(--pero);
    color: var(--na-pere);
    font-weight: 620;
  }
  .pumpa {
    display: flex;
    gap: 8px;
    align-items: center;
    align-self: center;
    justify-content: center;
    width: min(100%, 300px);
    min-height: 52px;
    border: 0;
    border-radius: 18px;
    background: linear-gradient(oklch(64% calc(0.15 * var(--cs)) 150), oklch(48% calc(0.13 * var(--cs)) 152));
    box-shadow: inset 0 1px 0 oklch(100% 0 0 / 0.45), inset 0 -3px 0 oklch(38% calc(0.11 * var(--cs)) 152), var(--tien-2);
    color: #fff;
    font-size: var(--p-4);
    font-weight: 700;
  }
  .pumpa.ide {
    background: linear-gradient(oklch(60% calc(0.19 * var(--cs)) 25), oklch(48% calc(0.18 * var(--cs)) 25));
    box-shadow: inset 0 1px 0 oklch(100% 0 0 / 0.4), inset 0 -3px 0 oklch(38% calc(0.15 * var(--cs)) 25), var(--tien-2);
  }
  .polica {
    display: flex;
    gap: 6px;
    justify-content: safe center;
    margin: 0 -4px;
    padding: 4px;
    overflow-x: auto;
    scrollbar-width: none;
  }
  .polica button {
    position: relative;
    display: grid;
    flex: 1 0 78px;
    justify-items: center;
    max-width: 116px;
    min-height: 66px;
    padding: 4px 4px 6px;
    border: 2px solid transparent;
    border-radius: 16px;
    background: var(--lesk), var(--papier);
    box-shadow: var(--hrana), var(--tien-1);
    color: var(--text);
    font-size: min(0.75rem, 3.4vw);
    font-weight: 600;
    line-height: 1.1;
  }
  .polica [aria-checked='true'] {
    border-color: var(--pero);
  }
  .polica button:disabled {
    color: var(--text-3);
  }
  .polica button:disabled svg {
    opacity: 0.35;
  }
  .polica svg {
    width: 56px;
    height: 40px;
  }
  .polica i {
    position: absolute;
    top: 3px;
    right: 5px;
    min-width: 20px;
    padding: 2px 5px;
    border-radius: 999px;
    background: var(--pero);
    color: var(--na-pere);
    font-size: 0.75rem;
    font-style: normal;
    font-weight: 700;
    line-height: 1.3;
  }
  .nastroje {
    display: flex;
    justify-content: center;
    gap: 8px;
  }
  @media (min-width: 900px), (orientation: landscape) and (max-height: 520px) {
    .hydraulika {
      flex-direction: row;
      gap: 20px;
    }
    .prava {
      flex: 0 1 350px;
      justify-content: center;
      overflow-y: auto;
    }
    .polica {
      flex-wrap: wrap;
      overflow: visible;
    }
    .polica button {
      flex: 1 0 96px;
    }
  }
</style>
