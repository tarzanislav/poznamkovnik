<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Pre učiteľov: prázdniny, čo teraz treba, porady, termíny skúšok a odkazy. Celý rok a odkazy majú vlastnú obrazovku.
     Žiakov sa aplikácia na nič nepýta a miesto na ich údaje tu zámerne nie je (0016). -->
<script lang="ts">
  import StavOdosielania from '../../kostra/StavOdosielania.svelte'
  import { jadro } from '../../lib/app.svelte'
  import { denSuboru } from '../../lib/cas'
  import { chod, spat } from '../../lib/cesta.svelte'
  import { sledujListu } from '../../lib/lista.svelte'
  import { sleduj } from '../../lib/sleduj.svelte'
  import { txt } from '../../lib/vzhlad.svelte'
  import Ikona from '../../prvky/Ikona.svelte'
  import { kedyPripomienky, skupina } from '../pripomienky/logika'
  import { sledujCas, sledujClenov, sledujUlohy } from '../pripomienky/zdroje.svelte'
  import Kde from './Kde.svelte'
  import Navrhy from './Navrhy.svelte'
  import Odkazy from './Odkazy.svelte'
  import Prazdniny from './Prazdniny.svelte'
  import Rok from './Rok.svelte'
  import { platiRok, ROK } from './skola'
  import { overeneDna } from './slovom'
  import Terminy from './Terminy.svelte'
  import { utxt } from './texty.svelte'
  import { druhUdalosti, navrhyUloh, ODKAZY } from './udaje'
  import Udalosti from './Udalosti.svelte'
  import { KLUC_SKRYTE } from './ukony'
  import { sledujOblast } from './zdroje.svelte'
  import ZnakCasti from '../../prvky/ZnakCasti.svelte'

  let { casti }: { casti: readonly string[] } = $props()

  const cas = sledujCas()
  const zdroj = sledujOblast()
  const ulohy = sledujUlohy()
  const clenovia = sledujClenov()
  const lista = sledujListu()
  const skryte = sleduj(() => jadro().nastavenia.zariadenie<readonly string[]>(KLUC_SKRYTE, []))

  /** Mení sa až o polnoci. */
  const dnes = $derived(denSuboru(new Date(cas.teraz)))
  const plati = $derived(platiRok(dnes))
  const sPripomienkami = $derived(lista.zapnuty('pripomienky'))
  const navrhy = $derived(sPripomienkami && ulohy.nacitane && zdroj.nacitane && skryte.nacitane ? navrhyUloh(dnes, zdroj.krajina, ulohy.pripomienky, skryte.hodnota ?? []) : [])
  /** Zmeškané patria do Pripomienok, tu je len to, čo ešte príde. */
  const udalosti = $derived(
    ulohy.pripomienky
      .filter((p) => (p.stav === 'aktivna' || p.stav === 'odlozena') && druhUdalosti(p.nazov) !== undefined && skupina(p, cas.teraz) !== 'zmeskane')
      .map((p) => ({ p, kedy: kedyPripomienky(p) }))
      .sort((a, b) => (a.kedy.datum + (a.kedy.cas ?? '') < b.kedy.datum + (b.kedy.cas ?? '') ? -1 : 1))
      .map(({ p }) => p),
  )
</script>

{#if casti[0] === 'rok' && plati}
  <!-- Sem príde z Prehľadu aj rodič, ktorý časť pre učiteľov zapnutú nemá. -->
  <Rok {zdroj} {dnes} dozadu={() => spat(lista.zapnuty('ucitel') ? 'ucitel' : 'prehlad')} />
{:else if casti[0] === 'odkazy'}
  <Odkazy krajina={zdroj.krajina} />
{:else}
  <div class="posun">
    <header>
      <ZnakCasti cast="ucitel" hlava /><h1>{txt().moduly.ucitel}</h1>
      <span class="len-telefon"><StavOdosielania /></span>
    </header>
    <div class="sirka">
      <div class="stlpce">
        <div>
          {#if plati}
            <Prazdniny {zdroj} {dnes} />
            {#if navrhy.length > 0}<Navrhy {navrhy} {dnes} skryte={skryte.hodnota ?? []} />{/if}
          {:else}
            <section class="harok skoncil">
              <h2>{utxt().platnost.skoncil(ROK.nazov)}</h2>
              <p>{utxt().platnost.skoncilText}</p>
            </section>
          {/if}
          {#if sPripomienkami}<Udalosti {udalosti} clenovia={clenovia.hodnota} teraz={cas.teraz} />{/if}
        </div>
        <div>
          {#if plati && zdroj.nacitane}<Terminy {dnes} krajina={zdroj.krajina} pripomienky={ulohy.pripomienky} daSaPripomenut={sPripomienkami && ulohy.nacitane} />{/if}
          <button class="harok odkazy" onclick={() => chod('ucitel', 'odkazy')}>
            <Ikona meno="zosit" /><span><b>{utxt().odkazy.nadpis}</b><span class="male">{utxt().odkazy.popis(ODKAZY.odkazy.length)}</span></span><Ikona meno="dalej" velkost={20} />
          </button>
          {#if plati}
            <p class="harok male platnost">{utxt().platnost.plati(ROK.nazov)} {utxt().platnost.prazdniny(overeneDna(ROK.overene, txt()))} <a href={ROK.zdroj[zdroj.krajina]} target="_blank" rel="noopener noreferrer">{utxt().terminy.zdroj} <Kde url={ROK.zdroj[zdroj.krajina]} /></a></p>
          {/if}
        </div>
      </div>
    </div>
  </div>
{/if}

<style>
  .posun {
    --kraj: 16px;
    flex: 1;
    min-width: 0;
    min-height: 0;
    padding: calc(var(--hore) + 10px + var(--obraz, 0px)) calc(var(--kraj) + var(--vpravo)) max(var(--m-5), var(--pod-oznamom, 0px)) calc(var(--kraj) + var(--vlavo));
    overflow-y: auto;
  }
  header {
    display: flex;
    align-items: center;
    min-height: var(--dotyk);
    margin-right: -10px;
    padding-bottom: 8px;
  }
  h1 {
    flex: 1;
    min-width: 0;
  }
  .sirka {
    container-type: inline-size;
  }
  .stlpce,
  .stlpce > div {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--m-3);
    align-content: start;
    min-width: 0;
  }
  .stlpce :global(section) {
    overflow: hidden;
  }
  .stlpce :global(section > h2) {
    padding: 12px var(--m-4) 4px;
    font-size: var(--p-3);
  }
  /* Karta obrys fokusu odreže, preto je vnútri. */
  .stlpce :global(:is(button, a):focus-visible) {
    outline-offset: -3px;
  }
  .odkazy {
    display: flex;
    gap: 12px;
    align-items: center;
    width: 100%;
    min-height: var(--riadok-2);
    padding: var(--rv) var(--m-4);
    border: 0;
    text-align: left;
  }
  .odkazy > :global(svg) {
    flex: none;
    color: var(--pero);
  }
  .odkazy > span {
    display: grid;
    flex: 1;
    min-width: 0;
  }
  .male {
    color: var(--text-2);
  }
  .platnost {
    padding: 10px var(--m-4);
  }
  .skoncil p {
    padding: 0 var(--m-4) var(--m-4);
    color: var(--text-2);
  }
  @media (hover: hover) {
    /* Tónovaný papier má farbu plochy pod ním, karta by akoby zmizla. */
    .odkazy:hover {
      box-shadow: inset 0 0 0 2px var(--pero);
    }
  }
  @media (min-width: 900px) {
    .len-telefon {
      display: none;
    }
    .posun {
      padding: 18px 28px max(var(--m-6), var(--pod-oznamom, 0px)) 8px;
    }
    .posun > :global(*) {
      max-width: 1080px;
    }
  }
  /* Šírka v písme: pri dvojnásobnom ostane aj na počítači jeden stĺpec. */
  @container (min-width: 46rem) {
    .stlpce {
      grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
      gap: var(--m-4);
      align-items: start;
    }
  }
</style>
