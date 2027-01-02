<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Pás hráča pri doske: obrázok, meno, kto je na ťahu a čo má (zobraté figúrky, body, karty). -->
<script lang="ts">
  import type { Snippet } from 'svelte'
  import { obrazokZvierata } from '../../../lib/zvierata'
  import { obrazok } from '../obrazky'
  import type { Hrac } from '../rozhranie'

  let { hrac, pocitac = false, naTahu, premysla = false, popis, children }: { hrac: Hrac; pocitac?: boolean; naTahu: boolean; premysla?: boolean; /** Text pre čítačku, keď je na ťahu. */ popis: string; children?: Snippet } = $props()
  const meno = $derived(hrac.meno.slice(0, 1).toLocaleUpperCase() + hrac.meno.slice(1))
  const obraz = $derived(pocitac ? obrazok('symbol-pocitac') : obrazokZvierata(hrac.zviera))
</script>

<div class="hrac f{hrac.farba}" class:naTahu>
  <span class="tvar">{#if obraz}<img src={obraz} alt="" draggable="false" />{:else}{meno.slice(0, 1)}{/if}</span>
  <span class="meno">{meno}</span>
  {#if premysla}<span class="bodky" aria-hidden="true"><i></i><i></i><i></i></span>{/if}
  <span class="ma">{@render children?.()}</span>
  <span class="len-citacka" aria-live="polite">{naTahu ? popis : ''}</span>
</div>

<style>
  .hrac {
    display: flex;
    align-items: center;
    gap: 8px;
    min-width: 0;
    min-height: 44px;
    padding: 4px 12px 4px 5px;
    border-radius: 16px;
    background: var(--papier);
    box-shadow: var(--hrana), var(--tien-1);
    color: var(--text-2);
    transition: box-shadow var(--pohyb), color var(--pohyb);
  }
  .naTahu {
    box-shadow: var(--hrana), var(--tien-2), inset 0 0 0 2px var(--f-chrbat);
    color: var(--text);
  }
  .tvar {
    display: grid;
    flex: none;
    place-items: center;
    width: 36px;
    height: 36px;
    border-radius: 12px;
    background: var(--f-plocha);
    font-size: min(1em, 18px);
    font-weight: 700;
    line-height: 1;
  }
  .tvar img {
    width: 30px;
    filter: var(--cf);
  }
  .naTahu .tvar {
    animation: ozvi calc(var(--pohyb) * 1.8) var(--krivka);
  }
  .meno {
    overflow: hidden;
    font-size: min(var(--p-3), 4.4vw);
    font-weight: 620;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .ma {
    display: flex;
    flex: 1 0 auto;
    align-items: center;
    justify-content: flex-end;
    min-width: 0;
  }
  .bodky {
    display: flex;
    gap: 3px;
  }
  .bodky i {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: var(--f-chrbat);
    animation: bodka calc(var(--pohyb) * 3.8) ease-in-out infinite;
  }
  .bodky i:nth-child(2) {
    animation-delay: 150ms;
  }
  .bodky i:nth-child(3) {
    animation-delay: 300ms;
  }
  @keyframes bodka {
    40% {
      transform: translateY(-4px);
    }
    70% {
      transform: none;
    }
  }
  @keyframes ozvi {
    40% {
      transform: scale(1.14) rotate(-5deg);
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .bodky i,
    .naTahu .tvar {
      animation-name: none;
    }
  }
  @media (min-width: 900px) {
    .meno {
      font-size: var(--p-3);
    }
  }
  /* Telefón naležato: pás je úzky, vedľa mena sú ešte kamene. */
  @media (max-height: 500px) and (max-width: 899px) {
    .meno {
      font-size: min(var(--p-3), 15.5px);
    }
  }
</style>
