<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Tiché hodiny: platia pre celý účet. Kto si nastaví budík na šiestu ráno, musí ich vedieť skrátiť. -->
<script lang="ts">
  import { jadro, skus } from '../../lib/app.svelte'
  import { txt } from '../../lib/vzhlad.svelte'
  import Okno from '../../prvky/Okno.svelte'
  import Prepinac from '../../prvky/Prepinac.svelte'
  import { ptxt } from './texty.svelte'

  let { zavri }: { zavri: () => void } = $props()

  const DNI = [1, 2, 3, 4, 5, 6, 7]
  const teraz = jadro().nastavenia.ucet.hodnota().tiche_hodiny[0]
  let zapnute = $state(teraz !== undefined)
  let od = $state(teraz?.od ?? '22:00')
  let po = $state(teraz?.do ?? '07:00')

  function uloz(e: SubmitEvent) {
    e.preventDefault()
    const nove = zapnute && od && po && od !== po ? [{ od, do: po, dni: DNI }] : []
    zavri()
    void skus(() => jadro().nastavenia.upravUcet({ tiche_hodiny: nove }))
  }
</script>

<Okno nadpis={ptxt().ticho.nadpis} {zavri}>
  <form onsubmit={uloz}>
    <p class="tlmene">{ptxt().ticho.text}</p>
    <Prepinac nazov={ptxt().ticho.zapnute} bind:zapnute />
    {#if zapnute}
      <div class="polia">
        <label><span class="popis-pola">{ptxt().ticho.od}</span><input class="pole" type="time" bind:value={od} required /></label>
        <label><span class="popis-pola">{ptxt().ticho.do}</span><input class="pole" type="time" bind:value={po} required /></label>
      </div>
    {/if}
    <button class="tl hlavne siroke">{txt().spolocne.ulozit}</button>
  </form>
</Okno>

<style>
  form {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--m-4);
  }
  .polia {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 9rem), 1fr));
    gap: var(--m-3);
  }
</style>
