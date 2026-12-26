<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Či upozornenie na túto vec príde, aj keď je aplikácia zavretá. Hovorí len to, čo potvrdil server alebo telefón (0009 B). -->
<script lang="ts">
  import { jadro } from '../../lib/app.svelte'
  import { sleduj } from '../../lib/sleduj.svelte'
  import Ikona from '../../prvky/Ikona.svelte'
  import { ptxt } from './texty.svelte'
  import ZapnutUpozornenia, { daSaZapnut } from './ZapnutUpozornenia.svelte'

  let { id }: { id: string } = $props()
  const dorucenie = sleduj(() => jadro().upozornenia.dorucovanie.pre(id))
  const d = $derived(dorucenie.hodnota)
  const veta = $derived(
    d === undefined ? '' : d.stav === 'pride' ? ptxt().dorucenie.pride : d.stav === 'posiela_sa' ? ptxt().dorucenie.posielaSa : d.stav === 'neskor' ? ptxt().dorucenie.neskor : d.stav === 'v_telefone' ? (d.presne ? ptxt().dorucenie.vTelefone : ptxt().dorucenie.vTelefoneNepresne) : `${ptxt().dorucenie.lenOtvorena} ${ptxt().dorucenie.preco[d.preco]}`,
  )
</script>

{#if d}
  <div class="dorucenie" role="status" data-dorucenie={d.stav === 'len_otvorena' ? d.preco : d.stav}>
    <p class="male"><Ikona meno={d.stav === 'pride' ? 'fajka' : d.stav === 'posiela_sa' ? 'hodiny' : 'info'} velkost={18} />{veta}</p>
    {#if d.stav === 'len_otvorena' && daSaZapnut(d.preco)}<ZapnutUpozornenia preco={d.preco} />{/if}
  </div>
{/if}

<style>
  .dorucenie {
    display: grid;
    gap: 8px;
    justify-items: start;
  }
  p {
    display: flex;
    gap: 6px;
    color: var(--text-2);
  }
</style>
