<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Mladý elektrotechnik. Obvod počíta logika.ts, úlohy sú v ulohy.ts a súčiastky kreslí Suciastka.svelte; tu je doska,
     polička, meranie a postup. -->
<script lang="ts">
  import { onMount, tick, untrack } from 'svelte'
  import { vzhlad } from '../../../lib/vzhlad.svelte'
  import IkonaHry from '../IkonaHry.svelte'
  import { konfety } from '../iskry'
  import Nastroj from '../Nastroj.svelte'
  import { naEsc } from '../objavy/listok'
  import type { Stol } from '../rozhranie'
  import { htxt } from '../texty.svelte'
  import { uklad } from '../ulozene'
  import { zahraj, zahrajSilno } from '../zvuky.svelte'
  import { bez, cinnost, DRUHY, type Druh, hrany, type Hrana, ide, kluc, naDoske, naHrane, otoc, OTOCNE, overStol, poloz, prepni, type Prvok, RIADKOV, SPINACE, STLPCOV, vymen, zapni } from './logika'
  import { malba } from './obrazky'
  import Suciastka from './Suciastka.svelte'
  import { ostava, pomoc, splnena, ULOHY, zaciatok } from './ulohy'

  type Kde = 'mapa' | 'volny' | number
  interface StavElektriny {
    readonly kde: Kde
    readonly stoly: Readonly<Record<string, readonly Prvok[]>>
  }
  let { stol }: { stol: Stol<StavElektriny> } = $props()

  const t = $derived(htxt().elektrina)
  const u = $props.id()

  let hotove = $state.raw<readonly string[]>([])
  const postup = uklad('m17.elektrina.postup', (x) => {
    if (Array.isArray(x)) hotove = [...new Set([...hotove, ...x.filter((i): i is string => typeof i === 'string')])]
  })
  let kde = $state<Kde>('mapa')
  let stoly: Record<string, readonly Prvok[]> = {}
  let prvky = $state.raw<readonly Prvok[]>([])
  let predtym = $state.raw<readonly (readonly Prvok[])[]>([])
  let nastroj = $state<Druh | 'guma'>('drot')
  let vybrana = $state<string>()
  let schema = $state(false)
  let vyhra = $state(false)
  let sprava = $state('')
  let kurzor = $state.raw<Hrana>({ x: 2, y: 3, smer: 0 })
  let klavesnica = $state(false)

  const uloha = $derived(typeof kde === 'number' ? ULOHY[kde] : undefined)
  const kde_ = $derived(uloha?.id ?? 'volny')
  const okruh = $derived(zapni(prvky))
  const vysledok = $derived(okruh.vysledok)
  const druhy = $derived(DRUHY.filter((d) => d === 'drot' || !uloha || uloha.polica[d]))
  const vybrany = $derived(prvky.find((p) => kluc(p) === vybrana))
  const dalsia = $derived(Math.max(0, ULOHY.findIndex((x) => !hotove.includes(x.id))))

  onMount(() => {
    malba.priprav()
    const s = stol.ulozene
    if (s && typeof s === 'object' && s.stoly && typeof s.stoly === 'object') {
      for (const [k, v] of Object.entries(s.stoly)) {
        const dobry = overStol(v)
        if (dobry) stoly[k] = dobry
      }
      if (s.kde === 'volny' || (typeof s.kde === 'number' && ULOHY[s.kde])) otvor(s.kde)
    }
    void postup.nacitaj()
  })

  // Späť z úlohy ide na zoznam úloh, nie preč z aktivity.
  $effect(() => stol.vyssie(kde === 'mapa' ? undefined : () => otvor('mapa')))

  function uloz() {
    if (kde !== 'mapa') stoly[kde_] = prvky
    stol.uloz({ kde, stoly: { ...stoly } })
  }
  function otvor(k: Kde) {
    kde = k
    const uu = typeof k === 'number' ? ULOHY[k] : undefined
    const ulozene = stoly[uu?.id ?? 'volny']
    // Keby sa úloha medzi verziami zmenila, jej pevné súčiastky majú prednosť.
    prvky = k === 'mapa' ? [] : uu ? (ulozene && uu.pevne.every((p) => ulozene.some((x) => x.pevne && x.druh === p.druh && kluc(x) === kluc(p))) ? ulozene : zaciatok(uu)) : (ulozene ?? [{ druh: 'bateria', x: 2, y: 6, smer: 0 }])
    predtym = []
    vybrana = undefined
    vyhra = false
    sprava = ''
    nastroj = 'drot'
    uloz()
  }

  /** Každá zmena: čo sa spáli, ostane spálené, a skúsi sa, či je úloha hotová. */
  function nastav(nove: readonly Prvok[], historia = true) {
    if (nove === prvky) return false
    if (historia) predtym = [...predtym.slice(-59), prvky]
    const z = zapni(nove)
    prvky = z.prvky
    sprava = ''
    const obeť = z.spalene[0]
    if (obeť) {
      zahrajSilno('zle', 80)
      sprava = t.spalilo[obeť.druh === 'poistka' ? 'poistka' : obeť.druh === 'led' ? 'led' : 'ziarovka']
      vybrana = kluc(obeť)
    } else if (z.vysledok.skrat) {
      zahrajSilno('zle', 120)
      sprava = t.skrat
    }
    uloz()
    if (uloha && !vyhra && splnena(uloha, prvky)) void hotovo(uloha.id)
    return true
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
  function vrat() {
    const p = predtym.at(-1)
    if (!p) return
    predtym = predtym.slice(0, -1)
    nastav(p, false)
    zahraj('spat')
  }

  // ── Doska: súradnice 100 bodov na políčko, uzly sú v strede ──
  let doska = $state<SVGSVGElement>()
  let tah: { uzol: readonly [number, number]; posunul: boolean; maze: boolean; pred: readonly Prvok[] } | undefined

  function bod(e: PointerEvent): readonly [number, number] {
    const m = doska!.getScreenCTM()!
    return [((e.clientX - m.e) / m.a - 50) / 100, ((e.clientY - m.f) / m.d - 50) / 100]
  }
  const uzolPri = ([x, y]: readonly [number, number]) => [Math.max(0, Math.min(STLPCOV - 1, Math.round(x))), Math.max(0, Math.min(RIADKOV - 1, Math.round(y)))] as const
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

  /** Ťuknutie na hranu (aj Enter). */
  function pouzi(h: Hrana) {
    const p = naHrane(prvky, h)
    if (nastroj === 'guma') {
      if (p && nastav(bez(prvky, p))) zahraj('spat')
      return
    }
    if (p && p.druh !== 'drot') {
      if (SPINACE.has(p.druh) && vybrana !== undefined && !p.spalene) vybrana = kluc(p)
      if (SPINACE.has(p.druh)) {
        zahraj('vyber')
        nastav(prepni(prvky, p), false)
      } else zahraj('vyber')
      vybrana = kluc(p)
      return
    }
    vybrana = undefined
    if (nastroj === 'drot') {
      if (nastav(p ? bez(prvky, p) : poloz(prvky, { druh: 'drot', ...cista(h) }))) zahraj(p ? 'spat' : 'poloz')
      return
    }
    if (ostava(uloha, prvky, nastroj) <= 0) {
      sprava = t.uzNemas
      return
    }
    // Prepínač má stred: skúsi sa tak, aby ho človek ťukol hociktorou polovicou.
    const moznosti: Hrana[] = nastroj === 'prepinac' ? [cista(h), { ...cista(h), x: h.x - (h.smer === 0 ? 1 : 0), y: h.y - (h.smer === 1 ? 1 : 0) }] : [cista(h)]
    for (const m of moznosti) {
      const nove = poloz(prvky, { druh: nastroj, ...m })
      if (nove === prvky) continue
      vybrana = kluc(m)
      if (nastav(nove)) zahraj('poloz')
      if (ostava(uloha, prvky, nastroj) <= 0) nastroj = 'drot'
      return
    }
    sprava = t.nezmesti
  }
  const cista = ({ x, y, smer }: Hrana): Hrana => ({ x, y, smer })

  function dole(e: PointerEvent) {
    if (e.button !== 0 || vyhra) return
    klavesnica = false
    doska!.setPointerCapture(e.pointerId)
    const b = bod(e)
    tah = { uzol: uzolPri(b), posunul: false, maze: nastroj === 'guma', pred: prvky }
  }
  function pohyb(e: PointerEvent) {
    if (!tah || (nastroj !== 'drot' && nastroj !== 'guma')) return
    const b = bod(e)
    if (tah.maze) {
      const h = hranaPri(b)
      const p = h && naHrane(prvky, h)
      if (p && (tah.posunul || Math.hypot(b[0] - tah.uzol[0], b[1] - tah.uzol[1]) > 0.6) && nastav(bez(prvky, p), false)) ((tah.posunul = true), zahraj('vyber'))
      return
    }
    // Drôt ide za prstom po uzloch; cez roh najprv tým smerom, ktorým je prst ďalej.
    let uzol: readonly [number, number] = tah.uzol
    for (let i = 0; i < 12; i++) {
      const [ux, uy]: readonly [number, number] = uzol
      const [dx, dy] = [b[0] - ux, b[1] - uy]
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 0.62) return
      const vodorovne = Math.abs(dx) >= Math.abs(dy)
      const [nx, ny]: readonly [number, number] = vodorovne ? [ux + Math.sign(dx), uy] : [ux, uy + Math.sign(dy)]
      if (nx < 0 || ny < 0 || nx >= STLPCOV || ny >= RIADKOV) return
      const h: Hrana = vodorovne ? { x: Math.min(ux, nx), y: uy, smer: 0 } : { x: ux, y: Math.min(uy, ny), smer: 1 }
      if (!naHrane(prvky, h) && nastav(poloz(prvky, { druh: 'drot', ...h }), false)) zahraj('vyber')
      uzol = [nx, ny]
      tah = { ...tah, uzol, posunul: true }
      vybrana = undefined
    }
  }
  function hore(e: PointerEvent) {
    if (!tah) return
    const { posunul, pred } = tah
    tah = undefined
    if (posunul) {
      if (pred !== prvky) predtym = [...predtym.slice(-59), pred]
    } else {
      const h = hranaPri(bod(e))
      if (h) ((kurzor = h), pouzi(h))
    }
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
    }
  }
  function pomoz() {
    if (!uloha) return
    const k = pomoc(uloha, prvky)
    if (!k) {
      sprava = t.sedi
      return
    }
    zahraj('pomoc')
    nastav(k.prvky)
    vybrana = k.hrana.druh === 'drot' ? undefined : kluc(k.hrana)
  }

  const cislo = (x: number, miest: number) => new Intl.NumberFormat(vzhlad.teraz.jazyk, { maximumFractionDigits: miest, minimumFractionDigits: miest }).format(x)
  function meranie(p: Prvok): string {
    if (p.spalene) return t.spalena
    const m = hrany(p).map((h) => vysledok.merania.get(kluc(h))).find(Boolean)
    const [v, a] = [Math.abs(m?.napatie ?? 0), Math.abs(m?.prud ?? 0)]
    return a < 0.1 ? t.meranieMili(cislo(v, 1), cislo(a * 1000, 0)) : t.meranie(cislo(v, 1), cislo(a, 2))
  }
  const nazovPrvku = (p: Prvok | undefined) => (p ? `${t.suciastky[p.druh]}${SPINACE.has(p.druh) ? `, ${p.druh === 'vypinac' ? (p.zapnute ? t.zapnuty : t.vypnuty) : t.prepnuty}` : ide(p, vysledok) ? `, ${t.pracuje}` : ''}` : t.prazdne)

  const farba = (p: number | undefined) => (p === undefined ? 'var(--ticho)' : `color-mix(in oklab, var(--plus) ${Math.round(p * 100)}%, var(--minus))`)
  const uzlovy = (x: number, y: number) => vysledok.uzly.get(y * STLPCOV + x)
  /** Prúd na kreslenie: smer a rýchlosť bodiek; slabý je pomalý, ale vidno ho. */
  function tok(h: Hrana) {
    const a = vysledok.merania.get(kluc(h))?.prud ?? 0
    return Math.abs(a) < 0.0005 ? undefined : { vpred: a > 0, cas: Math.max(0.22, 1.5 / (1 + Math.log10(1 + Math.abs(a) * 400))) }
  }
  const svetla = $derived(prvky.filter((p) => (p.druh === 'ziarovka' || p.druh === 'led') && ide(p, vysledok)).map((p) => ({ k: kluc(p), led: p.druh === 'led', x: stred(p)[0] * 100 + 50, y: stred(p)[1] * 100 + 50, jas: Math.min(1, cinnost(p, vysledok)) })))

  // Bzučiak naozaj bzučí, kým je pod prúdom.
  const bzuci = $derived(stol.bezi && kde !== 'mapa' && prvky.some((p) => p.druh === 'bzuciak' && cinnost(p, vysledok) > 0))
  $effect(() => {
    if (!bzuci) return
    untrack(() => zahraj('bzuk'))
    const c = setInterval(() => zahraj('bzuk'), 900)
    return () => clearInterval(c)
  })
</script>

{#snippet ikona(d: Druh)}
  <svg viewBox={d === 'prepinac' ? '-4 0 208 100' : '-4 0 108 100'} aria-hidden="true">
    {#if d === 'drot'}<path d="M6 72C20 20 50 98 94 30" fill="none" stroke="#8c2030" stroke-width="15" stroke-linecap="round" /><path d="M6 72C20 20 50 98 94 30" fill="none" stroke="#ef5a5f" stroke-width="10" stroke-linecap="round" /><path d="M8 66C22 20 50 92 91 29" fill="none" stroke="#fff" stroke-width="2.500" stroke-linecap="round" opacity="0.6" />
    {:else}<g transform="translate(-50 0)"><Suciastka p={{ druh: d, x: 0, y: 0, smer: 0 }} {schema} {u} /></g>{/if}
  </svg>
{/snippet}

<svg class="definicie" aria-hidden="true">
  <defs>
    <filter id="{u}-tien" x="-30%" y="-40%" width="160%" height="190%"><feDropShadow dx="0" dy="5" stdDeviation="4" flood-color="#04101c" flood-opacity="0.5" /></filter>
    <linearGradient id="{u}-bat" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5a6776" /><stop offset="0.25" stop-color="#323d4a" /><stop offset="1" stop-color="#161d26" /></linearGradient>
    <linearGradient id="{u}-med" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe3a6" /><stop offset="0.35" stop-color="#eab04e" /><stop offset="1" stop-color="#a8681c" /></linearGradient>
    <linearGradient id="{u}-kov" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fbfdff" /><stop offset="0.45" stop-color="#c3ccd6" /><stop offset="1" stop-color="#7d8997" /></linearGradient>
    <linearGradient id="{u}-plast" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fffdf6" /><stop offset="1" stop-color="#d9d3c2" /></linearGradient>
    <linearGradient id="{u}-led" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff9a94" /><stop offset="0.5" stop-color="#d23c45" /><stop offset="1" stop-color="#8e1c2b" /></linearGradient>
    <radialGradient id="{u}-ledsvet" cx="0.4" cy="0.5" r="0.7"><stop offset="0" stop-color="#fff" /><stop offset="0.4" stop-color="#ff9d8f" /><stop offset="1" stop-color="#ff3b46" /></radialGradient>
    <radialGradient id="{u}-sklo" cx="0.38" cy="0.3" r="0.85"><stop offset="0" stop-color="#f3fafc" /><stop offset="0.6" stop-color="#c2d3da" /><stop offset="1" stop-color="#8ea4ae" /></radialGradient>
    <radialGradient id="{u}-vlakno" cx="0.5" cy="0.5" r="0.55"><stop offset="0" stop-color="#fffef2" /><stop offset="0.5" stop-color="#ffe98a" /><stop offset="1" stop-color="#ffbf3a" /></radialGradient>
    <radialGradient id="{u}-ziara"><stop offset="0" stop-color="#ffe58a" stop-opacity="0.95" /><stop offset="0.35" stop-color="#ffc64a" stop-opacity="0.38" /><stop offset="1" stop-color="#ffb52e" stop-opacity="0" /></radialGradient>
    <radialGradient id="{u}-ziaraled"><stop offset="0" stop-color="#ff8a80" stop-opacity="0.9" /><stop offset="0.35" stop-color="#ff4450" stop-opacity="0.32" /><stop offset="1" stop-color="#ff3040" stop-opacity="0" /></radialGradient>
  </defs>
</svg>

{#if kde === 'mapa'}
  <div class="posuv">
    <div class="mapa">
      <section class="harok list">
        <p class="pocet"><b>{t.ulohy}</b><span class="cisla">{t.hotovych(hotove.length, ULOHY.length)}</span></p>
        <ol>
          {#each ULOHY as x, i (x.id)}
            {@const je = hotove.includes(x.id)}
            <li><button type="button" class:je class:dalsia={i === dalsia && !je} class:malovane={malba.je} onclick={() => (otvor(i), zahraj('vyber'))}>
              {#if malba.je}<img src={malba.adresa[je ? 'svieti' : 'ziarovka']} alt="" />
              {:else}<svg viewBox="0 0 60 60" aria-hidden="true"><circle cx="30" cy="28" r="23" class="sklo" /><path d="M22 47h16v5q-8 7-16 0Z" class="patica" /><path d="M21 22a11 11 0 0 1 9-7" class="lesk" /></svg>{/if}
              <b class="cisla">{i + 1}</b><span>{t.zadania[x.id as keyof typeof t.zadania].nazov}</span>{#if je}<span class="len-citacka">{t.splnena}</span>{/if}
            </button></li>
          {/each}
        </ol>
      </section>
      <button type="button" class="harok volny" onclick={() => (otvor('volny'), zahraj('vyber'))}>
        <span class="veci" aria-hidden="true">{#each ['bateria', 'ziarovka', 'led', 'motor'] as const as d (d)}{@render ikona(d)}{/each}</span>
        <span class="text"><b>{t.volny}</b><span>{t.volnyVeta}</span></span>
      </button>
      <p class="harok pozor"><b>{t.pozor}</b> {t.pozorVeta}</p>
    </div>
  </div>
{:else}
  <div class="elektrina">
    <div class="lava">
      <div class="harok zadanie">
        <button type="button" class="spat" aria-label={t.naUlohy} onclick={() => ((kde = 'mapa'), uloz())}><IkonaHry meno="vlavo" /></button>
        <p><b>{uloha ? `${(kde as number) + 1}. ${t.zadania[uloha.id as keyof typeof t.zadania].nazov}` : t.volny}</b><span>{uloha ? t.zadania[uloha.id as keyof typeof t.zadania].co : t.volnyVeta}</span></p>
      </div>
      <div class="plocha">
        <!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
        <svg class="doska" class:schema viewBox="0 0 600 700" bind:this={doska} tabindex="0" role="application" aria-label={t.doska} onpointerdown={dole} onpointermove={pohyb} onpointerup={hore} onpointercancel={() => (tah = undefined)} onkeydown={klaves} onblur={() => (klavesnica = false)}>
          <rect x="0" y="0" width="600" height="700" rx="34" class="podklad" />
          {#if !schema}{#each svetla as s (s.k)}<circle cx={s.x} cy={s.y} r={90 + s.jas * 130} fill="url(#{u}-ziara{s.led ? 'led' : ''})" opacity={0.25 + s.jas * 0.75} />{/each}{/if}
          {#each { length: RIADKOV } as _, y (y)}{#each { length: STLPCOV } as _, x (x)}<circle cx={x * 100 + 50} cy={y * 100 + 50} r={schema ? 3 : 7} class="dierka" />{/each}{/each}

          {#each prvky.filter((p) => p.druh === 'drot') as p (kluc(p))}
            {@const [x1, y1, x2, y2] = [p.x * 100 + 50, p.y * 100 + 50, (p.x + (p.smer === 0 ? 1 : 0)) * 100 + 50, (p.y + (p.smer === 1 ? 1 : 0)) * 100 + 50]}
            {#if schema}<path d="M{x1} {y1}L{x2} {y2}" class="ciara" />
            {:else}<path d="M{x1} {y1 + 4}L{x2} {y2 + 4}" class="drot tien" /><path d="M{x1} {y1}L{x2} {y2}" class="drot" style:stroke={farba(uzlovy(p.x, p.y))} /><path d="M{x1 - 2} {y1 - 3}L{x2 - 2} {y2 - 3}" class="drot lesk" />{/if}
          {/each}
          {#each prvky.filter((p) => p.druh !== 'drot') as p (kluc(p))}
            {#if kluc(p) === vybrana}<rect x="-6" y="-38" width={p.druh === 'prepinac' ? 212 : 112} height="76" rx="20" transform="translate({p.x * 100 + 50} {p.y * 100 + 50}) rotate({p.smer * 90})" class="vyber" />{/if}
            <Suciastka {p} sila={cinnost(p, vysledok)} {schema} {u} />
          {/each}
          {#each prvky as p (kluc(p))}{#each hrany(p) as h (kluc(h))}{@const k = tok(h)}
            {#if k}<path d="M{h.x * 100 + 50} {h.y * 100 + 50}{h.smer === 0 ? 'h' : 'v'}100" class="prud" class:naspat={!k.vpred} style:animation-duration="{k.cas}s" />{/if}
          {/each}{/each}
          {#if klavesnica}<path d="M{kurzor.x * 100 + 50} {kurzor.y * 100 + 50}{kurzor.smer === 0 ? 'h' : 'v'}100" class="kurzor" />{/if}
        </svg>
      </div>
      <p class="len-citacka" aria-live="polite">{klavesnica ? nazovPrvku(naHrane(prvky, kurzor)) : ''}</p>
      <div class="info" role="status">
        {#if sprava}<p class="harok sprava" class:zle={vysledok.skrat || prvky.some((p) => p.spalene)}>{sprava}</p>
        {:else if vybrany}
          <p class="harok meranie"><b>{t.suciastky[vybrany.druh]}</b><span class="cisla">{meranie(vybrany)}</span></p>
        {/if}
        {#if vybrany && !vybrany.pevne && OTOCNE.has(vybrany.druh) && !vybrany.spalene}<button type="button" class="maly" onclick={() => (nastav(otoc(prvky, vybrany)), zahraj('otoc'))}>{t.otocit}</button>{/if}
        {#if vybrany?.spalene}<button type="button" class="maly" onclick={() => (nastav(vymen(prvky, vybrany)), zahraj('poloz'))}>{t.vymenit}</button>{/if}
      </div>
    </div>

    <div class="prava">
      <div class="polica" role="radiogroup" aria-label={t.polica}>
        {#each druhy as d (d)}
          {@const n = ostava(uloha, prvky, d)}
          <button type="button" role="radio" aria-checked={nastroj === d} disabled={n <= 0} onclick={() => ((nastroj = d), (vybrana = undefined), zahraj('vyber'))}>
            {@render ikona(d)}<span>{t.suciastky[d]}</span>{#if Number.isFinite(n)}<i class="cisla">{n}</i>{/if}
          </button>
        {/each}
      </div>
      <div class="nastroje">
        <Nastroj ikona="spat" text={htxt().stol.vratit} klik={vrat} vypnute={predtym.length === 0} />
        <Nastroj ikona="guma" text={t.guma} klik={() => ((nastroj = nastroj === 'guma' ? 'drot' : 'guma'), (vybrana = undefined), zahraj('vyber'))} stlacene={nastroj === 'guma'} />
        <Nastroj ikona="vzory" text={t.schema} klik={() => ((schema = !schema), zahraj('otoc'))} stlacene={schema} />
        {#if uloha}<Nastroj ikona="pomoc" text={htxt().stol.pomoc} klik={pomoz} />
        {:else}<Nastroj ikona="znova" text={t.vyprazdnit} klik={() => (nastav([{ druh: 'bateria', x: 2, y: 6, smer: 0 }]), (vybrana = undefined), zahraj('spat'))} />{/if}
      </div>
    </div>

    {#if vyhra && uloha}
      <div class="zaclona">
        <div class="harok vysledok" role="dialog" aria-label={t.funguje} {@attach naEsc(() => (vyhra = false))}>
          <h2>{t.funguje}</h2>
          <p>{t.zadania[uloha.id as keyof typeof t.zadania].preco}</p>
          <div class="dvojica">
            <button type="button" class="tl" onclick={() => (vyhra = false)}>{t.pozriet}</button>
            <!-- svelte-ignore a11y_autofocus -->
            {#if (kde as number) + 1 < ULOHY.length}<button type="button" class="tl hlavne" autofocus onclick={() => otvor((kde as number) + 1)}>{t.dalsia}</button>
            {:else}<button type="button" class="tl hlavne" autofocus onclick={() => otvor('volny')}>{t.volny}</button>{/if}
          </div>
        </div>
      </div>
    {/if}
  </div>
{/if}

<style>
  .definicie {
    position: absolute;
    width: 0;
    height: 0;
  }
  .elektrina {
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
    gap: 8px;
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
  /* Doska je tmavá vo dne aj v noci, aby bolo svetlo naozaj vidieť. */
  .doska {
    --plus: #ff5d5a;
    --minus: #4c9bff;
    --ticho: #93a0ad;
    display: block;
    width: min(100cqw, 85.7cqh);
    height: auto;
    aspect-ratio: 6 / 7;
    border-radius: 20px;
    box-shadow: var(--tien-2);
    touch-action: none;
    cursor: pointer;
  }
  .podklad {
    fill: #17344a;
    stroke: #2f5a75;
    stroke-width: 6;
  }
  .dierka {
    fill: #0b2030;
    stroke: #d9a94e;
    stroke-width: 3.5;
  }
  .drot {
    fill: none;
    stroke-width: 15;
    stroke-linecap: round;
  }
  .drot.tien {
    stroke: #04101c;
    stroke-width: 17;
    opacity: 0.45;
  }
  .drot.lesk {
    stroke: #fff;
    stroke-width: 3;
    opacity: 0.42;
  }
  .prud {
    fill: none;
    stroke: #fff6c2;
    stroke-width: 7;
    stroke-linecap: round;
    stroke-dasharray: 0.1 24.9;
    pointer-events: none;
  }
  @media (prefers-reduced-motion: no-preference) {
    .prud {
      animation: tecie calc(var(--pohyb) * 4) linear infinite;
    }
    .prud.naspat {
      animation-direction: reverse;
    }
  }
  @keyframes tecie {
    to {
      stroke-dashoffset: -25;
    }
  }
  .vyber {
    fill: rgb(255 255 255 / 0.1);
    stroke: #ffe08a;
    stroke-width: 4;
    stroke-dasharray: 12 8;
  }
  .kurzor {
    fill: none;
    stroke: #fff;
    stroke-width: 30;
    stroke-linecap: round;
    opacity: 0.35;
  }
  .schema {
    color: #1d2b38;
  }
  .schema .podklad {
    fill: #fffdf6;
    stroke: #d9d2bf;
  }
  .schema .dierka {
    fill: #c9c3b2;
    stroke: none;
  }
  .schema .ciara {
    fill: none;
    stroke: currentColor;
    stroke-width: 4.5;
    stroke-linecap: round;
  }
  .schema .prud {
    stroke: #e58a00;
  }
  .schema .vyber {
    fill: rgb(229 138 0 / 0.1);
    stroke: #e58a00;
  }
  .schema .kurzor {
    stroke: #4c9bff;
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
    padding: 8px 16px;
    border-radius: 16px;
    font-size: min(0.9375rem, 4.2vw);
    line-height: 1.25;
  }
  .sprava.zle {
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
  .polica {
    display: flex;
    gap: 6px;
    margin: 0 -4px;
    padding: 4px;
    overflow-x: auto;
    scrollbar-width: none;
  }
  .polica button {
    position: relative;
    display: grid;
    flex: 1 0 74px;
    justify-items: center;
    max-width: 110px;
    min-height: 70px;
    padding: 4px 4px 7px;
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
  .polica svg,
  .veci :global(svg) {
    width: 56px;
    height: 42px;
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
  .zaclona {
    position: absolute;
    inset: 0;
    z-index: 2;
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    place-items: end center;
    padding: 12px;
  }
  .vysledok {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 10px;
    width: min(100%, 420px);
    padding: 18px;
    border-radius: 24px;
    box-shadow: var(--hrana), var(--tien-3, var(--tien-2));
    text-align: center;
  }
  .vysledok h2 {
    margin: 0;
    font-size: var(--p-5);
  }
  .vysledok p {
    margin: 0;
    color: var(--text-2);
    text-wrap: pretty;
  }
  /* Dlhé slovo na tlačidle: radšej pod seba než cez okraj. */
  .dvojica {
    display: flex;
    flex-wrap: wrap;
    gap: 8px 10px;
  }
  .dvojica .tl {
    flex: 1 1 104px;
    min-width: min-content;
    padding-inline: 10px;
  }
  .posuv {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
  }
  .mapa {
    display: grid;
    gap: 12px;
    width: min(100%, 720px);
    margin: 0 auto;
    padding: 2px 2px 12px;
  }
  .list {
    padding: 14px;
    border-radius: 22px;
  }
  .pocet {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    gap: 2px 12px;
    margin: 0 2px 10px;
  }
  .pocet b {
    font-weight: 700;
  }
  ol {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(100%, 9.2rem), 1fr));
    gap: 8px;
    margin: 0;
    padding: 0;
    list-style: none;
  }
  ol button {
    display: flex;
    gap: 8px;
    align-items: center;
    width: 100%;
    min-height: 60px;
    padding: 4px 10px 4px 4px;
    border: 2px solid transparent;
    border-radius: 16px;
    background: var(--papier-2);
    color: var(--text);
    font-size: min(0.9375rem, 4.2vw);
    line-height: 1.15;
    text-align: left;
  }
  ol li {
    position: relative;
    display: grid;
  }
  ol svg {
    flex: none;
    width: 50px;
    height: 50px;
  }
  ol b {
    position: absolute;
    left: 6px;
    width: 50px;
    margin-top: -4px;
    color: #27333d;
    font-weight: 750;
    text-align: center;
  }
  ol img {
    flex: none;
    width: 50px;
    height: 50px;
    filter: var(--cf);
  }
  .malovane b {
    left: 36px;
    display: grid;
    place-items: center;
    width: auto;
    min-width: 22px;
    height: 22px;
    margin: 30px 0 0;
    padding: 0 5px;
    border-radius: 99px;
    background: var(--papier);
    box-shadow: var(--tien-1);
    color: var(--text);
    font-size: 0.8125rem;
  }
  .sklo {
    fill: #d5dde3;
    stroke: #9aa8b3;
    stroke-width: 1.5;
  }
  .je .sklo {
    fill: #ffd75e;
    stroke: #d9960f;
  }
  .dalsia {
    border-color: var(--pero) !important;
  }
  .patica {
    fill: #76838f;
  }
  .lesk {
    fill: none;
    stroke: #fff;
    stroke-width: 3;
    stroke-linecap: round;
  }
  .volny {
    display: flex;
    flex-wrap: wrap;
    gap: 4px 14px;
    align-items: center;
    width: 100%;
    padding: 10px 16px;
    border: 0;
    border-radius: 22px;
    color: var(--text);
    text-align: left;
  }
  .volny .text {
    display: grid;
    line-height: 1.3;
  }
  .veci {
    display: flex;
  }
  .pozor {
    margin: 0;
    padding: 12px 16px;
    border-radius: 18px;
    line-height: 1.35;
  }
  .pozor b {
    color: var(--chyba);
  }
  @media (min-width: 900px), (orientation: landscape) and (max-height: 520px) {
    .elektrina {
      flex-direction: row;
      gap: 20px;
    }
    .prava {
      flex: 0 1 350px;
      justify-content: safe center;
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
  /* Telefón naležato: doska berie celú výšku, zadanie, hlásenie, polička a nástroje sú vedľa nej. */
  @media (orientation: landscape) and (max-height: 520px) {
    .elektrina {
      display: grid;
      grid-template:
        'plocha zadanie' auto
        'plocha info' minmax(0, 1fr)
        'plocha prava' auto / minmax(0, 1fr) minmax(0, 1.25fr);
      gap: 6px 14px;
    }
    .lava {
      display: contents;
    }
    .plocha {
      grid-area: plocha;
    }
    .zadanie {
      grid-area: zadanie;
      padding-block: 2px;
    }
    .info {
      grid-area: info;
      min-height: 0;
    }
    .prava {
      grid-area: prava;
      gap: 6px;
    }
    .polica {
      flex-wrap: nowrap;
      overflow-x: auto;
    }
    .polica button {
      flex: 1 0 78px;
      min-height: 56px;
      padding-bottom: 4px;
    }
    .polica svg {
      height: 32px;
    }
  }
</style>
