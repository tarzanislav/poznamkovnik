<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Cvičná predajňa: rozcestník staníc. Rovnaká v Oddychu aj v samostatnej aplikácii (docs/rozhodnutia/0034). -->
<script lang="ts">
  import type { Okolie } from './pamat'

  let { okolie }: { okolie: Okolie } = $props()
</script>

<main>
  <h1>Cvičná predajňa</h1>
  <p class="tlmene">{okolie.verzia}</p>
</main>

<style>
  main {
    display: grid;
    place-content: center;
    height: 100%;
    text-align: center;
  }
</style>
