<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Obrazovky aplikácie na lístku: hra, rada, kategória receptov či celá časť. Ťuknutie ju otvorí v hlavnom okne (0033). -->
<script lang="ts">
  import { wtxt } from '../moduly/windows/texty.svelte'
  import Ikona from '../prvky/Ikona.svelte'
  import Dlazdice from './Dlazdice.svelte'
  import Obrazok from './Obrazok.svelte'
  import { povedz } from './stav.svelte'
</script>

<div class="posun">
  <Dlazdice odober={{ popis: wtxt().listok.odobrat, urob: (id) => povedz({ co: 'zmazDlazdice', ids: [id] }) }} />
  <Obrazok />
</div>
<button class="tl dalsi" onclick={() => povedz({ co: 'pridajDalsi' })}><Ikona meno="plus" velkost={18} />{wtxt().listok.pridatDalsi}</button>

<style>
  .posun {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-height: 0;
    padding-top: 2px;
    overflow-y: auto;
  }
  .dalsi {
    flex: none;
    align-self: start;
    min-height: 32px;
    margin: 4px 10px 8px;
    padding: 4px 12px;
    font-size: var(--p-1);
  }
</style>
