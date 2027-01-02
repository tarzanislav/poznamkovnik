<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Časť aplikácie otvorená z tabule (0033): pás navrchu, ktorým sa ide späť na nástenku alebo sa premietanie skončí. -->
<script lang="ts">
  import { cesta, spatNa } from '../../lib/cesta.svelte'
  import { premietanie } from '../../lib/premietanie.svelte'
  import Ikona from '../../prvky/Ikona.svelte'
  import { natxt } from './texty.svelte'

  // Kto sa vrátil na nástenku inak než týmto pásom (tlačidlo späť), už nepremieta; tabuľa si premietanie prevezme sama.
  $effect(() => {
    if (cesta.teraz.modul === 'nastenka' && cesta.teraz.casti[1] !== 'tabula') premietanie.skonci()
  })
  const spat = () => {
    const { hlbka, kluc } = premietanie.vonku!
    spatNa(hlbka, 'nastenka', kluc, 'tabula')
  }
</script>

<div class="pas">
  <button class="tl" onclick={spat}><Ikona meno="dozadu" velkost={22} />{natxt().kroky.spat}</button>
  <button class="tl-ikona" aria-label={natxt().kroky.zavriet} title={natxt().kroky.zavriet} onclick={() => premietanie.skonci()}><Ikona meno="zavriet" velkost={24} /></button>
</div>

<style>
  .pas {
    display: flex;
    flex: none;
    align-items: center;
    justify-content: space-between;
    padding: calc(var(--hore) + 5px) calc(8px + var(--vpravo)) 5px calc(8px + var(--vlavo));
    border-bottom: 1px solid var(--linka);
    background: var(--papier);
  }
  /* Pod pásom už horný okraj telefónu nie je. */
  :global(main:has(> .pas)) {
    --hore: 0px;
  }
  .pas {
    --hore: env(safe-area-inset-top, 0px);
  }
</style>
