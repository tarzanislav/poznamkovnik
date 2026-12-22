<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Tichá karta nad poznámkami: ponúkne odložiť záchranný kód. „Neskôr“ ju skryje, ďalej je v časti Rodina. -->
<script lang="ts">
  import { jadro, skus } from '../../lib/app.svelte'
  import { chod } from '../../lib/cesta.svelte'
  import { sleduj } from '../../lib/sleduj.svelte'
  import { txt } from '../../lib/vzhlad.svelte'
  import Ikona from '../../prvky/Ikona.svelte'

  const KLUC = 'm0.kod-pripomenuty'
  const odlozeny = sleduj(() => jadro().ucet.kodJeOdlozeny)
  const videne = sleduj(() => jadro().nastavenia.zariadenie(KLUC, false))
  const ukaz = $derived(odlozeny.nacitane && videne.nacitane && !odlozeny.hodnota && !videne.hodnota)
</script>

{#if ukaz}
  <aside>
    <span class="ikona"><Ikona meno="kluc" velkost={22} /></span>
    <p>{txt().rodina.pripomienka}</p>
    <div>
      <button class="tl tiche" onclick={() => chod('rodina', 'kod')}>{txt().rodina.kodUkazat}</button>
      <button class="tl tiche neskor" onclick={() => skus(() => jadro().nastavenia.nastavZariadenie(KLUC, true))}>{txt().spolocne.neskor}</button>
    </div>
  </aside>
{/if}

<style>
  aside {
    display: grid;
    grid-template-columns: var(--okraj) minmax(0, 1fr);
    align-items: center;
    margin-bottom: 14px;
    padding: 12px 12px 2px 0;
    border-radius: 12px;
    background: var(--pozor-jemne);
  }
  .ikona {
    display: grid;
    place-items: center;
    justify-self: center;
    width: 38px;
    height: 38px;
    border-radius: 50%;
    background: var(--zvyraznovac);
    color: var(--na-zvyraznovaci);
  }
  p {
    font-size: var(--p-2);
    line-height: 1.4;
  }
  div {
    display: flex;
    grid-column: 2;
    gap: 4px;
    margin-left: -12px;
  }
  .tl {
    padding: 0 12px;
    font-size: var(--p-2);
  }
  .neskor {
    color: var(--text-2);
  }
</style>
