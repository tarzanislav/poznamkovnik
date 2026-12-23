<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Jediné tlačidlo, po ktorom sa prehliadač opýta na povolenie. Samo sa nikdy nestlačí. -->
<script lang="ts">
  import { jadro } from '../../lib/app.svelte'
  import { oznamChybu } from '../../lib/toasty.svelte'
  import Ikona from '../../prvky/Ikona.svelte'
  import Lenivo from '../../prvky/Lenivo.svelte'
  import { ptxt } from './texty.svelte'

  let { preco }: { preco: 'nezapnute' | 'plocha' } = $props()
  let navod = $state(false)
  let pracuje = $state(false)

  async function zapni() {
    pracuje = true
    try {
      await jadro().upozornenia.dorucovanie.zapni()
    } catch {
      oznamChybu(ptxt().dorucenie.nepodariloSa)
    } finally {
      pracuje = false
    }
  }
</script>

{#if preco === 'plocha'}
  <button type="button" class="tl" onclick={() => (navod = true)}><Ikona meno="telefon" velkost={20} />{ptxt().dorucenie.akoNaTo}</button>
{:else}
  <button type="button" class="tl" disabled={pracuje} onclick={zapni}><Ikona meno="pripomienky" velkost={20} />{ptxt().dorucenie.zapnut}</button>
{/if}

{#if navod}<Lenivo nacitaj={() => import('../nastavenia/NaPlochu.svelte').then((m) => m.default)} vlastnosti={{ zavri: () => (navod = false) }} />{/if}
