<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Nápady: zápis jednou vetou, týždenné prezretie a zoznam podľa toho, ako je ktorý nápad na tom. -->
<script lang="ts">
  import { type Napad, type StavNapadu, STAVY_NAPADU } from '@poznamkovnik/jadro'
  import { untrack } from 'svelte'
  import StavOdosielania from '../../kostra/StavOdosielania.svelte'
  import { jadro, jeSpolocne, skus } from '../../lib/app.svelte'
  import { datum } from '../../lib/cas'
  import { chod, vymen } from '../../lib/cesta.svelte'
  import { sledujListu } from '../../lib/lista.svelte'
  import { postupne } from '../../lib/postupne.svelte'
  import { sleduj } from '../../lib/sleduj.svelte'
  import { txt } from '../../lib/vzhlad.svelte'
  import Ikona from '../../prvky/Ikona.svelte'
  import Menu from '../../prvky/Menu.svelte'
  import Prazdne from '../../prvky/Prazdne.svelte'
  import Segment from '../../prvky/Segment.svelte'
  import { sledujCas } from '../pripomienky/zdroje.svelte'
  import OknoNapadu from './OknoNapadu.svelte'
  import OknoSpomienky from './OknoSpomienky.svelte'
  import Prezretie from './Prezretie.svelte'
  import { ntxt } from './texty.svelte'
  import { casSlovom } from './ukony'
  import Zapis from './Zapis.svelte'
  import { sledujNapady, sledujPrezretie } from './zdroje.svelte'
  import ZnakCasti from '../../prvky/ZnakCasti.svelte'

  let { casti }: { casti: readonly string[] } = $props()

  const napady = sledujNapady()
  const cas = sledujCas()
  const lista = sledujListu()
  const ucet = sleduj(() => jadro().nastavenia.ucet)
  const prezretie = sledujPrezretie(napady, () => cas.teraz)
  const riadky = postupne(20)

  let stav = $state<StavNapadu>('novy')
  const vidno = $derived(napady.vsetky.filter((n) => n.stav === stav))
  const kolko = (s: StavNapadu): number => napady.vsetky.filter((n) => n.stav === s).length
  function zmenStav(s: StavNapadu) {
    stav = s
    riadky.odZaciatku()
  }

  let okno = $state<string>()
  let nastavuje = $state(false)
  const otvoreny = $derived(napady.vsetky.find((n) => n.id === okno))

  /** Nápad z iného zariadenia môže po ťuknutí na upozornenie ešte len prichádzať zo servera; toľko sa naň počká. */
  const NA_NAPAD = 15_000
  // Adresa #/napady/<id> z upozornenia, z poznámky alebo z Prehľadu otvorí rovno nápad nad zoznamom, v ktorom je.
  $effect(() => {
    const id = casti[0]
    if (!id || !napady.nacitane) return
    const n = napady.vsetky.find((x) => x.id === id)
    if (!n) {
      const casovac = setTimeout(() => vymen('napady'), NA_NAPAD)
      return () => clearTimeout(casovac)
    }
    untrack(() => {
      okno ??= id
      stav = n.stav
    })
    vymen('napady')
  })

  const popis = (n: Napad): string => (n.pripomenut !== undefined && n.pripomenut > cas.teraz && n.stav !== 'hotovy' ? casSlovom(n.pripomenut) : '')
</script>

<div class="napady">
  <div class="posun">
    <header>
      <ZnakCasti cast="napady" hlava /><h1>{txt().moduly.napady}</h1>
      <span class="len-telefon"><StavOdosielania /></span>
      <Menu
        popis={txt().spolocne.viac}
        polozky={[
          ...(lista.zapnuty('prehlad') && ucet.hodnota ? [{ text: ntxt().spomienka.prepinac, ikona: 'ziarovka' as const, akcia: () => (nastavuje = true) }] : []),
          { text: txt().poznamky.kos, ikona: 'obnovit' as const, akcia: () => chod('poznamky', 'kos') },
        ]}
      />
    </header>
    {#if !jeSpolocne()}
      <div class="siroke"><Zapis {napady} otvor={(id) => (okno = id)} pridany={() => zmenStav('novy')} naPocitaci /></div>
      <p class="harok lenTy"><Ikona meno="zamok" velkost={20} /><span>{ntxt().lenTy}</span></p>
    {/if}

    {#if napady.nacitane}
      {#if napady.vsetky.length === 0}
        <Prazdne obraz="napady" nadpis={ntxt().prazdne.nadpis} text={ntxt().prazdne.text} />
      {:else}
        {#if prezretie.cakaju.length > 0}<Prezretie cakaju={prezretie.cakaju} hranica={prezretie.hranica} />{/if}
        <div class="prepinac">
          <Segment popis={ntxt().okno.stav} hodnota={stav} zmena={zmenStav} moznosti={STAVY_NAPADU.map((id) => ({ id, text: [ntxt().stavy[id], kolko(id)].filter(Boolean).join(' ') }))} />
        </div>
        {#if vidno.length > 0}
          <section class="harok" aria-label={ntxt().stavy[stav]}>
            <ul>
              {#each vidno.slice(0, riadky.kolko) as n (n.id)}
                <li>
                  <button data-napad={n.id} onclick={() => (okno = n.id)}>
                    <span class="text">{n.text}</span>
                    <span class="male popis">{#if popis(n)}<span class="kedy"><Ikona meno="pripomienky" velkost={18} />{popis(n)}</span>{/if}{#if n.poznamka_id}<Ikona meno="poznamky" velkost={18} />{/if}<span>{datum(n.vytvorene, txt())}</span></span>
                  </button>
                </li>
              {/each}
            </ul>
            {#if vidno.length > riadky.kolko}<div class="este" use:riadky.koniec></div>{/if}
          </section>
        {:else}
          <p class="nic">{ntxt().prazdne[stav]}</p>
        {/if}
      {/if}
    {/if}
  </div>
  {#if !jeSpolocne()}<div class="uzke"><Zapis {napady} otvor={(id) => (okno = id)} pridany={() => zmenStav('novy')} /></div>{/if}
</div>

{#if otvoreny}{#key otvoreny.id}<OknoNapadu napad={otvoreny} zavri={() => (okno = undefined)} />{/key}{/if}
{#if nastavuje && ucet.hodnota}<OknoSpomienky zapnute={ucet.hodnota.pamatas_si} zmena={(ano) => void skus(() => jadro().nastavenia.upravUcet({ pamatas_si: ano }))} zavri={() => (nastavuje = false)} />{/if}

<style>
  .napady {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-width: 0;
    min-height: 0;
  }
  .posun {
    --kraj: 16px;
    flex: 1;
    min-height: 0;
    padding: calc(var(--hore) + 10px + var(--obraz, 0px)) calc(var(--kraj) + var(--vpravo)) max(var(--m-5), var(--pod-oznamom, 0px)) calc(var(--kraj) + var(--vlavo));
    overflow-y: auto;
  }
  header {
    display: flex;
    align-items: center;
    margin-right: -10px;
    padding-bottom: 8px;
  }
  h1 {
    flex: 1;
    min-width: 0;
  }
  .lenTy {
    display: flex;
    gap: 8px;
    align-items: flex-start;
    margin-bottom: var(--m-3);
    padding: 10px var(--m-4);
    color: var(--text-2);
    font-size: var(--p-2);
    line-height: 1.4;
  }
  .prepinac {
    margin-bottom: var(--m-3);
  }
  section {
    overflow: hidden;
  }
  li:not(:last-child) {
    border-bottom: 1px solid var(--linka);
  }
  li button {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 2px;
    width: 100%;
    min-height: var(--riadok-2);
    padding: calc(var(--rv) + 3px) var(--m-4);
    border: 0;
    background: none;
    text-align: left;
  }
  li button:focus-visible {
    outline-offset: -3px;
  }
  .text {
    display: -webkit-box;
    overflow: hidden;
    font-weight: 550;
    line-height: 1.35;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 3;
    line-clamp: 3;
    overflow-wrap: anywhere;
  }
  .popis,
  .kedy {
    display: flex;
    flex-wrap: wrap;
    gap: 2px 10px;
    align-items: center;
    color: var(--text-2);
  }
  .kedy {
    flex-wrap: nowrap;
    gap: 5px;
    color: var(--text);
  }
  .nic {
    padding: var(--m-4);
    border-radius: var(--r-harok);
    background: var(--papier);
    color: var(--text-2);
    box-shadow: var(--hrana), var(--tien-1);
  }
  .siroke {
    display: none;
  }
  .uzke {
    padding: 8px calc(12px + var(--vpravo)) 8px calc(12px + var(--vlavo));
    background: var(--stol-dole);
  }
  @media (hover: hover) {
    li button:hover {
      background: var(--papier-2);
    }
  }
  @media (min-width: 900px) {
    .len-telefon,
    .uzke {
      display: none;
    }
    .siroke {
      display: block;
      margin-bottom: var(--m-3);
    }
    .posun {
      padding: 18px 28px max(var(--m-6), var(--pod-oznamom, 0px)) 8px;
    }
    .posun > :global(*) {
      max-width: 720px;
    }
  }
</style>
