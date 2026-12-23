<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Jediné tlačidlo, po ktorom sa prehliadač alebo telefón opýta na povolenie. Samo sa nikdy nestlačí. Kde sa už opýtať
     nedá, otvorí nastavenia telefónu. -->
<script lang="ts" module>
  import type { Dorucenie } from '@poznamkovnik/jadro'

  const NAPRAVITELNE = ['nezapnute', 'plocha', 'telefon_odmietnute', 'telefon_obmedzene'] as const
  export type Napravitelne = (typeof NAPRAVITELNE)[number]
  /** Dôvody, s ktorými človek môže hneď niečo urobiť. */
  export const daSaZapnut = (preco: Extract<Dorucenie, { stav: 'len_otvorena' }>['preco'] | undefined): preco is Napravitelne =>
    (NAPRAVITELNE as readonly unknown[]).includes(preco)
</script>

<script lang="ts">
  import { jadro } from '../../lib/app.svelte'
  import { oznamChybu } from '../../lib/toasty.svelte'
  import { platforma } from '../../platforma'
  import Ikona from '../../prvky/Ikona.svelte'
  import Lenivo from '../../prvky/Lenivo.svelte'
  import { ptxt } from './texty.svelte'

  let { preco }: { preco: Napravitelne } = $props()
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
{:else if preco !== 'nezapnute'}
  <button type="button" class="tl" onclick={() => void platforma.telefon?.nastavenia(preco === 'telefon_odmietnute' ? 'upozornenia' : 'aplikacia')}><Ikona meno="nastavenia" velkost={20} />{ptxt().dorucenie.nastaveniaTelefonu}</button>
{:else}
  <button type="button" class="tl" disabled={pracuje} onclick={zapni}><Ikona meno="pripomienky" velkost={20} />{ptxt().dorucenie.zapnut}</button>
{/if}

{#if navod}<Lenivo nacitaj={() => import('../nastavenia/NaPlochu.svelte').then((m) => m.default)} vlastnosti={{ zavri: () => (navod = false) }} />{/if}
