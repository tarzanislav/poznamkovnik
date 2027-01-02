<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Zoznam úloh aktivity: číslo na farebnom žetóne, hotové svietia, ďalšia v poradí je orámovaná. Pod ním voľný stôl a poznámka. -->
<script lang="ts">
  import type { Snippet } from 'svelte'
  import { obrazokHry } from '../obrazky'

  let { nadpis, hotovych, ulohy, hotove, otvor, volny, children }: {
    nadpis: string
    hotovych: string
    ulohy: readonly { readonly id: string; readonly nazov: string }[]
    hotove: readonly string[]
    /** Popis hotovej pre čítačku. */
    otvor: (i: number) => void
    volny?: { readonly nazov: string; readonly veta: string; readonly otvor: () => void; readonly obrazok?: Snippet } | undefined
    children?: Snippet
  } = $props()
  const dalsia = $derived(ulohy.findIndex((u) => !hotove.includes(u.id)))
</script>

<div class="posuv">
  <div class="mapa">
    <section class="harok list">
      <p class="pocet"><img src={obrazokHry(dalsia < 0 ? 'titul-odznak' : 'titul-zbierka')} alt="" draggable="false" /><b>{nadpis}</b><span class="cisla">{hotovych}</span></p>
      <ol>
        {#each ulohy as u, i (u.id)}
          {@const je = hotove.includes(u.id)}
          <li><button type="button" class:je class:dalsia={i === dalsia} aria-pressed={je} onclick={() => otvor(i)}><b class="cisla">{i + 1}</b><span>{u.nazov}</span></button></li>
        {/each}
      </ol>
    </section>
    {#if volny}
      <button type="button" class="harok volny" onclick={volny.otvor}>{#if volny.obrazok}<span class="veci" aria-hidden="true">{@render volny.obrazok()}</span>{/if}<span class="text"><b>{volny.nazov}</b><span>{volny.veta}</span></span></button>
    {/if}
    {@render children?.()}
  </div>
</div>

<style>
  .posuv {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
  }
  .mapa {
    display: grid;
    gap: 12px;
    width: min(100%, 720px);
    margin: 0 auto;
    padding: 2px 2px 12px;
  }
  .list {
    padding: 14px;
    border-radius: 22px;
  }
  .pocet {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 2px 12px;
    margin: 0 2px 10px;
  }
  /* Album s úlohami; keď sú všetky hotové, odznak. */
  .pocet img {
    flex: none;
    width: 46px;
    height: 46px;
    object-fit: contain;
    filter: var(--cf);
  }
  .pocet b {
    flex: 1 1 auto;
    font-weight: 700;
  }
  ol {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(100%, 9.2rem), 1fr));
    gap: 8px;
    margin: 0;
    padding: 0;
    list-style: none;
  }
  li {
    display: grid;
  }
  ol button {
    display: flex;
    gap: 10px;
    align-items: center;
    width: 100%;
    min-height: 60px;
    padding: 6px 10px 6px 7px;
    border: 2px solid transparent;
    border-radius: 16px;
    background: var(--papier-2);
    color: var(--text);
    font-size: min(0.9375rem, 4.2vw);
    line-height: 1.15;
    text-align: left;
  }
  ol b {
    display: grid;
    flex: none;
    place-items: center;
    width: 42px;
    height: 42px;
    border-radius: 50%;
    background: radial-gradient(circle at 35% 28%, #fff, #cfd8df 60%, #9aa8b3);
    box-shadow: 0 2px 4px rgb(10 24 34 / 0.3);
    color: #27333d;
    font-weight: 750;
  }
  .je b {
    background: radial-gradient(circle at 35% 28%, #fff8d8, #ffd75e 55%, #d9960f);
  }
  .dalsia {
    border-color: var(--pero) !important;
  }
  .volny {
    display: flex;
    flex-wrap: wrap;
    gap: 4px 14px;
    align-items: center;
    width: 100%;
    padding: 12px 16px;
    border: 0;
    border-radius: 22px;
    color: var(--text);
    text-align: left;
  }
  .text {
    display: grid;
    line-height: 1.3;
  }
  .veci {
    display: flex;
  }
</style>
