<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Tovar bez kódu po stránkach a hľadanie v celej predajni; hore váha. -->
<script lang="ts">
  import { daSaPredat, ODDELENIA, type Oddelenie, type Tovar } from '@poznamkovnik/predajna'
  import { vzhlad } from '../../../lib/vzhlad.svelte'
  import Klaves from './Klaves.svelte'
  import ObrazokTovaru from './ObrazokTovaru.svelte'
  import { nazovTovaru } from './obsah'
  import type { Stanica } from './stanica.svelte'
  import { kg, ptxt, suma } from './texty.svelte'

  let { s, hlada = $bindable(false) }: { s: Stanica; hlada?: boolean } = $props()

  const t = $derived(ptxt().tovar)
  const predajne = $derived([...s.o.tovar.values()].filter((x) => daSaPredat(s.o, x).ok))
  const bezKodu = $derived(predajne.filter((x) => x.plu !== undefined))
  const strany = $derived(ODDELENIA.filter((d) => bezKodu.some((x) => x.oddelenie === d)))
  let strana = $state<Oddelenie>()
  const ukazana = $derived(strana ?? strany[0])
  let hladane = $state('')

  const hole = (x: string): string => x.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
  const najdene = $derived.by(() => {
    const q = hole(hladane.trim())
    const vyber = q === '' ? predajne : predajne.filter((x) => hole(nazovTovaru(s.o, x.id)).includes(q) || String(x.plu ?? '').startsWith(q) || (x.ean?.startsWith(q) ?? false))
    return vyber.toSorted((a, b) => nazovTovaru(s.o, a.id).localeCompare(nazovTovaru(s.o, b.id), vzhlad.teraz.jazyk))
  })
  const ukazane = $derived<readonly Tovar[]>(hlada ? najdene : bezKodu.filter((x) => x.oddelenie === ukazana))

  /** Bez hmotnosti by pokladnica vážený tovar odmietla; v cvičení ho niekto musí na váhu položiť. */
  const poloz = (): void => void (s.vaha = s.vaha > 0 ? 0 : 5 * Math.round(30 + Math.random() * 370))
</script>

<section>
  <div class="vaha">
    <span>{ptxt().vaha.nadpis}</span>
    <output>{kg(s.vaha)}</output>
    {#if !s.pult}<Klaves farba={s.vaha > 0 ? 'siva' : 'jantar'} stlac={poloz}>{s.vaha > 0 ? ptxt().vaha.zober : ptxt().vaha.poloz}</Klaves>{/if}
  </div>
  {#if hlada}
    <!-- svelte-ignore a11y_autofocus -->
    <input type="search" placeholder={t.hladat} aria-label={t.hladat} bind:value={hladane} autofocus />
  {:else}
    <div class="strany" role="group">
      {#each strany as d (d)}
        <button aria-pressed={d === ukazana} onmousedown={(e) => e.preventDefault()} onclick={() => (strana = d)}>{t.oddelenia[d]}</button>
      {/each}
    </div>
  {/if}
  <div class="mriezka">
    {#each ukazane as x (x.id)}
      {@const nazov = nazovTovaru(s.o, x.id)}
      <button class="tovar" disabled={s.p.stav !== 'nakup'} onmousedown={(e) => e.preventDefault()} onclick={() => s.tovar(x.id)}>
        <span class="obr"><ObrazokTovaru t={x} {nazov} /></span>
        <span class="nazov">{nazov}</span>
        <span class="cena">{suma(x.cena)}{x.predaj === 'vaha' ? t.zaKg : ''}</span>
        {#if x.plu !== undefined}<span class="plu">{x.plu}</span>{/if}
      </button>
    {:else}
      <p class="nic">{t.nic}</p>
    {/each}
  </div>
</section>

<style>
  section {
    display: flex;
    flex-direction: column;
    gap: 0.5em;
    min-width: 0;
    min-height: 0;
  }
  .vaha {
    display: flex;
    align-items: center;
    gap: 0.7em;
    min-height: 2.9em;
    padding: 0.3em 0.3em 0.3em 0.8em;
    border-radius: 0.5em;
    background: #0e1412;
  }
  output {
    flex: 1;
    padding-right: 0.3em;
    color: #8ff0bd;
    font-size: 1.35em;
    font-weight: 650;
    font-variant-numeric: tabular-nums;
    text-align: right;
  }
  .strany {
    display: flex;
    flex-wrap: wrap;
    gap: 0.3em;
  }
  .strany button {
    flex: 1 1 auto;
    min-height: 2.5em;
    padding: 0.2em 0.7em;
    border: 0;
    border-radius: 0.45em;
    background: #34413b;
    color: #e6efe9;
    font: 600 0.95em var(--pismo);
    cursor: pointer;
  }
  .strany button[aria-pressed='true'] {
    background: #f6c071;
    color: #2a1c05;
  }
  input {
    min-height: 2.8em;
    padding: 0 0.9em;
    border: 2px solid #f6c071;
    border-radius: 0.5em;
    background: #fbfbf8;
    color: #17201c;
    font: 1.05em var(--pismo);
  }
  .mriezka {
    display: grid;
    flex: 1;
    grid-template-columns: repeat(auto-fill, minmax(6.6em, 1fr));
    grid-auto-rows: minmax(7.2em, auto);
    align-content: start;
    gap: 0.45em;
    min-height: 0;
    overflow-y: auto;
    overscroll-behavior: contain;
  }
  .tovar {
    position: relative;
    display: grid;
    grid-template-rows: minmax(0, 1fr) auto auto;
    justify-items: center;
    gap: 0.1em;
    padding: 0.4em 0.3em;
    border: 0;
    border-radius: 0.55em;
    background: #fbfbf8;
    color: #17201c;
    font: 600 0.92em/1.15 var(--pismo);
    text-align: center;
    cursor: pointer;
    touch-action: manipulation;
  }
  .tovar:active:not(:disabled) {
    background: #fbe6c2;
  }
  .tovar:disabled {
    opacity: 0.55;
  }
  button:focus-visible,
  input:focus-visible {
    outline: 3px solid #ffd58a;
    outline-offset: 1px;
  }
  .obr {
    display: grid;
    place-items: center;
    height: 3.6em;
  }
  .nazov {
    overflow-wrap: anywhere;
    hyphens: auto;
  }
  .cena {
    color: #4d5952;
    font-variant-numeric: tabular-nums;
  }
  .plu {
    position: absolute;
    top: 0.25em;
    right: 0.4em;
    color: #56615a;
    font-size: 0.8em;
    font-variant-numeric: tabular-nums;
  }
  .nic {
    grid-column: 1 / -1;
    padding: 2em 1em;
    text-align: center;
  }
</style>
