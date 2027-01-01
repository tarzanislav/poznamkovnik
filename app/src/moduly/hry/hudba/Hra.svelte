<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Hudba: zvieratká hrajú, čo človek naťuká do mriežky. Stĺpec je doba, riadok tón; hrá sa dookola. -->
<script lang="ts">
  import { untrack } from 'svelte'
  import { platforma } from '../../../platforma'
  import IkonaHry from '../IkonaHry.svelte'
  import { vybuch } from '../iskry'
  import Nastroj from '../Nastroj.svelte'
  import { nahodaZo, novyZarodok } from '../nahoda'
  import { obrazok } from '../obrazky'
  import { malyPohyb } from '../pohyb'
  import type { Stol } from '../rozhranie'
  import { htxt } from '../texty.svelte'
  import { aparatura, pripravZvuky, zahraj, zvuk } from '../zvuky.svelte'
  import { DOB, dlzkaKroku, jePiesen, jePrazdna, kolkoTaktov, KROKOV, NALADY, type Nalada, nahodna, NASTROJE, type Nastroj as DruhNastroja, nastavTon, type Piesen, prazdna, RIADKOV, TAKTOV, TEMPO, type Vrstva, VRSTVY, zmazTakt, znie, zopakuj } from './logika'
  import { doSuboru, zahrajKrok, zahrajTon } from './zvuk'

  let { stol }: { stol: Stol<Piesen> } = $props()
  const t = $derived(htxt().hudba)

  const nalada = untrack(() => NALADY.find((n) => n === stol.volby['nalada'])) ?? ('vesela' as Nalada)
  let piesen = $state.raw<Piesen>(untrack(() => (jePiesen(stol.ulozene) ? stol.ulozene : nahodna(prazdna(), nahodaZo(novyZarodok())))))
  let predtym = $state.raw<readonly Piesen[]>([])
  let vrstva = $state<Vrstva>('melodia')
  let takt = $state(0)
  let uklada = $state(false)
  let hlaska = $state('')

  const KAPELA: Readonly<Record<Vrstva, string>> = { melodia: 'clen-liska', basa: 'clen-medved', bicie: 'clen-sova' }
  const ODTIENE: Readonly<Record<Vrstva, readonly number[]>> = { melodia: [352, 28, 62, 96, 150, 200, 252, 298], basa: [200, 228, 256, 284, 312], bicie: [92, 352, 200, 38] }
  const riadkov = $derived(RIADKOV[vrstva])
  const taktov = $derived(kolkoTaktov(piesen))

  function zmen(nova: Piesen, historia = true) {
    if (nova === piesen) return
    if (historia) predtym = [...predtym.slice(-49), piesen]
    piesen = nova
    hlaska = ''
    stol.uloz(nova)
  }
  function vrat() {
    const posledna = predtym.at(-1)
    if (!posledna) return
    predtym = predtym.slice(0, -1)
    zmen(posledna, false)
    zahraj('spat')
  }

  // ── Prehrávanie: tóny sa zvuku zadávajú kúsok dopredu, preto nezakolíše, ani keď obrazovka práve kreslí. ──
  let hra = $state(false)
  let krok = $state(-1)
  /** Obrazovka ide za hudbou, kým si človek sám nevyberie takt alebo niečo neťukne. */
  let sleduje = true
  let dalsi = 0
  let kedy = 0
  let rad: { readonly krok: number; readonly t: number }[] = []
  let casovac: ReturnType<typeof setInterval> | undefined
  let snimka = 0

  const naHudbu = (druh: 'playback' | 'ambient') => {
    const { audioSession } = navigator as { audioSession?: { type: string } }
    if (audioSession) audioSession.type = druh
  }
  function planuj() {
    const a = aparatura()
    if (!a) return
    // Po zaseknutí sa nedobieha, pokračuje sa odteraz.
    if (kedy < a.c.currentTime - 0.2) kedy = a.c.currentTime + 0.05
    while (kedy < a.c.currentTime + 0.16) {
      if (dalsi >= kolkoTaktov(piesen) * DOB) dalsi = 0
      zahrajKrok(a, piesen, nalada, dalsi, kedy)
      rad.push({ krok: dalsi, t: kedy })
      dalsi++
      kedy += dlzkaKroku(piesen.tempo)
    }
  }
  function kresli() {
    const a = aparatura()
    while (a && rad.length > 0 && rad[0]!.t <= a.c.currentTime) {
      krok = rad.shift()!.krok
      if (sleduje) takt = Math.floor(krok / DOB)
    }
    snimka = requestAnimationFrame(kresli)
  }
  function pusti() {
    if (!zvuk.zapnuty) zvuk.prepni()
    pripravZvuky()
    const a = aparatura()
    if (!a) return
    naHudbu('playback')
    hra = true
    sleduje = true
    dalsi = 0
    rad = []
    kedy = a.c.currentTime + 0.08
    planuj()
    casovac = setInterval(planuj, 30)
    snimka = requestAnimationFrame(kresli)
  }
  function zastav() {
    clearInterval(casovac)
    cancelAnimationFrame(snimka)
    naHudbu('ambient')
    hra = false
    krok = -1
  }
  $effect(() => {
    if (!stol.bezi && untrack(() => hra)) zastav()
  })
  $effect(() => zastav)

  // ── Mriežka: ťahom prsta sa maľuje to, čo urobilo prvé ťuknutie. ──
  let mriezka = $state<HTMLElement>()
  let maluje: boolean | undefined
  let zaciatok: Piesen | undefined
  let vybrane = $state(0)

  function ozvi(r: number) {
    pripravZvuky()
    const a = aparatura()
    if (a && zvuk.zapnuty && !hra) zahrajTon(a, piesen, nalada, vrstva, r, a.c.currentTime + 0.01)
  }
  function daj(i: number, ma: boolean) {
    const [r, d] = [Math.floor(i / DOB), i % DOB]
    const nova = nastavTon(piesen, vrstva, takt * DOB + d, r, ma)
    if (nova === piesen) return
    zmen(nova, false)
    vybrane = i
    if (ma) ozvi(r)
  }
  const podPrstom = (e: PointerEvent): number | undefined => {
    const k = (document.elementFromPoint(e.clientX, e.clientY) as HTMLElement | null)?.closest<HTMLElement>('[data-i]')
    return k && mriezka?.contains(k) ? Number(k.dataset['i']) : undefined
  }
  function dole(e: PointerEvent) {
    if (e.button !== 0) return
    const i = podPrstom(e)
    if (i === undefined) return
    mriezka!.setPointerCapture(e.pointerId)
    sleduje = false
    zaciatok = piesen
    maluje = !znie(piesen, vrstva, takt * DOB + (i % DOB), Math.floor(i / DOB))
    daj(i, maluje)
  }
  function pohyb(e: PointerEvent) {
    if (maluje === undefined) return
    const i = podPrstom(e)
    if (i !== undefined) daj(i, maluje)
  }
  function hore() {
    if (maluje === undefined) return
    maluje = undefined
    if (zaciatok && zaciatok !== piesen) predtym = [...predtym.slice(-49), zaciatok]
    zaciatok = undefined
  }
  function klaves(e: KeyboardEvent) {
    const posun = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: DOB, ArrowUp: -DOB }[e.key]
    if (posun !== undefined) {
      e.preventDefault()
      const i = vybrane + posun
      if (i < 0 || i >= riadkov * DOB) return
      vybrane = i
      mriezka?.querySelector<HTMLElement>(`[data-i="${i}"]`)?.focus()
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      sleduje = false
      const [pred, r] = [piesen, Math.floor(vybrane / DOB)]
      daj(vybrane, !znie(piesen, vrstva, takt * DOB + (vybrane % DOB), r))
      if (pred !== piesen) predtym = [...predtym.slice(-49), pred]
    }
  }
  function vyberVrstvu(v: Vrstva) {
    vrstva = v
    vybrane = 0
    zahraj('vyber')
  }
  function prekvap(e?: MouseEvent) {
    zmen(nahodna(piesen, nahodaZo(novyZarodok())))
    takt = 0
    if (!hra) pusti()
    else ((dalsi = 0), (sleduje = true))
    const k = (e?.currentTarget as HTMLElement | undefined)?.getBoundingClientRect()
    if (k && !malyPohyb()) vybuch(k.left + k.width / 2, k.top)
  }
  async function uloz() {
    uklada = true
    hlaska = ''
    try {
      const v = await platforma.ulozSubor(`${t.subor}.wav`, await doSuboru(piesen, nalada))
      hlaska = v === 'hotovo' ? t.ulozene : v === 'treba_tuknut' ? t.esteRaz : ''
    } catch (chyba) {
      console.error(chyba)
      hlaska = t.nejde
    } finally {
      uklada = false
    }
  }
</script>

<div class="hudba">
  <div class="lava">
    <div class="takty" role="group" aria-label={t.takty}>
      {#each { length: TAKTOV } as _, i (i)}
        <button type="button" aria-pressed={takt === i} aria-label={t.takt(i + 1)} class:znie={hra && Math.floor(krok / DOB) === i} class:mimo={i >= taktov} onclick={() => ((takt = i), (sleduje = false), zahraj('vyber'))}>{i + 1}</button>
      {/each}
    </div>
    <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
    <div class="mriezka" style:--r={riadkov} bind:this={mriezka} role="group" aria-label={t.vrstvy[vrstva]} onpointerdown={dole} onpointermove={pohyb} onpointerup={hore} onpointercancel={hore} onkeydown={klaves}>
      {#each { length: riadkov * DOB } as _, i (i)}
        {@const r = Math.floor(i / DOB)}
        {@const k = takt * DOB + (i % DOB)}
        {@const ma = znie(piesen, vrstva, k, r)}
        <button type="button" data-i={i} tabindex={i === vybrane ? 0 : -1} class:ma class:teraz={krok === k} class:para={Math.floor((i % DOB) / 2) % 2 === 1} style:--o={ODTIENE[vrstva][r]} aria-pressed={ma} aria-label={vrstva === 'bicie' ? `${t.bubny[r]}, ${t.doba((i % DOB) + 1)}` : `${t.ton(riadkov - r)}, ${t.doba((i % DOB) + 1)}`}></button>
      {/each}
    </div>
  </div>

  <div class="prava">
    <div class="kapela" role="group" aria-label={t.kapela}>
      {#each VRSTVY as v (v)}
        <button type="button" aria-pressed={vrstva === v} onclick={() => vyberVrstvu(v)}>
          <img src={obrazok(KAPELA[v])} alt="" draggable="false" class:skok={krok >= 0 && (piesen[v][krok] ?? 0) > 0 && krok % 2 === 0} class:skok2={krok >= 0 && (piesen[v][krok] ?? 0) > 0 && krok % 2 === 1} />
          <span>{t.vrstvy[v]}</span>
        </button>
      {/each}
    </div>
    {#if vrstva === 'melodia'}
      <div class="nastroj" role="radiogroup" aria-label={t.nastroj}>
        {#each NASTROJE as n (n)}
          <button type="button" role="radio" aria-checked={piesen.nastroj === n} onclick={() => (zmen({ ...piesen, nastroj: n as DruhNastroja }), ozvi(3))}>{t.nastroje[n]}</button>
        {/each}
      </div>
    {/if}
    <div class="ovladanie">
      <button type="button" class="pustit" class:hra onclick={hra ? zastav : pusti} disabled={!hra && jePrazdna(piesen)}><IkonaHry meno={hra ? 'zastavit' : 'hrat'} velkost={28} />{hra ? t.zastavit : t.pustit}</button>
      <label class="tempo"><span>{t.tempo}</span><input type="range" min={TEMPO.od} max={TEMPO.do} step={TEMPO.krok} value={piesen.tempo} aria-valuetext={t.uderov(piesen.tempo)} oninput={(e) => zmen({ ...piesen, tempo: Number(e.currentTarget.value) }, false)} /></label>
    </div>
    <div class="nastroje">
      <Nastroj ikona="spat" text={htxt().stol.vratit} klik={vrat} vypnute={predtym.length === 0} />
      <span class="obal-nastroja" onclickcapture={(e) => (e.stopPropagation(), prekvap(e))}><Nastroj ikona="zamiesat" text={t.prekvap} klik={() => {}} /></span>
      <Nastroj ikona="kopia" text={t.zopakovat} klik={() => (zmen(zopakuj(piesen, takt)), (takt = Math.min(TAKTOV - 1, takt + 1)), (sleduje = false), zahraj('otoc'))} vypnute={takt === TAKTOV - 1} />
      <Nastroj ikona="guma" text={t.zmazat} klik={() => (zmen(zmazTakt(piesen, takt)), (sleduje = false), zahraj('spat'))} />
      <Nastroj ikona="stiahnut" text={t.ulozit} klik={uloz} vypnute={uklada || jePrazdna(piesen)} />
    </div>
    <p class="hlaska" role="status">{#if hlaska}<span>{hlaska}</span>{/if}</p>
  </div>
</div>

<style>
  .hudba {
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: 10px;
    min-height: 0;
  }
  .lava {
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: 8px;
    min-height: 200px;
  }
  .prava {
    display: flex;
    flex: none;
    flex-direction: column;
    gap: 10px;
  }
  .takty,
  .nastroj,
  .nastroje,
  .kapela {
    display: flex;
    justify-content: center;
    gap: 8px;
  }
  .takty button,
  .nastroj button {
    flex: 1 1 0;
    min-width: 0;
    max-width: 150px;
    min-height: 44px;
    padding: 4px 6px;
    border: 0;
    border-radius: 999px;
    background: var(--lesk), var(--papier);
    box-shadow: var(--hrana), var(--tien-1);
    color: var(--text);
    font-size: min(0.9375rem, 4vw);
    font-weight: 620;
    line-height: 1.1;
  }
  .takty button {
    max-width: none;
  }
  .takty .mimo {
    color: var(--text-3);
  }
  .takty [aria-pressed='true'],
  .nastroj [aria-checked='true'] {
    background: var(--lesk-pera), var(--pero);
    color: var(--na-pere);
  }
  .takty .znie {
    outline: 3px solid oklch(80% 0.15 85);
    outline-offset: 1px;
  }
  /* Javisko: tmavé vo dne aj v noci, aby tóny svietili. */
  .mriezka {
    display: grid;
    flex: 1;
    grid-template: repeat(var(--r), minmax(0, 1fr)) / repeat(8, minmax(0, 1fr));
    width: 100%;
    max-height: 620px;
    min-height: 0;
    padding: 6px;
    border-radius: 22px;
    background:
      radial-gradient(120% 70% at 50% 0%, oklch(44% calc(0.13 * var(--cs)) 292), transparent 70%),
      linear-gradient(170deg, oklch(31% calc(0.1 * var(--cs)) 285), oklch(21% calc(0.07 * var(--cs)) 268));
    box-shadow: inset 0 1px 0 oklch(100% 0 0 / 0.28), inset 0 0 0 2px oklch(100% 0 0 / 0.05), var(--tien-2);
    touch-action: none;
  }
  .mriezka button {
    position: relative;
    min-width: 0;
    padding: 0;
    border: 0;
    background: none;
    touch-action: none;
  }
  .mriezka button::before {
    content: '';
    position: absolute;
    inset: 2.5px;
    border-radius: min(12px, 28%);
    background: oklch(100% 0 0 / 0.085);
    box-shadow: inset 0 1.5px 3px oklch(0% 0 0 / 0.28), inset 0 -1px 0 oklch(100% 0 0 / 0.07);
  }
  .mriezka button:not(.ma)::before {
    transition: background-color var(--rychlo);
  }
  .mriezka .para::before {
    background: oklch(100% 0 0 / 0.14);
  }
  .mriezka .teraz:not(.ma)::before {
    background: oklch(100% 0 0 / 0.3);
  }
  .mriezka .ma::before {
    background:
      radial-gradient(90% 60% at 50% 12%, oklch(100% 0 0 / 0.62), transparent 70%),
      linear-gradient(oklch(80% calc(0.16 * var(--cs)) var(--o)), oklch(64% calc(0.19 * var(--cs)) var(--o)));
    box-shadow: inset 0 1px 0 oklch(100% 0 0 / 0.7), inset 0 -3px 0 oklch(50% calc(0.16 * var(--cs)) var(--o)), 0 0 12px oklch(70% calc(0.18 * var(--cs)) var(--o) / 0.5);
  }
  .mriezka .ma.teraz::before {
    background:
      radial-gradient(90% 80% at 50% 40%, oklch(100% 0 0 / 0.95), transparent 75%),
      oklch(84% calc(0.16 * var(--cs)) var(--o));
    box-shadow: 0 0 22px 5px oklch(80% calc(0.18 * var(--cs)) var(--o) / 0.85);
  }
  .mriezka .ma.teraz {
    z-index: 1;
    animation: uder var(--pohyb) ease-out;
  }
  .mriezka button:focus-visible {
    outline: 3px solid #fff;
    outline-offset: -3px;
    border-radius: 14px;
  }
  @keyframes uder {
    35% {
      transform: scale(1.18);
    }
  }
  .kapela button {
    position: relative;
    display: flex;
    flex: 1 1 0;
    align-items: center;
    justify-content: center;
    gap: 6px;
    min-width: 0;
    max-width: 200px;
    min-height: 60px;
    padding: 4px 8px 4px 4px;
    border: 2px solid transparent;
    border-radius: 18px;
    background: var(--lesk), var(--papier);
    box-shadow: var(--hrana), var(--tien-2);
    color: var(--text);
    font-size: min(0.9375rem, 4vw);
    font-weight: 620;
  }
  .kapela [aria-pressed='true'] {
    border-color: var(--pero);
  }
  .kapela img {
    flex: none;
    width: 46px;
    height: 46px;
    filter: var(--cf);
    transform-origin: 50% 100%;
  }
  .kapela .skok {
    animation: skok var(--pohyb) ease-out;
  }
  .kapela .skok2 {
    animation: skok2 var(--pohyb) ease-out;
  }
  @keyframes skok {
    40% {
      transform: translateY(-7px) rotate(-7deg) scale(1.06);
    }
  }
  @keyframes skok2 {
    40% {
      transform: translateY(-7px) rotate(7deg) scale(1.06);
    }
  }
  .ovladanie {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: center;
    gap: 10px;
  }
  .pustit {
    display: inline-flex;
    flex: 1 1 128px;
    min-width: 0;
    align-items: center;
    justify-content: center;
    gap: 8px;
    max-width: 260px;
    min-height: 56px;
    border: 0;
    border-radius: 20px;
    background: linear-gradient(oklch(64% calc(0.15 * var(--cs)) 150), oklch(48% calc(0.13 * var(--cs)) 152));
    box-shadow: inset 0 1px 0 oklch(100% 0 0 / 0.45), inset 0 -3px 0 oklch(38% calc(0.11 * var(--cs)) 152), var(--tien-2);
    color: #fff;
    font-size: min(var(--p-4), 6.2vw);
    font-weight: 700;
  }
  .pustit.hra {
    background: linear-gradient(oklch(60% calc(0.19 * var(--cs)) 25), oklch(48% calc(0.18 * var(--cs)) 25));
    box-shadow: inset 0 1px 0 oklch(100% 0 0 / 0.4), inset 0 -3px 0 oklch(38% calc(0.15 * var(--cs)) 25), var(--tien-2);
  }
  .pustit:disabled {
    background: var(--papier-2);
    box-shadow: none;
    color: var(--text-3);
  }
  .tempo {
    display: flex;
    flex: 1 1 128px;
    min-width: 0;
    align-items: center;
    gap: 8px;
    max-width: 260px;
    min-height: 56px;
    padding: 4px 12px;
    border-radius: 20px;
    background: var(--papier);
    box-shadow: var(--hrana), var(--tien-1);
    font-size: min(0.875rem, 3.8vw);
    font-weight: 590;
  }
  .tempo input {
    flex: 1;
    width: 0;
    min-width: 0;
    height: 44px;
    accent-color: var(--pero);
  }
  .obal-nastroja {
    display: flex;
    flex: 1 1 0;
    min-width: 0;
    max-width: 132px;
  }
  .hlaska {
    min-height: 0;
    margin: 0;
    text-align: center;
  }
  .hlaska span {
    display: inline-block;
    padding: 6px 14px;
    border-radius: 999px;
    background: var(--papier);
    box-shadow: var(--tien-1);
    font-size: 0.875rem;
  }
  /* Telefón: dlhšie slovo (Сохранить, Барабаны) si vezme viac miesta od kratších. */
  @media (max-width: 479px), (max-height: 520px) and (max-width: 899px) {
    .obal-nastroja,
    .nastroj button,
    .kapela button {
      flex-basis: auto;
    }
  }
  /* Najužší telefón: zvieratko nad slovom a dlhšie slovo má širšie tlačidlo. */
  @media (max-width: 359px), (max-width: 20em) {
    .nastroj {
      gap: 6px;
    }
    .nastroj button {
      flex-basis: auto;
      padding-inline: 4px;
    }
    .kapela button {
      flex-direction: column;
      gap: 0;
      padding: 2px;
      font-size: min(0.8125rem, 4vw);
    }
    .kapela img {
      width: 36px;
      height: 36px;
    }
  }
  /* Malý telefón: ovládanie nižšie, aby políčka mriežky boli pod prstom čo najvyššie. */
  @media (max-width: 359px) and (max-height: 720px) {
    .hudba,
    .prava {
      gap: 6px;
    }
    .lava {
      gap: 6px;
    }
    .kapela button {
      flex: 1 1 auto;
      flex-direction: row;
      gap: 3px;
      min-height: 46px;
      padding: 0 5px 0 2px;
      border-radius: 15px;
    }
    .kapela img {
      width: 30px;
      height: 30px;
    }
    .pustit,
    .tempo {
      min-height: 46px;
      border-radius: 16px;
    }
    .hlaska:not(:has(span)) {
      margin-top: -6px;
    }
  }
  @media (min-width: 900px), (orientation: landscape) and (max-height: 520px) {
    .hudba {
      flex-direction: row;
      gap: 20px;
    }
    .prava {
      flex: 0 1 390px;
      justify-content: safe center;
      min-width: 0;
      overflow-y: auto;
      padding: 4px;
    }
    .nastroje {
      flex-wrap: wrap;
    }
  }
  /* Telefón naležato: takty vedľa mriežky, aby mala celú výšku. */
  @media (max-width: 899px) and (orientation: landscape) and (max-height: 520px) {
    .lava {
      flex-direction: row;
      min-height: 0;
    }
    .takty {
      flex: none;
      flex-direction: column;
      width: 48px;
    }
  }
  @media (min-width: 900px) {
    .kapela button {
      flex-direction: column;
      padding: 10px;
    }
    .kapela img {
      width: 72px;
      height: 72px;
    }
    .nastroj {
      flex-wrap: wrap;
    }
    .nastroj button {
      flex: 1 1 40%;
    }
  }
</style>
