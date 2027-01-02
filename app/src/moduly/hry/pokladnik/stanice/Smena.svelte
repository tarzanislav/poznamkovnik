<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Koniec cudzej smeny: spočítať zásuvku a v dokladoch nájsť, pri ktorom zákazníkovi vznikol rozdiel. -->
<script lang="ts">
  import { type Hotovost, hodnotaHotovosti, type Odpoved, spocitajSmenu, type ZadanieSmeny } from '@poznamkovnik/predajna'
  import Prepocet from '../Prepocet.svelte'
  import { eur, ptxt } from '../texty.svelte'
  import Pracovisko from './Pracovisko.svelte'

  let { z, odovzdaj }: { z: ZadanieSmeny; odovzdaj: (a: Odpoved) => void } = $props()

  const t = $derived(ptxt().smenaUloha)
  let napocitane = $state.raw<Hotovost>({})
  let spocitane = $state(false)
  let chybny = $state<string | null>()
  const u = $derived(spocitajSmenu(z.pokladnica, napocitane, z.koniec))
  const hotovostou = $derived(z.pokladnica.doklady.filter((d) => d.prijate > 0))
</script>

<Pracovisko
  nadpis={t.nadpis} veta={spocitane ? t.vetaDoklady : t.veta} pata={spocitane ? t.odovzdat : t.dalej} hotovo={spocitane ? chybny !== undefined : hodnotaHotovosti(napocitane) > 0}
  odovzdaj={() => (spocitane ? odovzdaj({ stanica: 'smena', napocitane, chybny: chybny ?? null }) : (spocitane = true))}
>
  {#if !spocitane}<div class="uzko"><Prepocet zasuvka={z.pokladnica.zasuvka} bind:napocitane /></div>
  {:else if u.ok}
    <dl class="pk-karta pk-udaje">
      <dt>{t.malo}</dt><dd>{eur(u.hodnota.ocakavane)}</dd><dt>{t.je}</dt><dd>{eur(u.hodnota.napocitane)}</dd>
      <dt>{u.hodnota.rozdiel < 0 ? ptxt().uzavierka.manko : ptxt().uzavierka.prebytok}</dt><dd>{eur(Math.abs(u.hodnota.rozdiel))}</dd>
    </dl>
    <button class="pk-tl znova" onclick={() => (spocitane = false)}>{t.znova}</button>
    <div class="doklady">
      {#each hotovostou as d (d.cislo)}
        <button class="pk-karta" aria-pressed={chybny === d.cislo} onclick={() => (chybny = d.cislo)}>
          <b>{d.cislo.slice(9)} · {d.cas.slice(11, 16)}</b>
          <dl class="pk-udaje"><dt>{ptxt().paragon.naUhradu}</dt><dd>{eur(d.spolu + d.zaokruhlenie)}</dd><dt>{ptxt().paragon.prijate}</dt><dd>{eur(d.prijate)}</dd><dt>{t.vydane}</dt><dd>{eur(hodnotaHotovosti(d.vydane))}</dd></dl>
        </button>
      {/each}
      <button class="pk-karta ziadny" aria-pressed={chybny === null} onclick={() => (chybny = null)}><b>{t.ziadny}</b></button>
    </div>
  {/if}
</Pracovisko>

<style>
  .uzko {
    max-width: 44em;
    margin: 0 auto;
  }
  .znova {
    margin: 0.6em 0;
  }
  .doklady {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(100%, 16em), 1fr));
    gap: 0.6em;
  }
  .doklady .pk-karta {
    border: 3px solid transparent;
    font: inherit;
    text-align: left;
    cursor: pointer;
  }
  .doklady .pk-karta[aria-pressed='true'] {
    border-color: #c77a12;
    background: #fbe6c2;
  }
  .ziadny {
    align-content: center;
  }
  button:focus-visible {
    outline: 3px solid #ffd58a;
  }
</style>
