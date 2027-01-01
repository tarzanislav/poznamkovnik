<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Lístok po splnenej úlohe: prečo to funguje, pozrieť si to a ďalšia. Esc urobí to isté ako ľavé tlačidlo. -->
<script lang="ts">
  import { naEsc } from './listok'

  let { nadpis, text, pozriet, dalej }: { nadpis: string; text: string; pozriet: { readonly text: string; readonly klik: () => void }; dalej: { readonly text: string; readonly klik: () => void } } = $props()
</script>

<div class="zaclona">
  <div class="harok" role="dialog" aria-label={nadpis} {@attach naEsc(() => pozriet.klik())}>
    <h2>{nadpis}</h2>
    <p>{text}</p>
    <div class="dvojica">
      <button type="button" class="tl" onclick={pozriet.klik}>{pozriet.text}</button>
      <button type="button" class="tl hlavne" {@attach (b: HTMLElement) => b.focus({ preventScroll: true })} onclick={dalej.klik}>{dalej.text}</button>
    </div>
  </div>
</div>

<style>
  .zaclona {
    position: absolute;
    inset: 0;
    z-index: 5;
    display: grid;
    place-items: end center;
    padding: 12px;
    pointer-events: none;
  }
  .harok {
    display: grid;
    gap: 10px;
    width: min(100%, 420px);
    padding: 18px;
    border-radius: 24px;
    box-shadow: var(--hrana), var(--tien-3, var(--tien-2));
    text-align: center;
    pointer-events: auto;
  }
  h2,
  p {
    margin: 0;
  }
  h2 {
    font-size: var(--p-5);
  }
  p {
    color: var(--text-2);
    text-wrap: pretty;
  }
  .dvojica {
    display: flex;
    gap: 10px;
  }
  .dvojica .tl {
    flex: 1;
  }
</style>
