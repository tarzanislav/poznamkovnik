<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Prší proti jednému až trom zvieratkám. Čo sa dá zahrať, vystúpi z ruky; kto nemá čím, ťukne na zásobu. -->
<script lang="ts">
  import { untrack } from 'svelte'
  import { vybuch } from '../iskry'
  import { nahodaZo, novyZarodok } from '../nahoda'
  import Nastroj from '../Nastroj.svelte'
  import type { Stol } from '../rozhranie'
  import { farba, hodnota, HORNIK, zorad } from '../sedmove/karty'
  import StolSedmy from '../sedmove/Stol.svelte'
  import { poChvili, superi } from '../sedmove/super.svelte'
  import { htxt } from '../texty.svelte'
  import { zahraj, zahrajSilno } from '../zvuky.svelte'
  import { hratelne, jeStav, kolkoBerie, najdiTah, rozdaj, type Stav, type Tah, urob, vitaz } from './logika'

  let { stol }: { stol: Stol<Stav> } = $props()
  const t = $derived(htxt().prsi)
  const ts = $derived(htxt().sedmove)
  const { ulozene, volby, hraci } = untrack(() => stol)
  const n = { jeden: 2, dvaja: 3, traja: 4 }[volby['superi']!] ?? 2
  const ludia = [hraci[0]!, ...superi(n - 1)]
  const r = nahodaZo(novyZarodok())

  let s = $state.raw<Stav>(jeStav(ulozene, n) ? ulozene : rozdaj(n, r))
  /** Horník, ktorý čaká, kým si hráč vyberie farbu. */
  let hornik = $state<number>()
  /** Čo kto naposledy urobil: „berie 2“, „stojí“. */
  let poznamky = $state.raw<readonly string[]>(Array.from({ length: n }, () => ''))
  let stredok = $state<HTMLElement>()

  const koniec = $derived(vitaz(s) !== undefined)
  const mojTah = $derived(s.naTahu === 0 && !koniec)
  const mozne = $derived(mojTah ? hratelne(s) : [])
  const kopa = $derived(s.kopa.map((k) => ({ k, kto: 0 })))

  function zahrajTah(x: Tah) {
    const kto = s.naTahu
    const berie = kolkoBerie(s)
    const stoji = s.stoj
    s = urob(s, x, r)
    poznamky = poznamky.map((p, i) => (i === kto ? (x !== 'tahaj' ? '' : stoji ? t.stoji : t.berie(berie)) : p))
    if (x === 'tahaj') zahraj(stoji ? 'zle' : 'otoc')
    else {
      const trest = s.trest > 0 || s.stoj
      if (trest || hodnota(x.k) === HORNIK) zahrajSilno('dvojica', 14, s.trest)
      else zahraj('poloz')
      if (trest) setTimeout(() => {
        const o = stredok?.getBoundingClientRect()
        if (o) vybuch(o.left + o.width / 2, o.top - 60, { pocet: 12, sila: 150 })
      }, 260)
    }
    const v = vitaz(s)
    if (v === undefined) return stol.uloz(s)
    stol.koniec(v === 0 ? { vyhra: true, text: t.vyhral } : { vyhra: false, nadpis: htxt().stol.vyhral(ludia[v]!.meno), text: t.prehral }, 1100)
  }
  function hraj(k: number) {
    if (!mojTah || hornik !== undefined) return
    if (!mozne.includes(k)) return zahraj('zle')
    if (hodnota(k) === HORNIK && s.ruky[0]!.length > 1) {
      hornik = k
      zahraj('vyber')
    } else zahrajTah({ k })
  }
  const tahaj = () => mojTah && hornik === undefined && zahrajTah('tahaj')

  poChvili(() => (!koniec && s.naTahu !== 0 && stol.bezi ? 1000 : undefined), () => zahrajTah(najdiTah(s, r)))

  const pokyn = $derived(!mojTah ? '' : s.trest > 0 ? (mozne.length > 0 ? t.prebiAleboBer(s.trest) : t.beries(s.trest)) : s.stoj ? (mozne.length > 0 ? t.prebiEso : t.stojis) : mozne.length > 0 ? '' : t.nemas)
  const slovo = $derived(s.trest > 0 ? t.beriem(s.trest) : s.stoj ? t.stojim : t.tahat)
</script>

<StolSedmy
  hraci={ludia.map((h, i) => ({ ...h, karty: i === 0 ? zorad(s.ruky[0]!) : s.ruky[i]!, udaj: String(s.ruky[i]!.length), poznamka: i === 0 ? '' : poznamky[i]! }))}
  zasoba={s.zasoba} {kopa} hratelne={mozne} {hraj} naTahu={koniec ? -1 : s.naTahu} tahaj={mojTah ? tahaj : undefined}
>
  {#snippet stred()}
    <div class="farba" bind:this={stredok} class:zmenena={farba(s.kopa.at(-1)!) !== s.farba}>
      {#key s.farba}<svg viewBox="0 0 24 24" aria-hidden="true"><use href="#ks-f{s.farba}" /></svg>{/key}
      <span>{(ts.farby as Readonly<Record<string, string>>)[`f${s.farba}`]}</span>
      {#if s.trest > 0}<b class="cisla">+{s.trest}</b>{/if}
    </div>
  {/snippet}
  {#snippet podKartami()}
    {#if hornik !== undefined}
      <!-- `k` sa počíta z `hornik`, preto sa karta najprv zahrá a až potom sa výber zavrie. -->
      {@const k = hornik}
      <div class="vyber" role="dialog" aria-label={t.akaFarba}>
        <p>{t.akaFarba}</p>
        <div>
          {#each [0, 1, 2, 3] as f (f)}
            <!-- svelte-ignore a11y_autofocus -->
            <button type="button" autofocus={f === 0} aria-label={(ts.farby as Readonly<Record<string, string>>)[`f${f}`]} onclick={() => (zahrajTah({ k, farba: f }), (hornik = undefined))}><svg viewBox="0 0 24 24" aria-hidden="true"><use href="#ks-f{f}" /></svg></button>
          {/each}
        </div>
      </div>
    {:else if pokyn}<p class="pokyn" role="status">{pokyn}</p>{/if}
  {/snippet}
  {#snippet nastroje()}<Nastroj ikona="dole" text={slovo} klik={tahaj} vypnute={!mojTah || hornik !== undefined} />{/snippet}
</StolSedmy>

<style>
  .farba {
    display: flex;
    align-items: center;
    gap: 6px;
    padding: 3px 12px 3px 5px;
    border-radius: 999px;
    background: #fffdf6;
    box-shadow: 0 3px 8px rgb(8 20 16 / 0.35);
    color: #2a2a2a;
    font-size: min(var(--p-2), 4vw);
    font-weight: 620;
  }
  .farba svg {
    width: 26px;
    height: 26px;
    animation: poskoc calc(var(--pohyb) * 1.8) cubic-bezier(0.2, 1.6, 0.4, 1);
  }
  .zmenena {
    box-shadow: 0 0 0 3px #ffd257, 0 3px 10px rgb(8 20 16 / 0.4);
  }
  b {
    color: #c81f33;
  }
  .pokyn {
    padding: 6px 14px;
    border-radius: 999px;
    background: #14301f;
    color: #fffdf6;
    font-size: min(var(--p-2), 4.2vw);
    font-weight: 600;
    text-align: center;
  }
  .vyber {
    padding: 10px 14px 14px;
    border-radius: 22px;
    background: var(--povrch), var(--papier);
    box-shadow: var(--hrana), var(--tien-3);
    text-align: center;
    animation: poskoc calc(var(--pohyb) * 1.1) cubic-bezier(0.2, 1.5, 0.4, 1);
  }
  .vyber p {
    margin-bottom: 8px;
    font-weight: 640;
  }
  .vyber div {
    display: flex;
    gap: 8px;
  }
  button {
    width: 58px;
    height: 58px;
    padding: 9px;
    border: 0;
    border-radius: 16px;
    background: #fffdf6;
    box-shadow: var(--hrana), var(--tien-2);
  }
  button:active {
    box-shadow: var(--vtlacene);
  }
  @keyframes poskoc {
    from {
      opacity: 0;
      transform: scale(0.6);
    }
  }
</style>
