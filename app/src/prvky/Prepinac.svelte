<!-- SPDX-License-Identifier: MPL-2.0
     Podľa projektu Kometa, © 2026 tarzanislav, licencia MIT (ui/src/components/Prepinac.svelte).
     Zmenené: celý riadok je jedno tlačidlo s dotykovou plochou aspoň 44 px. -->
<script lang="ts">
  import type { Snippet } from 'svelte'

  let {
    zapnute = $bindable(false),
    nazov,
    popis = '',
    zmena,
    znak,
  }: { zapnute?: boolean; nazov: string; popis?: string; zmena?: (v: boolean) => void; /** Obrázok pred názvom. */ znak?: Snippet } = $props()

  function prepni() {
    zapnute = !zapnute
    zmena?.(zapnute)
  }
</script>

<button class:so-znakom={znak} type="button" role="switch" aria-checked={zapnute} onclick={prepni}>
  {#if znak}<span class="znak">{@render znak()}</span>{/if}
  <span class="text">
    <span class="nazov">{nazov}</span>
    {#if popis}<span class="male tlmene">{popis}</span>{/if}
  </span>
  <span class="draha"><span class="gulicka"></span></span>
</button>

<style>
  button {
    display: flex;
    align-items: center;
    gap: var(--m-3);
    width: 100%;
    min-height: var(--dotyk);
    padding: var(--m-2) 0;
    border: 0;
    background: none;
    text-align: left;
  }
  /* Pri veľkom písme na malom telefóne potrebuje celú šírku text. Len so znakom: kontajner nemá šírku podľa obsahu, takže vo
     vystredenom bloku (upozornenia pri pripomienkach) by sa prepínač zložil na nulu. */
  .so-znakom {
    container: prepinac / inline-size;
  }
  @container prepinac (width < 17rem) {
    .znak {
      display: none;
    }
  }
  .text {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-width: 0;
  }
  .nazov {
    /* Vedľa prepínača sa aj pri dvojnásobnom písme na úzkom telefóne musí zmestiť celé slovo. */
    font-size: min(1em, 8.2vw);
    font-weight: 590;
  }
  .draha {
    position: relative;
    flex: none;
    width: 50px;
    height: 30px;
    border: 1.5px solid var(--obrys);
    border-radius: 999px;
    background: var(--papier-2);
    transition: background-color var(--rychlo);
    box-shadow: var(--vtlacene);
  }
  .gulicka {
    position: absolute;
    top: 3px;
    left: 3px;
    width: 21px;
    height: 21px;
    border-radius: 50%;
    background: var(--text-3);
    transition: transform var(--pohyb) var(--krivka);
    box-shadow: var(--tien-2);
  }
  [aria-checked='true'] .draha {
    border-color: var(--pero);
    background: var(--pero);
  }
  [aria-checked='true'] .gulicka {
    background: var(--na-pere);
    transform: translateX(20px);
  }
</style>
