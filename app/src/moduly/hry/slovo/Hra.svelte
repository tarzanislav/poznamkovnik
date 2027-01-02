<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Uhádni slovo: políčka sa po pokuse postupne otočia a zafarbia. Farbu dopĺňa značka, aby sa hra dala hrať aj bez
     rozoznávania farieb. Píše sa na vlastnej klávesnici alebo na skutočnej. -->
<script lang="ts">
  import { onDestroy, tick, untrack } from 'svelte'
  import { vzhlad } from '../../../lib/vzhlad.svelte'
  import IkonaHry from '../IkonaHry.svelte'
  import { vybuchZ } from '../iskry'
  import { nahodaZo, novyZarodok } from '../nahoda'
  import { animuj, malyPohyb, pockaj } from '../pohyb'
  import type { Stol } from '../rozhranie'
  import { htxt } from '../texty.svelte'
  import { zahraj, zahrajSilno } from '../zvuky.svelte'
  import { DLZKA, type Farba, klavesnica, noveSlovo, pismena, platny, POKUSOV, pomocnePismeno, type StavSlova, zafarbi, zaklad } from './logika'

  let { stol }: { stol: Stol<StavSlova> } = $props()
  const t = $derived(htxt().slovo)
  const s = $derived(htxt().stol)

  const u0 = untrack(() => stol.ulozene)
  let stav = $state.raw<StavSlova>(platny(u0) ? u0 : noveSlovo(vzhlad.teraz.jazyk, nahodaZo(novyZarodok())))
  let pise = $state('')
  /** Koľko písmen posledného pokusu už je otočených; klávesnica sa zafarbí až po nich. */
  let otocenych = $state(DLZKA)
  let hotovo = $state(false)
  /** Písmená ukázané pomocou: miesto → písmeno. */
  let ukazane = $state.raw<Readonly<Record<number, string>>>({})
  let mriezka: HTMLElement
  let zije = true
  onDestroy(() => (zije = false))

  const klavesy = $derived(klavesnica(stav.jazyk))
  const zname = $derived(pismena(otocenych < DLZKA ? stav.pokusy.slice(0, -1) : stav.pokusy, stav.slovo))
  const farby = $derived(stav.pokusy.map((p) => zafarbi(p, stav.slovo)))
  const riadok = $derived(stav.pokusy.length)
  const smie = $derived(stol.bezi && !hotovo && otocenych === DLZKA)
  const znak = (r: number, i: number) => stav.pokusy[r]?.[i] ?? (r === riadok ? pise[i] : undefined) ?? ''
  const prvok = (r: number, i: number) => mriezka.children[r]?.children[i]

  function pis(z: string) {
    if (!smie || pise.length >= DLZKA) return
    pise += z
    zahraj('vyber')
    void animuj(prvok(riadok, pise.length - 1), [{ transform: 'scale(0.82)' }, { transform: 'scale(1.1)', offset: 0.55 }, { transform: 'none' }], { duration: 170 })
  }
  function zmaz() {
    if (!smie || pise === '') return
    pise = pise.slice(0, -1)
    zahraj('spat')
  }
  async function potvrd() {
    if (!smie) return
    if (pise.length < DLZKA) {
      zahraj('zle')
      return void animuj(mriezka.children[riadok], [0, -6, 6, -4, 4, 0].map((x) => ({ transform: `translateX(${x}px)` })), { duration: 300, easing: 'linear' })
    }
    const [r, pokus] = [riadok, pise]
    const vyhra = pokus === zaklad(stav.slovo)
    const posledny = r === POKUSOV - 1
    hotovo = vyhra || posledny
    otocenych = 0
    stav = { ...stav, pokusy: [...stav.pokusy, pokus] }
    pise = ''
    if (!hotovo) stol.uloz(stav)
    const f = zafarbi(pokus, stav.slovo)
    await tick()
    for (let i = 0; i < DLZKA; i++) {
      void animuj(prvok(r, i), [{ transform: 'rotateX(0deg)' }, { transform: 'rotateX(-90deg)', offset: 0.5 }, { transform: 'rotateX(0deg)' }], { duration: 420, easing: 'ease-in-out' })
      await pockaj(210)
      if (!zije) return
      otocenych = i + 1
      if (f[i] === 'sedi') zahraj('bod', i)
      else zahraj(f[i] === 'inde' ? 'kamen' : 'poloz')
      await pockaj(70)
    }
    if (!hotovo) return
    await pockaj(260)
    if (!zije) return
    if (vyhra) {
      zahrajSilno('hviezda', [20, 40, 20])
      for (let i = 0; i < DLZKA; i++) {
        void animuj(prvok(r, i), [{ transform: 'none' }, { transform: 'translateY(-34%)', offset: 0.4 }, { transform: 'translateY(6%) scale(1.04, 0.95)', offset: 0.75 }, { transform: 'none' }], { duration: 520, delay: i * 75 })
        setTimeout(() => zije && vybuchZ(prvok(r, i), { pocet: 8, sila: 130, kruh: false }), malyPohyb() ? 0 : i * 75 + 200)
      }
    }
    const spravne = stav.slovo.toLocaleUpperCase(stav.jazyk)
    stol.koniec({ vyhra, hodnota: r + 1, pomoci: stav.pomoci, ...(vyhra ? {} : { nadpis: spravne }), text: vyhra ? t.uhadol(spravne) : t.bolo(spravne) }, vyhra ? 1500 : 900)
  }
  function pomoz() {
    if (!smie) return
    const i = pomocnePismeno(stav)
    const dalsie = i === undefined || ukazane[i] === undefined ? i : [...zaklad(stav.slovo)].findIndex((z, j) => ukazane[j] === undefined && !stav.pokusy.some((p) => p[j] === z))
    if (dalsie === undefined || dalsie < 0) return
    ukazane = { ...ukazane, [dalsie]: [...zaklad(stav.slovo)][dalsie]! }
    stav = { ...stav, pomoci: stav.pomoci + 1 }
    zahraj('pomoc')
    stol.uloz(stav)
  }

  function klaves(e: KeyboardEvent) {
    if (!smie || e.altKey || e.ctrlKey || e.metaKey || document.querySelector('dialog[open], [role="dialog"]')) return
    if (e.key === 'Backspace') return e.preventDefault(), zmaz()
    // Enter na zameranom tlačidle patrí tlačidlu, ostatné kláves potvrdí slovo.
    if (e.key === 'Enter') return (e.target as Element).closest?.('button') && pise.length < DLZKA ? undefined : (e.preventDefault(), void potvrd())
    if (e.key.length !== 1) return
    const z = zaklad(e.key)
    if (klavesy.some((r) => r.includes(z))) e.preventDefault(), pis(z)
  }
  const popis = (r: number, i: number) => {
    const z = znak(r, i)
    const f = farby[r]?.[i]
    return z === '' ? t.prazdne : `${z}${f ? `, ${t.farby[f]}` : ''}`
  }
  const vidno = (r: number, i: number): Farba | undefined => (r < riadok - 1 || (r === riadok - 1 && i < otocenych) ? farby[r]?.[i] : undefined)
</script>

<svelte:window onkeydown={klaves} />

<div class="slovo">
  <div class="plocha">
    <div class="mriezka" bind:this={mriezka} role="group" aria-label={t.mriezka}>
      {#each { length: POKUSOV } as _, r (r)}
        <div class="rad" class:teraz={r === riadok && !hotovo}>
          {#each { length: DLZKA } as _, i (i)}
            {@const f = vidno(r, i)}
            <span class="tehla {f ?? ''}" class:plne={znak(r, i) !== ''} role="img" aria-label={popis(r, i)}>
              {#if znak(r, i) === '' && r === riadok && ukazane[i]}<i class="napoveda">{ukazane[i]}</i>{:else}{znak(r, i)}{/if}
              {#if f === 'inde'}<b class="bodka" aria-hidden="true"></b>{/if}
            </span>
          {/each}
        </div>
      {/each}
    </div>
  </div>
  <div class="klavesnica" role="group" aria-label={t.klavesnica} style:--k={Math.max(...klavesy.map((r) => r.length))}>
    {#each klavesy as r, i (r)}
      <div>
        {#if i === 2}<button type="button" class="siroky" onclick={zmaz} aria-label={t.zmazat} disabled={pise === ''}><IkonaHry meno="guma" velkost={24} /></button>{/if}
        {#each r as z (z)}<button type="button" class={zname[z] ?? ''} onclick={() => pis(z)} aria-label={zname[z] ? `${z}, ${t.farby[zname[z]!]}` : z}>{z}</button>{/each}
        {#if i === 2}<button type="button" class="siroky" onclick={pomoz} aria-label={s.pomoc}><IkonaHry meno="pomoc" velkost={24} /></button>{/if}
      </div>
    {/each}
    <button type="button" class="tl hlavne" disabled={pise.length < DLZKA} onclick={() => void potvrd()}>{t.skusit}</button>
  </div>
</div>

<style>
  .slovo {
    --sedi: linear-gradient(165deg, #3f9d5c, #22733f);
    --inde: linear-gradient(165deg, #ffc94f, #e79a14);
    --mimo: linear-gradient(165deg, #6c7785, #525c69);
    /* Kláves s písmenom, ktoré v slove nie je: ustúpi, ale písmeno sa stále dá prečítať. */
    --vyradene: #c6cdd5;
    --na-vyradenom: #46505c;
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: 12px;
    align-items: center;
    min-height: 0;
  }
  :global([data-rezim='noc']) .slovo {
    --mimo: linear-gradient(165deg, #4b5460, #38404a);
    --inde: linear-gradient(165deg, #e9ae35, #c98a1c);
    --vyradene: #2a3139;
    --na-vyradenom: #a4aeba;
  }
  .plocha {
    display: grid;
    flex: 1;
    place-items: center;
    width: 100%;
    min-height: 0;
    container-type: size;
  }
  .mriezka {
    --p: min(76px, (100cqw - 40px) / 5, (100cqh - 42px) / 6);
    display: grid;
    gap: 7px;
  }
  .rad {
    display: flex;
    gap: 7px;
  }
  .tehla {
    position: relative;
    display: grid;
    place-items: center;
    width: var(--p);
    height: var(--p);
    border-radius: 22%;
    background: var(--papier);
    box-shadow: inset 0 0 0 1.5px oklch(50% 0.03 250 / 0.2), var(--tien-1);
    color: var(--text);
    font-size: calc(var(--p) * 0.56);
    font-weight: 720;
    line-height: 1;
  }
  .teraz .tehla {
    box-shadow: inset 0 0 0 2px oklch(55% 0.06 250 / 0.42), var(--tien-1);
  }
  .teraz .plne {
    box-shadow: inset 0 0 0 2.5px var(--pero), var(--tien-2);
  }
  .sedi,
  .inde,
  .mimo {
    box-shadow: inset 0 1.5px 0 rgb(255 255 255 / 0.45), inset 0 -3px 0 rgb(0 0 0 / 0.16), var(--tien-1);
    color: #fff;
    text-shadow: 0 1px 2px rgb(0 0 0 / 0.35);
  }
  .sedi {
    background: var(--sedi);
  }
  .inde {
    background: var(--inde);
    color: #3a2400;
    text-shadow: 0 1px 0 rgb(255 255 255 / 0.35);
  }
  .mimo {
    background: var(--mimo);
  }
  /* Druhá značka popri farbe: písmeno, ktoré patrí inam, má bodku. */
  .bodka {
    position: absolute;
    top: 9%;
    right: 9%;
    width: 13%;
    aspect-ratio: 1;
    border-radius: 50%;
    background: #3a2400;
  }
  .napoveda {
    color: var(--text-3);
    font-style: normal;
    opacity: 0.8;
  }
  .klavesnica {
    display: grid;
    flex: none;
    gap: 7px;
    width: 100%;
    max-width: 580px;
  }
  .klavesnica > div {
    display: flex;
    justify-content: center;
    gap: clamp(3px, 1vw, 6px);
  }
  .klavesnica > div button {
    flex: 0 1 calc((100% - (var(--k) - 1) * 5px) / var(--k));
    min-width: 0;
    height: clamp(44px, 7.4vh, 56px);
    padding: 0;
    border: 0;
    border-radius: 10px;
    background: var(--lesk), var(--papier);
    box-shadow: var(--hrana), var(--tien-2);
    color: var(--text);
    font-size: clamp(1.0625rem, 5vw, 1.375rem);
    font-weight: 640;
    touch-action: manipulation;
    transition: transform var(--rychlo) var(--krivka);
  }
  .klavesnica > div button:active {
    transform: scale(0.94) translateY(1px);
  }
  .klavesnica > div .siroky {
    display: grid;
    flex: 1 1 0;
    place-items: center;
    max-width: 78px;
  }
  .klavesnica .siroky:disabled {
    color: var(--text-3);
  }
  .klavesnica > div .sedi {
    background: var(--sedi);
    color: #fff;
  }
  .klavesnica > div .inde {
    background: var(--inde);
    color: #3a2400;
  }
  .klavesnica > div .mimo {
    background: var(--vyradene);
    box-shadow: none;
    color: var(--na-vyradenom);
    text-shadow: none;
  }
  .tl {
    justify-self: center;
    width: min(100%, 320px);
    min-height: 50px;
  }
  @media (max-height: 460px) {
    .slovo {
      flex-direction: row;
    }
    /* Bez výšky celého riadka by sa mriežka zmenšila na nič. */
    .plocha {
      flex: 0 1 34%;
      align-self: stretch;
      width: auto;
    }
    .klavesnica {
      flex: 1 1 56%;
    }
  }
</style>
