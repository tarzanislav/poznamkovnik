<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Omaľovánky: výber mandaly a vyfarbovanie. Každá mandala si svoje farby pamätá zvlášť. -->
<script lang="ts">
  import { untrack } from 'svelte'
  import { otvorVrstvu, spat } from '../../../lib/cesta.svelte'
  import { oznam, zavriToast } from '../../../lib/toasty.svelte'
  import { txt } from '../../../lib/vzhlad.svelte'
  import { konfety, vybuch } from '../iskry'
  import IkonaHry from '../IkonaHry.svelte'
  import Nastroj from '../Nastroj.svelte'
  import { animuj } from '../pohyb'
  import { htxt } from '../texty.svelte'
  import { DUHA, farba as odtien, papier as farbaPapiera } from '../tvorive/farby'
  import Paleta from '../tvorive/Paleta.svelte'
  import Ram from '../tvorive/Ram.svelte'
  import { nacitaj, ukladac, ulozObrazok } from '../tvorive/ulozenie'
  import { pripravZvuky, zahraj, zahrajSilno } from '../zvuky.svelte'
  import { obrazOmalovanky } from './obraz'
  import Obraz from './Obraz.svelte'
  import { hotova, ID_MANDAL, type IdMandaly, mandala, type Nastavenie, prazdne, rozbal, vyfarbi, type Vyplne, zacata, ZACIATOK } from './vzory'

  const t = $derived(htxt().tvorive)
  let n = $state.raw<Nastavenie>(ZACIATOK)
  let vyplne = $state.raw<Partial<Record<IdMandaly, Vyplne>>>({})
  let otvorena = $state.raw<IdMandaly>()
  let nacitane = $state(false)
  let pytaSa = $state(false)
  /** Kroky na vrátenie a zopakovanie v otvorenej mandale. */
  let minule = $state.raw<readonly Vyplne[]>([])
  let vratene = $state.raw<readonly Vyplne[]>([])

  const uklad = ukladac('omalovanky')
  const uloz = () => uklad.zmena(() => ({ n, v: vyplne, o: otvorena ?? null }))
  void nacitaj('omalovanky').then((x) => {
    const r = rozbal(x)
    n = r.nastavenie
    vyplne = r.vyplne
    otvorena = r.otvorena
    nacitane = true
  })
  $effect(() => () => (uklad.hned(), zavriToast(pochvala)))

  // Späť v telefóne zavrie mandalu, nie celú obrazovku.
  const jeOtvorena = $derived(otvorena !== undefined)
  $effect(() => (jeOtvorena ? untrack(() => otvorVrstvu(zavri)) : undefined))

  const m = $derived(otvorena && mandala(otvorena))
  const v = $derived(m ? (vyplne[m.id] ?? prazdne(m)) : [])

  function otvor(id: IdMandaly) {
    pripravZvuky()
    zahraj('otoc')
    otvorena = id
    minule = vratene = []
    uloz()
  }
  /** Pochvala s tlačidlom Uložiť patrí len k tejto mandale. */
  let pochvala = 0
  function zavri() {
    zavriToast(pochvala)
    otvorena = undefined
    pytaSa = false
    uloz()
  }
  const nastav = (z: Partial<Nastavenie>) => {
    n = { ...n, ...z }
    uloz()
  }
  const klepni = (z: Partial<Nastavenie>) => {
    zahraj('vyber')
    nastav(z)
  }

  let obraz = $state<HTMLElement>()
  const daj = (nove: Vyplne) => {
    vyplne = { ...vyplne, [m!.id]: nove }
    uloz()
  }
  function vyfarbiPlosku(i: number, x: number, y: number) {
    pripravZvuky()
    const nove = vyfarbi(m!, v, i, n.farba, n.vsetky)
    if (nove === v) return
    const bola = hotova(v)
    minule = [...minule.slice(-199), v]
    vratene = []
    daj(nove)
    if (hotova(nove) && !bola) {
      zahrajSilno('vyhra', [30, 60, 30])
      konfety()
      void animuj(obraz, [{ transform: 'none' }, { transform: 'scale(0.94) rotate(-5deg)', offset: 0.35 }, { transform: 'scale(1.02) rotate(2deg)', offset: 0.75 }, { transform: 'none' }], { duration: 1100 })
      pochvala = oznam(t.hotova, { ms: 7000, akcia: { text: txt().spolocne.ulozit, spusti: stiahni } })
    } else {
      zahraj('bod', m!.plosky[i]!.kruh)
      vybuch(x, y, { pocet: 7, sila: 80, velkost: 2.4, farby: n.farba === DUHA ? [1, 4, 6, 8, 10].map((f) => odtien(f, n.noc)) : [odtien(n.farba, n.noc)] })
    }
  }
  function krok(odkial: readonly Vyplne[], dozadu: boolean) {
    const kam = odkial.at(-1)
    if (!kam) return
    if (dozadu) [minule, vratene] = [odkial.slice(0, -1), [...vratene, v]]
    else [vratene, minule] = [odkial.slice(0, -1), [...minule, v]]
    zahraj('spat')
    daj(kam)
  }
  function odznova() {
    pytaSa = false
    minule = [...minule, v]
    vratene = []
    zahraj('spat')
    daj(prazdne(m!))
  }
  const stiahni = () => void (m && ulozObrazok('mandala', () => obrazOmalovanky(m, v, n.noc)))
</script>

<svelte:document onvisibilitychange={() => document.visibilityState === 'hidden' && uklad.hned()} />

{#snippet vyber()}
  <ul class="vyber">
    {#each ID_MANDAL as id (id)}
      {@const x = mandala(id)}
      <li>
        <button type="button" class="harok" onclick={() => otvor(id)}>
          <span class="nahlad" style:background={farbaPapiera(n.noc)}><Obraz m={x} vyplne={vyplne[id] ?? prazdne(x)} noc={n.noc} /></span>
          <span class="meno">{t.mandaly[id]}{#if vyplne[id] && hotova(vyplne[id])}<span class="male stav">{t.vyfarbena}</span>{:else if zacata(vyplne[id])}<span class="male stav">{t.rozrobena}</span>{/if}</span>
        </button>
      </li>
    {/each}
  </ul>
{/snippet}

{#if nacitane}
  <Ram
    id="omalovanky"
    nazov={m ? t.mandaly[m.id] : htxt().hry['omalovanky']!.nazov}
    spat={m ? zavri : () => spat('hry')}
    nova={pytaSa ? { otazka: t.odznovaOtazka, text: t.odznovaText, ano: odznova, nie: () => (pytaSa = false) } : undefined}
    children={m ? undefined : vyber}
  >
    {#snippet papier()}
      {#if m}{#key m.id}<div class="list" style:background={farbaPapiera(n.noc)}><div bind:this={obraz}><Obraz {m} vyplne={v} noc={n.noc} vyber={vyfarbiPlosku} /></div></div>{/key}{/if}
    {/snippet}
    {#snippet ovladanie()}
      <Paleta sada={n.sada} farba={n.farba} noc={n.noc} zmena={nastav}>
        {#snippet nastavenia()}
          <button type="button" class="volba siroka" aria-pressed={n.vsetky} onclick={() => klepni({ vsetky: !n.vsetky })}><span><IkonaHry meno="kruh" /><span>{t.celyKruh}</span></span></button>
          <button type="button" class="volba papierova" aria-pressed={n.noc} onclick={() => klepni({ noc: !n.noc })}><span><IkonaHry meno="mesiac" velkost={22} /><span>{t.tmavy}</span></span></button>
        {/snippet}
      </Paleta>
      <div class="nastroje">
        <Nastroj ikona="spat" text={htxt().stol.vratit} vypnute={minule.length === 0} klik={() => krok(minule, true)} />
        <Nastroj ikona="dopredu" text={t.znova} vypnute={vratene.length === 0} klik={() => krok(vratene, false)} />
        <Nastroj ikona="novy" text={t.odznova} vypnute={!zacata(v)} klik={() => (pytaSa = true)} />
        <Nastroj ikona="stiahnut" text={txt().spolocne.ulozit} vypnute={!zacata(v)} klik={stiahni} />
      </div>
    {/snippet}
  </Ram>
{/if}

<style>
  .vyber {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(100%, 8.6rem), 1fr));
    gap: 10px;
    max-width: 1000px;
    margin-inline: auto;
    padding: 2px 2px 12px;
  }
  .vyber button {
    display: flex;
    flex-direction: column;
    width: 100%;
    height: 100%;
    padding: 0;
    overflow: hidden;
    border: 0;
    border-radius: 20px;
    box-shadow: var(--hrana), var(--tien-2);
    color: var(--text);
    text-align: center;
  }
  .vyber button:active {
    transform: scale(0.98);
  }
  .nahlad {
    display: block;
    width: 100%;
    aspect-ratio: 1;
    padding: 6px;
  }
  .meno {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    justify-content: center;
    column-gap: 8px;
    padding: 9px 8px 11px;
    font-weight: 640;
    line-height: 1.2;
  }
  .stav {
    color: var(--text-2);
    font-weight: 500;
  }
  .list,
  .list > div {
    position: absolute;
    inset: 0;
  }
  .siroka,
  .papierova {
    margin-inline: 4px;
    box-shadow: inset 0 0 0 1px var(--linka);
  }
  .siroka {
    grid-column: span 4;
  }
  .papierova {
    grid-column: span 3;
  }
  .volba > span {
    display: flex;
    gap: 6px;
    align-items: center;
    padding: 0 4px;
    font-size: min(0.8125rem, 3.7vw);
    font-weight: 590;
    line-height: 1.1;
    text-align: left;
  }
  .nastroje {
    display: flex;
    gap: 8px;
    justify-content: center;
  }
  @media (min-width: 900px) {
    .volba > span {
      font-size: 0.875rem;
    }
    .vyber {
      grid-template-columns: repeat(auto-fill, minmax(11rem, 1fr));
      gap: 14px;
    }
  }
</style>
