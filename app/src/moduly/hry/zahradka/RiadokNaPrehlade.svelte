<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Riadok na Prehľade: kvapka čaká. Ukáže sa len tomu, kto na tomto zariadení už niečo zasadil, a krížik ho vypne navždy
     (späť ho zapne ponuka v Záhradke). -->
<script lang="ts">
  import { jadro } from '../../../lib/app.svelte'
  import { chod } from '../../../lib/cesta.svelte'
  import Ikona from '../../../prvky/Ikona.svelte'
  import { obrazokHry } from '../obrazky'
  import { htxt } from '../texty.svelte'
  import { KLUC_RIADKU } from './veci'

  const t = $derived(htxt().zahradka)
</script>

<section class="harok" aria-label={t.mas} data-kvapka>
  <button class="veta" onclick={() => chod('hry', 'zahradka')}><img src={obrazokHry('krhla')} alt="" /><span>{t.mas}</span></button>
  <button class="tl-ikona" aria-label={t.neukazovat} onclick={() => void jadro().nastavenia.nastavZariadenie(KLUC_RIADKU, 'nie')}><Ikona meno="zavriet" velkost={22} /></button>
</section>

<style>
  section {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    align-items: center;
    gap: 4px;
    padding: 4px 6px 4px 0;
  }
  .veta {
    display: flex;
    align-items: center;
    gap: 12px;
    min-width: 0;
    min-height: 52px;
    padding: 6px 4px 6px var(--vnutro);
    border: 0;
    border-radius: var(--r-ovladac);
    background: none;
    color: var(--text);
    text-align: left;
    overflow-wrap: anywhere;
  }
  img {
    flex: none;
    width: 38px;
    filter: var(--cf);
  }
</style>
