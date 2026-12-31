<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Pole na jeden riadok s tlačidlom plus. Čo sa z riadka rozpoznalo, ukáže obsah (`children`) ešte pred uložením. -->
<script lang="ts">
  import type { Snippet } from 'svelte'
  import { rastie } from '../../lib/rastie'
  import { txt } from '../../lib/vzhlad.svelte'
  import Ikona from '../../prvky/Ikona.svelte'

  let {
    text = $bindable(),
    nazov,
    priklad,
    odosli,
    najviac = 300,
    dole = false,
    vPoli,
    children,
  }: { text: string; nazov: string; priklad: string; /** Vráti `false`, keď sa neuložilo a text má ostať. */ odosli: () => Promise<boolean>; /** Najviac znakov. */ najviac?: number; /** Rozpoznané je pod poľom, nie nad ním. */ dole?: boolean; /** Ďalšie tlačidlo v poli. */ vPoli?: Snippet<[() => HTMLTextAreaElement]>; children?: Snippet } = $props()

  let pole: HTMLTextAreaElement

  async function posli(e: Event) {
    e.preventDefault()
    const povodny = text.trim()
    if (!povodny) return
    pole.focus()
    // Neuložilo sa (napr. plné zariadenie): človek nesmie prísť o to, čo napísal.
    if (!(await odosli())) text ||= povodny
  }
</script>

<form class="netlacit" class:dole onsubmit={posli}>
  {#if text.trim()}{@render children?.()}{/if}
  <div class="pole-pridat">
    <textarea
      rows="1"
      bind:this={pole}
      bind:value={text}
      use:rastie={text}
      placeholder={priklad}
      aria-label={nazov}
      enterkeyhint="done"
      autocomplete="off"
      maxlength={najviac}
      onkeydown={(e) => {
        if (e.key === 'Enter' && !e.isComposing) void posli(e)
      }}></textarea>
    {@render vPoli?.(() => pole)}
    <button class="pridat" aria-label={txt().spolocne.pridat} disabled={!text.trim()}><Ikona meno="plus" velkost={26} /></button>
  </div>
</form>

<style>
  form {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .dole {
    flex-direction: column-reverse;
  }
  .pole-pridat {
    display: flex;
    align-items: flex-end;
    gap: 6px;
    padding: 4px;
    border-radius: 16px;
    background: var(--pole);
    box-shadow: var(--hrana), var(--tien-1);
  }
  .pole-pridat:focus-within {
    outline: 2px solid var(--pero);
  }
  textarea {
    flex: 1;
    field-sizing: content;
    min-width: 0;
    min-height: 48px;
    max-height: 132px;
    padding: 11px 6px 11px 12px;
    border: 0;
    outline: none;
    background: none;
    line-height: 1.5;
    resize: none;
  }
  textarea::placeholder {
    color: var(--text-3);
    opacity: 1;
  }
  .pridat {
    display: grid;
    flex: none;
    place-items: center;
    width: 48px;
    height: 48px;
    border: 0;
    border-radius: 12px;
    background: var(--lesk-pera), var(--pero);
    color: var(--na-pere);
    box-shadow: var(--hrana), var(--tien-2);
  }
  .pridat:disabled {
    background: var(--stlacene);
    color: var(--text-3);
    cursor: default;
    box-shadow: none;
  }
</style>
