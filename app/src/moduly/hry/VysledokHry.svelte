<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Výsledok nad stolom: obrázok, číslo, vlastný najlepší výsledok a dve tlačidlá. Nič sa nikam neposiela. -->
<script lang="ts">
  import { zameraj } from '../../lib/zameraj'
  import { obrazok, obrazokHry } from './obrazky'
  import type { Hra, Vysledok } from './rozhranie'
  import { htxt } from './texty.svelte'
  import { casom } from './zaznam'

  let { hra, vysledok, znova, ine }: { hra: Hra; vysledok: Vysledok & { readonly najlepsi?: number; readonly novy: boolean }; znova: () => void; ine: () => void } = $props()

  const t = $derived(htxt().obal)
  const cislo = (n: number) => (hra.vysledok === 'cas' ? casom(n) : hra.vysledok === 'tahy' ? t.tahov(n) : t.bodov(n))
  const obraz = $derived(vysledok.vyhra || vysledok.novy ? (obrazokHry('vec-pohar') ?? obrazok('pochvala-super')) : obrazok('pochvala-kratky-oddych'))
  let nadpis: HTMLElement
  $effect(() => zameraj(nadpis))
</script>

<div class="zaclona" role="dialog" aria-modal="true" aria-labelledby="vysledok-nadpis">
  <div class="karta">
    <span class="obraz"><i></i><img src={obraz} alt="" draggable="false" /></span>
    <h2 id="vysledok-nadpis" bind:this={nadpis} tabindex="-1">{vysledok.nadpis ?? (vysledok.vyhra ? t.vyhra : t.prehra)}</h2>
    {#if vysledok.hodnota !== undefined}<p class="cislo cisla">{cislo(vysledok.hodnota)}</p>{/if}
    {#if vysledok.novy}<p class="novy">{t.novyNajlepsi}</p>
    {:else if vysledok.najlepsi !== undefined}<p class="tlmene cisla">{t.najlepsi(cislo(vysledok.najlepsi))}</p>{/if}
    {#if vysledok.pomoci}<p class="text">{t.sPomocou(vysledok.pomoci)}</p>{/if}
    {#if vysledok.text}<p class="text">{vysledok.text}</p>{/if}
    <button class="tl hlavne siroke" onclick={znova}>{t.esteRaz}</button>
    <button class="tl siroke" onclick={ine}>{t.zmenit}</button>
  </div>
</div>

<style>
  .zaclona {
    position: absolute;
    inset: 0;
    z-index: 3;
    display: grid;
    align-items: center;
    justify-items: center;
    overflow-y: auto;
    padding: 76px var(--m-4) var(--m-4);
    background: var(--zaclona);
    animation: ukaz var(--pohyb) var(--krivka);
  }
  .karta {
    display: grid;
    justify-items: center;
    gap: var(--m-2);
    width: min(100%, 330px);
    padding: 0 var(--m-5) var(--m-5);
    border-radius: 28px;
    background: var(--papier);
    background-image: var(--povrch);
    box-shadow: var(--hrana), var(--tien-3);
    text-align: center;
    animation: vyskoc calc(var(--pohyb) * 1.8) cubic-bezier(0.2, 1.5, 0.4, 1);
  }
  .obraz {
    position: relative;
    display: grid;
    place-items: center;
    width: 132px;
    height: 112px;
    margin-top: -36px;
  }
  /* Teplá žiara za obrázkom, aby cena svietila. */
  .obraz i {
    position: absolute;
    inset: -34px;
    border-radius: 50%;
    background: radial-gradient(closest-side, oklch(90% calc(0.13 * var(--cs)) 90 / 0.8), transparent);
  }
  img {
    position: relative;
    width: 124px;
    aspect-ratio: 1;
    object-fit: contain;
    filter: var(--cf);
  }
  h2 {
    font-size: min(var(--p-5), 9vw);
  }
  .cislo {
    font-size: min(var(--p-6), 12vw);
    font-weight: 700;
    line-height: 1.1;
  }
  .novy {
    padding: 4px 14px;
    border-radius: 999px;
    background: var(--pero-jemne);
    color: var(--pero);
    font-weight: 640;
  }
  .text {
    color: var(--text-2);
    text-wrap: balance;
  }
  .tl {
    margin-top: 4px;
  }
  .tl.hlavne {
    margin-top: var(--m-3);
  }
  @keyframes ukaz {
    from {
      opacity: 0;
    }
  }
  @keyframes vyskoc {
    from {
      opacity: 0;
      transform: translateY(30px) scale(0.86);
    }
  }
</style>
