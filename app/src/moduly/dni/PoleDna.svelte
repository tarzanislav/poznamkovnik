<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Deň a mesiac, rok navyše. Pole s dátumom od prehliadača rok žiada, a ten človek často nevie. -->
<script lang="ts" module>
  import { type DenVRoku, jeDenVRoku } from '@poznamkovnik/jadro'

  /** Rok z poľa: `undefined` prázdny, `null` nezmysel alebo budúcnosť. */
  export function rokZPola(text: string): number | undefined | null {
    if (!text.trim()) return undefined
    const rok = Number(text)
    return Number.isInteger(rok) && rok >= 1900 && rok <= new Date().getFullYear() ? rok : null
  }
  /** Prázdny deň je v poriadku, polovičný alebo 31. február nie. */
  export const denZPola = (den: string): DenVRoku | undefined | null => (den === '' ? undefined : jeDenVRoku(den) ? den : null)
</script>

<script lang="ts">
  import { menoMesiaca } from '../../lib/cas'
  import { txt } from '../../lib/vzhlad.svelte'
  import { dtxt } from './texty.svelte'

  let {
    nazov,
    den = $bindable(),
    rok = $bindable(),
    popisRoku,
  }: { nazov: string; /** `MM-DD`, prázdne, alebo neúplné, ktoré `denZPola` odmietne. */ den: string; /** Chýba, keď sa na rok netreba pýtať. */ rok?: string; popisRoku?: string } = $props()

  /* svelte-ignore state_referenced_locally */
  let [mesiac, cislo] = $state(den.split('-').map((x) => String(Number(x))).concat('').slice(0, 2) as [string, string])
  const popis = $props.id()

  function zmen() {
    den = !mesiac && !cislo ? '' : `${mesiac.padStart(2, '0')}-${cislo.padStart(2, '0')}`
  }
</script>

<fieldset>
  <legend class="popis-pola">{nazov}</legend>
  <div>
    <label class="den"><span class="len-citacka">{dtxt().clovek.den}</span>
      <select class="pole" bind:value={cislo} onchange={zmen}>
        <option value="">{dtxt().clovek.den}</option>
        {#each { length: 31 } as _, i (i)}<option value={String(i + 1)}>{i + 1}.</option>{/each}
      </select>
    </label>
    <label class="mesiac"><span class="len-citacka">{dtxt().clovek.mesiac}</span>
      <select class="pole" bind:value={mesiac} onchange={zmen}>
        <option value="">{dtxt().clovek.mesiac}</option>
        {#each { length: 12 } as _, i (i)}<option value={String(i + 1)}>{menoMesiaca(i + 1, txt())}</option>{/each}
      </select>
    </label>
    {#if rok !== undefined}
      <label class="rok"><span class="len-citacka">{dtxt().clovek.rok}</span><input class="pole" bind:value={rok} inputmode="numeric" maxlength="4" autocomplete="off" placeholder={dtxt().clovek.rok} aria-describedby={popisRoku ? popis : undefined} /></label>
    {/if}
  </div>
  {#if popisRoku}<p class="male tlmene" id={popis}>{popisRoku}</p>{/if}
</fieldset>

<style>
  fieldset {
    min-width: 0;
    margin: 0;
    padding: 0;
    border: 0;
  }
  div {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }
  .den {
    flex: 1 1 4.6rem;
  }
  .mesiac {
    flex: 2 1 8rem;
  }
  .rok {
    flex: 1 1 5rem;
  }
  p {
    margin-top: 6px;
  }
</style>
