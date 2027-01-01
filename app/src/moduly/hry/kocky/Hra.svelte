<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Kocky: drevená miska so súknom, v nej päť kociek, pod nimi tabuľka. Odložené kocky ležia na lište a nehádžu sa. -->
<script lang="ts">
  import { onDestroy, untrack } from 'svelte'
  import { obrazokZvierata } from '../../../lib/zvierata'
  import { drazka, drevo, lak, ORECH, platno, ram, TEAK } from '../doska/drevo'
  import { FARBY_OSLAVY, vybuchZ } from '../iskry'
  import IkonaHry from '../IkonaHry.svelte'
  import { nahodaZo, novyZarodok } from '../nahoda'
  import { animuj, malyPohyb } from '../pohyb'
  import type { Stol } from '../rozhranie'
  import { htxt } from '../texty.svelte'
  import { zahraj, zahrajSilno } from '../zvuky.svelte'
  import Kocka from './Kocka.svelte'
  import { bodov, DOLNE, hod, HODOV, HORNE, hornych, HRANICA, koniec, novaHra, platny, PREMIA, premia, prepni, RIADKY, smieDrzat, smieHodit, smieZapisat, spolu, type StavKociek, vitazi, zapis } from './logika'

  let { stol }: { stol: Stol<StavKociek> } = $props()

  const t = $derived(htxt().kocky)
  const s = $derived(htxt().stol)
  const { hraci, ulozene } = untrack(() => stol)
  const r = nahodaZo(novyZarodok())

  let stav = $state.raw<StavKociek>(platny(ulozene, hraci.length) ? ulozene : novaHra(hraci.length))
  /** Stav pred posledným zápisom; vrátiť sa dá, kým sa znova nehodí. */
  let pred = $state.raw<StavKociek>()
  /** Čia tabuľka je na stole: po zápise chvíľu ešte tá, do ktorej sa písalo. */
  let ukazany = $state(untrack(() => stav.naTahu))
  let kotula = $state(false)
  let hody = $state.raw([0, 0, 0, 0, 0])
  let sklony = $state.raw([-7, 5, -3, 8, -5])
  let miska: HTMLElement
  let casovace: ReturnType<typeof setTimeout>[] = []
  onDestroy(() => casovace.forEach(clearTimeout))
  const neskor = (ms: number, co: () => void) => void casovace.push(setTimeout(co, malyPohyb() ? 0 : ms))

  const tabulka = $derived(stav.tabulky[ukazany]!)
  const moja = $derived(ukazany === stav.naTahu)
  const ODZNAKY = ['3×', '4×', '3+2', '1–4', '1–5', '5×', '?'] as const
  const BODKY = [[12, 12], [5.5, 5.5], [18.5, 18.5], [18.5, 5.5], [5.5, 18.5], [5.5, 12], [18.5, 12]] as const
  const naStene = [[0], [1, 2], [0, 1, 2], [1, 2, 3, 4], [0, 1, 2, 3, 4], [1, 2, 3, 4, 5, 6]] as const

  function kresliMisku(k: CanvasRenderingContext2D, w: number, h: number) {
    const b = Math.max(9, w * 0.024)
    ram(k, w, h, b, ORECH, 51)
    // Lišta na odložené kocky je z toho istého dreva, trochu nižšia ako rám.
    drevo(k, b, b, w - 2 * b, h - 2 * b, TEAK, 57, false, 5)
    drazka(k, b, b, w - 2 * b, h - 2 * b, b * 0.8)
    lak(k, w, h, 0.8)
  }

  function hadz() {
    if (kotula || !stol.bezi || !smieHodit(stav)) return
    pred = undefined
    ukazany = stav.naTahu
    const leti = stav.kocky.map((_, i) => stav.hod === 0 || !stav.drz[i])
    stav = hod(stav, r)
    hody = hody.map((n, i) => (leti[i] ? n + 1 : n))
    sklony = sklony.map((x, i) => (leti[i] ? Math.round(Math.random() * 24 - 12) : x))
    kotula = true
    const kocky = [...miska.querySelectorAll<HTMLElement>('.let')]
    kocky.forEach((e, i) => {
      if (!leti[i]) return
      const [x, y] = [(2 - i) * 60 + Math.random() * 120 - 60, 170 + Math.random() * 60]
      // Priletí od ruky, dvakrát poskočí a doklzne na miesto.
      void animuj(e, [
        { transform: `translate(${x}%, ${y}%) scale(1.5)`, easing: 'cubic-bezier(0.3, 0.1, 0.8, 0.7)' },
        { transform: `translate(${x * 0.35}%, ${-18 - Math.random() * 14}%) scale(1)`, offset: 0.34, easing: 'cubic-bezier(0.2, 0.6, 0.5, 1)' },
        { transform: `translate(${x * 0.2}%, ${-34 - Math.random() * 10}%) scale(1.2)`, offset: 0.52, easing: 'cubic-bezier(0.5, 0, 0.9, 0.5)' },
        { transform: `translate(${x * 0.08}%, 6%) scale(1)`, offset: 0.72, easing: 'cubic-bezier(0.2, 0.6, 0.5, 1)' },
        { transform: 'translate(0, -7%) scale(1.06)', offset: 0.85, easing: 'cubic-bezier(0.5, 0, 0.9, 0.5)' },
        { transform: 'none' },
      ], { duration: 820 + i * 55 })
      neskor(270 + i * 50, () => zahraj('poloz'))
      neskor(590 + i * 45, () => zahraj('vyber'))
    })
    neskor(1060, () => {
      kotula = false
      if (bodov(stav.kocky, 'rovnake') === 0 || stav.tabulky[stav.naTahu]![RIADKY.indexOf('rovnake')] !== null) return
      zahrajSilno('hviezda', [20, 40, 20, 40, 40])
      kocky.forEach((e) => vybuchZ(e, { pocet: 16, sila: 210, farby: FARBY_OSLAVY }))
    })
    stol.uloz(stav)
  }
  function drz(i: number) {
    if (kotula || !smieDrzat(stav)) return
    stav = prepni(stav, i)
    zahraj(stav.drz[i] ? 'poloz' : 'vyber')
    stol.uloz(stav)
  }
  function pis(i: number, e: Event) {
    if (kotula || !moja || !smieZapisat(stav, i)) return
    const body = bodov(stav.kocky, RIADKY[i]!)
    const bolaPremia = premia(tabulka) > 0
    pred = stav
    stav = zapis(stav, i)
    const prvok = (e.currentTarget as HTMLElement).querySelector('.body')
    void animuj(prvok, [{ transform: 'scale(1.7)' }, { transform: 'none' }], { duration: 320 })
    if (body === 0) zahraj('spat')
    else {
      zahraj(body >= 25 ? 'dvojica' : 'bod', Math.floor(body / 6))
      vybuchZ(prvok, { pocet: 8 + Math.min(18, Math.floor(body / 2)), sila: 90 + body * 2, kruh: body >= 25 })
    }
    if (!bolaPremia && premia(stav.tabulky[ukazany]!) > 0) neskor(260, () => zahrajSilno('hviezda'))
    if (koniec(stav)) return skonci()
    stol.uloz(stav)
    if (hraci.length > 1) neskor(950, () => (ukazany = stav.naTahu))
  }
  function vrat() {
    if (!pred) return
    stav = pred
    ukazany = stav.naTahu
    pred = undefined
    zahraj('spat')
    stol.uloz(stav)
  }
  function skonci() {
    pred = undefined
    const body = stav.tabulky.map(spolu)
    if (hraci.length === 1) return stol.koniec({ vyhra: body[0]! >= 200, hodnota: body[0]! }, 1300)
    const prvi = vitazi(stav)
    stol.koniec({ vyhra: true, nadpis: prvi.length > 1 ? s.remiza : s.vyhral(hraci[prvi[0]!]!.meno), text: hraci.map((h, i) => `${h.meno}: ${body[i]}`).join(' · ') }, 1300)
  }
</script>

{#snippet riadok(i: number)}
  {@const id = RIADKY[i]!}
  {@const ma = tabulka[i]!}
  {@const smie = !kotula && moja && smieZapisat(stav, i)}
  {@const dalo = bodov(stav.kocky, id)}
  <button type="button" class="zapisok" class:ma={ma !== null} class:smie disabled={!smie} data-riadok={id} aria-label="{t.riadky[id]}: {ma ?? (smie ? t.zapisat(dalo) : t.volny)}" onclick={(e) => pis(i, e)}>
    {#if i < HORNE.length}<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="0.75" y="0.75" width="22.5" height="22.5" rx="5.5" />{#each naStene[i]! as b (b)}<circle cx={BODKY[b]![0]} cy={BODKY[b]![1]} r={i === 0 ? 3 : 2.3} />{/each}</svg>
    {:else}<span class="odznak cisla" aria-hidden="true">{ODZNAKY[i - HORNE.length]}</span>{/if}
    <span class="nazov">{t.riadky[id]}</span>
    <b class="body cisla" class:nula={smie && dalo === 0}>{ma ?? (smie ? dalo : '')}</b>
  </button>
{/snippet}

<div class="ram">
  <div class="kocky">
    {#if hraci.length > 1}
      <ul class="hraci">
        {#each hraci as h, i (i)}
          {@const zviera = obrazokZvierata(h.zviera)}
          <li class="f{h.farba}" class:tah={stav.naTahu === i} aria-current={stav.naTahu === i ? 'true' : undefined}>
            <span class="tvar">{#if zviera}<img src={zviera} alt="" />{:else}{[...h.meno][0]}{/if}</span>
            <span class="kto"><span class="meno">{h.meno}</span><b class="cisla">{spolu(stav.tabulky[i]!)}</b></span>
          </li>
        {/each}
      </ul>
      <p class="len-citacka" aria-live="polite">{s.naTahu(hraci[stav.naTahu]!.meno)}</p>
    {/if}

    <div class="hore">
      <div class="miska" bind:this={miska}>
        <canvas {@attach platno(kresliMisku)} aria-hidden="true"></canvas>
        <div class="sukno"></div>
        <p class="lista">{#if stav.hod > 0 && stav.hod < HODOV && !kotula && !stav.drz.some(Boolean)}{t.odloz}{/if}</p>
        <div class="rad">
          {#each stav.kocky as k, i (i)}
            {@const d = stav.hod > 0 && stav.drz[i]!}
            <button type="button" class="drziak" class:drzana={d} class:caka={stav.hod === 0} data-kocka={k} aria-pressed={d} aria-label={t.kocka(i + 1, k)} disabled={!smieDrzat(stav) || kotula} onclick={() => drz(i)}>
              <span class="tien"></span>
              <span class="let"><Kocka hodnota={k} hodov={hody[i]!} sklon={d ? 0 : sklony[i]!} /></span>
            </button>
          {/each}
        </div>
      </div>
      <p class="len-citacka" aria-live="polite">{stav.hod > 0 && !kotula ? t.padlo(stav.kocky.join(', ')) : ''}</p>

      <div class="ovladanie">
        <button type="button" class="tl vrat" aria-label={s.vratit} disabled={!pred} onclick={vrat}><IkonaHry meno="spat" velkost={24} /></button>
        <button type="button" class="tl hlavne hodit" data-hod disabled={kotula || !smieHodit(stav)} onclick={hadz}>
          {t.hodit}<span class="ostava" role="img" aria-label={t.ostava(HODOV - stav.hod)}>{#each { length: HODOV } as _, i (i)}<i class:je={i < HODOV - stav.hod}></i>{/each}</span>
        </button>
        <span class="spolu"><span>{t.spolu}</span><b class="cisla">{spolu(tabulka)}</b></span>
      </div>
    </div>

    {#key ukazany}
      <div class="tabulka" class:viac={hraci.length > 1}>
        <div class="stlpec">
          {#each HORNE as id, i (id)}{@render riadok(i)}{/each}
          <div class="zapisok premia" class:ma={premia(tabulka) > 0}>
            <span class="napln" style:width="{Math.min(100, (hornych(tabulka) / HRANICA) * 100)}%"></span>
            <span class="nazov">{t.premia}</span><b class="body cisla">{premia(tabulka) > 0 ? `+${PREMIA}` : `${hornych(tabulka)} / ${HRANICA}`}</b>
          </div>
        </div>
        <div class="stlpec">
          {#each DOLNE as id, i (id)}{@render riadok(HORNE.length + i)}{/each}
        </div>
      </div>
    {/key}
  </div>
</div>

<style>
  .ram {
    display: grid;
    flex: 1;
    justify-items: center;
    min-height: 0;
    overflow: auto;
    container-type: size;
  }
  .kocky {
    --k: min(15.4cqw, 7.9cqh, 76px);
    display: flex;
    flex-direction: column;
    justify-content: center;
    gap: 8px;
    width: min(100%, 640px);
    min-height: 100%;
  }
  .hraci {
    display: grid;
    grid-auto-columns: minmax(0, 1fr);
    grid-auto-flow: column;
    gap: 6px;
  }
  .hraci li {
    display: flex;
    align-items: center;
    gap: 6px;
    min-width: 0;
    min-height: 40px;
    padding: 3px 9px 3px 4px;
    border-radius: 14px;
    background: var(--papier);
    box-shadow: var(--hrana), var(--tien-1);
    color: var(--text-2);
  }
  .hraci .tah {
    box-shadow: var(--hrana), var(--tien-2), inset 0 0 0 2px var(--f-chrbat);
    color: var(--text);
  }
  .hraci b {
    margin-left: auto;
    color: var(--text);
  }
  .tvar {
    display: grid;
    flex: none;
    place-items: center;
    width: 32px;
    height: 32px;
    border-radius: 11px;
    background: var(--f-plocha);
    font-weight: 700;
  }
  .tvar img {
    width: 27px;
    filter: var(--cf);
  }
  .meno {
    overflow: hidden;
    font-size: var(--p-2);
    font-weight: 600;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .kto {
    display: flex;
    flex: 1;
    align-items: center;
    gap: 6px;
    min-width: 0;
  }
  /* Traja a štyria na telefóne: meno nad bodmi. */
  @container (max-width: 520px) {
    .hraci:has(li:nth-child(3)) .kto {
      flex-direction: column;
      align-items: flex-start;
      gap: 0;
      line-height: 1.15;
    }
    .hraci:has(li:nth-child(3)) .meno {
      max-width: 100%;
      font-size: 0.75rem;
    }
    .hraci:has(li:nth-child(3)) b {
      margin-left: 0;
    }
    .hraci:has(li:nth-child(3)) .tvar:not(:has(img)) {
      display: none;
    }
    .hraci:has(li:nth-child(3)) li {
      padding-left: 7px;
    }
  }

  /* ─── miska ─── */
  .hore {
    display: grid;
    gap: 8px;
  }
  .miska {
    position: relative;
    isolation: isolate;
    height: calc(var(--k) * 3.05);
    border-radius: calc(var(--k) * 0.3);
    box-shadow: 0 2px 3px rgb(30 15 5 / 0.35), 0 14px 24px -10px rgb(30 15 5 / 0.55);
    filter: var(--cf);
  }
  .miska canvas {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    border-radius: inherit;
  }
  :global([data-rezim='noc']) .miska canvas {
    filter: brightness(0.8);
  }
  .sukno {
    --s: max(9px, 2.4%);
    position: absolute;
    top: max(9px, 2.4cqw * 0.9);
    right: var(--s);
    bottom: calc(var(--k) * 1.16);
    left: var(--s);
    border-radius: calc(var(--k) * 0.16);
    background:
      radial-gradient(90% 90% at 50% 0%, oklch(100% 0 0 / 0.24), transparent 70%),
      repeating-linear-gradient(48deg, oklch(100% 0 0 / 0.025) 0 1px, transparent 1px 3px),
      linear-gradient(175deg, oklch(52% calc(0.13 * var(--cs)) 22), oklch(37% calc(0.11 * var(--cs)) 16));
    box-shadow: inset 0 3px 9px oklch(14% 0.05 20 / 0.7), inset 0 0 0 1px oklch(20% 0.05 20 / 0.5);
  }
  :global([data-rezim='noc']) .sukno {
    background:
      radial-gradient(90% 90% at 50% 0%, oklch(100% 0 0 / 0.1), transparent 70%),
      linear-gradient(175deg, oklch(40% calc(0.1 * var(--cs)) 20), oklch(28% calc(0.085 * var(--cs)) 14));
  }
  .lista {
    position: absolute;
    right: 4%;
    bottom: calc(var(--k) * 0.14);
    left: 4%;
    display: grid;
    place-items: center;
    height: calc(var(--k) * 0.94);
    border-radius: calc(var(--k) * 0.2);
    background: rgb(24 10 2 / 0.34);
    box-shadow: inset 0 2px 6px rgb(16 6 0 / 0.6), 0 1px 0 rgb(255 235 200 / 0.22);
    color: #fbe9cb;
    font-size: min(var(--p-2), 3.9cqw);
    font-weight: 600;
    text-align: center;
  }
  .rad {
    position: absolute;
    inset: 0 3%;
    display: grid;
    grid-template-columns: repeat(5, 1fr);
    perspective: calc(var(--k) * 15);
  }
  .drziak {
    position: relative;
    justify-self: center;
    width: calc(var(--k) * 1.2);
    min-width: 44px;
    height: calc(var(--k) * 1.3);
    min-height: 44px;
    margin-top: calc(var(--k) * 0.42);
    padding: 0;
    border: 0;
    border-radius: calc(var(--k) * 0.25);
    background: none;
    cursor: pointer;
    transform-style: preserve-3d;
    transition: transform calc(var(--pohyb) * 1.25) cubic-bezier(0.3, 1.3, 0.5, 1);
  }
  .drziak:disabled {
    cursor: default;
    opacity: 1;
  }
  .drzana {
    transform: translateY(calc(var(--k) * 1.35));
  }
  .caka .let {
    opacity: 0.55;
  }
  .let {
    position: absolute;
    top: 50%;
    left: 50%;
    width: var(--k);
    height: var(--k);
    margin: calc(var(--k) * -0.5);
    transform-style: preserve-3d;
    transition: opacity var(--pohyb);
  }
  .let > :global(.scena) {
    scale: 0.86;
  }
  .tien {
    position: absolute;
    top: 66%;
    left: 12%;
    width: 88%;
    height: 38%;
    border-radius: 50%;
    background: radial-gradient(closest-side, rgb(18 4 2 / 0.62), transparent);
  }
  .drzana::after {
    position: absolute;
    inset: 2% 3%;
    border-radius: inherit;
    box-shadow: 0 0 0 2.5px #ffe27a, 0 0 12px rgb(255 207 77 / 0.8);
    content: '';
  }
  .drziak:focus-visible {
    outline: 3px solid #ffe27a;
    outline-offset: 1px;
  }

  /* ─── ovládanie ─── */
  .ovladanie {
    display: grid;
    grid-template-columns: minmax(64px, 1fr) minmax(0, 2.4fr) minmax(64px, 1fr);
    gap: 8px;
  }
  .ovladanie > * {
    min-height: 52px;
    border-radius: 16px;
  }
  .vrat {
    display: grid;
    place-items: center;
    padding: 0;
  }
  .hodit {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 12px;
    font-size: var(--p-4);
    font-weight: 680;
  }
  .ostava {
    display: flex;
    gap: 5px;
  }
  .ostava i {
    width: 10px;
    height: 10px;
    border-radius: 50%;
    box-shadow: inset 0 0 0 1.5px currentColor;
    opacity: 0.6;
  }
  .ostava .je {
    background: currentColor;
    opacity: 1;
  }
  .spolu {
    display: grid;
    place-content: center;
    background: var(--papier);
    box-shadow: var(--hrana), var(--tien-1);
    color: var(--text-2);
    font-size: min(0.8125rem, 3.7cqw);
    line-height: 1.2;
    text-align: center;
  }
  .spolu b {
    color: var(--text);
    font-size: var(--p-4);
  }

  /* ─── tabuľka ─── */
  .tabulka {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 6px;
  }
  .viac {
    animation: pridi calc(var(--pohyb) * 1.4) var(--krivka);
  }
  .stlpec {
    display: grid;
    grid-auto-rows: clamp(44px, 7cqh, 54px);
    gap: 3px;
  }
  .zapisok {
    position: relative;
    display: flex;
    align-items: center;
    gap: 7px;
    min-width: 0;
    padding: 2px 10px 2px 7px;
    overflow: hidden;
    border: 0;
    border-radius: 12px;
    background: var(--papier);
    box-shadow: var(--hrana), var(--tien-1);
    color: var(--text-2);
    font: inherit;
    text-align: left;
  }
  .zapisok:disabled {
    cursor: default;
    opacity: 1;
  }
  .smie {
    color: var(--text);
    cursor: pointer;
  }
  .smie:active {
    box-shadow: var(--vtlacene);
  }
  .zapisok.ma {
    background: var(--papier-2);
    box-shadow: var(--vtlacene);
  }
  .zapisok svg,
  .odznak {
    flex: none;
    width: 27px;
    height: 27px;
  }
  .zapisok rect {
    fill: #fffaf0;
    stroke: #b99a68;
    stroke-width: 1.2;
  }
  .zapisok circle {
    fill: #26314f;
  }
  .odznak {
    display: grid;
    place-items: center;
    border-radius: 8px;
    background: #b3323f;
    filter: var(--cf);
    color: #fff;
    font-size: 0.6875rem;
    font-size: min(0.6875rem, 3.2cqw);
    font-weight: 720;
    letter-spacing: -0.03em;
  }
  .ma :is(svg, .odznak) {
    opacity: 0.55;
  }
  .zapisok .nazov {
    flex: 1;
    min-width: 0;
    font-size: min(var(--p-2), 3.7cqw);
    font-weight: 560;
    line-height: 1.12;
  }
  .body {
    position: relative;
    min-width: 1.2em;
    color: var(--text);
    font-size: min(var(--p-3), 4.7cqw);
    font-weight: 700;
    text-align: right;
  }
  .smie .body {
    color: var(--pero);
  }
  .smie .body.nula {
    color: var(--text-3);
    font-weight: 500;
  }
  .premia {
    background: none;
    box-shadow: inset 0 0 0 1px var(--obrys);
  }
  .premia .body {
    font-size: min(var(--p-2), 3.7cqw);
    white-space: nowrap;
  }
  .napln {
    position: absolute;
    inset: 0 auto 0 0;
    background: oklch(80% calc(0.13 * var(--cs)) 85 / 0.34);
    transition: width calc(var(--pohyb) * 2) var(--krivka);
  }
  .premia .nazov {
    position: relative;
  }
  @media (hover: hover) {
    .smie:hover {
      box-shadow: var(--hrana), var(--tien-2), inset 0 0 0 1.5px var(--pero);
    }
  }
  .zapisok:focus-visible {
    outline: 3px solid var(--pero);
    outline-offset: 1px;
  }
  /* Viacerí na malom telefóne: pás hráčov si vypýta miesto od kociek. */
  @container (max-height: 600px) and (max-width: 559px) {
    .kocky:has(.hraci) {
      --k: min(15.4cqw, 6.9cqh);
      gap: 4px;
    }
    .kocky:has(.hraci) :is(.hore, .ovladanie) {
      gap: 4px;
    }
    .kocky:has(.hraci) .stlpec {
      gap: 1px;
    }
  }
  /* Telefón naležato: miska vľavo, tabuľka vpravo. */
  @container (max-height: 460px) and (min-width: 560px) {
    .kocky {
      --k: min(6.6cqw, 19cqh, 60px);
      display: grid;
      grid-template-columns: minmax(0, 0.9fr) minmax(0, 1.1fr);
      align-items: start;
      align-content: start;
      width: 100%;
    }
    .hore {
      position: sticky;
      top: 0;
    }
    .hraci {
      grid-column: 1 / -1;
    }
  }
  @keyframes pridi {
    from {
      opacity: 0;
      transform: translateX(26px);
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .viac {
      animation-name: none;
    }
  }
</style>
