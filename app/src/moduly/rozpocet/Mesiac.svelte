<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Mesiac na prvý pohľad: koľko ostáva, koľko prišlo a koľko sa minulo. Kto príjmy nezapisuje, vidí len, čo minul. -->
<script lang="ts">
  import type { Mena, MesiacRozpoctu, PrehladMesiaca } from '@poznamkovnik/jadro'
  import { txt } from '../../lib/vzhlad.svelte'
  import Ikona from '../../prvky/Ikona.svelte'
  import { menoObdobia, sumaSoZnamienkom } from './logika'
  import { btxt } from './texty.svelte'

  let { mesiac, prehlad, mena, inaMena, posun = $bindable() }: { mesiac: MesiacRozpoctu; prehlad: PrehladMesiaca; mena: Mena; inaMena: boolean; /** 0 je tento mesiac, −1 minulý. */ posun: number } = $props()
  const suma = (n: number) => sumaSoZnamienkom(n, mena, txt().kod)
</script>

<section class="harok mesiac" aria-label={menoObdobia(mesiac, txt())}>
  <div class="listuj">
    <button class="tl-ikona" aria-label={btxt().mesiac.predosly} onclick={() => posun--}><Ikona meno="dozadu" /></button>
    <h2 aria-live="polite">{menoObdobia(mesiac, txt())}</h2>
    <button class="tl-ikona" aria-label={btxt().mesiac.dalsi} onclick={() => posun++}><Ikona meno="dalej" /></button>
  </div>
  <p class="hlavna"><span>{prehlad.ostava === undefined ? btxt().mesiac.minute : btxt().mesiac.ostava}</span> <b class="cisla" data-suma={prehlad.ostava === undefined ? 'minute' : 'ostava'}>{suma(prehlad.ostava ?? prehlad.minute)}</b></p>
  {#if prehlad.ostava !== undefined}
    <dl>
      <div><dt>{btxt().mesiac.prijate}</dt><dd class="cisla" data-suma="prijate">{suma(prehlad.prijate)}</dd></div>
      <div><dt>{btxt().mesiac.minute}</dt><dd class="cisla" data-suma="minute">{suma(prehlad.minute)}</dd></div>
    </dl>
  {/if}
  {#if inaMena}<p class="male pozn">{btxt().mesiac.inaMena}</p>{/if}
  {#if posun !== 0}<button class="tl tiche tento" onclick={() => (posun = 0)}>{btxt().mesiac.tento}</button>{/if}
</section>

<style>
  .mesiac {
    padding: 4px 4px var(--m-4);
    text-align: center;
  }
  .listuj {
    display: flex;
    align-items: center;
  }
  h2 {
    flex: 1;
    min-width: 0;
    font-size: min(var(--p-3), 6.4vw);
  }
  .hlavna {
    display: grid;
    color: var(--text-2);
  }
  b {
    color: var(--text);
    font-size: min(2.25rem, 12vw);
    font-weight: 680;
    letter-spacing: -0.02em;
    line-height: 1.2;
    overflow-wrap: anywhere;
  }
  dl {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 4px var(--m-6);
    margin: 10px var(--m-3) 0;
  }
  dt {
    color: var(--text-2);
    font-size: var(--p-2);
  }
  dd {
    margin: 0;
    font-weight: 590;
  }
  .pozn {
    margin: 8px var(--m-3) 0;
    color: var(--text-2);
  }
  .tento {
    margin-top: 6px;
  }
</style>
