<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Odkaz autorovi: o čo ide, text a pri chybe údaje o zariadení, ktoré človek vidí presne tak, ako odídu. -->
<script lang="ts">
  import { type DruhOdkazu, NAJDLHSI_ODKAZ, type NovyOdkaz } from '@poznamkovnik/jadro'
  import { untrack } from 'svelte'
  import { txt } from '../../lib/vzhlad.svelte'
  import Ikona from '../../prvky/Ikona.svelte'
  import Prepinac from '../../prvky/Prepinac.svelte'
  import { DRUHY, IKONY_DRUHOV } from './logika'

  let {
    druh: zaciatocny = 'napad',
    text: rozpisane = '',
    udaje,
    posli,
    zmena,
  }: {
    druh?: DruhOdkazu
    text?: string
    /** Text údajov o zariadení; ukáže sa a odíde bez jedinej zmeny. */
    udaje: string
    /** `true` = odkaz je odoslaný alebo uložený a pole sa vyprázdni. */
    posli: (odkaz: NovyOdkaz) => Promise<boolean>
    /** Rozpísaný text, aby ho volajúci uložil. */
    zmena?: (druh: DruhOdkazu, text: string) => void
  } = $props()

  const meno = $props.id()
  let druh = $state(untrack(() => zaciatocny))
  let text = $state(untrack(() => rozpisane))
  let sUdajmi = $state(true)
  let odosiela = $state(false)
  let prazdne = $state(false)
  let pole: HTMLTextAreaElement

  const zostava = $derived(NAJDLHSI_ODKAZ - text.length)

  function upravene() {
    prazdne = false
    zmena?.(druh, text)
  }

  async function odosli(e: SubmitEvent) {
    e.preventDefault()
    if (odosiela) return
    if (text.trim() === '' && druh !== 'pochvala') {
      prazdne = true
      pole.focus()
      return
    }
    odosiela = true
    // Čo je na obrazovke teraz, to odíde; ďalšie prekreslenie na tom už nič nezmení.
    const odkaz: NovyOdkaz = { druh, text, ...(druh === 'chyba' && sUdajmi ? { udaje } : {}) }
    if (await posli(odkaz)) {
      text = ''
      zmena?.(druh, '')
    }
    odosiela = false
  }
</script>

<form onsubmit={odosli}>
  <fieldset>
    <legend>{txt().odkazy.druh}</legend>
    <div class="druhy">
      {#each DRUHY as d (d)}
        <label class:vybrane={druh === d}>
          <input type="radio" name="{meno}-druh" value={d} checked={druh === d} onchange={() => ((druh = d), upravene())} />
          <Ikona meno={IKONY_DRUHOV[d]} velkost={26} />
          <span>{txt().odkazy.druhy[d]}</span>
        </label>
      {/each}
    </div>
  </fieldset>

  <div>
    <label class="popis-pola" for="{meno}-text">{txt().odkazy.otazky[druh]}</label>
    <textarea
      id="{meno}-text"
      class="pole"
      rows="6"
      maxlength={NAJDLHSI_ODKAZ}
      bind:this={pole}
      bind:value={text}
      oninput={upravene}
      aria-invalid={prazdne}
      aria-describedby={prazdne ? `${meno}-prazdne` : undefined}
    ></textarea>
    {#if prazdne}<p id="{meno}-prazdne" class="zle" role="alert">{txt().odkazy.prazdne}</p>{/if}
    {#if zostava <= 200}<p class="male tlmene">{txt().odkazy.zostava(zostava)}</p>{/if}
  </div>

  {#if druh === 'chyba'}
    <div>
      <Prepinac bind:zapnute={sUdajmi} nazov={txt().odkazy.udaje} popis={txt().odkazy.udajePopis} />
      {#if sUdajmi}<pre class="udaje">{udaje}</pre>{/if}
    </div>
  {/if}

  <button class="tl hlavne siroke" type="submit" aria-disabled={odosiela}>{odosiela ? txt().odkazy.odosiela : txt().odkazy.odoslat}</button>
  <p class="male tlmene">{txt().odkazy.vysvetlenie}</p>
</form>

<style>
  form {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--m-4);
  }
  fieldset {
    min-width: 0;
    margin: 0;
    padding: 0;
    border: 0;
  }
  legend {
    margin-bottom: 8px;
    padding: 0;
    font-weight: 590;
  }
  .druhy {
    display: grid;
    /* V telefóne dve a dve, na širokej obrazovke vedľa seba. Pri veľkom písme pod sebou, inak by sa slová lámali uprostred. */
    grid-template-columns: repeat(auto-fit, minmax(min(7rem, 100%), 1fr));
    gap: 8px;
  }
  .druhy label {
    position: relative;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 6px;
    min-height: 92px;
    padding: 10px 4px;
    border: 2px solid transparent;
    border-radius: var(--r-ovladac);
    background: var(--papier-2);
    color: var(--text-2);
    font-size: var(--p-2);
    font-weight: 590;
    line-height: 1.2;
    text-align: center;
    overflow-wrap: break-word;
    hyphens: auto;
    cursor: pointer;
  }
  .druhy .vybrane {
    border-color: var(--pero);
    background: var(--pero-jemne);
    color: var(--pero);
  }
  .druhy label:has(:focus-visible) {
    outline: 3px solid var(--pero);
    outline-offset: 2px;
  }
  .druhy input {
    position: absolute;
    inset: 0;
    margin: 0;
    opacity: 0;
    cursor: pointer;
  }
  textarea {
    display: block;
    min-height: 144px;
    line-height: 1.45;
    resize: vertical;
  }
  textarea + p {
    margin-top: 6px;
  }
  .zle {
    color: var(--chyba);
    font-weight: 550;
  }
  .udaje {
    margin: 4px 0 0;
    padding: 12px 14px;
    border-radius: var(--r-ovladac);
    background: var(--papier-2);
    color: var(--text-2);
    font: 400 var(--p-1) / 1.55 var(--pismo);
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }
</style>
