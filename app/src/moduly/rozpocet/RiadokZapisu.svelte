<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Jeden zápis: na čo, kategória a kto platí, vpravo suma. Ťuknutím sa dá upraviť. -->
<script lang="ts">
  import type { Clen, KategoriaRozpoctu, Mena, Transakcia } from '@poznamkovnik/jadro'
  import { najdiClena } from '../../lib/app.svelte'
  import { txt } from '../../lib/vzhlad.svelte'
  import Kresba from '../../prvky/Kresba.svelte'
  import { ptxt } from '../pripomienky/texty.svelte'
  import { nazovKategorie, obrazKategorie, sumaZapisu } from './logika'
  import { btxt } from './texty.svelte'

  let { zapis, kategoria, mena, clenovia, bezKategorie = false, otvor }: { zapis: Transakcia; kategoria: KategoriaRozpoctu; mena: Mena; clenovia: readonly Clen[]; bezKategorie?: boolean; otvor: () => void } = $props()

  const nazov = $derived(nazovKategorie(kategoria, ptxt()))
  const platil = $derived(najdiClena(clenovia, zapis.platil))
  const podtym = $derived([
    ...(zapis.poznamka && !bezKategorie ? [nazov] : []),
    ...(zapis.druh === 'vratka' ? [btxt().zapisy.vratka] : []),
    ...(platil ? [btxt().zapisy.platil(platil.meno)] : []),
    ...(zapis.mena !== undefined && zapis.mena !== mena ? [btxt().zapisy.nepocita] : []),
  ])
</script>

<button class="zapis" data-zapis={zapis.id} onclick={otvor}>
  <Kresba meno={obrazKategorie(kategoria)} velkost={32} />
  <span class="co"><span class="nazov">{zapis.poznamka ?? nazov}</span>{#if podtym.length > 0}<span class="male">{podtym.join(' · ')}</span>{/if}</span>
  <span class="suma cisla">{sumaZapisu(zapis, mena, txt().kod)}</span>
</button>

<style>
  .zapis {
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
  .co {
    display: grid;
    flex: 1 1 8rem;
    min-width: 0;
    line-height: 1.25;
    overflow-wrap: anywhere;
  }
  .nazov {
    font-weight: 550;
  }
  .male {
    color: var(--text-2);
  }
  .suma {
    margin-left: auto;
    font-weight: 590;
  }
  @media (hover: hover) {
    .zapis:hover {
      background: var(--papier-2);
    }
  }
</style>
