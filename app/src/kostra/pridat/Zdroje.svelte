<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Vložiť skopírované, Odfotiť a Vybrať fotku: cesta dnu tam, kde zdieľanie nie je (iPhone, počítač). -->
<script lang="ts">
  import { txt } from '../../lib/vzhlad.svelte'
  import { platforma } from '../../platforma'
  import type { Prijate } from '../../platforma/rozhranie'
  import Ikona from '../../prvky/Ikona.svelte'
  import { klavesVlozenia } from './navod'
  import { pdtxt } from './texty.svelte'

  let { prijmi, pole, vlozitHlavne = false }: { prijmi: (co: Prijate) => void; /** Kde sa zvyčajne nepíše, je vloženie najdôležitejšie tlačidlo. */ vlozitHlavne?: boolean; /** Pole, do ktorého sa dá prilepiť ručne, keď schránku prečítať nejde. */ pole: () => HTMLElement | undefined } = $props()

  /** Výber súboru na Androide fotoaparát už neponúka, preto má vlastné tlačidlo; počítač ho nemá. */
  const dotykom = matchMedia('(pointer: coarse)').matches
  let hlaska = $state('')
  let vyber: HTMLInputElement
  let fotoaparat = $state<HTMLInputElement>()

  let cita = false
  async function vloz() {
    if (cita) return
    cita = true
    hlaska = ''
    try {
      const co = await platforma.zoSchranky()
      if (co.text.trim() || co.fotky) return prijmi(co)
      hlaska = pdtxt().prazdna
    } catch {
      hlaska = dotykom ? pdtxt().podrz : pdtxt().stlac(klavesVlozenia())
      pole()?.focus()
    } finally {
      cita = false
    }
  }
  function vybrane(e: Event) {
    const vstup = e.currentTarget as HTMLInputElement
    const fotky = [...(vstup.files ?? [])]
    vstup.value = ''
    if (fotky.length > 0) prijmi({ text: '', fotky })
  }
</script>

<div class="zdroje">
  <button class="tl vlozit" class:hlavne={vlozitHlavne} type="button" onclick={() => void vloz()}><Ikona meno="stiahnut" velkost={22} />{pdtxt().vlozit}</button>
  {#if dotykom}<button class="tl" type="button" onclick={() => fotoaparat?.click()}><Ikona meno="fotka" velkost={22} />{txt().editor.odfotit}</button>{/if}
  <button class="tl" type="button" onclick={() => vyber.click()}><Ikona meno="obrazok" velkost={22} />{pdtxt().vybrat}</button>
  <p class="male" role="status">{hlaska}</p>
  <input class="len-citacka" type="file" accept="image/*" multiple tabindex="-1" aria-hidden="true" bind:this={vyber} onchange={vybrane} />
  {#if dotykom}<input class="len-citacka" type="file" accept="image/*" capture="environment" tabindex="-1" aria-hidden="true" bind:this={fotoaparat} onchange={vybrane} />{/if}
</div>

<style>
  .zdroje {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
  }
  .tl {
    flex: 1 1 8.5rem;
    min-width: 0;
    min-height: 52px;
    padding-inline: 12px;
  }
  .vlozit {
    flex-basis: 100%;
  }
  /* „Сфотографировать“ sa pri dvojnásobnom písme na úzkom telefóne inak nezmestí. */
  .zdroje:lang(ru) .tl {
    font-size: min(1em, 6.5vw);
  }
  p {
    flex-basis: 100%;
    margin: 0;
  }
  p:empty {
    display: none;
  }
</style>
