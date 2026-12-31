<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Názov, symbol a farba odkazu alebo súboru; zakryje celý lístok. -->
<script lang="ts">
  import { untrack } from 'svelte'
  import { textyDlazdic } from '../lib/dlazdice'
  import { txt, vzhlad } from '../lib/vzhlad.svelte'
  import VyberFarby from '../prvky/VyberFarby.svelte'
  import VyberSymbolu from '../prvky/VyberSymbolu.svelte'
  import type { DlazdicaNaListku } from './spravy'
  import { povedz } from './stav.svelte'

  let { dlazdica, zavri }: { dlazdica: DlazdicaNaListku; zavri: () => void } = $props()
  const t = $derived(textyDlazdic(vzhlad.teraz.jazyk))
  const povodna = untrack(() => dlazdica)
  let nazov = $state(povodna.nazov)
  let symbol = $state(povodna.symbol ?? 'glob')
  let farba = $state(povodna.farba ?? 4)
  let naozaj = $state(false)
  let pole: HTMLInputElement
  $effect(() => pole.focus())

  function hotovo(e: Event) {
    e.preventDefault()
    povedz({ co: 'upravDlazdicu', id: dlazdica.id, nazov: nazov.trim() || dlazdica.nazov, symbol, farba })
    zavri()
  }
  function odstran() {
    if (!naozaj) return void (naozaj = true)
    povedz({ co: 'zmazDlazdice', ids: [dlazdica.id] })
    zavri()
  }
</script>

<svelte:window onkeydown={(e) => e.key === 'Escape' && zavri()} />

<form onsubmit={hotovo} aria-label={t.upravit(dlazdica.nazov)}>
  <label><span class="popis-pola">{t.nazov}</span><input class="pole" bind:this={pole} bind:value={nazov} maxlength="120" autocomplete="off" /></label>
  <p class="male">{dlazdica.popis}{#if dlazdica.druh === 'subor'}. {t.lenTu}{/if}</p>
  <VyberSymbolu {symbol} {farba} popis={t.symbol} zmena={(s) => (symbol = s)} />
  <VyberFarby pastel {farba} zmena={(f) => (farba = f)} />
  <div>
    <button class="tl hlavne">{txt().spolocne.hotovo}</button>
    <button class="tl" type="button" onclick={odstran}>{naozaj ? t.naozaj : t.odstranit}</button>
  </div>
</form>

<style>
  form {
    position: fixed;
    inset: 0;
    z-index: 5;
    display: grid;
    align-content: start;
    gap: 10px;
    overflow-y: auto;
    padding: 14px;
    background: var(--papier);
  }
  label {
    display: grid;
    gap: 3px;
  }
  p {
    margin: 0;
    color: var(--text-2);
    overflow-wrap: anywhere;
  }
  div {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }
</style>
