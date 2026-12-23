<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Celý skopírovaný recept: rozdelí sa na suroviny a postup a človek ho hneď vidí v poliach. -->
<script lang="ts">
  import Okno from '../../prvky/Okno.svelte'
  import { rtxt } from './texty.svelte'

  let { rozdel, zavri }: { rozdel: (text: string) => void; zavri: () => void } = $props()

  let text = $state('')
  let pole: HTMLTextAreaElement
  $effect(() => pole.focus())
</script>

<Okno nadpis={rtxt().zapis.vlozit} {zavri} siroke>
  <p>{rtxt().zapis.vlozitText}</p>
  <textarea class="pole" bind:this={pole} bind:value={text} rows="9" aria-label={rtxt().zapis.vlozitPole}></textarea>
  <button class="tl hlavne siroke" disabled={text.trim() === ''} onclick={() => rozdel(text)}>{rtxt().zapis.rozdelit}</button>
</Okno>

<style>
  textarea {
    display: block;
    margin: var(--m-3) 0;
    resize: vertical;
  }
</style>
