<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Poznámka alebo zoznam, na ktorý vec odkazuje. Kto ho nevidí (je v cudzích poznámkach), nevidí ani tento riadok. -->
<script lang="ts">
  import type { Poznamka, Pripomienka, Zoznam } from '@poznamkovnik/jadro'
  import { jadro } from '../../lib/app.svelte'
  import { chod } from '../../lib/cesta.svelte'
  import { sleduj } from '../../lib/sleduj.svelte'
  import { txt } from '../../lib/vzhlad.svelte'
  import Ikona from '../../prvky/Ikona.svelte'
  import { nahlad } from '../poznamky/logika'
  import { ptxt } from './texty.svelte'

  let { ciel, zavri, odpoj, pridaj }: { ciel: Pripomienka['ciel']; zavri: () => void; odpoj: () => void; /** Ešte nič nemá; ponúkne sa nová poznámka. */ pridaj?: () => void } = $props()

  const priestory = sleduj(() => jadro().priestory)
  const zaznam = (i: number) => () => {
    const p = priestory.hodnota?.[i]
    return !p || !ciel ? undefined : ciel.druh === 'poznamka' ? p.poznamky.jedna(ciel.id) : ciel.druh === 'zoznam' ? p.zoznamy.hlavicky.jeden(ciel.id) : undefined
  }
  const prvy = sleduj<Poznamka | Zoznam | undefined>(zaznam(0))
  const druhy = sleduj<Poznamka | Zoznam | undefined>(zaznam(1))
  const vec = $derived([prvy.hodnota, druhy.hodnota].find((v) => v && v.zmazane === undefined))
  const nazov = $derived(!vec ? '' : 'uryvok' in vec ? nahlad(vec, txt()).nazov : vec.nazov || txt().nakupy.predvolenyNazov)

  function otvor() {
    const [kam, id] = [ciel!.druh === 'zoznam' ? 'nakupy' : 'poznamky', ciel!.id]
    zavri()
    chod(kam, id)
  }
</script>

{#if ciel && vec}
  <div>
    <span class="popis-pola">{ciel.druh === 'zoznam' ? ptxt().detail.zoznam : ptxt().detail.poznamka}</span>
    <div class="vec">
      <button type="button" class="tl" onclick={otvor}><Ikona meno={ciel.druh === 'zoznam' ? 'nakupy' : 'poznamky'} velkost={22} /><span>{nazov}</span></button>
      <button type="button" class="tl-ikona" aria-label={ptxt().detail.odpojit(nazov)} onclick={odpoj}><Ikona meno="zavriet" velkost={20} /></button>
    </div>
  </div>
{:else if !ciel && pridaj}
  <button type="button" class="tl" onclick={pridaj}><Ikona meno="poznamky" velkost={22} />{ptxt().detail.pridatPoznamku}</button>
{/if}

<style>
  .vec {
    display: flex;
    align-items: center;
    gap: 4px;
  }
  .vec .tl {
    flex: 1;
    justify-content: flex-start;
    min-width: 0;
    text-align: left;
  }
  .vec span {
    min-width: 0;
    overflow-wrap: anywhere;
  }
</style>
