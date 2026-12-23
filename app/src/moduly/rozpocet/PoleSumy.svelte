<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Suma s menou rozpočtu; mena sa tu nevolí, má ju celý rozpočet. -->
<script lang="ts">
  import type { Mena } from '@poznamkovnik/jadro'

  let { nazov, suma = $bindable(), mena, popis, zmena, pole = $bindable() }: { nazov: string; suma: string; mena: Mena; popis?: string; zmena?: () => void; pole?: HTMLInputElement } = $props()
  const id = $props.id()
</script>

<div>
  <label class="popis-pola" for={id}>{nazov}</label>
  <span class="obal"><input class="pole" {id} bind:this={pole} bind:value={suma} inputmode="decimal" maxlength="16" autocomplete="off" aria-describedby={popis ? `${id}-popis` : undefined} oninput={() => zmena?.()} /><span class="mena" aria-hidden="true">{mena === 'EUR' ? '€' : 'Kč'}</span></span>
  {#if popis}<p class="male tlmene" id="{id}-popis">{popis}</p>{/if}
</div>

<style>
  .obal {
    position: relative;
    display: block;
  }
  .pole {
    padding-right: 3em;
  }
  .mena {
    position: absolute;
    top: 50%;
    right: 14px;
    transform: translateY(-50%);
    color: var(--text-2);
    pointer-events: none;
  }
  p {
    margin-top: 6px;
  }
</style>
