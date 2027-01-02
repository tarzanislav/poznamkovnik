<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Prehľad: čo je dnes dôležité, z miestnych dát ostatných častí. Poradie a výber panelov platia pre toto zariadenie. -->
<script lang="ts">
  import StavOdosielania from '../../kostra/StavOdosielania.svelte'
  import { sledujListu } from '../../lib/lista.svelte'
  import { txt } from '../../lib/vzhlad.svelte'
  import Ikona from '../../prvky/Ikona.svelte'
  import Lenivo from '../../prvky/Lenivo.svelte'
  import { nacitajUpravu } from './nacitaj'
  import Panely from './Panely.svelte'
  import { sledujRozlozenie } from './rozlozenie.svelte'
  import ZnakCasti from '../../prvky/ZnakCasti.svelte'

  let { casti: _casti }: { casti: readonly string[] } = $props()

  const lista = sledujListu()
  const rozlozenie = sledujRozlozenie()
  const zapnute = $derived(rozlozenie.mozne.filter(rozlozenie.zapnuty))
  let upravuje = $state(false)
</script>

<div class="posun">
  <header>
    <ZnakCasti cast="prehlad" hlava /><h1>{txt().moduly.prehlad}</h1>
    <span class="len-telefon"><StavOdosielania /></span>
  </header>
  {#if rozlozenie.nacitane}
    <!-- Iný výber panelov sleduje iné veci, preto sa začne odznova; iné poradie len presunie, čo tu už je. -->
    {#key zapnute.map((p) => p.id).toSorted().join() + lista.zapnuty('pripomienky') + lista.zapnuty('dni')}
      <Panely panely={zapnute}>
        <button class="tl uprava netlacit" onclick={() => (upravuje = true)}><Ikona meno="nastavenia" velkost={22} />{txt().nastavenia.lista.prehlad}</button>
      </Panely>
    {/key}
  {/if}
</div>

{#if upravuje}<Lenivo nacitaj={nacitajUpravu} vlastnosti={{ zavri: () => (upravuje = false) }} />{/if}

<style>
  .posun {
    --kraj: 16px;
    flex: 1;
    min-height: 0;
    padding: calc(var(--hore) + 10px + var(--obraz, 0px)) calc(var(--kraj) + var(--vpravo)) max(104px, var(--pod-oznamom, 0px)) calc(var(--kraj) + var(--vlavo));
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
  .uprava {
    display: flex;
    margin: var(--m-4) auto 0;
  }
  @media (min-width: 900px) {
    .len-telefon {
      display: none;
    }
    .posun {
      padding: 18px 28px max(var(--m-6), var(--pod-oznamom, 0px)) 8px;
    }
    .posun > :global(*) {
      max-width: 1280px;
    }
    .uprava {
      margin-left: 0;
    }
  }
</style>
