<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Lístok po splnenej úlohe: prečo to funguje, pozrieť si to a ďalšia. Esc urobí to isté ako ľavé tlačidlo. -->
<script lang="ts">
  import { obrazokHry } from '../obrazky'
  import { naEsc } from './listok'

  let { nadpis, text, odznak = true, pozriet, dalej }: { nadpis: string; text: string; /** Keď sa to ešte nepodarilo, odznak nie je. */ odznak?: boolean; pozriet: { readonly text: string; readonly klik: () => void }; dalej: { readonly text: string; readonly klik: () => void } } = $props()
</script>

<div class="zaclona">
  <div class="harok" role="dialog" aria-label={nadpis} {@attach naEsc(() => pozriet.klik())}>
    <h2>{#if odznak}<img src={obrazokHry('titul-odznak')} alt="" draggable="false" />{/if}{nadpis}</h2>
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
    grid-template-columns: minmax(0, 1fr);
    place-items: end center;
    padding: 12px;
    pointer-events: none;
  }
  .harok {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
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
    display: flex;
    gap: 10px;
    align-items: center;
    justify-content: center;
    font-size: var(--p-5);
  }
  img {
    flex: none;
    width: 52px;
    height: 52px;
    object-fit: contain;
    filter: var(--cf);
  }
  p {
    color: var(--text-2);
    text-wrap: pretty;
  }
  /* Dlhé slovo na tlačidle: radšej pod seba než cez okraj. */
  .dvojica {
    display: flex;
    flex-wrap: wrap;
    gap: 8px 10px;
  }
  .dvojica .tl {
    flex: 1 1 104px;
    min-width: min-content;
    padding-inline: 10px;
  }
</style>
