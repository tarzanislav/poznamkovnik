<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Pravidelná platba v zozname. „Zaplatené“ má len tá, ktorá je na rade. -->
<script lang="ts">
  import { type Datum, mesiacovPlatby, type PravidelnaPlatba } from '@poznamkovnik/jadro'
  import { denSlovne } from '../../lib/cas'
  import { velkeZaciatocne } from '../../lib/text'
  import { txt } from '../../lib/vzhlad.svelte'
  import { sumaSlovom } from '../dni/logika'
  import { ptxt } from '../pripomienky/texty.svelte'
  import { dniDo } from './logika'
  import { btxt } from './texty.svelte'
  import { zaplat } from './ukony'
  import type { ZdrojRozpoctu } from './zdroje.svelte'

  let { platba, zdroj, dnes, naRade, otvor }: { platba: PravidelnaPlatba; zdroj: ZdrojRozpoctu; dnes: Datum; naRade: boolean; otvor: () => void } = $props()

  const o = $derived(dniDo(platba.dalsia, dnes))
  const den = $derived(denSlovne(platba.dalsia, txt(), platba.dalsia.slice(0, 4) !== dnes.slice(0, 4)))
  const casto = $derived(({ 1: btxt().platby.mesacne, 3: btxt().platby.stvrtrocne, 6: btxt().platby.polrocne, 12: btxt().platby.rocne })[mesiacovPlatby(platba) ?? 0])
  const kedy = $derived(naRade ? (o < 0 ? btxt().platby.bola(den) : `${velkeZaciatocne(ptxt().cas.ostava(o))}, ${den}`) : [den, casto].filter(Boolean).join(', '))
</script>

<div class="platba" data-platba={platba.id}>
  <button class="co" onclick={otvor}>
    <span class="hore"><span class="nazov">{platba.nazov}</span><span class="suma cisla">{sumaSlovom(platba.suma, platba.mena ?? zdroj.mena, txt().kod)}</span></span>
    <span class="male">{kedy}</span>
  </button>
  {#if naRade}<button class="tl" aria-label="{btxt().platby.zaplatene}: {platba.nazov}" onclick={() => void zaplat(zdroj, platba)}>{btxt().platby.zaplatene}</button>{/if}
</div>

<style>
  .platba {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0 8px;
    padding-right: var(--m-3);
  }
  .co {
    display: grid;
    flex: 1 1 11rem;
    align-content: center;
    min-width: 0;
    min-height: var(--riadok-2);
    padding: var(--rv) 4px var(--rv) var(--m-4);
    border: 0;
    background: none;
    line-height: 1.27;
    text-align: left;
  }
  .hore {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    gap: 0 var(--m-3);
  }
  .nazov {
    font-weight: 550;
    overflow-wrap: anywhere;
  }
  .suma {
    font-weight: 590;
  }
  .male {
    color: var(--text-2);
  }
  .tl {
    margin: 4px 0 8px auto;
  }
</style>
