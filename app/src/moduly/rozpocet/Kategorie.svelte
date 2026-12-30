<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Všetky kategórie a ich limity. -->
<script lang="ts">
  import type { KategoriaRozpoctu } from '@poznamkovnik/jadro'
  import { spat } from '../../lib/cesta.svelte'
  import { txt } from '../../lib/vzhlad.svelte'
  import Ikona from '../../prvky/Ikona.svelte'
  import Kresba from '../../prvky/Kresba.svelte'
  import Obrazovka from '../dni/Obrazovka.svelte'
  import { sumaSlovom } from '../dni/logika'
  import { ptxt } from '../pripomienky/texty.svelte'
  import { nazovKategorie, obrazKategorie, zoradKategorie } from './logika'
  import { btxt } from './texty.svelte'
  import type { ZdrojRozpoctu } from './zdroje.svelte'

  let { zdroj, otvor }: { zdroj: ZdrojRozpoctu; /** Bez kategórie otvorí novú. */ otvor: (k?: KategoriaRozpoctu) => void } = $props()
  const zoradene = $derived(zoradKategorie(zdroj.kategorie, ptxt(), txt().kod))
</script>

<Obrazovka nadpis={btxt().kategorie.menu} dozadu={() => spat('rozpocet')}>
  {#each ['vydavok', 'prijem'] as const as druh (druh)}
    <section class="harok">
      <h2>{druh === 'vydavok' ? btxt().kategorie.vydavky : btxt().kategorie.prijmy}</h2>
      <ul>
        {#each zoradene.filter((k) => k.druh === druh) as k (k.id)}
          <li><button class="kategoria" data-kategoria={k.id} onclick={() => otvor(k)}><Kresba meno={obrazKategorie(k)} velkost={32} /><span class="nazov">{nazovKategorie(k, ptxt())}</span>{#if druh === 'vydavok'}<span class="male">{k.limit === undefined ? btxt().kategorie.bezLimitu : btxt().kategorie.limitSuma(sumaSlovom(k.limit, zdroj.mena, txt().kod))}</span>{/if}</button></li>
        {/each}
      </ul>
    </section>
  {/each}
  <button class="tl hlavne" onclick={() => otvor()}><Ikona meno="plus" velkost={22} />{btxt().kategorie.nova}</button>
</Obrazovka>

<style>
  .kategoria {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 0 var(--m-3);
    width: 100%;
    min-height: var(--riadok-2);
    padding: var(--rv) var(--m-4);
    border: 0;
    background: none;
    text-align: left;
  }
  .nazov {
    flex: 1 1 8rem;
    min-width: 0;
    font-weight: 550;
    overflow-wrap: anywhere;
  }
  .male {
    color: var(--text-2);
  }
</style>
