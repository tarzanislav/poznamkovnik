<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Raz povie tomu, kto Poznámkovník používal už bez Prehľadu, že pribudol. Nič sa mu tým nepresunie ani neprepne. -->
<script lang="ts">
  import { chod } from '../lib/cesta.svelte'
  import { start } from '../lib/start.svelte'
  import { txt } from '../lib/vzhlad.svelte'

  function ukaz() {
    start.nastav(false)
    chod('prehlad')
  }
</script>

<aside class="harok">
  <h2>{txt().novyPrehlad.nadpis}</h2>
  <p>{txt().novyPrehlad.text}</p>
  <div>
    <button class="tl" onclick={ukaz}>{txt().novyPrehlad.ukazat}</button>
    <button class="tl tiche" onclick={() => start.nastav(false)}>{txt().spolocne.zavriet}</button>
  </div>
</aside>

<style>
  aside {
    display: grid;
    gap: var(--m-2);
    margin-bottom: 14px;
    padding: var(--m-4);
  }
  h2 {
    font-size: var(--p-3);
  }
  div {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }
</style>
