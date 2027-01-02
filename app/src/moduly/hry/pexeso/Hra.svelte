<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Pexeso: karty sa otáčajú v priestore. Hrá jeden alebo viacerí pri jednom zariadení. -->
<script lang="ts">
  import { onMount, tick, untrack } from 'svelte'
  import { obrazokZvierata } from '../../../lib/zvierata'
  import { FARBY_OSLAVY, vybuchZ } from '../iskry'
  import { nahodaZo, novyZarodok } from '../nahoda'
  import { obrazok, obrazokHry, pripravObrazky } from '../obrazky'
  import { animuj, malyPohyb } from '../pohyb'
  import type { Stol } from '../rozhranie'
  import { htxt } from '../texty.svelte'
  import Udaj from '../Udaj.svelte'
  import { casom } from '../zaznam'
  import { zahraj } from '../zvuky.svelte'
  import { daSaOtocit, dvojicHraca, hotove, jeDvojica, otoc, platny, rozdaj, rozloz, type StavPexesa, VELKOSTI, vitazi, vyhodnot } from './logika'
  import { type Sada, SADY } from './sady'

  let { stol }: { stol: Stol<StavPexesa> } = $props()

  const t = $derived(htxt().pexeso)
  const s = $derived(htxt().stol)
  const { kariet, sada, hraci } = untrack(() => ({ kariet: VELKOSTI[stol.obtaznost] ?? 12, sada: (stol.volby['sada'] ?? 'zvierata') as Sada, hraci: stol.hraci }))
  const mena = SADY[sada] ?? SADY.zvierata
  const obrazky = mena.map(obrazok)
  const rub = obrazokHry('rub')
  void pripravObrazky(obrazky)

  let stav = $state.raw<StavPexesa>(untrack(() => (platny(stol.ulozene, kariet, mena.length, hraci.length) ? stol.ulozene : rozdaj(kariet, mena.length, nahodaZo(novyZarodok())))))
  /** Karty rozdáme postupne na stôl. */
  let casovac: ReturnType<typeof setTimeout> | undefined
  let doska = $state<HTMLElement>()
  let sirka = $state(0)
  let vyska = $state(0)
  const MEDZERA = 9
  const plan = $derived(rozloz(kariet, sirka - 20, vyska - 20, MEDZERA))
  const w = $derived(Math.floor(Math.min(plan.w, 150)))
  /** Na vysokom telefóne sa karty môžu predĺžiť, aby stôl nezíval. */
  const h = $derived(Math.floor(Math.min(w * 1.4, Math.max(w * 1.22, (vyska - 24 - MEDZERA * (plan.riadkov - 1)) / plan.riadkov))))
  /** Odtieň hráča: rám jeho dvojíc sa musí líšiť na prvý pohľad v každom vzhľade. */
  const ODTIENE = [240, 48, 145, 335] as const
  const viacerych = hraci.length > 1

  const karta = (i: number) => doska?.querySelectorAll<HTMLElement>('.karta')[i]

  onMount(() => {
    zahraj('zamiesaj')
    void tick().then(() => {
      for (let i = 0; i < kariet; i++) void animuj(karta(i), [{ opacity: 0, transform: `translate(${(plan.stlpcov / 2 - (i % plan.stlpcov)) * 40}px, 90px) rotate(${((i * 53) % 40) - 20}deg)` }, { opacity: 1, transform: 'none' }], { duration: 380, delay: i * 26, fill: 'backwards' })
    })
    // Hra uložená s dvomi otočenými kartami sa najprv dokončí.
    if (stav.otocene.length === 2) dohodnut()
    return () => clearTimeout(casovac)
  })

  function tukni(i: number) {
    if (!stol.bezi) return
    // Kto sa ponáhľa, nemusí čakať, kým sa nesprávna dvojica otočí späť.
    if (stav.otocene.length === 2 && !jeDvojica(stav)) {
      clearTimeout(casovac)
      uzavri()
    }
    if (!daSaOtocit(stav, i)) return
    stav = otoc(stav, i)
    zahraj('otoc')
    if (stav.otocene.length === 2) dohodnut()
    stol.uloz(stav)
  }

  function dohodnut() {
    clearTimeout(casovac)
    casovac = setTimeout(uzavri, jeDvojica(stav) ? 430 : 1150)
  }

  let zasebou = 0
  function uzavri() {
    const pred = stav
    const trafil = jeDvojica(pred)
    stav = vyhodnot(pred, hraci.length)
    if (!trafil) {
      zasebou = 0
      if (!stol.bezi && !hotove(stav)) stol.uloz(stav)
      return zahraj('spat')
    }
    zahraj('dvojica', zasebou++)
    navigator.vibrate?.(16)
    for (const i of pred.otocene) {
      vybuchZ(karta(i), { pocet: 16, sila: w * 2.6, velkost: 2.8, farby: ['#fff3c4', '#ffd76a', ...FARBY_OSLAVY.slice(1, 4)] })
      void animuj(karta(i), [{ transform: 'none' }, { transform: 'scale(1.13) rotate(-3deg)', offset: 0.35 }, { transform: 'scale(1.06) rotate(3deg)', offset: 0.65 }, { transform: 'none' }], { duration: 560 })
    }
    if (!hotove(stav)) return stol.uloz(stav)
    for (let i = 0; i < kariet; i++) void animuj(karta(i), [{ transform: 'none' }, { transform: 'translateY(-16px)' }, { transform: 'none' }], { duration: 420, delay: 420 + (i % plan.stlpcov) * 70 + Math.floor(i / plan.stlpcov) * 50 })
    const prvi = vitazi(stav, hraci.length)
    const poradie = hraci.map((h, i) => `${h.meno}: ${dvojicHraca(stav, i)}`).join(' · ')
    if (!viacerych) stol.koniec({ vyhra: true, hodnota: stav.tahy }, 1300)
    else stol.koniec({ vyhra: true, nadpis: prvi.length > 1 ? s.remiza : s.vyhral(hraci[prvi[0]!]!.meno), text: poradie }, 1300)
  }

  function klaves(e: KeyboardEvent) {
    const krok = ({ ArrowLeft: -1, ArrowRight: 1, ArrowUp: -plan.stlpcov, ArrowDown: plan.stlpcov } as const)[e.key as 'ArrowLeft']
    if (!krok) return
    e.preventDefault()
    const karty = [...(doska?.querySelectorAll<HTMLElement>('.karta') ?? [])]
    const od = karty.indexOf(document.activeElement as HTMLElement)
    karty[Math.max(0, Math.min(karty.length - 1, od + krok))]?.focus({ preventScroll: true })
  }
  const popis = (i: number) => [t.karta(i + 1), stav.nasiel[i] !== -1 || stav.otocene.includes(i) ? htxt().mahjong.obrazky[stav.karty[i]!]! : t.zakryta, stav.nasiel[i] !== -1 ? t.najdena : ''].filter(Boolean).join(', ')
</script>

<div class="pexeso">
  {#if viacerych}
    <ul class="hraci">
      {#each hraci as h, i (i)}
        {@const zviera = obrazokZvierata(h.zviera)}
        <li style:--hrac={ODTIENE[i]} class:tah={stav.naTahu === i} aria-current={stav.naTahu === i ? 'true' : undefined}>
          <span class="tvar">{#if zviera}<img src={zviera} alt="" />{:else}{[...h.meno][0]}{/if}</span>
          <span class="meno">{h.meno}</span>
          <b class="cisla">{dvojicHraca(stav, i)}</b>
        </li>
      {/each}
    </ul>
    <p class="len-citacka" aria-live="polite">{s.naTahu(hraci[stav.naTahu]!.meno)}</p>
  {:else}
    <div class="udaje">
      <Udaj popis={s.tahy} hodnota={stav.tahy} />
      <Udaj popis={t.dvojice} hodnota="{dvojicHraca(stav, 0)} / {kariet / 2}" skok />
      <Udaj popis={s.cas} ikona="hodiny" hodnota={casom(stol.sekund)} />
    </div>
  {/if}

  <div class="platno" bind:clientWidth={sirka} bind:clientHeight={vyska}>
    <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
    <div class="doska" role="group" aria-label={htxt().hry['pexeso']!.nazov} bind:this={doska} onkeydown={klaves} style:--w="{w}px" style:--h="{h}px" style:grid-template-columns="repeat({plan.stlpcov}, {w}px)" style:gap="{MEDZERA}px">
      {#each stav.karty as c, i (i)}
        {@const lic = stav.otocene.includes(i) || stav.nasiel[i] !== -1}
        <button type="button" class="karta" class:lic class:najdena={stav.nasiel[i] !== -1} aria-label={popis(i)} aria-pressed={lic} onclick={() => tukni(i)}>
          <span class="vnutro">
            <span class="strana rub" class:obraz={rub} style:--rub={rub ? `url("${rub}")` : undefined}>
              {#if !rub}<svg viewBox="0 0 60 73" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><use href="#vzor-rubu" /></svg>{/if}
            </span>
            <span class="strana predok {viacerych && stav.nasiel[i] !== -1 ? 'moja' : ''}" style:--o={(c * 47) % 360} style:--hrac={ODTIENE[stav.nasiel[i]!]}>
              {#if lic || malyPohyb()}<img src={obrazky[c]} alt="" draggable="false" />{:else}<img src={obrazky[c]} alt="" draggable="false" loading="lazy" />{/if}
            </span>
          </span>
        </button>
      {/each}
    </div>
  </div>
  <!-- Jeden vzor pre všetky ruby: kvet z listov, mriežka bodiek a rámik. -->
  <svg class="sklad" aria-hidden="true">
    <defs>
      <g id="vzor-rubu">
        <rect x="4.5" y="4.5" width="51" height="64" rx="5.5" fill="none" stroke="#fff" stroke-width="1.1" opacity="0.6" />
        <g fill="#fff" opacity="0.34">
          {#each { length: 15 } as _, i (i)}<circle cx={12 + (i % 3) * 18} cy={11 + Math.floor(i / 3) * 12.75} r="1.5" />{/each}
        </g>
        <g transform="translate(30 36.5)">
          {#each { length: 8 } as _, i (i)}<path d="M0 0C-5-6-5-13 0-18 5-13 5-6 0 0z" fill="#fff" opacity={i % 2 ? 0.55 : 0.92} transform="rotate({i * 45}) scale({i % 2 ? 0.78 : 1})" />{/each}
          <circle r="4.2" fill="#ffd66b" /><circle cx="-1.2" cy="-1.2" r="1.3" fill="#fff" opacity="0.8" />
        </g>
      </g>
    </defs>
  </svg>
</div>

<style>
  .pexeso {
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: 8px;
    min-height: 0;
  }
  .udaje {
    display: flex;
    flex: none;
    flex-wrap: wrap;
    justify-content: center;
    gap: 8px;
  }
  .hraci {
    display: grid;
    flex: none;
    grid-auto-columns: minmax(0, 1fr);
    grid-auto-flow: column;
    gap: 6px;
    width: 100%;
    max-width: 760px;
    margin: 0 auto;
  }
  .hraci li {
    position: relative;
    display: flex;
    align-items: center;
    gap: 6px;
    min-width: 0;
    padding: 5px 10px 5px 5px;
    border-radius: 18px;
    background: var(--papier);
    box-shadow: var(--hrana), var(--tien-1);
    transition: transform var(--pohyb) var(--krivka);
  }
  /* Kto je na ťahu, vystúpi a má plný rám. */
  .hraci .tah {
    background: color-mix(in oklab, var(--papier), oklch(70% calc(0.145 * var(--cs)) var(--hrac)) 16%);
    box-shadow: inset 0 0 0 3px oklch(68% calc(0.145 * var(--cs)) var(--hrac)), var(--tien-2);
    transform: translateY(-1px) scale(1.02);
  }
  .tvar {
    display: grid;
    flex: none;
    place-items: center;
    width: 38px;
    height: 38px;
    border-radius: 50%;
    background: color-mix(in oklab, var(--papier), oklch(70% calc(0.145 * var(--cs)) var(--hrac)) 30%);
    font-size: min(1em, 18px);
    font-weight: 700;
    line-height: 1;
  }
  .tah .tvar {
    background: var(--papier);
  }
  .tvar img {
    width: 34px;
    filter: var(--cf);
  }
  .meno {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    font-size: min(var(--p-2), 4.6vw);
    font-weight: 590;
    line-height: 1.15;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .tah .meno {
    font-weight: 700;
  }
  .hraci b {
    font-size: min(var(--p-4), 7vw);
    font-weight: 740;
    line-height: 1;
  }
  @media (max-width: 480px) {
    .hraci:has(li:nth-child(3)) li {
      flex-direction: column;
      gap: 1px;
      padding: 5px 4px;
    }
    .hraci:has(li:nth-child(3)) .meno {
      flex: none;
      max-width: 100%;
    }
    .hraci:has(li:nth-child(3)) b {
      position: absolute;
      top: 5px;
      right: 9px;
    }
  }
  /* Zamatový stôl s kruhom svetla. */
  .platno {
    --l1: 52%;
    --l2: 38%;
    position: relative;
    display: grid;
    flex: 1;
    place-items: center;
    min-height: 0;
    overflow: hidden;
    border-radius: 22px;
    background:
      radial-gradient(70% 55% at 40% 26%, oklch(100% 0 0 / 0.2), transparent),
      repeating-linear-gradient(45deg, oklch(100% 0 0 / 0.024) 0 1px, transparent 1px 3px),
      linear-gradient(160deg, oklch(var(--l1) calc(0.098 * var(--cs)) 300), oklch(var(--l2) calc(0.098 * var(--cs)) 286));
    box-shadow: inset 0 2px 14px oklch(14% 0.06 290 / 0.5), var(--tien-1);
  }
  :global([data-rezim='noc']) .platno {
    --l1: 33%;
    --l2: 23%;
  }
  .platno::before {
    position: absolute;
    inset: 5px;
    border: 1.5px solid oklch(86% calc(0.09 * var(--cs)) 85 / 0.3);
    border-radius: 17px;
    content: '';
    pointer-events: none;
  }
  .doska {
    position: relative;
    display: grid;
  }
  .karta {
    width: var(--w);
    height: var(--h);
    padding: 0;
    border: 0;
    border-radius: calc(var(--w) * 0.15);
    background: none;
    perspective: 620px;
    touch-action: manipulation;
  }
  .vnutro {
    position: relative;
    display: block;
    width: 100%;
    height: 100%;
    transform-style: preserve-3d;
    transition: transform calc(var(--pohyb) * 1.75) cubic-bezier(0.35, 1.35, 0.5, 1);
  }
  .lic .vnutro {
    transform: rotateY(180deg);
  }
  @media (hover: hover) {
    .karta:hover:not(.lic) .vnutro {
      transform: translateY(-4px) rotateY(12deg);
    }
  }
  .karta:active:not(.lic) .vnutro {
    transform: scale(0.96);
  }
  .strana {
    position: absolute;
    inset: 0;
    display: grid;
    place-items: center;
    overflow: hidden;
    border: calc(var(--w) * 0.055) solid oklch(99.5% calc(0.006 * var(--cs)) 90);
    border-radius: calc(var(--w) * 0.15);
    backface-visibility: hidden;
    box-shadow: 0 2px 0 oklch(80% calc(0.03 * var(--cs)) 80), 0 3px 5px oklch(10% 0.05 290 / 0.4), 0 9px 16px -4px oklch(10% 0.05 290 / 0.5);
  }
  .rub {
    background: linear-gradient(145deg, oklch(66% calc(0.155 * var(--cs)) 285), oklch(47% calc(0.17 * var(--cs)) 277));
  }
  .rub.obraz {
    background: var(--rub) center / cover;
    filter: var(--cf);
  }
  .rub svg {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    filter: var(--cf);
  }
  .predok {
    background:
      radial-gradient(75% 60% at 42% 30%, oklch(100% 0 0 / 0.75), transparent),
      oklch(91.5% calc(0.058 * var(--cs)) var(--o));
    transform: rotateY(180deg);
  }
  .predok img {
    position: relative;
    width: 88%;
    aspect-ratio: 1;
    object-fit: contain;
    filter: var(--cf);
  }
  /* Mäkký tieň pod obrázkom */
  .predok::before {
    position: absolute;
    bottom: 9%;
    width: 58%;
    height: 10%;
    border-radius: 50%;
    background: radial-gradient(closest-side, oklch(35% calc(0.06 * var(--cs)) var(--o) / 0.42), transparent);
    content: '';
  }
  /* Nájdená dvojica má zlatý rámik, pri viacerých hráčoch farbu toho, kto ju našiel. */
  .najdena .predok {
    border-color: oklch(86% calc(0.13 * var(--cs)) 88);
  }
  .najdena .predok.moja {
    border-color: oklch(70% calc(0.145 * var(--cs)) var(--hrac));
  }
  .karta:focus-visible {
    outline: 3px solid oklch(99% 0 0);
    outline-offset: 3px;
  }
  .sklad {
    position: absolute;
    width: 0;
    height: 0;
  }
</style>
