<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Nálepka: obrázok s bielym okrajom ako vystrihnutý z hárku a trochu nakrivo. Naklonenie a farbu určuje miesto, preto ju všetci vidia rovnakú. -->
<script lang="ts">
  import { jeSymbol } from '../../../lib/symboly'
  import Symbol from '../../../prvky/Symbol.svelte'

  let { id, miesto = '1', mala = false, rovno = false }: { /** Z novšej verzie môže byť neznáma, vtedy je to hviezda. */ id: string; miesto?: string; /** V rade: namiesto okraja biely krúžok. */ mala?: boolean; rovno?: boolean } = $props()
  const cislo = $derived([...`${id}${miesto}`].reduce((s, z) => (s * 31 + z.codePointAt(0)!) % 997, 7))
</script>

<span class="nalepka" class:mala style:--otoc="{rovno ? 0 : (cislo % 19) - 9}deg"><span class="obraz"><Symbol meno={jeSymbol(id) ? id : 'hviezda'} farba={cislo % 7} /></span></span>

<style>
  .nalepka {
    --okraj: oklch(99% 0.004 90);
    display: block;
    width: 100%;
    aspect-ratio: 1;
    padding: 5%;
    transform: rotate(var(--otoc));
  }
  .nalepka:not(.mala) {
    filter: drop-shadow(1.8px 0 0 var(--okraj)) drop-shadow(-1.8px 0 0 var(--okraj)) drop-shadow(0 1.8px 0 var(--okraj)) drop-shadow(0 -1.8px 0 var(--okraj)) drop-shadow(0 1px 1.5px oklch(0% 0 0 / 0.42));
  }
  .mala {
    padding: 13%;
    border-radius: 50%;
    background: var(--okraj);
    box-shadow: 0 1px 2px oklch(0% 0 0 / 0.3);
  }
  .obraz {
    display: block;
    filter: var(--cf);
  }
</style>
