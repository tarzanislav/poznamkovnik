<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Obrazovka jednej veci (človek, plán, kategória rozpočtu): šípka späť, nadpis a obsah v stĺpci. -->
<script lang="ts">
  import type { Snippet } from 'svelte'
  import { spat } from '../../lib/cesta.svelte'
  import { txt } from '../../lib/vzhlad.svelte'
  import Ikona from '../../prvky/Ikona.svelte'
  import Menu, { type PolozkaMenu } from '../../prvky/Menu.svelte'

  let { nadpis, podnadpis, menu = [], dozadu = () => spat('dni'), children }: { nadpis: string; podnadpis?: string; menu?: readonly PolozkaMenu[]; dozadu?: () => void; children: Snippet } = $props()
</script>

<div class="posun">
  <header>
    <button class="tl-ikona" aria-label={txt().spolocne.spat} onclick={dozadu}><Ikona meno="dozadu" /></button>
    <div class="nadpis"><h1>{nadpis}</h1>{#if podnadpis}<p class="male tlmene">{podnadpis}</p>{/if}</div>
    {#if menu.length > 0}<Menu popis={txt().spolocne.viac} polozky={menu} />{/if}
  </header>
  {@render children()}
</div>

<style>
  .posun {
    --kraj: 16px;
    flex: 1;
    min-height: 0;
    padding: calc(var(--hore) + 10px + var(--obraz, 0px)) calc(var(--kraj) + var(--vpravo)) max(var(--m-6), var(--pod-oznamom, 0px)) calc(var(--kraj) + var(--vlavo));
    overflow-y: auto;
  }
  header {
    display: flex;
    align-items: center;
    gap: 4px;
    margin: 0 -10px;
    padding-bottom: 10px;
  }
  .nadpis {
    flex: 1;
    min-width: 0;
  }
  h1 {
    font-size: min(var(--p-5), 9vw);
    overflow-wrap: anywhere;
  }
  .posun > :global(section) {
    overflow: hidden;
    margin-bottom: var(--m-3);
  }
  /* Karta obrys fokusu odreže, preto je vnútri riadka. */
  .posun > :global(section button:focus-visible) {
    outline-offset: -3px;
  }
  .posun > :global(section > h2) {
    padding: 12px var(--m-4) 6px;
    font-size: var(--p-3);
  }
  .posun > :global(section li:not(:last-child)) {
    border-bottom: 1px solid var(--linka);
  }
  @media (min-width: 900px) {
    .posun {
      padding: 18px 28px max(var(--m-6), var(--pod-oznamom, 0px)) 8px;
    }
    .posun > :global(*) {
      max-width: 720px;
    }
  }
</style>
