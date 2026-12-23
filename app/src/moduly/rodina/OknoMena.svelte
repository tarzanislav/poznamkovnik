<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Jedno alebo dve krátke polia: moje meno a názov (rodiny, zariadenia). -->
<script lang="ts">
  import { txt } from '../../lib/vzhlad.svelte'
  import Okno from '../../prvky/Okno.svelte'

  let {
    nadpis,
    meno,
    nazov,
    zavri,
    hotovo,
  }: {
    nadpis: string
    /** Ak chýba, na meno sa nepýta. */
    meno?: string
    nazov: string
    zavri: () => void
    hotovo: (udaje: { meno: string; nazov: string }) => void
  } = $props()

  // svelte-ignore state_referenced_locally
  let noveMeno = $state(meno ?? '')
  // svelte-ignore state_referenced_locally
  let novyNazov = $state(nazov)
  let forma: HTMLFormElement
  $effect(() => forma.querySelector('input')?.focus())
  const mozno = $derived(!!novyNazov.trim() && (meno === undefined || !!noveMeno.trim()))
</script>

<Okno {nadpis} {zavri}>
  <form
    bind:this={forma}
    onsubmit={(e) => {
      e.preventDefault()
      if (mozno) hotovo({ meno: noveMeno.trim(), nazov: novyNazov.trim() })
    }}
  >
    {#if meno !== undefined}
      <label><span class="popis-pola">{txt().rodina.mojeMenoOtazka}</span><input class="pole" bind:value={noveMeno} placeholder={txt().pripojenie.menoPriklad} maxlength="40" autocomplete="off" /></label>
    {/if}
    <label><span class="popis-pola">{meno === undefined ? txt().spolocne.nazov : txt().rodina.nazov}</span><input class="pole" bind:value={novyNazov} maxlength="60" autocomplete="off" /></label>
    <button class="tl hlavne" disabled={!mozno}>{meno === undefined ? txt().spolocne.ulozit : txt().rodina.zalozit}</button>
  </form>
</Okno>

<style>
  form {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--m-4);
  }
</style>
