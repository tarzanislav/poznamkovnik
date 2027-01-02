<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Zákazník: z dobrých aj zlých krokov poskladať postup. Ťuknutie krok pridá na koniec, druhé ho odoberie. -->
<script lang="ts">
  import type { Odpoved, Predajna, ZadanieZakaznika } from '@poznamkovnik/predajna'
  import Ikona from '../../../../prvky/Ikona.svelte'
  import { obrazokPredajne } from '../obrazky'
  import { nazovTovaru, situacia, slovo } from '../obsah'
  import { ptxt } from '../texty.svelte'
  import Pracovisko from './Pracovisko.svelte'

  let { z, o, odovzdaj }: { z: ZadanieZakaznika; o: Predajna; odovzdaj: (a: Odpoved) => void } = $props()

  const t = $derived(ptxt().zakaznik)
  let kolky = $state(0)
  // svelte-ignore state_referenced_locally
  let kroky = $state<string[][]>(z.situacie.map(() => []))
  const s = $derived(z.situacie[kolky]!)
  const moje = $derived(kroky[kolky]!)
  const podoba = $derived(obrazokPredajne(s.obraz))
  const posledna = $derived(kolky === z.situacie.length - 1)
  const prepni = (k: string): void => void (kroky[kolky] = moje.includes(k) ? moje.filter((x) => x !== k) : [...moje, k])
  const dalej = (): void => (posledna ? odovzdaj({ stanica: 'zakaznik', kroky: $state.snapshot(kroky) }) : void kolky++)
</script>

<Pracovisko nadpis={situacia(s.id).nazov} veta={t.veta} vpravo={`${kolky + 1}/${z.situacie.length}`} pata={posledna ? t.odovzdat : t.dalsi} hotovo={moje.length > 0} odovzdaj={dalej}>
  <div class="scena">
    <span class="podoba">{#if podoba}<img src={podoba} alt="" />{:else}<Ikona meno="clovek" velkost={56} />{/if}</span>
    <p class="bublina">{situacia(s.id).povie}{#if s.tovar}{' '}<b>({nazovTovaru(o, s.tovar)})</b>{/if}</p>
  </div>
  <div class="moznosti">
    {#each s.moznosti as k (k)}
      {@const i = moje.indexOf(k)}
      <button aria-pressed={i >= 0} onclick={() => prepni(k)}><span class="kolky">{i >= 0 ? i + 1 : ''}</span>{slovo('kroky', k)}</button>
    {/each}
  </div>
</Pracovisko>

<style>
  .scena {
    display: flex;
    align-items: center;
    gap: 1em;
    padding: 0.8em;
    border-radius: 0.7em;
    background: #26312c;
  }
  .podoba {
    display: grid;
    flex: none;
    place-items: center;
    width: 9em;
    height: 9em;
    color: #c9d7cf;
  }
  img {
    width: 100%;
    height: 100%;
    object-fit: contain;
  }
  .bublina {
    padding: 0.7em 1.1em;
    border-radius: 1.1em 1.1em 1.1em 0.2em;
    background: #fbfbf8;
    color: #17201c;
    font-size: 1.2em;
  }
  .moznosti {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 24em), 1fr));
    gap: 0.5em;
    margin-top: 0.8em;
  }
  .moznosti button {
    display: grid;
    grid-template-columns: auto 1fr;
    align-items: center;
    gap: 0.7em;
    min-height: 3.6em;
    padding: 0.5em 0.8em;
    border: 2px solid transparent;
    border-radius: 0.6em;
    background: #fbfbf8;
    color: #17201c;
    font: 560 1.02em/1.25 var(--pismo);
    text-align: left;
    cursor: pointer;
  }
  .moznosti button[aria-pressed='true'] {
    border-color: #f6c071;
    background: #fbe6c2;
  }
  .kolky {
    display: grid;
    place-items: center;
    width: 2.1em;
    height: 2.1em;
    border: 2px solid #8d9a93;
    border-radius: 50%;
    font-weight: 750;
  }
  [aria-pressed='true'] .kolky {
    border-color: #1a6d49;
    background: #1a6d49;
    color: #fff;
  }
  button:focus-visible {
    outline: 3px solid #ffd58a;
  }
</style>
