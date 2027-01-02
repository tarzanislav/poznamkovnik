<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Obrazovka aplikácie na kartičke: obrázok, názov a kde v aplikácii je. Ťuknutie ju otvorí. -->
<script lang="ts">
  import type { Karticka } from '@poznamkovnik/jadro'
  import { natxt } from '../nastenka/texty.svelte'
  import { kdeJeCast, nazovCasti, poznaCast } from './katalog'
  import ObrazokCasti from './ObrazokCasti.svelte'

  let { karticka, velka = false }: { karticka: Pick<Karticka, 'cast' | 'nazov'>; /** Na tabuli. */ velka?: boolean } = $props()
  const kam = $derived(karticka.cast ?? '')
</script>

<span class="cast" class:velka>
  <ObrazokCasti {kam} />
  <b>{nazovCasti(kam, karticka.nazov)}</b>
  <small>{poznaCast(kam) ? kdeJeCast(kam) : natxt().casti.novsia}</small>
</span>

<style>
  .cast {
    --o: 84px;
    display: grid;
    gap: 3px;
    justify-items: start;
    min-width: 0;
    overflow-wrap: anywhere;
  }
  .velka {
    --o: min(calc(var(--v, 30vmin) * 0.56), 46vmin);
    gap: 0.3em;
    justify-items: center;
    text-align: center;
  }
  b {
    font-weight: 680;
    line-height: 1.2;
  }
  small {
    color: var(--text-2);
  }
  small:empty {
    display: none;
  }
</style>
