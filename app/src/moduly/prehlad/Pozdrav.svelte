<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Kresba pri pozdrave podľa dennej doby; na Vianoce, na Silvestra a v deň narodenín je sviatočná. Stojí vedľa textu, nikdy
     pod ním. Kým sa nestiahne (prvýkrát bez internetu), zastúpi ju dlaždica s dennou dobou. -->
<script lang="ts" module>
  const DLAZDICE = import.meta.glob<string>('../../obrazky/blok-*.svg', { eager: true, query: '?url', import: 'default' })
</script>

<script lang="ts">
  import Kresba from '../../prvky/Kresba.svelte'
  import ZnakCasti from '../../prvky/ZnakCasti.svelte'

  let { dnes, hodina, narodeniny }: { /** RRRR-MM-DD */ dnes: string; hodina: number; narodeniny: boolean } = $props()

  /** Rovnaké hranice má slovo pozdravu (texty/prehlad). */
  const cas = $derived(hodina >= 5 && hodina < 9 ? 'rano' : hodina >= 9 && hodina < 18 ? 'den' : 'vecer')
  const kresba = $derived(narodeniny ? 'oslava' : /-12-(24|25|26|31)$/.test(dnes) ? 'sviatok' : hodina >= 22 || hodina < 5 ? 'noc' : cas)
</script>

<div>
  <Kresba meno="pozdrav-{kresba}" velkost={104} scena>
    {#snippet inak()}<ZnakCasti cast={cas} subor={DLAZDICE[`../../obrazky/blok-${cas}.svg`]!} velkost={56} />{/snippet}
  </Kresba>
</div>

<style>
  /* Najprv dátum („23. septembra“ sa nesmie zlomiť), kresba má, čo zvýši; keď je toho málo, nie je vôbec: násobok tisícom
     urobí z chýbajúceho miesta nulu a rem počíta aj so zväčšeným písmom. */
  div {
    display: grid;
    flex: none;
    place-items: center;
    width: clamp(0px, calc((100% - 15.5rem) * 1000), min(100% - 11.4rem, 152px));
    overflow: hidden;
  }
  div :global(.kresba) {
    height: auto;
    width: 100%;
    max-height: 124px;
  }
</style>
