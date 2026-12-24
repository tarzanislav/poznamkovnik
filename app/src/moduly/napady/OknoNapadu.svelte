<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Jeden nápad: text, ako je na tom, kedy ho pripomenúť a poznámka, ktorá z neho vznikne. -->
<script lang="ts">
  import { NAJDLHSI_NAPAD, type Napad, type Poznamka, type StavNapadu, STAVY_NAPADU, type Zmena } from '@poznamkovnik/jadro'
  import { jadro, skus } from '../../lib/app.svelte'
  import { kedy } from '../../lib/cas'
  import { chod } from '../../lib/cesta.svelte'
  import { sleduj } from '../../lib/sleduj.svelte'
  import { txt } from '../../lib/vzhlad.svelte'
  import Ikona from '../../prvky/Ikona.svelte'
  import Okno from '../../prvky/Okno.svelte'
  import Segment from '../../prvky/Segment.svelte'
  import Dorucenie from '../pripomienky/Dorucenie.svelte'
  import { kedyPripomenut, PRIPOMENUTIA } from './logika'
  import { ntxt } from './texty.svelte'
  import { casSlovom, napady, rozpracuj, zahod } from './ukony'

  let { napad, zavri }: { napad: Napad; zavri: () => void } = $props()

  /* svelte-ignore state_referenced_locally */
  const povodny = napad
  const teraz = new Date()
  /** Čo už zaznelo, sa neukazuje; človek si môže zvoliť znova. */
  const pripomenut0 = povodny.pripomenut !== undefined && povodny.pripomenut > teraz.getTime() ? povodny.pripomenut : undefined
  const moznosti = PRIPOMENUTIA.map((co) => ({ co, kedy: kedyPripomenut(co, teraz) }))

  let text = $state(povodny.text)
  let stav = $state<StavNapadu>(povodny.stav)
  let pripomenut = $state(pripomenut0)
  let hlaska = $state('')
  let pole: HTMLTextAreaElement

  // Poznámka mohla medzitým skončiť v koši alebo sa presunúť k rodine; vtedy sa dá rozpracovať znova.
  const poznamka = sleduj<Poznamka | undefined>(() => (povodny.poznamka_id === undefined ? undefined : jadro().sukromny!.poznamky.jedna(povodny.poznamka_id)))
  const maPoznamku = $derived(poznamka.hodnota !== undefined && poznamka.hodnota.zmazane === undefined)

  /** Uloží len to, čo človek zmenil; ostatné mohlo medzitým upraviť iné zariadenie. Vráti `false`, keď to nejde. */
  async function uloz(): Promise<boolean> {
    const co = text.trim()
    if (!co) return ((hlaska = ntxt().okno.chybaText), pole.focus(), false)
    const zmena: Zmena<Napad> = {
      ...(co !== povodny.text ? { text: co } : {}),
      ...(stav !== povodny.stav ? { stav } : {}),
      ...(pripomenut !== pripomenut0 ? { pripomenut: pripomenut ?? null } : {}),
    }
    return Object.keys(zmena).length === 0 || (await skus(() => napady().uprav(povodny.id, zmena).then(() => true))) === true
  }
  async function odosli(e: SubmitEvent) {
    e.preventDefault()
    if (await uloz()) zavri()
  }
  async function doPoznamky() {
    const [id, zapisane] = [povodny.id, text.trim()]
    if (!(await uloz())) return
    zavri()
    await rozpracuj({ id, text: zapisane, stav: povodny.stav })
  }
  function otvorPoznamku() {
    const id = povodny.poznamka_id!
    zavri()
    chod('poznamky', id)
  }
</script>

<Okno nadpis={ntxt().okno.nadpis} {zavri}>
  <form onsubmit={odosli} novalidate>
    <label><span class="popis-pola">{ntxt().okno.text}</span><textarea class="pole" rows="3" bind:this={pole} bind:value={text} maxlength={NAJDLHSI_NAPAD} oninput={() => (hlaska = '')}></textarea></label>
    <p class="male tlmene datum">{ntxt().okno.zapisany(kedy(povodny.vytvorene, Date.now(), txt()))}</p>

    <div>
      <span class="popis-pola" aria-hidden="true">{ntxt().okno.stav}</span>
      <Segment popis={ntxt().okno.stav} hodnota={stav} zmena={(s) => (stav = s)} moznosti={STAVY_NAPADU.map((id) => ({ id, text: ntxt().stavy[id] }))} />
    </div>

    {#if stav !== 'hotovy'}
      <div role="group" aria-label={ntxt().okno.pripomen}>
        <span class="popis-pola">{ntxt().okno.pripomen}{#if pripomenut !== undefined}<span class="slovom" aria-live="polite">{casSlovom(pripomenut)}</span>{/if}</span>
        <div class="volby">
          {#each moznosti as m (m.co)}
            <button type="button" class="tl" aria-pressed={pripomenut === m.kedy} onclick={() => (pripomenut = pripomenut === m.kedy ? undefined : m.kedy)}>{#if pripomenut === m.kedy}<Ikona meno="fajka" velkost={18} />{/if}{ntxt().okno[m.co]}</button>
          {/each}
          {#if pripomenut !== undefined && !moznosti.some((m) => m.kedy === pripomenut)}
            <button type="button" class="tl" aria-pressed="true" onclick={() => (pripomenut = undefined)}><Ikona meno="fajka" velkost={18} />{casSlovom(pripomenut)}</button>
          {/if}
        </div>
        {#if povodny.pripomenut !== undefined && pripomenut === povodny.pripomenut}<div class="pod"><Dorucenie id={povodny.id} /></div>{/if}
      </div>
    {/if}

    {#if hlaska}<p class="zle" role="alert">{hlaska}</p>{/if}
    <button class="tl hlavne siroke">{txt().spolocne.ulozit}</button>
    <div class="dole">
      {#if maPoznamku}
        <button type="button" class="tl tiche" onclick={otvorPoznamku}><Ikona meno="poznamky" velkost={22} />{ntxt().okno.poznamka}</button>
      {:else if poznamka.nacitane}
        <button type="button" class="tl tiche" onclick={() => void doPoznamky()}><Ikona meno="poznamky" velkost={22} />{ntxt().okno.rozpracovat}</button>
      {/if}
      <button type="button" class="tl tiche" onclick={() => (zavri(), void zahod(povodny))}><Ikona meno="kos" velkost={20} />{ntxt().okno.zahodit}</button>
    </div>
  </form>
</Okno>

<style>
  form {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--m-4);
  }
  textarea {
    display: block;
    field-sizing: content;
    max-height: 40dvh;
    line-height: 1.5;
    resize: vertical;
  }
  .datum {
    margin-top: calc(-1 * var(--m-3));
  }
  .volby {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }
  .volby .tl {
    padding: 6px 14px;
    border: 2px solid transparent;
    background: var(--stlacene);
    color: var(--text);
    font-size: var(--p-2);
  }
  .volby .tl[aria-pressed='true'] {
    border-color: var(--pero);
    background: none;
  }
  .slovom {
    display: inline-block;
    margin-left: 10px;
    font-size: min(1em, 8vw);
    color: var(--text-2);
    font-weight: 500;
  }
  .pod {
    margin-top: 8px;
  }
  .zle {
    color: var(--chyba);
    font-weight: 550;
  }
  .dole {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    justify-content: space-between;
  }
</style>
