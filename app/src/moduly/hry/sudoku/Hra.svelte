<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Sudoku: každé číslo má svoju farbu, preto celú mriežku vidno na prvý pohľad. Generátor je v logika.ts. -->
<script lang="ts">
  import { onMount, tick, untrack } from 'svelte'
  import IkonaHry from '../IkonaHry.svelte'
  import { vybuchZ } from '../iskry'
  import { nahodaZo, novyZarodok } from '../nahoda'
  import Nastroj from '../Nastroj.svelte'
  import { obrazok, pripravObrazky } from '../obrazky'
  import { animuj, malyPohyb } from '../pohyb'
  import type { Stol } from '../rozhranie'
  import { htxt } from '../texty.svelte'
  import Udaj from '../Udaj.svelte'
  import { casom } from '../zaznam'
  import { zahraj, zahrajSilno } from '../zvuky.svelte'
  import { doplneneCelky, hotove, kamPomoct, maPoznamku, noveSudoku, type ObtaznostSudoku, platny, poznac, type StavSudoku, tvarMriezky, zacni, zapis } from './logika'

  type Ulozene = StavSudoku & { readonly kontrola?: boolean }
  let { stol }: { stol: Stol<Ulozene> } = $props()

  const t = $derived(htxt().sudoku)
  const s = $derived(htxt().stol)
  const deti = untrack(() => stol.obtaznost === 'deti')
  /** Zvieratká detského sudoku; na prvý pohľad sa líšia tvarom aj farbou. */
  const OBRAZKY = ['clen-liska', 'clen-zabka', 'clen-tucniak', 'clen-ovecka', 'clen-drak', 'clen-medved'].map(obrazok)
  if (deti) void pripravObrazky(OBRAZKY)
  /** Odtieň každého čísla; susedné čísla sa nepodobajú. */
  const ODTIENE = [255, 28, 150, 305, 72, 200, 350, 118, 278] as const
  const odtien = (c: number) => ODTIENE[c - 1] ?? 0

  let stav = $state.raw<StavSudoku>()
  let kontrola = $state(true)
  let ceruzka = $state(false)
  let vybrane = $state<number>()
  /** Predošlé stavy na krok späť. */
  let predtym = $state.raw<readonly StavSudoku[]>([])
  let mriezka = $state<HTMLElement>()

  onMount(() => {
    const u = stol.ulozene
    if (platny(u)) {
      stav = u
      kontrola = u.kontrola !== false
      return
    }
    // Vyrobiť ťažké sudoku trvá na lacnom telefóne okamih; prázdna mriežka sa dovtedy stihne nakresliť.
    const c = setTimeout(() => {
      stav = zacni(noveSudoku(stol.obtaznost as ObtaznostSudoku, nahodaZo(novyZarodok())))
      zahraj('zamiesaj')
      void tick().then(() => {
        for (const [i, p] of [...(mriezka?.querySelectorAll('.policko') ?? [])].entries()) {
          void animuj(p, [{ opacity: 0, transform: 'scale(0.4)' }, { opacity: 1, transform: 'none' }], { duration: 300, delay: (Math.floor(i / n) + (i % n)) * 24, fill: 'backwards', easing: 'cubic-bezier(0.2, 1.4, 0.4, 1)' })
        }
      })
    }, 60)
    return () => clearTimeout(c)
  })

  const n = deti ? 6 : 9
  const tvar = tvarMriezky(n)
  /** Medzi ohraničenými poľami je v mriežke úzky prázdny pás. */
  const miesto = (k: number, poKolko: number) => k + 1 + Math.floor(k / poKolko)
  const cisla = Array.from({ length: n }, (_, i) => i + 1)
  const hodnotaVybranej = $derived(vybrane === undefined ? 0 : (stav?.hodnoty[vybrane] ?? 0))
  const susedia = $derived(new Set(vybrane === undefined ? [] : tvar.susedia[vybrane]!))
  const ostava = $derived(cisla.map((c) => n - (stav?.hodnoty.filter((h, i) => h === c && (!kontrola || h === stav!.riesenie[i])).length ?? 0)))
  const chybne = (i: number) => kontrola && !!stav && stav.hodnoty[i] !== 0 && stav.hodnoty[i] !== stav.riesenie[i]

  const policko = (i: number) => mriezka?.querySelectorAll<HTMLElement>('.policko')[i]
  const uloz = () => stav && stol.uloz({ ...stav, kontrola })

  function vyber(i: number) {
    if (!stol.bezi) return
    if (vybrane !== i) zahraj('vyber')
    vybrane = i
  }

  function zmen(novy: StavSudoku) {
    if (!stav || novy === stav) return false
    predtym = [...predtym.slice(-80), stav]
    stav = novy
    uloz()
    return true
  }

  function daj(c: number) {
    if (!stav || !stol.bezi || vybrane === undefined) return
    const i = vybrane
    if (stav.zadanie[i]) {
      void animuj(policko(i), [0, -3, 3, 0].map((x) => ({ translate: `${x}px 0` })), { duration: 180, easing: 'linear' })
      return zahraj('zle')
    }
    if (ceruzka && !deti) {
      if (zmen(poznac(stav, i, c))) zahraj('vyber')
      return
    }
    if (zmen(zapis(stav, i, c))) polozene(i)
  }

  /** Odozva na číslo: poskočí, pri doplnenom riadku prebehne vlna a na konci je oslava. */
  function polozene(i: number) {
    const p = policko(i)
    if (!stav?.hodnoty[i]) return zahraj('spat')
    if (chybne(i)) {
      zahrajSilno('zle', 40)
      void animuj(p, [0, -5, 5, -3, 0].map((x) => ({ translate: `${x}px 0` })), { duration: 280, easing: 'linear' })
      return
    }
    void animuj(p, [{ transform: 'scale(0.55)' }, { transform: 'scale(1.16)', offset: 0.6 }, { transform: 'scale(1)' }], { duration: 260 })
    if (hotove(stav)) {
      vybrane = undefined
      vlna(i, tvar.susedia.map((_, j) => j), 38)
      zahrajSilno('hviezda', [20, 40, 20])
      return stol.koniec({ vyhra: true, pomoci: stav.pomoci }, 1250)
    }
    const celky = kontrola ? doplneneCelky(stav, i) : []
    if (celky.length > 0) {
      vlna(i, [...new Set(celky.flat())], 45)
      zahrajSilno('hviezda')
      vybuchZ(p, { pocet: 22, sila: 210 })
    } else {
      zahraj('poloz')
      vybuchZ(p, { pocet: 7, sila: 95, velkost: 2.2, kruh: false, farby: [`oklch(80% 0.12 ${odtien(stav.hodnoty[i]!)})`, '#ffffff'] })
    }
  }

  function vlna(od: number, kde: readonly number[], krok: number) {
    const daleko = (j: number) => Math.hypot(Math.floor(j / n) - Math.floor(od / n), (j % n) - (od % n))
    for (const j of kde) void animuj(policko(j), [{ transform: 'scale(1)' }, { transform: 'scale(1.17)', filter: 'brightness(1.16)' }, { transform: 'scale(1)' }], { duration: 360, delay: daleko(j) * krok })
  }

  function zmaz() {
    if (!stav || vybrane === undefined || !stol.bezi || stav.zadanie[vybrane]) return
    const i = vybrane
    if (zmen({ ...stav, hodnoty: stav.hodnoty.with(i, 0), poznamky: stav.poznamky.with(i, 0) })) zahraj('spat')
  }
  function vrat() {
    const pred = predtym.at(-1)
    if (!pred || !stol.bezi) return
    stav = pred
    predtym = predtym.slice(0, -1)
    zahraj('spat')
    uloz()
  }
  function pomoz() {
    if (!stav || !stol.bezi) return
    const i = kamPomoct(stav, vybrane)
    if (i === undefined) return
    vybrane = i
    zahraj('pomoc')
    zmen({ ...zapis({ ...stav, hodnoty: stav.hodnoty.with(i, 0) }, i, stav.riesenie[i]!), pomoci: stav.pomoci + 1 })
    polozene(i)
  }

  function klaves(e: KeyboardEvent) {
    if (!stol.bezi || e.altKey) return
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') return e.preventDefault(), vrat()
    if (e.ctrlKey || e.metaKey) return
    const c = Number(e.key)
    if (c >= 1 && c <= n) return e.preventDefault(), daj(c)
    if (e.key === 'Backspace' || e.key === 'Delete' || e.key === '0') return e.preventDefault(), zmaz()
    const smer = ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] } as const)[e.key]
    if (!smer) return
    e.preventDefault()
    const od = vybrane ?? 0
    const [x, y] = [((od % n) + smer[0] + n) % n, (Math.floor(od / n) + smer[1] + n) % n]
    vybrane = vybrane === undefined ? 0 : y * n + x
    policko(vybrane)?.focus({ preventScroll: true })
  }

  const popis = (i: number): string => {
    const h = stav?.hodnoty[i] ?? 0
    return [t.policko(Math.floor(i / n) + 1, (i % n) + 1), h || t.prazdne, stav?.zadanie[i] ? t.zadane : '', chybne(i) ? t.chyba : ''].filter(Boolean).join(', ')
  }
</script>

<svelte:window onkeydown={klaves} />

<div class="sudoku" class:deti>
  <div class="lava">
    <div class="udaje">
      <Udaj popis={s.cas} ikona="hodiny" hodnota={casom(stol.sekund)} />
      {#if stav && stav.pomoci > 0}<Udaj popis={s.pomoc} ikona="pomoc" hodnota={stav.pomoci} />{/if}
    </div>
    <div class="plocha">
      <div class="mriezka" bind:this={mriezka} role="group" aria-label={htxt().hry['sudoku']!.nazov}>
        {#each { length: n * n } as _, i (i)}
          {@const h = stav?.hodnoty[i] ?? 0}
          <button
            type="button"
            class="policko"
            class:cislo={h > 0}
            class:zadane={(stav?.zadanie[i] ?? 0) > 0}
            class:sused={susedia.has(i)}
            class:rovnake={h > 0 && h === hodnotaVybranej && vybrane !== i}
            class:vybrane={vybrane === i}
            class:zle={chybne(i)}
            style:--o={odtien(h)}
            style:grid-area="{miesto(Math.floor(i / n), n / 3)} / {miesto(i % n, 3)}"
            tabindex={i === (vybrane ?? 0) ? 0 : -1}
            aria-label={popis(i)}
            aria-pressed={vybrane === i}
            onclick={() => vyber(i)}
          >
            {#if h > 0}{#if deti}<img src={OBRAZKY[h - 1]} alt="" draggable="false" />{:else}{h}{/if}
            {:else if stav?.poznamky[i]}
              <span class="poznamky">{#each cisla as c (c)}<i class:zvyraznena={c === hodnotaVybranej}>{maPoznamku(stav.poznamky[i]!, c) ? c : ''}</i>{/each}</span>
            {/if}
          </button>
        {/each}
      </div>
    </div>
  </div>

  <div class="prava">
    <div class="cislice" role="group" aria-label={t.cislice}>
      {#each cisla as c, i (c)}
        <button type="button" class="kluc" class:mala={ceruzka && !deti} style:--o={odtien(c)} disabled={ostava[i]! <= 0 && !ceruzka} onclick={() => daj(c)} aria-label="{c}, {ostava[i]}">
          {#if deti}<img src={OBRAZKY[i]} alt="" draggable="false" />{:else}<b>{c}</b>{/if}
          <span class="ostava cisla">{ostava[i]! > 0 ? ostava[i] : ''}</span>
        </button>
      {/each}
      {#if !deti}<button type="button" class="kluc guma" onclick={zmaz} aria-label={t.zmazat}><IkonaHry meno="guma" velkost={28} /></button>{/if}
    </div>
    <div class="nastroje">
      <Nastroj ikona="spat" text={s.vratit} klik={vrat} vypnute={predtym.length === 0} />
      {#if deti}<Nastroj ikona="guma" text={t.zmazat} klik={zmaz} />{:else}<Nastroj ikona="ceruzka" text={t.ceruzka} klik={() => ((ceruzka = !ceruzka), zahraj('vyber'))} stlacene={ceruzka} />{/if}
      <Nastroj ikona="pomoc" text={s.pomoc} klik={pomoz} />
      {#if !deti}<Nastroj ikona="kontrola" text={t.kontrola} klik={() => ((kontrola = !kontrola), zahraj('vyber'), uloz())} stlacene={kontrola} />{/if}
    </div>
  </div>
</div>

<style>
  .sudoku {
    /* svetlosť a sýtosť plôch čísel */
    --lp: 90%;
    --cp: 0.062;
    --lt: 36%;
    --ct: 0.115;
    --prazdne: oklch(99% calc(0.004 * var(--cs)) 262);
    --susedne: oklch(94.5% calc(0.022 * var(--cs)) 262);
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: 10px;
    min-height: 0;
  }
  :global([data-rezim='noc']) .sudoku {
    --lp: 40%;
    --cp: 0.07;
    --lt: 94%;
    --ct: 0.04;
    --prazdne: oklch(27.5% calc(0.018 * var(--cs)) 262);
    --susedne: oklch(33% calc(0.03 * var(--cs)) 262);
  }
  .lava {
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
    justify-content: center;
    gap: 8px;
  }
  .plocha {
    display: grid;
    flex: 1;
    place-items: center;
    min-height: 0;
    container-type: size;
  }
  /* Vaňa, v ktorej políčka ležia: modrý smalt so svetlou hornou hranou. */
  .mriezka {
    --m: min(100cqw, 100cqh);
    --f: calc(var(--m) / 9);
    display: grid;
    --s: minmax(0, 1fr);
    --p: 3px;
    grid-template: repeat(3, var(--s)) var(--p) repeat(3, var(--s)) var(--p) repeat(3, var(--s)) / repeat(3, var(--s)) var(--p) repeat(3, var(--s)) var(--p) repeat(3, var(--s));
    gap: 2px;
    width: var(--m);
    height: var(--m);
    padding: 7px;
    border-radius: 20px;
    background: linear-gradient(165deg, oklch(50% calc(0.085 * var(--cs)) 258), oklch(37% calc(0.08 * var(--cs)) 268));
    box-shadow: inset 0 1px 0 oklch(100% 0 0 / 0.35), inset 0 0 0 2px oklch(100% 0 0 / 0.08), var(--tien-2);
  }
  .deti .mriezka {
    --f: calc(var(--m) / 6);
    grid-template: repeat(2, var(--s)) var(--p) repeat(2, var(--s)) var(--p) repeat(2, var(--s)) / repeat(3, var(--s)) var(--p) repeat(3, var(--s));
    gap: 3px;
  }
  :global([data-rezim='noc']) .mriezka {
    background: linear-gradient(165deg, oklch(20% calc(0.045 * var(--cs)) 262), oklch(14.5% calc(0.035 * var(--cs)) 268));
    box-shadow: inset 0 1px 0 oklch(100% 0 0 / 0.14), var(--tien-2);
  }
  .policko {
    position: relative;
    display: grid;
    place-items: center;
    min-width: 0;
    padding: 0;
    border: 0;
    border-radius: 20%;
    background: var(--prazdne);
    box-shadow: inset 0 1.5px 2px oklch(30% 0.05 262 / 0.16);
    color: oklch(var(--lt) calc(var(--ct) * var(--cs)) var(--o));
    font-size: calc(var(--f) * 0.6);
    font-weight: 560;
    line-height: 1;
    transition: background-color var(--rychlo);
  }
  .sused {
    background-color: var(--susedne);
  }
  .cislo {
    background:
      linear-gradient(oklch(100% 0 0 / 0.42), transparent 58%),
      oklch(calc(var(--lp) + 4%) calc(var(--cp) * 0.6 * var(--cs)) var(--o));
    box-shadow: inset 0 1px 0 oklch(100% 0 0 / 0.75), inset 0 -2px 0 oklch(calc(var(--lp) - 14%) calc(var(--cp) * 1.25 * var(--cs)) var(--o)), 0 1px 2px oklch(20% 0.05 262 / 0.3);
  }
  :global([data-rezim='noc']) .cislo {
    background:
      linear-gradient(oklch(100% 0 0 / 0.08), transparent 58%),
      oklch(calc(var(--lp) - 4%) calc(var(--cp) * 0.75 * var(--cs)) var(--o));
    box-shadow: inset 0 1px 0 oklch(100% 0 0 / 0.16), inset 0 -2px 0 oklch(calc(var(--lp) - 13%) calc(var(--cp) * var(--cs)) var(--o)), 0 1px 2px oklch(5% 0.02 262 / 0.5);
  }
  /* Zadané čísla sú sýtejšie a tučné. */
  .zadane {
    background:
      linear-gradient(oklch(100% 0 0 / 0.3), transparent 58%),
      oklch(calc(var(--lp) - 4%) calc(var(--cp) * 1.35 * var(--cs)) var(--o));
    font-weight: 780;
  }
  :global([data-rezim='noc']) .zadane {
    background:
      linear-gradient(oklch(100% 0 0 / 0.1), transparent 58%),
      oklch(calc(var(--lp) + 3%) calc(var(--cp) * 1.2 * var(--cs)) var(--o));
  }
  .rovnake {
    z-index: 1;
    outline: 3px solid oklch(62% calc(0.16 * var(--cs)) var(--o));
    outline-offset: -1px;
  }
  .vybrane.vybrane {
    z-index: 2;
    outline: 3.5px solid oklch(80% calc(0.165 * var(--cs)) 78);
    outline-offset: 0;
    box-shadow: 0 0 0 5px oklch(28% calc(0.06 * var(--cs)) 262 / 0.85), 0 5px 12px 3px oklch(15% 0.05 262 / 0.45);
  }
  /* Chybu vidno aj bez farby: číslo je preškrtnuté. */
  .policko.zle.zle {
    background: var(--chyba-jemne);
    box-shadow: inset 0 0 0 2.5px var(--chyba);
    color: var(--chyba);
    text-decoration: line-through;
    text-decoration-thickness: 0.09em;
  }
  .policko img {
    width: 88%;
    aspect-ratio: 1;
    object-fit: contain;
    filter: var(--cf);
    pointer-events: none;
  }
  .poznamky {
    position: absolute;
    inset: 6%;
    display: grid;
    grid-template: repeat(3, 1fr) / repeat(3, 1fr);
    place-items: center;
    color: var(--text-2);
    font-size: calc(var(--f) * 0.255);
    font-weight: 560;
  }
  .poznamky i {
    font-style: normal;
  }
  .zvyraznena {
    color: var(--pero);
    font-weight: 800;
  }

  .prava {
    display: flex;
    flex: none;
    flex-direction: column;
    gap: 10px;
  }
  .cislice {
    display: grid;
    grid-template-columns: repeat(5, minmax(0, 1fr));
    gap: 7px;
  }
  .deti .cislice {
    grid-template-columns: repeat(6, minmax(0, 1fr));
  }
  .kluc {
    position: relative;
    display: grid;
    place-items: center;
    min-width: 0;
    height: clamp(44px, 7.4vh, 72px);
    padding: 0;
    border: 0;
    border-radius: 16px;
    background:
      linear-gradient(oklch(100% 0 0 / 0.45), transparent 60%),
      oklch(var(--lp) calc(var(--cp) * 1.2 * var(--cs)) var(--o));
    box-shadow: inset 0 1px 0 oklch(100% 0 0 / 0.8), inset 0 -3px 0 oklch(calc(var(--lp) - 13%) calc(var(--cp) * 1.5 * var(--cs)) var(--o)), var(--tien-2);
    color: oklch(var(--lt) calc(var(--ct) * var(--cs)) var(--o));
    transition: transform var(--rychlo) var(--krivka);
  }
  :global([data-rezim='noc']) .kluc {
    background:
      linear-gradient(oklch(100% 0 0 / 0.1), transparent 60%),
      oklch(var(--lp) calc(var(--cp) * 1.2 * var(--cs)) var(--o));
    box-shadow: inset 0 1px 0 oklch(100% 0 0 / 0.2), inset 0 -3px 0 oklch(calc(var(--lp) - 11%) calc(var(--cp) * var(--cs)) var(--o)), var(--tien-2);
  }
  .deti .kluc {
    height: auto;
    aspect-ratio: 1 / 1.1;
    max-height: 96px;
  }
  .kluc img {
    width: 80%;
    max-height: 86%;
    object-fit: contain;
    filter: var(--cf);
  }
  .kluc b {
    font-size: min(2rem, 36px);
    font-weight: 720;
    line-height: 1;
    transition: transform var(--rychlo);
  }
  /* S ceruzkou sú čísla menšie, ako poznámky. */
  .mala b {
    transform: scale(0.66);
  }
  .kluc:active:not(:disabled) {
    transform: translateY(2px) scale(0.97);
  }
  .kluc:disabled {
    background: var(--papier-2);
    box-shadow: none;
    color: var(--text-3);
    opacity: 0.55;
  }
  .kluc.guma.guma {
    background: var(--lesk), var(--papier);
    box-shadow: var(--hrana), var(--tien-2);
    color: var(--text-2);
  }
  .ostava {
    position: absolute;
    top: 4px;
    right: 8px;
    font-size: min(0.75rem, 13px);
    font-weight: 700;
    opacity: 0.85;
  }
  .deti .ostava {
    top: 2px;
    right: 6px;
  }
  .kluc:focus-visible,
  .policko:focus-visible {
    outline: 3px solid var(--pero);
    outline-offset: 2px;
  }
  .policko.vybrane:focus-visible {
    outline: 3.5px solid oklch(80% calc(0.165 * var(--cs)) 78);
    outline-offset: 0;
  }
  @media (min-width: 900px), (max-height: 560px) and (min-width: 560px) {
    .sudoku {
      flex-direction: row;
      align-items: stretch;
      justify-content: center;
      gap: 28px;
    }
    .lava {
      flex: 0 1 min(100%, 100vh - 130px);
    }
    .prava {
      justify-content: center;
      width: clamp(210px, 30%, 330px);
      gap: 18px;
    }
    .cislice,
    .deti .cislice {
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 10px;
    }
    .kluc {
      height: clamp(44px, 10.5vh, 84px);
    }
    .kluc b {
      font-size: min(2.6rem, 5.6vh);
    }
    .guma {
      grid-column: 1 / -1;
      height: 52px;
    }
    .nastroje {
      flex-wrap: wrap;
    }
    .nastroje > :global(*) {
      flex: 1 1 40%;
      max-width: none;
    }
  }
  /* Telefón naležato: číslice v dvoch radoch, aby sa vedľa mriežky zmestili aj nástroje; čas nad nimi, aby mriežka
     dostala celú výšku. */
  @media (max-height: 560px) and (min-width: 560px) {
    .sudoku {
      display: grid;
      grid-template: 1fr auto auto 1fr / minmax(0, 1fr) 46%;
      gap: 0 20px;
    }
    .lava {
      display: contents;
    }
    .plocha {
      grid-row: 1 / -1;
    }
    .udaje {
      grid-area: 2 / 2;
      padding-bottom: 8px;
    }
    .prava {
      grid-area: 3 / 2;
      width: auto;
      gap: 8px;
    }
    .cislice {
      grid-template-columns: repeat(5, minmax(0, 1fr));
      gap: 6px;
    }
    .kluc,
    .guma {
      grid-column: auto;
      height: clamp(44px, 15vh, 64px);
    }
    .kluc b {
      font-size: min(2rem, 30px);
    }
    .nastroje {
      flex-wrap: nowrap;
    }
    .nastroje > :global(*) {
      flex: 1 1 0;
    }
  }
</style>
