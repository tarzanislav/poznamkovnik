<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Pole na pridávanie: na telefóne dole pri palci, na počítači nad zoznamom. Návrhy sa pridajú jedným ťuknutím. -->
<script lang="ts">
  import type { NovaPolozka, Polozka } from '@poznamkovnik/jadro'
  import { jadro } from '../../lib/app.svelte'
  import { sleduj } from '../../lib/sleduj.svelte'
  import { rastie } from '../../lib/rastie'
  import { txt, vzhlad } from '../../lib/vzhlad.svelte'
  import Ikona from '../../prvky/Ikona.svelte'
  import { navrhy, rozober, rozpisane, type CasteVeci } from './logika'
  import { KLUC_CASTYCH } from './pridanie'

  let {
    polozky,
    pridaj,
    naPocitaci = false,
  }: {
    polozky: readonly Polozka[]
    pridaj: (nove: readonly NovaPolozka[]) => void
    /** Návrhy sú pod poľom a stále, aby sa zoznam pri písaní neposúval. */
    naPocitaci?: boolean
  } = $props()

  const caste = sleduj(() => jadro().nastavenia.zariadenie<CasteVeci>(KLUC_CASTYCH, {}))
  let text = $state('')
  let vPoli = $state(false)
  let odchod: ReturnType<typeof setTimeout> | undefined
  let pole: HTMLTextAreaElement
  const ponuka = $derived(navrhy(text, caste.hodnota ?? {}, polozky, vzhlad.teraz.jazyk, 8))
  const ukazNavrhy = $derived((naPocitaci || vPoli) && ponuka.length > 0)

  function odosli(e?: Event) {
    e?.preventDefault()
    const nove = rozober(text, vzhlad.teraz.jazyk)
    if (nove.length === 0) return
    text = ''
    pridaj(nove)
    pole.focus()
  }

  function pouzi(navrh: string) {
    // Čo je napísané pred čiarkou, sa pridá spolu s návrhom.
    const nove = rozober(`${rozpisane(text).pred}\n${navrh}`, vzhlad.teraz.jazyk)
    text = ''
    pridaj(nove)
    pole.focus()
  }
</script>

<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<form
  class="netlacit"
  class:naPocitaci
  onsubmit={odosli}
  onfocusin={() => {
    clearTimeout(odchod)
    vPoli = true
  }}
  onfocusout={(e) => {
    // Návrhy zmiznú až po dokončení kliknutia. Keby zmizli hneď pri stlačení, zoznam by sa pod prstom
    // posunul a kliknutie na vec v ňom by sa stratilo.
    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) odchod = setTimeout(() => (vPoli = false), 250)
  }}
>
  {#if ukazNavrhy}
    <div class="navrhy" role="group" aria-label={txt().nakupy.navrhy}>
      {#each ponuka as n (n)}
        <button type="button" onpointerdown={(e) => e.preventDefault()} onmousedown={(e) => e.preventDefault()} onclick={() => pouzi(n)}><Ikona meno="plus" velkost={16} />{n}</button>
      {/each}
    </div>
  {/if}
  <div class="pole-pridat">
    <textarea
      rows="1"
      bind:this={pole}
      bind:value={text}
      use:rastie={text}
      placeholder={txt().nakupy.priklad}
      aria-label={txt().nakupy.pridat}
      enterkeyhint="done"
      autocapitalize="none"
      autocomplete="off"
      spellcheck="false"
      onkeydown={(e) => {
        if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) odosli(e)
      }}></textarea>
    <button class="pridat" aria-label={txt().nakupy.pridat} disabled={!text.trim()}><Ikona meno="plus" velkost={26} /></button>
  </div>
</form>

<style>
  form {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .naPocitaci {
    flex-direction: column-reverse;
  }
  .naPocitaci .navrhy {
    flex-wrap: wrap;
    /* Tieň sa zmestí, druhý riadok ešte nevykukne. */
    max-height: 53px;
    margin-bottom: -3px;
    overflow: hidden;
  }
  .pole-pridat {
    display: flex;
    align-items: flex-end;
    gap: 6px;
    padding: 4px;
    border-radius: 16px;
    background: var(--pole);
    box-shadow: var(--hrana), var(--tien-1);
  }
  .pole-pridat:focus-within {
    outline: 2px solid var(--pero);
  }
  textarea {
    flex: 1;
    field-sizing: content;
    min-width: 0;
    min-height: 48px;
    max-height: 132px;
    padding: 11px 6px 11px 12px;
    border: 0;
    outline: none;
    background: none;
    line-height: 1.5;
    resize: none;
  }
  textarea::placeholder {
    color: var(--text-3);
    opacity: 1;
  }
  .pridat {
    display: grid;
    flex: none;
    place-items: center;
    width: 48px;
    height: 48px;
    border: 0;
    border-radius: 12px;
    background: var(--lesk-pera), var(--pero);
    color: var(--na-pere);
    transition: opacity var(--rychlo);
    box-shadow: var(--hrana), var(--tien-2);
  }
  .pridat:disabled {
    background: var(--stlacene);
    color: var(--text-3);
    cursor: default;
    box-shadow: none;
  }
  .navrhy {
    display: flex;
    gap: 8px;
    margin: 0 calc(-1 * var(--kraj)) -7px;
    padding: 3px var(--kraj) 10px;
    overflow-x: auto;
    scrollbar-width: none;
  }
  .navrhy button {
    display: inline-flex;
    flex: none;
    align-items: center;
    gap: 5px;
    min-height: var(--dotyk);
    padding: 0 14px 0 10px;
    border: 0;
    border-radius: 999px;
    background: var(--lesk), var(--pero-jemne);
    color: var(--pero);
    font-size: var(--p-2);
    font-weight: 590;
    box-shadow: var(--hrana), var(--tien-2);
  }
</style>
