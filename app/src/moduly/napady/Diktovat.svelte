<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Tlačidlo s mikrofónom pri poli. Aplikácia reč nerozpoznáva a zvuk nepočuje: tlačidlo len zameria pole a povie, kde má
     klávesnica tohto zariadenia mikrofón. Kde žiadny nie je, tlačidlo sa neukáže. -->
<script lang="ts" module>
  export const KLUC_DIKTOVANIA = 'm3.diktovanie'
  const KLUC_NAVODU = 'm3.navod'
</script>

<script lang="ts">
  import { jadro } from '../../lib/app.svelte'
  import { sleduj } from '../../lib/sleduj.svelte'
  import Ikona from '../../prvky/Ikona.svelte'
  import { sposobDiktovania } from './logika'
  import { ntxt } from './texty.svelte'

  let { pole, navod = $bindable() }: { pole: () => HTMLElement; /** Ukázať návod (NavodDiktovania.svelte)? */ navod: boolean } = $props()

  const { nastavenia } = jadro()
  const zapnute = sleduj(() => nastavenia.zariadenie(KLUC_DIKTOVANIA, true))
  const videny = sleduj(() => nastavenia.zariadenie(KLUC_NAVODU, false))
  const sposob = sposobDiktovania(navigator)

  function diktuj() {
    const bolo = document.activeElement === pole()
    pole().focus()
    // Prvý raz vždy; potom vtedy, keď by ťuknutie inak nič neurobilo.
    if (!videny.hodnota) {
      navod = true
      void nastavenia.nastavZariadenie(KLUC_NAVODU, true).catch(() => {})
    } else if (bolo) navod = !navod
  }
  // Ťuknutie nesmie poľu vziať fokus, inak by sa klávesnica telefónu schovala a znova vysunula.
  const drz = (e: Event) => e.preventDefault()
</script>

{#if sposob && zapnute.hodnota}
  <button type="button" class="tl-ikona" aria-label={ntxt().diktovanie.tlacidlo} title={ntxt().diktovanie.tlacidlo} aria-expanded={navod} onpointerdown={drz} onmousedown={drz} onclick={diktuj}><Ikona meno="mikrofon" /></button>
{/if}

<style>
  button {
    width: 48px;
    height: 48px;
  }
</style>
