<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Jedna fotka v poznámke; ťuknutím sa otvorí na celú obrazovku. -->
<script lang="ts">
  import type { Id, Priloha } from '@poznamkovnik/jadro'
  import { jadro } from '../../../lib/app.svelte'
  import { sleduj } from '../../../lib/sleduj.svelte'
  import MalaFotka from '../MalaFotka.svelte'
  import { stavFotky, type StavFotky } from './stav'
  import { ftxt } from './texty.svelte'

  let { id, poznamka, popis, otvor, stav }: { id: string; poznamka: Id; popis: string; otvor: () => void; stav: (s: StavFotky | undefined) => void } = $props()

  const info = sleduj<Priloha | undefined>(() => jadro().prilohy.info(id, poznamka))
  const teraz = $derived(info.hodnota && stavFotky(info.hodnota))
  /** Bez obrázka niet čo otvoriť. */
  const chyba = $derived(teraz === 'neprisla' || teraz === 'inde')
  $effect(() => stav(teraz))
</script>

{#if chyba}
  <span class="chyba" role="img" aria-label={ftxt()[teraz as 'neprisla' | 'inde']}><MalaFotka {id} {poznamka} strana={96} /></span>
{:else}
  <button aria-label={popis} onclick={otvor}><MalaFotka {id} {poznamka} strana={96} /></button>
{/if}

<style>
  button,
  .chyba {
    display: block;
    padding: 0;
    border: 0;
    border-radius: 6px;
    background: none;
  }
</style>
