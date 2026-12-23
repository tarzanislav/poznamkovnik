<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Z kedy je zoznam, na ktorý sa človek pozerá, a či jeho zmeny už odišli (0006). -->
<script lang="ts">
  import type { Zoznam } from '@poznamkovnik/jadro'
  import { jadro } from '../../lib/app.svelte'
  import { sleduj } from '../../lib/sleduj.svelte'
  import { popisCerstvosti } from '../../lib/sync'
  import { txt } from '../../lib/vzhlad.svelte'
  import Ikona from '../../prvky/Ikona.svelte'

  let { zoznam, vObchode = false, meska = false }: { zoznam: Zoznam; vObchode?: boolean; /** Nad zoznamom je výstraha, že nemusí byť celý; „Aktuálne“ by si s ňou protirečilo. */ meska?: boolean } = $props()

  const cerstvost = sleduj(() => jadro().synchronizacia.cerstvost(zoznam.priestor))
  const stav = sleduj(() => jadro().synchronizacia.stav)
  const popis = $derived(cerstvost.hodnota && stav.hodnota ? popisCerstvosti(cerstvost.hodnota, zoznam.id, stav.hodnota.stav, Date.now(), txt()) : undefined)
</script>

{#if popis && !(meska && popis.aktualne)}
  <p class="cerstvost" class:stare={!popis.aktualne} aria-live="polite">
    <Ikona meno={popis.ikona} velkost={18} />
    <span>{popis.text}{#if popis.neodisiel && !vObchode}<br />{popis.neodisiel}{/if}</span>
  </p>
{/if}

<style>
  .cerstvost {
    display: flex;
    align-items: flex-start;
    gap: 6px;
    color: var(--text-3);
    font-size: var(--p-1);
    font-weight: 500;
    line-height: 1.35;
  }
  .stare {
    color: var(--text);
  }
</style>
