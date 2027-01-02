<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Odkazy, súbory a fotky poznámky na lístku. Stĺpce sa rátajú zo šírky, na úzkom lístku je to zoznam (0024). -->
<script lang="ts">
  import { textyDlazdic } from '../lib/dlazdice'
  import { vzhlad } from '../lib/vzhlad.svelte'
  import Dlazdica from '../prvky/Dlazdica.svelte'
  import Ikona from '../prvky/Ikona.svelte'
  import type { DlazdicaNaListku } from './spravy'
  import { povedz, stav } from './stav.svelte'
  import UpravaDlazdice from './UpravaDlazdice.svelte'

  let { odober }: { /** Pri dlaždiciach, ktoré si človek na lístok vybral sám. */ odober?: { readonly popis: (nazov: string) => string; readonly urob: (id: string) => void } } = $props()

  const t = $derived(textyDlazdic(vzhlad.teraz.jazyk))
  let upravuje = $state<string>()
  const upravovana = $derived(stav.dlazdice.find((d) => d.id === upravuje))
  const otvor = (d: DlazdicaNaListku) => povedz(d.druh === 'fotka' ? { co: 'otvor' } : d.druh === 'karticka' ? { co: 'otvor', karticka: d.id } : { co: 'otvorDlazdicu', id: d.id })
</script>

{#if stav.dlazdice.length > 0}
  <div class="miesto">
    <ul class="dlazdice" aria-label={t.odkazyASubory}>
      {#each stav.dlazdice as d (d.id)}
        <Dlazdica nazov={d.nazov} popis={d.popis} symbol={d.symbol} farba={d.farba} obrazok={d.obrazok} cely={d.druh === 'cast'} klik={() => otvor(d)}>
          {#snippet navyse()}{#if d.druh === 'odkaz' || d.druh === 'subor'}<button class="tl-ikona uprav" aria-label={t.upravit(d.nazov)} title={t.upravit(d.nazov)} onclick={() => (upravuje = d.id)}><Ikona meno="pero" velkost={15} /></button>{:else if odober && d.druh === 'cast'}<button class="tl-ikona uprav" aria-label={odober.popis(d.nazov)} title={odober.popis(d.nazov)} onclick={() => odober!.urob(d.id)}><Ikona meno="zavriet" velkost={15} /></button>{/if}{/snippet}
        </Dlazdica>
      {/each}
    </ul>
  </div>
{/if}
{#if upravovana}<UpravaDlazdice dlazdica={upravovana} zavri={() => (upravuje = undefined)} />{/if}

<style>
  .miesto {
    container: dlazdice / inline-size;
    flex: none;
    padding: 2px 8px 6px;
  }
  .dlazdice {
    --velkost-znaku: 50px;
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(82px, 1fr));
    gap: 2px;
    margin: 0;
    padding: 0;
    font-size: 0.92em;
    list-style: none;
  }
  .uprav {
    position: absolute;
    top: 1px;
    right: 1px;
    width: 26px;
    min-width: 0;
    height: 26px;
    min-height: 0;
    background: var(--papier);
    color: var(--text-2);
    opacity: 0;
  }
  .dlazdice > :global(li:hover > .uprav),
  .uprav:focus-visible {
    opacity: 1;
  }
  /* Vedľa seba by sa nezmestili ani dve; symbol je potom pred názvom. */
  @container dlazdice (max-width: 176px) {
    .dlazdice {
      --velkost-znaku: 28px;
      grid-template-columns: minmax(0, 1fr);
    }
    .dlazdice :global(li > button:first-child) {
      grid-template-columns: auto minmax(0, 1fr);
      align-items: center;
      gap: 8px;
      padding: 3px 28px 3px 4px;
      text-align: left;
    }
  }
</style>
