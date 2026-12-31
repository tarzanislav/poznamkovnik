<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Pole dole na lístku: na nákupe pridá vec, v poznámke ďalší riadok. -->
<script lang="ts">
  import { txt } from '../lib/vzhlad.svelte'
  import Ikona from '../prvky/Ikona.svelte'

  let { popis, pridaj, text = $bindable('') }: { popis: string; /** Vráti `false`, keď sa pridať nedalo; text potom ostane. */ pridaj: (text: string) => boolean | void; text?: string } = $props()
  let pole: HTMLInputElement
  export const zaostri = () => pole.focus()
  function odosli(e: Event) {
    e.preventDefault()
    if (text.trim() && pridaj(text) !== false) text = ''
  }
</script>

<form onsubmit={odosli}>
  <input class="pole" bind:this={pole} bind:value={text} maxlength="2000" placeholder={popis} aria-label={popis} autocomplete="off" />
  <button class="tl-ikona" aria-label={txt().spolocne.pridat}><Ikona meno="plus" velkost={20} /></button>
</form>

<style>
  form {
    display: flex;
    gap: 4px;
    align-items: center;
    padding: 4px 6px 7px 12px;
  }
  .pole {
    flex: 1;
    min-width: 0;
    min-height: 31px;
    padding: 3px 11px;
    border-radius: 999px;
  }
</style>
