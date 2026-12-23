<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Zmazanie účtu: presne čo sa stane, ponuka stiahnuť poznámky a jedno potvrdenie. -->
<script lang="ts">
  import { jadro, kodChyby } from '../../lib/app.svelte'
  import { txt } from '../../lib/vzhlad.svelte'
  import Okno from '../../prvky/Okno.svelte'

  let { exportuj, zavri }: { exportuj: () => Promise<void>; zavri: () => void } = $props()

  let rozumiem = $state(false)
  let bezi = $state(false)
  let chyba = $state('')

  async function zmaz() {
    bezi = true
    chyba = ''
    try {
      await jadro().ucet.zmazUcet()
      try {
        localStorage.clear()
      } catch {
        // Vo vypnutom úložisku nie je čo mazať.
      }
      location.replace('/')
    } catch (e) {
      const k = kodChyby(e)
      chyba = k === 'bez_prava' ? txt().nastavenia.zmazatPosledny : k === 'offline' ? txt().nastavenia.zmazatOffline : txt().spolocne.nepodariloSa
      bezi = false
    }
  }
</script>

<Okno nadpis={txt().nastavenia.zmazatNadpis} {zavri}>
  <ul>
    {#each txt().nastavenia.zmazatBody as b, i (i)}<li>{b}</li>{/each}
  </ul>
  <button class="tl siroke" onclick={exportuj}>{txt().nastavenia.zmazatNajprvExport}</button>
  <label><input type="checkbox" bind:checked={rozumiem} />{txt().nastavenia.zmazatPotvrd}</label>
  {#if chyba}<p role="alert">{chyba}</p>{/if}
  <button class="tl nebezpecne siroke" disabled={!rozumiem || bezi} onclick={zmaz}>{txt().nastavenia.zmazatTlacidlo}</button>
</Okno>

<style>
  ul {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 8px;
    margin-bottom: var(--m-5);
    padding-left: 1.1em;
    list-style: disc;
  }
  li::marker {
    color: var(--chyba);
  }
  label {
    display: flex;
    align-items: center;
    gap: var(--m-3);
    min-height: 56px;
    margin: var(--m-2) 0;
    font-weight: 550;
    cursor: pointer;
  }
  input {
    flex: none;
    width: 26px;
    height: 26px;
    margin: 0;
    accent-color: var(--chyba);
  }
  p {
    margin-bottom: var(--m-3);
    color: var(--chyba);
    font-weight: 550;
  }
</style>
