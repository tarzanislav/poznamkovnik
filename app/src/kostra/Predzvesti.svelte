<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Iné zariadenie má zmeny, ktoré sem ešte neprišli (0008). Zmizne samo, keď prídu; nič sa nezatvára. -->
<script lang="ts">
  import type { Predzvest } from '@poznamkovnik/jadro'
  import { jadro } from '../lib/app.svelte'
  import { popisPredzvesti } from '../lib/predzvest'
  import { sleduj } from '../lib/sleduj.svelte'
  import { txt } from '../lib/vzhlad.svelte'
  import Ikona from '../prvky/Ikona.svelte'

  let { predzvesti, zoznam = false }: { predzvesti: readonly Predzvest[]; /** Nad zoznamom: povie aj, že nemusí byť celý. */ zoznam?: boolean } = $props()

  const clenovia = sleduj(() => jadro().rodina.clenovia)
</script>

<div class="predzvesti" role="status">
  {#each predzvesti as p (p.zariadenie)}
    {@const popis = popisPredzvesti(p, clenovia.hodnota ?? [], Date.now(), txt())}
    <div class="predzvest" class:zoznam>
      <Ikona meno="oblak" velkost={20} />
      <p>
        <b>{popis.veta}</b>
        <span>{#if zoznam}{txt().sync.ine.zoznam}{' '}{/if}{popis.dalej}{#if popis.kod}{' '}<small>({popis.kod})</small>{/if}</span>
      </p>
    </div>
  {/each}
</div>

<style>
  .predzvesti {
    display: grid;
    gap: var(--m-2);
  }
  .predzvesti:empty {
    display: none;
  }
  .predzvest {
    display: flex;
    align-items: flex-start;
    gap: 10px;
    padding: 10px 14px;
    border-radius: var(--r-ovladac);
    background: var(--papier-2);
    color: var(--text);
    font-size: var(--p-2);
    line-height: 1.4;
  }
  .zoznam {
    background: var(--papier);
  }
  p {
    display: grid;
    gap: 2px;
    margin: 0;
  }
  b {
    font-weight: 590;
  }
  small {
    color: var(--text-2);
    font-size: inherit;
    white-space: nowrap;
  }
</style>
