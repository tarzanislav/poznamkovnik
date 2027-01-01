<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Mahjong pre jedného: slonovinové kamene vo vrstvách. Pravidlá a skladanie sú v logika.ts. -->
<script lang="ts">
  import { tick, untrack } from 'svelte'
  import { vybuch } from '../iskry'
  import { nahodaZo, novyZarodok } from '../nahoda'
  import Nastroj from '../Nastroj.svelte'
  import { obrazok, obrazokHry, pripravObrazky } from '../obrazky'
  import { animuj, malyPohyb, pockaj } from '../pohyb'
  import type { Stol } from '../rozhranie'
  import { htxt } from '../texty.svelte'
  import Udaj from '../Udaj.svelte'
  import { casom } from '../zaznam'
  import { zahraj, zahrajSilno } from '../zvuky.svelte'
  import { dvojice, jeVolny, type Kamen, miesta, novaStavba, platny, premiesaj, type Stavba, STAVBY, type StavMahjongu } from './logika'
  import { OBRAZKY_KAMENOV } from './obrazky'

  let { stol }: { stol: Stol<StavMahjongu> } = $props()

  const t = $derived(htxt().mahjong)
  const s = $derived(htxt().stol)
  const r = nahodaZo(novyZarodok())
  const obrazky = OBRAZKY_KAMENOV.map(obrazok)
  void pripravObrazky(obrazky)
  const podklad = obrazokHry('stol')

  /** Kameň na stole; `id` drží prvok, keď sa kamene pohnú alebo vrátia. */
  type Kus = Kamen & { readonly id: number }
  let dalsieId = 0
  const sId = (k: Kamen): Kus => ({ ...k, id: dalsieId++ })

  const zaciatok = untrack((): StavMahjongu => {
    if (platny(stol.ulozene, OBRAZKY_KAMENOV.length)) return stol.ulozene
    const zvolena = stol.volby['stavba'] as Stavba
    const stavba = STAVBY.includes(zvolena) ? zvolena : 'kvet'
    return { stavba, kamene: novaStavba(stavba, OBRAZKY_KAMENOV.length, r), vzate: [] }
  })
  const { stavba } = zaciatok
  let kamene = $state.raw<readonly Kus[]>(zaciatok.kamene.map(sId))
  let vzate = $state.raw<readonly (readonly [Kus, Kus])[]>(zaciatok.vzate.map(([a, b]) => [sId(a), sId(b)] as const))
  let vybrany = $state<number>()
  let rada = $state.raw<readonly number[]>([])
  let miesa = $state(false)
  /** Dvojice, ktoré ešte letia; hra na ne nečaká. */
  let letia = $state.raw<readonly { readonly kluc: number; readonly kus: Kus; readonly dx: number; readonly dy: number }[]>([])

  const volne = $derived(new Set(kamene.filter((k) => jeVolny(k, kamene)).map((k) => k.id)))
  const uviazol = $derived(kamene.length > 0 && dvojice(kamene).length === 0)
  $effect(() => {
    if (uviazol && !miesa) untrack(() => zahraj('zle'))
  })

  // ── rozmery ── celá stavba sa zmestí na stôl a kameň je čo najväčší
  const plan = miesta(stavba)
  const stlpcov = (Math.max(...plan.map((m) => m.x)) + 2) / 2
  const riadkov = (Math.max(...plan.map((m) => m.y)) + 2) / 2
  const vrstiev = Math.max(...plan.map((m) => m.z)) + 1
  const HRUBKA = 0.13
  let sirkaStola = $state(0)
  let vyskaStola = $state(0)
  /** Na telefóne naležato je málo výšky, kamene sú preto kratšie a tým širšie. */
  const VYSKA = $derived(vyskaStola < 340 && sirkaStola > vyskaStola ? 1.12 : 1.3)
  const w = $derived(Math.max(16, Math.floor(Math.min((sirkaStola - 14) / (stlpcov + HRUBKA * (vrstiev + 0.6)), (vyskaStola - 16) / (riadkov * VYSKA + HRUBKA * (vrstiev + 0.6)), 92))))
  // Na vysokom telefóne ostáva miesto, kameň sa preto môže trochu predĺžiť.
  const h = $derived(Math.round(Math.max(w * VYSKA, Math.min(w * 1.42, (vyskaStola - 24) / (riadkov + HRUBKA * (vrstiev + 0.6))))))
  const hrubka = $derived(Math.max(3, Math.round(w * HRUBKA)))
  const x = (k: Kamen) => (k.x * w) / 2 + (vrstiev - 1 - k.z) * hrubka
  const y = (k: Kamen) => (k.y * h) / 2 + (vrstiev - 1 - k.z) * hrubka
  /** Bok kameňa: po bode doprava a dole, najprv slonovina, potom zelený spodok a nakoniec tieň na tom, čo je pod ním. */
  const bok = $derived.by(() => {
    const kroky = Array.from({ length: hrubka }, (_, i) => {
      const q = (i + 1) / hrubka
      const farba = q <= 0.5 ? `oklch(${88 - q * 14}% calc(0.045 * var(--cs)) 88)` : `oklch(${64 - (q - 0.5) * 34}% calc(0.115 * var(--cs)) 160)`
      return `${i + 1}px ${i + 1}px 0 ${farba}`
    })
    return ['0 0 0 0.7px oklch(42% calc(0.04 * var(--cs)) 80 / 0.6)', ...kroky, `0 0 ${hrubka}px oklch(12% 0.03 200 / 0.3)`, `${hrubka * 1.7}px ${hrubka * 2}px ${hrubka * 1.3}px oklch(12% 0.03 200 / 0.5)`].join(', ')
  })

  let doska = $state<HTMLElement>()
  /** Klávesnica a čítačka idú po stavbe zľava doprava a zhora nadol; v poradí vzniku by prezradili dvojice. */
  const poRade = $derived([...kamene].sort((a, b) => a.y - b.y || a.x - b.x || a.z - b.z))
  const prvok = (id: number) => doska?.querySelector<HTMLElement>(`[data-id="${id}"]`)

  const uloz = () => stol.uloz({ stavba, kamene: kamene.map(cisty), vzate: vzate.map(([a, b]) => [cisty(a), cisty(b)] as const), pomoci })
  const cisty = ({ x, y, z, obraz }: Kus): Kamen => ({ x, y, z, obraz })

  let naposledy = 0
  let zasebou = 0

  function tukni(k: Kus) {
    if (!stol.bezi || miesa) return
    // Kto ťukol na jeden kameň z ukázanej dvojice, má ešte vidieť ten druhý.
    if (!rada.includes(k.id)) rada = []
    if (!volne.has(k.id)) {
      zahraj('zle')
      void animuj(prvok(k.id), [0, -3, 3, -2, 0].map((d) => ({ translate: `${d}px 0` })), { duration: 220, easing: 'linear' })
      return
    }
    if (vybrany === k.id) {
      vybrany = undefined
      zahraj('poloz')
      return
    }
    const druhy = kamene.find((o) => o.id === vybrany)
    if (!druhy || druhy.obraz !== k.obraz) {
      vybrany = k.id
      zahraj('vyber')
      return
    }
    void vezmi(druhy, k)
  }

  async function vezmi(a: Kus, b: Kus) {
    vybrany = undefined
    rada = []
    const teraz = performance.now()
    zasebou = teraz - naposledy < 4500 ? Math.min(4, zasebou + 1) : 0
    naposledy = teraz
    zahraj('dvojica', zasebou)
    navigator.vibrate?.(14)
    // Stretnú sa v strede medzi sebou, vedľa seba.
    const [ax, ay, bx, by] = [x(a), y(a), x(b), y(b)]
    const [sx, sy] = [(ax + bx) / 2, (ay + by) / 2]
    const vlavo = ax <= bx ? a : b
    const kluc = a.id
    if (!malyPohyb()) letia = [...letia, ...[a, b].map((kus) => ({ kluc, kus, dx: sx + (kus === vlavo ? -w / 2 : w / 2) - x(kus), dy: sy - h * 0.12 - y(kus) }))]
    kamene = kamene.filter((k) => k !== a && k !== b)
    vzate = [...vzate, [a, b]]
    if (kamene.length > 0) uloz()
    if (malyPohyb()) return dokonci()
    await pockaj(270)
    const o = doska?.getBoundingClientRect()
    if (o) vybuch(o.left + sx + w / 2, o.top + sy + h * 0.38, { pocet: 16 + zasebou * 4, sila: w * 4.4, velkost: w * 0.07 })
    await pockaj(210)
    letia = letia.filter((l) => l.kluc !== kluc)
    dokonci()
  }
  function dokonci() {
    if (kamene.length === 0 && letia.length === 0) stol.koniec({ vyhra: true, pomoci }, 500)
  }

  function vrat() {
    const posledna = vzate.at(-1)
    if (!posledna || miesa || !stol.bezi) return
    zahraj('spat')
    vzate = vzate.slice(0, -1)
    kamene = [...kamene, ...posledna]
    vybrany = undefined
    rada = []
    uloz()
    void tick().then(() => posledna.forEach((k) => void animuj(prvok(k.id), [{ opacity: 0, transform: 'translateY(-26px) scale(1.12)' }, { opacity: 1, transform: 'none' }], { duration: 260 })))
  }

  let nabudnute = 0
  let pomoci = Number(zaciatok.pomoci) || 0
  function pomoz() {
    const d = dvojice(kamene)
    if (d.length === 0 || miesa || !stol.bezi) return
    zahraj('pomoc')
    pomoci++
    vybrany = undefined
    // Ďalšie ťuknutie ukáže inú dvojicu.
    rada = d[nabudnute++ % d.length]!.map((k) => k.id)
    prvok(rada[0]!)?.focus({ preventScroll: true })
  }

  async function zamiesat() {
    if (miesa || kamene.length < 2 || !stol.bezi) return
    miesa = true
    vybrany = undefined
    rada = []
    zahraj('zamiesaj')
    const [cx, cy] = [(stlpcov * w) / 2 - w / 2, (riadkov * h) / 2 - h / 2]
    const doStredu = (k: Kus) => `translate(${(cx - x(k)) * 0.82}px, ${(cy - y(k)) * 0.82}px) rotate(${(((k.id * 37) % 25) - 12) * 2}deg) scale(0.92)`
    await Promise.all(kamene.map((k) => animuj(prvok(k.id), [{ transform: 'none' }, { transform: doStredu(k) }], { duration: 300, fill: 'forwards', easing: 'ease-in' })))
    kamene = premiesaj(kamene, stavba, r).map((k, i) => ({ ...k, id: kamene[i]!.id }))
    // Vzaté kamene už na svoje miesta nemusia pasovať, preto sa po miešaní vrátiť nedajú.
    vzate = []
    uloz()
    await tick()
    await Promise.all(
      kamene.map((k) => {
        const p = prvok(k.id)
        const kroky = [{ transform: doStredu(k) }, { transform: 'none' }]
        p?.getAnimations().forEach((a) => a instanceof CSSAnimation || a instanceof CSSTransition || a.cancel())
        return animuj(p, kroky, { duration: 420, delay: (k.id % 9) * 14, fill: 'backwards' })
      }),
    )
    miesa = false
    zahraj('poloz')
  }

  /** Šípky skáču po voľných kameňoch tým smerom. */
  function klaves(e: KeyboardEvent) {
    const smer = ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] } as const)[e.key]
    if (!smer) return
    e.preventDefault()
    const teraz = kamene.find((k) => k.id === Number((document.activeElement as HTMLElement | null)?.dataset['id']))
    const mozne = kamene.filter((k) => volne.has(k.id) && k !== teraz)
    const od = teraz ?? { x: stlpcov, y: riadkov }
    const cena = (k: Kus) => {
      const [dx, dy] = [k.x - od.x, k.y - od.y]
      const dopredu = dx * smer[0] + dy * smer[1]
      return dopredu <= 0 && teraz ? Infinity : Math.abs(dopredu) + 2.4 * Math.abs(dx * smer[1] + dy * smer[0])
    }
    const ciel = mozne.sort((a, b) => cena(a) - cena(b))[0]
    if (ciel && cena(ciel) < Infinity) prvok(ciel.id)?.focus({ preventScroll: true })
  }

  $effect(() => {
    // Stavba sa na začiatku poskladá zdola nahor.
    if (malyPohyb()) return
    untrack(() => zahraj('zamiesaj'))
    for (const k of untrack(() => kamene)) {
      void animuj(prvok(k.id), [{ opacity: 0, transform: 'translateY(-46px) scale(1.14)' }, { opacity: 1, transform: 'none' }], { duration: 300, delay: 40 + k.z * 130 + ((k.x * 7 + k.y * 13) % 11) * 16, fill: 'backwards' })
    }
  })
</script>

<div class="mahjong">
  <div class="udaje">
    <Udaj popis={s.cas} ikona="hodiny" hodnota={casom(stol.sekund)} />
    <Udaj popis={t.ostava} hodnota={t.dvojic(kamene.length / 2)} />
  </div>

  <div class="platno" class:obraz={podklad} style:--podklad={podklad ? `url("${podklad}")` : undefined} bind:clientWidth={sirkaStola} bind:clientHeight={vyskaStola}>
    <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
    <div
      class="doska"
      role="group"
      aria-label={htxt().hry['mahjong']!.nazov}
      bind:this={doska}
      onkeydown={klaves}
      style:width="{stlpcov * w + vrstiev * hrubka}px"
      style:height="{riadkov * h + vrstiev * hrubka}px"
      style:--w="{w}px"
      style:--h="{h}px"
      style:--bok={bok}
      style:--zdvih="{hrubka}px"
    >
      {#each poRade as k (k.id)}
        {@const volny = volne.has(k.id)}
        <button
          type="button"
          class="kamen"
          class:volny
          class:vybrany={vybrany === k.id}
          class:rada={rada.includes(k.id)}
          data-id={k.id}
          tabindex={volny ? 0 : -1}
          aria-pressed={vybrany === k.id}
          aria-label={volny ? t.kamen(t.obrazky[k.obraz]!) : `${t.kamen(t.obrazky[k.obraz]!)}, ${t.zakryty}`}
          style:left="{x(k)}px"
          style:top="{y(k)}px"
          style:z-index={k.z * 1000 + k.y * 20 + k.x + (vybrany === k.id ? 10 : 0)}
          onclick={() => tukni(k)}
        >
          <img src={obrazky[k.obraz]} alt="" draggable="false" />
        </button>
      {/each}
      {#each letia as l (l.kus.id)}
        <span class="kamen volny leti" aria-hidden="true" style:left="{x(l.kus)}px" style:top="{y(l.kus)}px" style:--dx="{l.dx}px" style:--dy="{l.dy}px"><img src={obrazky[l.kus.obraz]} alt="" /></span>
      {/each}
    </div>
    {#if uviazol && !miesa}<p class="sprava" role="status">{t.ziadnaDvojica}</p>{/if}
  </div>

  <div class="nastroje">
    <Nastroj ikona="spat" text={s.vratit} klik={vrat} vypnute={vzate.length === 0} />
    <Nastroj ikona="pomoc" text={s.pomoc} klik={pomoz} vypnute={uviazol} />
    <span class="obal-miesat" class:vola={uviazol && !miesa}><Nastroj ikona="zamiesat" text={s.zamiesat} klik={() => void zamiesat()} vypnute={kamene.length < 2} /></span>
  </div>
</div>

<style>
  .mahjong {
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: 8px;
    min-height: 0;
  }
  .udaje,
  .nastroje {
    display: flex;
    flex: none;
    flex-wrap: wrap;
    justify-content: center;
    gap: 8px;
  }
  .nastroje {
    flex-wrap: nowrap;
  }
  .obal-miesat {
    display: flex;
    flex: 1 1 0;
    max-width: 132px;
    border-radius: 16px;
  }
  /* Telefón naležato: nástroje vedľa stola, aby mal celú výšku. */
  @media (max-height: 560px) and (min-width: 560px) {
    .mahjong {
      display: grid;
      grid-template: auto minmax(0, 1fr) / minmax(0, 1fr) 156px;
    }
    .platno {
      grid-row: 1 / 3;
    }
    .udaje,
    .nastroje {
      flex-direction: column;
      flex-wrap: nowrap;
      grid-column: 2;
      justify-content: start;
    }
    .nastroje {
      justify-content: end;
    }
    .nastroje > :global(*) {
      flex: 0 0 auto;
    }
  }
  /* Stôl: petrolejové súkno s jemnou väzbou, mosadznou linkou a svetlom lampy zľava hore. */
  .platno {
    --l1: 47%;
    --l2: 34%;
    position: relative;
    display: grid;
    flex: 1;
    place-items: center;
    min-height: 0;
    overflow: hidden;
    border-radius: 22px;
    background:
      radial-gradient(80% 62% at 36% 24%, oklch(100% 0 0 / 0.17), transparent),
      repeating-linear-gradient(45deg, oklch(100% 0 0 / 0.022) 0 1px, transparent 1px 3px),
      repeating-linear-gradient(-45deg, oklch(0% 0 0 / 0.035) 0 1px, transparent 1px 3px),
      linear-gradient(160deg, oklch(var(--l1) calc(0.062 * var(--cs)) 212), oklch(var(--l2) calc(0.056 * var(--cs)) 222));
    box-shadow: inset 0 2px 14px oklch(10% 0.03 220 / 0.5), var(--tien-1);
  }
  :global([data-rezim='noc']) .platno {
    --l1: 33%;
    --l2: 23%;
  }
  /* Drevo je na vlastnej vrstve, aby ho stlmil aj Grafit a Čiernobiela; kamene majú svoj filter. */
  .platno.obraz {
    isolation: isolate;
    background: none;
  }
  .platno.obraz::after {
    position: absolute;
    inset: 0;
    z-index: -1;
    background: var(--podklad) center / cover;
    filter: var(--cf);
    content: '';
  }
  :global([data-rezim='noc']) .platno.obraz::after {
    background:
      linear-gradient(oklch(14% 0.02 60 / 0.52), oklch(14% 0.02 60 / 0.52)),
      var(--podklad) center / cover;
  }
  .platno::before {
    position: absolute;
    inset: 5px;
    border: 1.5px solid oklch(80% calc(0.09 * var(--cs)) 85 / 0.34);
    border-radius: 17px;
    content: '';
    pointer-events: none;
  }
  .doska {
    position: relative;
  }
  .kamen {
    position: absolute;
    display: grid;
    place-items: center;
    width: calc(var(--w) - 1px);
    height: calc(var(--h) - 1px);
    padding: 0;
    border: 0;
    border-radius: calc(var(--w) * 0.15);
    background:
      linear-gradient(150deg, oklch(100% 0 0 / 0.75), transparent 42%),
      linear-gradient(170deg, oklch(98.4% calc(0.014 * var(--cs)) 92), oklch(93.5% calc(0.032 * var(--cs)) 88));
    box-shadow: inset 0 0 0 1px oklch(100% 0 0 / 0.85), inset -1px -2px 3px oklch(70% calc(0.05 * var(--cs)) 80 / 0.35), var(--bok);
    transition: translate var(--rychlo) var(--krivka);
    touch-action: manipulation;
  }
  img {
    width: 86%;
    aspect-ratio: 1;
    object-fit: contain;
    filter: var(--cf);
    pointer-events: none;
  }
  /* Zakrytý kameň je v tieni, voľný na svetle; rozdiel vidno aj bez farieb. */
  .kamen::after {
    position: absolute;
    inset: 0;
    border-radius: inherit;
    background: oklch(33% calc(0.035 * var(--cs)) 215 / 0.46);
    content: '';
    transition: opacity calc(var(--pohyb) * 1.4);
    pointer-events: none;
  }
  .volny::after {
    opacity: 0;
  }
  button.kamen:not(.volny) {
    cursor: default;
  }
  @media (hover: hover) {
    .volny:hover {
      translate: calc(var(--zdvih) * -0.35) calc(var(--zdvih) * -0.5);
    }
  }
  .vybrany.vybrany {
    translate: calc(var(--zdvih) * -0.8) calc(var(--zdvih) * -1.3);
  }
  .vybrany::after,
  .rada::after {
    inset: -2px;
    background: none;
    box-shadow:
      inset 0 0 0 3.5px oklch(76% calc(0.17 * var(--cs)) 68),
      0 0 0 1.5px oklch(38% calc(0.09 * var(--cs)) 60),
      0 0 18px 4px oklch(86% calc(0.16 * var(--cs)) 85 / 0.9);
    opacity: 1;
  }
  .kamen:focus-visible {
    outline: 3px solid oklch(99% 0 0);
    outline-offset: 1px;
  }
  @media (prefers-reduced-motion: no-preference) {
    .rada::after {
      animation: ziar calc(var(--pohyb) * 2.4) ease-in-out 6 alternate;
    }
    .vola {
      animation: vola calc(var(--pohyb) * 3) ease-in-out infinite alternate;
    }
    .leti {
      animation: leti calc(var(--pohyb) * 2) both;
    }
  }
  .leti {
    z-index: 90000;
    pointer-events: none;
  }
  .sprava {
    position: absolute;
    bottom: 14px;
    z-index: 5;
    max-width: calc(100% - 32px);
    padding: 10px 18px;
    border-radius: 18px;
    background: var(--papier);
    box-shadow: var(--hrana), var(--tien-3);
    font-weight: 590;
    text-align: center;
  }
  @keyframes ziar {
    to {
      opacity: 0.35;
    }
  }
  @keyframes vola {
    to {
      box-shadow: 0 0 0 5px color-mix(in oklab, var(--pero) 45%, transparent);
    }
  }
  /* Zdvihnú sa, stretnú, ťuknú o seba a zmiznú v iskrách. */
  @keyframes leti {
    0% {
      transform: none;
      animation-timing-function: cubic-bezier(0.3, 0, 0.3, 1);
    }
    56% {
      transform: translate(var(--dx), var(--dy)) scale(1.16);
      opacity: 1;
    }
    72% {
      transform: translate(var(--dx), var(--dy)) scale(1.1);
      opacity: 1;
    }
    100% {
      transform: translate(var(--dx), var(--dy)) scale(0.5);
      opacity: 0;
    }
  }
</style>
