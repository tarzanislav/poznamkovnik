<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Vybraná fotka pred pripnutím: ukážka, nepovinný názov a kto ju uvidí. Keď sa neuloží, okno aj s fotkou ostane. -->
<script lang="ts">
  import type { Priestor } from '@poznamkovnik/jadro'
  import { nazovDlazdice } from '../../lib/dlazdice'
  import { pocas } from '../../lib/pokoj'
  import { txt } from '../../lib/vzhlad.svelte'
  import Okno from '../../prvky/Okno.svelte'
  import { nacitajZalozenie } from '../poznamky/fotky/nacitaj'
  import { ftxt } from '../poznamky/fotky/texty.svelte'
  import { natxt } from './texty.svelte'
  import { pridajFotku } from './ukony'

  let { priestor, nastenka, spolocna, subor, zavri }: { priestor: Priestor; nastenka: string; spolocna: boolean; subor: File; zavri: () => void } = $props()

  let nazov = $state('')
  let uklada = $state(false)
  let nejde = $state(false)
  let adresa = $state<string>()
  $effect(() => {
    const a = (adresa = URL.createObjectURL(subor))
    return () => URL.revokeObjectURL(a)
  })

  async function uloz(e: Event) {
    e.preventDefault()
    if (uklada || nejde) return
    uklada = true
    const hotovo = await pocas('fotka', () => pridajFotku(priestor, nastenka, subor, nazovDlazdice(nazov)))
    uklada = false
    if (hotovo) zavri()
  }
</script>

<Okno nadpis={natxt().fotka} {zavri}>
  <form onsubmit={uloz}>
    {#if !nejde && adresa}<img src={adresa} alt="" draggable="false" onerror={() => (nejde = true)} />{/if}
    {#await nacitajZalozenie() then _}
      {#if nejde}<p class="chyba" role="alert">{ftxt().neotvorila}</p>{:else}<p class="male tlmene">{spolocna ? ftxt().vidiRodina : ftxt().vidimJa}</p>{/if}
    {:catch}{#if nejde}<p class="chyba" role="alert">{txt().spolocne.nepodariloSa}</p>{/if}{/await}
    {#if !nejde}
      <label><span class="popis-pola">{natxt().nazovFotky}</span><input class="pole" bind:value={nazov} maxlength="120" autocomplete="off" disabled={uklada} /></label>
      <button class="tl hlavne" disabled={uklada}>{uklada ? txt().editor.pridavaSaFotka(1) : txt().spolocne.ulozit}</button>
    {/if}
  </form>
</Okno>

<style>
  form {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--m-3);
  }
  img {
    display: block;
    justify-self: center;
    max-width: 100%;
    max-height: 34dvh;
    border-radius: 8px;
  }
  p {
    margin: 0;
  }
  .chyba {
    color: var(--chyba);
  }
</style>
