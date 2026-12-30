<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Text poznámky na lístku: ten istý editor ako v aplikácii nad vlastnou kópiou, ktorú s poznámkou zlučuje jadro. -->
<script lang="ts">
  import type { Poznamka } from '@poznamkovnik/jadro'
  import { untrack } from 'svelte'
  import { jadro, kodChyby } from '../../lib/app.svelte'
  import { strazRozpisane } from '../../lib/rozpisane'
  import { txt } from '../../lib/vzhlad.svelte'
  import Editor from '../poznamky/editor/Editor.svelte'
  import { type KopiaPoznamky, kopiaPoznamky } from '../poznamky/editor/kopia'
  import { wtxt } from './texty.svelte'

  let { poznamka, zlyhalo, otvorHlavne }: { poznamka: Poznamka; zlyhalo: () => void; otvorHlavne: () => void } = $props()

  let otvorena = $state.raw<KopiaPoznamky>()
  let nejde = $state<'obsah' | 'ina'>()
  let lenCitanie = $state(false)
  /** Text, ktorý v zariadení chýbal, mohol medzitým prísť; záznam poznámky sa vtedy zmení. */
  let znova = $state(0)
  $effect(() => {
    void poznamka
    untrack(() => nejde === 'obsah' && znova++)
  })
  const miesto = $derived(`${poznamka.priestor}|${poznamka.id}`)
  $effect(() => {
    void znova
    void miesto
    const { id, priestor } = untrack(() => poznamka)
    let plati = true
    let moja: KopiaPoznamky | undefined
    jadro()
      .priestor(priestor)
      ?.poznamky.otvor(id)
      .then(
        (o) => {
          if (!plati) return void o.zatvor()
          moja = kopiaPoznamky(o, zlyhalo)
          otvorena = moja
          nejde = undefined
        },
        (chyba) => plati && (nejde = kodChyby(chyba) === 'offline' ? 'obsah' : 'ina'),
      )
    return () => {
      plati = false
      otvorena = undefined
      void moja?.zatvor().catch(() => {})
    }
  })
  $effect(() => strazRozpisane(async () => otvorena?.ulozene()))
</script>

{#if lenCitanie}<p class="oznam male">{txt().editor.lenNaCitanie}</p>{/if}
{#if poznamka.prilohy.length > 0}<button class="fotky" onclick={otvorHlavne}>{wtxt().listok.fotky(poznamka.prilohy.length)}</button>{/if}
<div class="text">
  {#if nejde}
    <p class="oznam male">{nejde === 'obsah' ? txt().editor.textChyba : txt().editor.neotvorilaSa}</p>
  {:else if otvorena}
    {#key otvorena}<Editor {otvorena} nastroje={() => {}} lenCitanie={(a) => (lenCitanie = a)} />{/key}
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
