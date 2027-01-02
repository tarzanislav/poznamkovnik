<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Tlačidlo pod hracím stolom: ikona a slovo pod ňou. Zapnuteľné (ceruzka) dostane `stlacene`. -->
<script lang="ts">
  import IkonaHry from './IkonaHry.svelte'
  import type { MenoIkonyHry } from './ikony'

  let { ikona, text, klik, vypnute = false, stlacene, pocet }: { ikona: MenoIkonyHry; text: string; klik: () => void; vypnute?: boolean; stlacene?: boolean; /** Číslo v rohu, napr. koľko pomocí ostáva. */ pocet?: number } = $props()
</script>

<button type="button" class:stlacene onclick={klik} disabled={vypnute} aria-pressed={stlacene}>
  <IkonaHry meno={ikona} velkost={24} />
  <span class="slovo">{text}</span>
  {#if pocet !== undefined}<span class="pocet cisla">{pocet}</span>{/if}
</button>

<style>
  button {
    position: relative;
    display: flex;
    flex: 1 1 0;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 2px;
    min-width: 0;
    max-width: 132px;
    min-height: 52px;
    padding: 6px 4px 5px;
    border: 0;
    border-radius: 16px;
    background: var(--lesk), var(--papier);
    box-shadow: var(--hrana), var(--tien-2);
    color: var(--text-2);
    transition: transform var(--rychlo) var(--krivka);
  }
  button:active:not(:disabled) {
    box-shadow: var(--vtlacene);
    transform: translateY(1px) scale(0.98);
  }
  button:disabled {
    background: var(--papier-2);
    box-shadow: none;
    color: var(--text-3);
    cursor: default;
  }
  button:disabled :global(svg) {
    opacity: 0.55;
  }
  .stlacene {
    background: var(--lesk-pera), var(--pero);
    color: var(--na-pere);
  }
  .slovo {
    max-width: 100%;
    font-size: min(0.8125rem, 3.7vw);
    font-weight: 590;
    line-height: 1.15;
  }
  .pocet {
    position: absolute;
    top: 4px;
    right: 8px;
    font-size: 0.75rem;
    font-weight: 700;
  }
  /* Na najužšom telefóne a pri veľkom písme dostane dlhšie slovo širšie tlačidlo, aby sa nezlomilo. */
  @media (max-width: 359px), (max-width: 20em) {
    button {
      flex-basis: auto;
      min-width: 44px;
      padding-inline: 2px;
    }
  }
  /* Päť a viac tlačidiel vedľa seba na telefóne: dlhšie slovo (Сохранить) si vezme viac miesta od kratších. */
  @media (max-width: 479px) {
    button:nth-last-child(n + 5),
    :global(:nth-last-child(n + 5)) ~ button {
      flex-basis: auto;
      min-width: 44px;
      padding-inline: 2px;
    }
  }
  /* Telefón naležato má nástroje v úzkom stĺpci vedľa plochy, aj pri veľkom písme má ostať slovo celé. */
  @media (max-height: 500px) and (max-width: 899px) {
    button {
      flex-basis: auto;
      min-width: 44px;
      padding-inline: 2px;
    }
  }
  @media (min-width: 900px) {
    .slovo {
      font-size: min(0.8125rem, 15px);
    }
  }
</style>
