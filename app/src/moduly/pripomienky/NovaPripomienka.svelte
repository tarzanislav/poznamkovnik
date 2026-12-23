<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Nová pripomienka z poznámky, zoznamu alebo rýchleho zápisu. Okno je celé vyplnené, aby človek videl, čo sa uloží. -->
<script lang="ts">
  import type { Pripomienka } from '@poznamkovnik/jadro'
  import { vzhlad } from '../../lib/vzhlad.svelte'
  import { zostavNavrh } from './logika'
  import OknoPripomienky from './OknoPripomienky.svelte'
  import { rozpoznaj } from './rozpoznaj'
  import { sledujClenov } from './zdroje.svelte'

  let { text, ciel, zavri, ulozena }: { text: string; ciel?: Pripomienka['ciel']; zavri: () => void; ulozena?: () => void } = $props()

  const clenovia = sledujClenov()
  /* svelte-ignore state_referenced_locally */
  const n = zostavNavrh(text, rozpoznaj(text, vzhlad.teraz.jazyk, new Date()), {}, vzhlad.teraz.jazyk, Date.now())
</script>

<OknoPripomienky predloha={{ nazov: n.nazov, datum: n.datum, cas: n.cas, opakovanie: n.opakovanie, ciel }} clenovia={clenovia.hodnota} {zavri} {ulozena} />
