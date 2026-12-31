<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Kategória v mesiaci: koľko sa v nej minulo a pruh. S limitom je dráha limit a pod ňou je slovom, koľko ostáva; bez neho pruh
     len porovnáva kategórie medzi sebou. -->
<script lang="ts">
  import type { Mena, RiadokKategorie, Suma } from '@poznamkovnik/jadro'
  import { txt } from '../../lib/vzhlad.svelte'
  import Ikona from '../../prvky/Ikona.svelte'
  import Kresba from '../../prvky/Kresba.svelte'
  import { ptxt } from '../pripomienky/texty.svelte'
  import { nazovKategorie, obrazKategorie, podielPruhu, popisLimitu, sumaSoZnamienkom } from './logika'
  import { btxt } from './texty.svelte'

  let { riadok, najvacsia, mena, otvor }: { riadok: RiadokKategorie; najvacsia: Suma; mena: Mena; otvor: () => void } = $props()
  const limit = $derived(popisLimitu(riadok, mena, txt().kod, btxt()))
  const cez = $derived(riadok.ostava !== undefined && riadok.ostava < 0)
</script>

<button data-kategoria={riadok.kategoria.id} onclick={otvor}>
  <Kresba meno={obrazKategorie(riadok.kategoria)} />
  <span class="telo">
    <span class="hore"><span class="nazov">{nazovKategorie(riadok.kategoria, ptxt())}</span><span class="suma cisla">{sumaSoZnamienkom(riadok.suma, mena, txt().kod)}</span></span>
    <span class="draha" class:s-limitom={limit !== undefined} class:cez aria-hidden="true"><span class="plna" style:width="{podielPruhu(riadok, najvacsia) * 100}%"></span></span>
    {#if limit}<span class="male popis" class:cez>{#if cez}<Ikona meno="pozor" velkost={18} />{/if}{limit}</span>{/if}
  </span>
</button>

<style>
  button {
    display: flex;
    gap: 12px;
    align-items: center;
    width: 100%;
    min-height: var(--riadok-2);
    padding: calc(var(--rv) + 2px) var(--m-4) calc(var(--rv) + 4px);
    border: 0;
    background: none;
    text-align: left;
  }
  .telo {
    display: grid;
    flex: 1;
    gap: 4px;
    min-width: 0;
  }
  .hore {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    gap: 0 var(--m-3);
    line-height: 1.3;
  }
  .nazov {
    font-weight: 550;
    overflow-wrap: anywhere;
  }
  .suma {
    margin-left: auto;
    font-weight: 590;
  }
  .draha {
    display: block;
    height: 10px;
    border-radius: 5px;
    overflow: hidden;
  }
  .s-limitom {
    background: var(--stlacene);
    box-shadow: inset 0 0 0 1px var(--obrys);
  }
  .plna {
    display: block;
    height: 100%;
    border-radius: 0 5px 5px 0;
    background: var(--pero);
  }
  .draha.cez .plna {
    background: var(--chyba);
  }
  .popis {
    display: flex;
    gap: 6px;
    align-items: center;
    color: var(--text-2);
  }
  .popis.cez {
    color: var(--chyba);
    font-weight: 590;
  }
  @media (hover: hover) {
    button:hover {
      background: var(--papier-2);
    }
  }
  @media (forced-colors: active) {
    .plna {
      background: CanvasText;
    }
  }
</style>
