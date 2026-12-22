<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Okrúhly znak člena: farba a prvé písmeno mena. -->
<script lang="ts">
  import { iniciala } from '../lib/text'

  let { meno, farba, velkost = 36 }: { meno: string; farba: number; velkost?: number } = $props()
</script>

<svg width={velkost} height={velkost} viewBox="0 0 36 36" aria-hidden="true" class="f{((farba % 8) + 8) % 8}">
  <circle cx="18" cy="18" r="18" />
  <text x="18" y="24" text-anchor="middle">{iniciala(meno)}</text>
</svg>

<style>
  svg {
    display: block;
    flex: none;
  }
  text {
    fill: #fff;
    font: 700 17px var(--pismo);
  }
  .f0 { fill: var(--f0); }
  .f1 { fill: var(--f1); }
  .f2 { fill: var(--f2); }
  .f3 { fill: var(--f3); }
  .f4 { fill: var(--f4); }
  .f5 { fill: var(--f5); }
  .f6 { fill: var(--f6); }
  .f7 { fill: var(--f7); }
  .f3 text,
  .f6 text,
  .f5 text {
    fill: oklch(22% 0.04 262);
  }
</style>
