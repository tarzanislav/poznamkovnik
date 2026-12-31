<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Text poznámky na lístku v tom istom editore ako v aplikácii. -->
<script lang="ts">
  import { txt } from '../lib/vzhlad.svelte'
  import Editor from '../moduly/poznamky/editor/Editor.svelte'
  import { wtxt } from '../moduly/windows/texty.svelte'
  import Obrazok from './Obrazok.svelte'
  import Pridat from './Pridat.svelte'
  import { povedz, stav } from './stav.svelte'

  let { fotiek }: { fotiek: number } = $props()
  let lenCitanie = $state(false)
  let editor = $state<{ zaostri: () => void; pridajRiadok: (text: string) => boolean }>()
  // Kto lístok práve prilepil alebo naň prešiel klávesnicou, môže hneď písať. Kurzor, ktorý už niekde je, ostane tam.
  $effect(() => {
    const zaostri = () => document.hasFocus() && document.activeElement === document.body && editor?.zaostri()
    addEventListener('focus', zaostri)
    // Okno mohlo dostať klávesnicu skôr, než editor načítal text.
    const casovac = editor && setTimeout(zaostri, 50)
    return () => (removeEventListener('focus', zaostri), clearTimeout(casovac))
  })
</script>

{#if lenCitanie}<p class="oznam male">{txt().editor.lenNaCitanie}</p>{/if}
{#if fotiek > 0}<button class="fotky" onclick={() => povedz({ co: 'otvor' })}>{wtxt().listok.fotky(fotiek)}</button>{/if}
<div class="text" class:bez-nazvu={!stav.hlavicka?.nazov}>
  {#if stav.text}
    <Editor bind:this={editor} otvorena={stav.text.otvorena} nastroje={() => {}} lenCitanie={(a) => (lenCitanie = a)} />
    <Obrazok klik={() => editor?.zaostri()} />
  {:else if stav.nejde}
    <p class="oznam male">{stav.nejde === 'obsah' ? txt().editor.textChyba : txt().editor.neotvorilaSa}</p>
  {/if}
</div>
{#if stav.text && !lenCitanie}<Pridat popis={wtxt().listok.pridatRiadok} pridaj={(co) => editor?.pridajRiadok(co) ?? false} />{/if}

<style>
  .text {
    --okraj: 40px;
    display: flex;
    flex: 1;
    flex-direction: column;
    min-height: 0;
    overflow-y: auto;
  }
  .text :global(.editor) {
    flex: none;
  }
  /* Na malom papieri je každý bod dobrý: text je od kraja, len značky zoznamu majú svoj stĺpec. */
  .text :global(.telo-poznamky) {
    min-height: 0;
    padding: 0 12px 6px 0;
    font-size: var(--p-3);
    line-height: 1.28;
  }
  .text :global(.telo-poznamky > *) {
    padding-top: 2px;
    padding-bottom: 2px;
  }
  .text :global(.telo-poznamky > :is(p, h2, h3)) {
    padding-left: 14px;
  }
  .text :global(.telo-poznamky > .bod) {
    padding-left: 38px;
  }
  .text :global(.telo-poznamky > .uloha) {
    padding-left: 38px;
  }
  /* Štvorček je menší a jeho dotyková plocha nesiaha do susedných riadkov. */
  .text :global(.telo-poznamky > .uloha > button) {
    top: 0;
    left: 6px;
    width: 30px;
    height: calc(1.28em + 4px);
  }
  .text :global(.telo-poznamky > .uloha > button::before) {
    inset: calc(50% - 9px) 6px;
    border-width: 1.75px;
    border-radius: 6px;
  }
  .text :global(.telo-poznamky > .uloha > button[aria-checked='true']::after) {
    top: calc(50% - 6.5px);
    left: 12.5px;
    width: 5px;
    height: 9px;
    border-width: 0 2.2px 2.2px 0;
  }
  .text :global(.telo-poznamky > .bod::before) {
    top: calc(2px + 0.64em - 3px);
    left: 18px;
    width: 6px;
    height: 6px;
  }
  /* Kto poznámku nenazval, má za názov prvý riadok. */
  .text.bez-nazvu :global(.telo-poznamky > p:first-child:not(:last-child)) {
    font-weight: 700;
  }
  .text :global(.telo-poznamky > .prazdny::before) {
    left: 14px;
  }
  .oznam {
    padding: 6px 14px;
    color: var(--text-2);
  }
  .fotky {
    align-self: start;
    margin: 0 0 4px 8px;
    padding: 4px 6px;
    border: 0;
    background: none;
    color: var(--pero);
    font-weight: 590;
    text-decoration: underline;
    text-underline-offset: 3px;
  }
</style>
