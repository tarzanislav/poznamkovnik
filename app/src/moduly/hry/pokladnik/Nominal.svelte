<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Cvičná minca alebo bankovka: farba a číslo sedia so skutočnou, vzhľad zámerne nie (0032). -->
<script lang="ts">
  import { jeBankovka, type Nominal } from '@poznamkovnik/predajna'

  let { n }: { n: Nominal } = $props()

  const cislo = $derived(n >= 100 ? n / 100 : n)
  const druh = $derived(n <= 5 ? 'medena' : n <= 50 ? 'zlata' : n === 100 ? 'euro' : 'dve')
  /** Dva centy sú menšie ako päťdesiat; pomer veľkostí je podľa skutočných mincí. */
  const PRIEMER: Partial<Record<Nominal, number>> = { 1: 0.66, 2: 0.74, 5: 0.84, 10: 0.78, 20: 0.88, 50: 0.96, 100: 0.92, 200: 1 }
</script>

{#if jeBankovka(n)}
  <span class="bankovka b{n}"><b>{cislo}</b><small>€</small></span>
{:else}
  <span class="minca {druh}" style:--d={PRIEMER[n]}><b>{cislo}</b><small>{n >= 100 ? '€' : 'c'}</small></span>
{/if}

<style>
  .bankovka {
    display: flex;
    align-items: baseline;
    justify-content: center;
    gap: 0.1em;
    width: 4.4em;
    aspect-ratio: 1.9;
    padding-top: 0.28em;
    border: 1px solid rgb(0 0 0 / 0.28);
    border-radius: 0.18em;
    background:
      radial-gradient(circle at 82% 50%, rgb(255 255 255 / 0.45) 0 0.62em, transparent 0.66em),
      linear-gradient(100deg, var(--b1), var(--b2));
    color: #1b1b1b;
    box-shadow: 0 1px 2px rgb(0 0 0 / 0.35);
  }
  .b500 { --b1: #c9cec9; --b2: #aeb6b0; }
  .b1000 { --b1: #eaa79b; --b2: #d98474; }
  .b2000 { --b1: #a9c5e6; --b2: #82a8d4; }
  .b5000 { --b1: #f4c48a; --b2: #e6a557; }
  .b10000 { --b1: #b0d7a4; --b2: #8bbf7c; }
  .b20000 { --b1: #f0df8f; --b2: #ddc65e; }
  .b50000 { --b1: #d3b4e0; --b2: #b68fc9; }
  .minca {
    display: flex;
    align-items: center;
    justify-content: center;
    width: calc(2.5em * var(--d));
    aspect-ratio: 1;
    border-radius: 50%;
    color: #1b1508;
    box-shadow:
      inset 0 0 0 0.1em rgb(0 0 0 / 0.22),
      inset 0 0.12em 0.15em rgb(255 255 255 / 0.5),
      0 1px 2px rgb(0 0 0 / 0.4);
  }
  .medena { background: linear-gradient(135deg, #e0a27c, #c07c54); }
  .zlata { background: linear-gradient(135deg, #f0d284, #d3ab4c); }
  .euro { background: radial-gradient(circle, #e9ebe9 0 52%, #e0bd62 54%); }
  .dve { background: radial-gradient(circle, #eecd78 0 52%, #d9dcda 54%); }
  b {
    font: 750 1.1em/1 var(--pismo);
  }
  small {
    font-size: 0.68em;
    font-weight: 700;
  }
</style>
