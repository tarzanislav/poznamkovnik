<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Jedna otázka, jasné tlačidlo. Používa sa len tam, kde sa krok nedá vrátiť. -->
<script lang="ts">
  import { txt } from '../lib/vzhlad.svelte'
  import Okno from './Okno.svelte'

  let {
    nadpis,
    text,
    tlacidlo,
    zavri,
    ano,
  }: { nadpis: string; text: string; tlacidlo: string; zavri: () => void; ano: () => void } = $props()
</script>

<Okno {nadpis} {zavri}>
  <p>{text}</p>
  <div class="tlacidla">
    <button
      class="tl nebezpecne"
      onclick={() => {
        zavri()
        ano()
      }}>{tlacidlo}</button
    >
    <button class="tl tiche" onclick={zavri}>{txt().spolocne.zrusit}</button>
  </div>
</Okno>

<style>
  .tlacidla {
    display: flex;
    flex-wrap: wrap;
    gap: var(--m-2);
    margin-top: var(--m-5);
  }
</style>
