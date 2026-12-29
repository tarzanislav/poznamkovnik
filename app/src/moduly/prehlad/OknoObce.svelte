<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Výber obce podľa názvu; poloha sa nezisťuje. Čo sa odošle a komu, je napísané skôr, než sa čokoľvek pošle. -->
<script lang="ts">
  import { jadro, skus } from '../../lib/app.svelte'
  import { vzhlad } from '../../lib/vzhlad.svelte'
  import Okno from '../../prvky/Okno.svelte'
  import { KLUC_OBCE, KLUC_PREDPOVEDE, najdiObce, type Obec } from './pocasie'
  import { htxt } from './texty.svelte'

  let { zavri }: { zavri: () => void } = $props()

  const t = $derived(htxt().pocasie)
  const id = $props.id()
  let nazov = $state('')
  let obce = $state.raw<readonly Obec[]>([])
  let hlaska = $state('')
  let hlada = $state(false)

  async function hladaj(e: SubmitEvent) {
    e.preventDefault()
    if (hlada || nazov.trim().length < 2) return
    hlada = true
    hlaska = ''
    try {
      obce = await najdiObce(nazov, vzhlad.teraz.jazyk)
      if (obce.length === 0) hlaska = t.nic
    } catch {
      obce = []
      hlaska = t.nejde
    }
    hlada = false
  }

  async function vyber(o: Obec) {
    const { nastavenia } = jadro()
    // Predpoveď pre inú obec sa nesmie ukázať ani na chvíľu.
    if (await skus(() => nastavenia.nastavZariadenie(KLUC_PREDPOVEDE, null).then(() => nastavenia.nastavZariadenie(KLUC_OBCE, o)).then(() => true))) zavri()
  }
</script>

<Okno nadpis={htxt().panely.pocasie} {zavri}>
  <p>{t.sukromie}</p>
  <form onsubmit={hladaj}>
    <label class="popis-pola" for="{id}-obec">{t.obec}</label>
    <input class="pole" id="{id}-obec" bind:value={nazov} maxlength="60" autocomplete="off" enterkeyhint="search" oninput={() => (hlaska = '')} />
    <button class="tl hlavne siroke" disabled={hlada}>{t.hladat}</button>
  </form>
  {#if hlaska}<p class="hlaska" role="alert">{hlaska}</p>{/if}
  <ul>
    {#each obce as o (`${o.sirka},${o.dlzka},${o.kde}`)}
      <li><button onclick={() => void vyber(o)}><b>{o.nazov}</b><span class="male">{o.kde}</span></button></li>
    {/each}
  </ul>
</Okno>

<style>
  form {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--m-2);
    margin-top: var(--m-4);
  }
  .popis-pola {
    margin: 0;
  }
  .hlaska {
    margin-top: var(--m-3);
    font-weight: 550;
  }
  ul {
    margin-top: var(--m-3);
  }
  li:not(:last-child) {
    border-bottom: 1px solid var(--linka);
  }
  li button {
    display: grid;
    width: 100%;
    min-height: var(--riadok-2);
    align-content: center;
    padding: var(--rv) 0;
    border: 0;
    background: none;
    line-height: 1.3;
    text-align: left;
    overflow-wrap: anywhere;
  }
  .male {
    color: var(--text-2);
  }
</style>
