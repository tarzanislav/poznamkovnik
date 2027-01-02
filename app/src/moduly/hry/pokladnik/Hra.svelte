<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Cvičná predajňa v Oddychu: pamätá si v nastaveniach tohto zariadenia, rodine sa nič neposiela. -->
<script lang="ts">
  import { jadro } from '../../../lib/app.svelte'
  import { spat } from '../../../lib/cesta.svelte'
  import { txt } from '../../../lib/vzhlad.svelte'
  import { platforma } from '../../../platforma'
  import type { Okolie } from './pamat'
  import Predajna from './Predajna.svelte'
  import { pripravPredajnu } from './texty.svelte'

  const kluc = (k: string): string => `m17.predajna.${k}`
  const okolie: Okolie = {
    verzia: __VERZIA__,
    pamat: {
      trvala: true,
      nacitaj: (k) => jadro().nastavenia.nacitajZariadenie<unknown>(kluc(k), undefined),
      uloz: (k, hodnota) => jadro().nastavenia.nastavZariadenie(kluc(k), hodnota),
      zmaz: (k) => jadro().nastavenia.nastavZariadenie(kluc(k), null),
    },
    ulozSubor: async (obsah, nazov) => (await platforma.ulozSubor(nazov, obsah)) === 'hotovo',
    vytlac: () => void platforma.vytlac(),
    nechajSvietit: () => platforma.nechajSvietit(),
    spat: () => spat('hry'),
  }
</script>

{#await pripravPredajnu() then}
  <Predajna {okolie} />
{:catch}
  <p role="alert">{txt().spolocne.nepodariloSa}</p>
{/await}
