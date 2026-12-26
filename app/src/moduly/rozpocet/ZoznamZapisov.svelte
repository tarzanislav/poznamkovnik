<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Zápisy po dňoch od najnovšieho; dlhý zoznam sa kreslí po častiach. -->
<script lang="ts">
  import { type Datum, kategoriaTransakcie, type Transakcia } from '@poznamkovnik/jadro'
  import { denSlovne } from '../../lib/cas'
  import { postupne } from '../../lib/postupne.svelte'
  import { txt } from '../../lib/vzhlad.svelte'
  import { sledujClenov } from '../pripomienky/zdroje.svelte'
  import { dniDo, poDnoch } from './logika'
  import RiadokZapisu from './RiadokZapisu.svelte'
  import { btxt } from './texty.svelte'
  import type { ZdrojRozpoctu } from './zdroje.svelte'

  let { zdroj, zapisy, dnes, bezKategorie = false, otvor }: { zdroj: ZdrojRozpoctu; zapisy: readonly Transakcia[]; dnes: Datum; bezKategorie?: boolean; otvor: (t: Transakcia) => void } = $props()

  const clenovia = sledujClenov()
  const vidno = postupne(24)
  const podlaId = $derived(new Map(zdroj.kategorie.map((k) => [k.id, k])))
  const dni = $derived(poDnoch(zapisy, vidno.kolko))
  function den(d: Datum): string {
    const o = dniDo(d, dnes)
    return o === 0 ? btxt().zapisy.dnes : o === -1 ? btxt().zapisy.vcera : denSlovne(d, txt())
  }
</script>

{#each dni as d (d.datum)}
  <h3>{den(d.datum)}</h3>
  <ul>
    {#each d.zapisy as t (t.id)}<li><RiadokZapisu zapis={t} kategoria={kategoriaTransakcie(t, podlaId)} mena={zdroj.mena} clenovia={zdroj.jeSpolocny ? clenovia.hodnota : []} {bezKategorie} otvor={() => otvor(t)} /></li>{/each}
  </ul>
{/each}
{#if vidno.kolko < zapisy.length}<div class="este" use:vidno.koniec></div>{/if}

<style>
  h3 {
    padding: 10px var(--m-4) 2px;
    color: var(--text-2);
    font-size: var(--p-2);
  }
  li:not(:last-child) {
    border-bottom: 1px solid var(--linka);
  }
</style>
