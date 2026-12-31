<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Nástenka na lístku: jej odkazy, kódy a oznamy ako dlaždice. Čo niekto pošle z telefónu, je tu o chvíľu (0025). -->
<script lang="ts">
  import { natxt } from '../moduly/nastenka/texty.svelte'
  import Dlazdice from './Dlazdice.svelte'
  import Obrazok from './Obrazok.svelte'
  import Pridat from './Pridat.svelte'
  import { povedz, stav } from './stav.svelte'
</script>

<div class="posun">
  {#if stav.dlazdice.length === 0}<p>{natxt().prazdnyNadpis}</p>{/if}
  <Dlazdice />
  <Obrazok />
</div>
<Pridat popis={natxt().pole} pridaj={(text) => povedz({ co: 'pridajOdkaz', text })} />

<style>
  .posun {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-height: 0;
    padding-top: 2px;
    overflow-y: auto;
  }
  p {
    margin: 0;
    padding: 2px 14px;
    color: var(--text-2);
  }
</style>
