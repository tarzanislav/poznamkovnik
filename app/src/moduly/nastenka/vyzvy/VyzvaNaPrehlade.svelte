<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Jediný riadok na Prehľade: úloha mojej výzvy na dnes. Po splnení alebo „Dnes nie“ do zajtra zmizne. -->
<script lang="ts">
  import type { Karticka } from '@poznamkovnik/jadro'
  import type { Miesto } from '../../../lib/vyzvy'
  import Ikona from '../../../prvky/Ikona.svelte'
  import ObrazokVyzvy from './ObrazokVyzvy.svelte'
  import { nazovVyzvy, vtxt, znenieUlohy } from './texty.svelte'
  import { dnesStaci } from './ukony'

  let { karticka: k, miesto, otvor }: { karticka: Karticka; miesto: Miesto; otvor: () => void } = $props()
</script>

<section class="harok" aria-label={vtxt().vyzva} data-vyzva-dnes>
  <button class="uloha" onclick={otvor}>
    <span class="obraz"><ObrazokVyzvy id={k.vyzva} /></span>
    <span class="slova"><small>{nazovVyzvy(k)}</small><span>{znenieUlohy(k, miesto.uloha)}</span></span>
  </button>
  <button class="tl-ikona" aria-label="{vtxt().prehladDnesNie}: {nazovVyzvy(k)}" onclick={() => void dnesStaci(k.id)}><Ikona meno="zavriet" velkost={22} /></button>
</section>

<style>
  section {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    align-items: center;
    gap: 4px;
    padding: 4px 6px 4px 0;
  }
  .uloha {
    display: flex;
    align-items: center;
    gap: 12px;
    min-width: 0;
    min-height: 56px;
    padding: 8px 4px 8px var(--vnutro);
    border: 0;
    border-radius: var(--r-ovladac);
    background: none;
    color: var(--text);
    text-align: left;
  }
  .obraz {
    flex: none;
    width: 40px;
  }
  .slova {
    display: grid;
    min-width: 0;
    line-height: 1.3;
    overflow-wrap: anywhere;
  }
  small {
    color: var(--text-2);
    font-size: var(--p-2);
  }
</style>
