<!-- SPDX-License-Identifier: MPL-2.0
     Podľa projektu Kometa, © 2026 tarzanislav, licencia MIT (ui/src/components/Toasty.svelte). -->
<script lang="ts">
  import { oznamy, zavriToast } from '../lib/toasty.svelte'
  import { txt } from '../lib/vzhlad.svelte'
  import Ikona from './Ikona.svelte'
</script>

<div class="toasty netlacit" aria-live="polite">
  {#each oznamy.vsetky as t (t.id)}
    <div class="toast" class:chyba={t.druh === 'chyba'} role={t.druh === 'chyba' ? 'alert' : undefined}>
      <p>{t.text}</p>
      {#if t.akcia}
        <button
          class="akcia"
          onclick={() => {
            t.akcia?.spusti()
            zavriToast(t.id)
          }}>{t.akcia.text}</button
        >
      {/if}
      <button class="zavri" aria-label={txt().spolocne.zavriet} onclick={() => zavriToast(t.id)}><Ikona meno="zavriet" velkost={18} /></button>
    </div>
  {/each}
</div>

<style>
  .toasty {
    position: fixed;
    right: 0;
    bottom: calc(var(--nad-listou, 0px) + var(--dole) + var(--m-3) + var(--klavesnica, 0px));
    left: 0;
    z-index: 50;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: var(--m-2);
    padding: 0 var(--m-3);
    pointer-events: none;
  }
  .toast {
    display: flex;
    align-items: center;
    width: min(440px, 100%);
    min-height: 52px;
    padding: 4px 4px 4px var(--m-4);
    border-radius: 14px;
    background: var(--opak);
    color: var(--na-opaku);
    box-shadow: var(--tien-2);
    pointer-events: auto;
    animation: prilet var(--pohyb) var(--krivka);
  }
  p {
    flex: 1;
    min-width: 0;
    font-size: var(--p-2);
    font-weight: 500;
    line-height: 1.35;
    overflow-wrap: anywhere;
  }
  .toast button {
    display: grid;
    flex: none;
    place-items: center;
    min-width: var(--dotyk);
    min-height: var(--dotyk);
    border: 0;
    border-radius: 10px;
    background: none;
    color: inherit;
  }
  .toast .akcia {
    padding: 0 var(--m-3);
    text-decoration: underline;
    text-underline-offset: 4px;
    font-weight: 620;
    font-size: var(--p-2);
  }
  .toast button:focus-visible {
    outline-color: currentColor;
  }
  .chyba {
    background: var(--chyba);
    color: var(--papier);
  }
  @keyframes prilet {
    from {
      opacity: 0;
      transform: translateY(16px);
    }
  }
  @media (min-width: 900px) {
    .toasty {
      align-items: flex-end;
      padding-right: var(--m-5);
    }
  }
</style>
