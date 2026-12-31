<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Nová nástenka alebo nový názov starej. -->
<script lang="ts">
  import type { Nastenka } from '@poznamkovnik/jadro'
  import { untrack } from 'svelte'
  import { txt } from '../../lib/vzhlad.svelte'
  import Okno from '../../prvky/Okno.svelte'
  import { natxt } from './texty.svelte'

  let { nastenka, uloz, zavri }: { nastenka?: Nastenka | undefined; uloz: (nazov: string) => void; zavri: () => void } = $props()
  let nazov = $state(untrack(() => nastenka?.nazov ?? ''))
  let pole: HTMLInputElement
  $effect(() => pole.focus())
</script>

<Okno nadpis={nastenka ? natxt().premenovat : natxt().novaNastenka} {zavri}>
  <form
    onsubmit={(e) => {
      e.preventDefault()
      if (!nazov.trim()) return
      uloz(nazov.trim())
      zavri()
    }}
  >
    <input class="pole" bind:this={pole} bind:value={nazov} maxlength="120" placeholder={natxt().nazovNastenky} aria-label={natxt().nazovNastenky} autocomplete="off" />
    <button class="tl hlavne siroke">{txt().spolocne.ulozit}</button>
  </form>
</Okno>

<style>
  form {
    display: grid;
    gap: var(--m-3);
  }
</style>
