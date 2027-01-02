<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Kláves pokladnice. Farba hovorí, čo kláves robí: zelená potvrdí a prijme, červená ruší, jantárová mení cenu alebo
     množstvo, modrá je platba bez hotovosti. -->
<script lang="ts">
  import type { Snippet } from 'svelte'

  let {
    farba = 'siva', velky = false, vypnuty = false, popis, stlac, children,
  }: { farba?: 'cislo' | 'siva' | 'zelena' | 'cervena' | 'jantar' | 'modra'; velky?: boolean; vypnuty?: boolean; popis?: string; stlac: () => void; children: Snippet } = $props()
</script>

<!-- Fokus na klávese by po Entri z čítačky stlačil ten istý kláves znova, preto si ho ťuknutie neberie. -->
<button class={farba} class:velky disabled={vypnuty} aria-label={popis} onmousedown={(e) => e.preventDefault()} onclick={stlac}><span>{@render children()}</span></button>

<style>
  button {
    display: grid;
    place-items: center;
    min-width: 0;
    min-height: var(--vyska-klavesu, 2.7em);
    padding: 0.2em 0.35em 0.38em;
    border: 0;
    border-radius: 0.5em;
    background: linear-gradient(var(--k1), var(--k2));
    box-shadow:
      inset 0 1px 0 rgb(255 255 255 / 0.22),
      inset 0 -0.18em 0 rgb(0 0 0 / 0.28),
      0 0.12em 0.2em rgb(0 0 0 / 0.35);
    color: var(--kt);
    font: 600 1em/1.12 var(--pismo);
    text-align: center;
    touch-action: manipulation;
    cursor: pointer;
  }
  button:active:not(:disabled) {
    padding: 0.32em 0.35em 0.26em;
    box-shadow:
      inset 0 0.12em 0.25em rgb(0 0 0 / 0.4),
      inset 0 -0.05em 0 rgb(0 0 0 / 0.2);
  }
  button:focus-visible {
    outline: 3px solid #ffd58a;
    outline-offset: 2px;
  }
  button:disabled {
    background: #2b3531;
    box-shadow: none;
    color: #84938c;
    cursor: default;
  }
  span {
    max-width: 100%;
    overflow-wrap: anywhere;
    hyphens: auto;
  }
  .velky {
    font-size: 1.28em;
  }
  .cislo {
    --k1: #f6f7f4;
    --k2: #dfe3dd;
    --kt: #17201c;
    font-size: 1.55em;
    font-variant-numeric: tabular-nums;
  }
  .siva {
    --k1: #55645d;
    --k2: #43514a;
    --kt: #fff;
  }
  .zelena {
    --k1: #22855a;
    --k2: #1a6d49;
    --kt: #fff;
  }
  .cervena {
    --k1: #b8443a;
    --k2: #9c342b;
    --kt: #fff;
  }
  .jantar {
    --k1: #f6c071;
    --k2: #e7a54b;
    --kt: #2a1c05;
  }
  .modra {
    --k1: #2f6fb4;
    --k2: #245a96;
    --kt: #fff;
  }
</style>
