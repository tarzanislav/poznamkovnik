<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Text poznámky na lístku v tom istom editore ako v aplikácii. -->
<script lang="ts">
  import { txt } from '../lib/vzhlad.svelte'
  import Editor from '../moduly/poznamky/editor/Editor.svelte'
  import { wtxt } from '../moduly/windows/texty.svelte'
  import { povedz, stav } from './stav.svelte'

  let { fotiek }: { fotiek: number } = $props()
  let lenCitanie = $state(false)
  let editor = $state<{ zaostri: () => void }>()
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
<div class="text">
  {#if stav.text}
    <Editor bind:this={editor} otvorena={stav.text.otvorena} nastroje={() => {}} lenCitanie={(a) => (lenCitanie = a)} />
  {:else if stav.nejde}
    <p class="oznam male">{stav.nejde === 'obsah' ? txt().editor.textChyba : txt().editor.neotvorilaSa}</p>
  {/if}
</div>

<style>
  .text {
    --okraj: 46px;
    display: flex;
    flex: 1;
    flex-direction: column;
    min-height: 0;
    overflow-y: auto;
  }
  /* Na malom papieri je každý bod dobrý: text je od kraja, len značky zoznamu majú svoj stĺpec. */
  .text :global(.telo-poznamky) {
    min-height: 0;
    padding: 2px 10px 14px 0;
    font-size: var(--p-3);
    line-height: 1.45;
  }
  .text :global(.telo-poznamky > :is(p, h2, h3)) {
    padding-left: 14px;
  }
  .text :global(.telo-poznamky > .bod) {
    padding-left: 38px;
  }
  .text :global(.telo-poznamky > .uloha) {
    padding-left: 46px;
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
