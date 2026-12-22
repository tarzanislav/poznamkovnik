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
  circle {
    fill: var(--f-plocha);
  }
  text {
    fill: var(--text);
    font: 600 16px var(--pismo);
  }
</style>
