<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- „Som autor aplikácie“: verejný kľúč účtu do odkazy.json (docs/prevadzka/odkazy.md). -->
<script lang="ts">
  import { jadro } from '../../lib/app.svelte'
  import { oznam, oznamChybu } from '../../lib/toasty.svelte'
  import { txt } from '../../lib/vzhlad.svelte'
  import { platforma } from '../../platforma'
  import Okno from '../../prvky/Okno.svelte'

  let { kluc, zavri }: { kluc: string; zavri: () => void } = $props()

  async function skopiruj() {
    const v = await platforma.skopiruj(kluc)
    if (v === 'hotovo') oznam(txt().spolocne.skopirovane)
    else if (v === 'nejde') oznamChybu()
  }
</script>

<Okno nadpis={txt().odkazy.autor.som} {zavri}>
  <p>{txt().odkazy.autor.somText}</p>
  <button class="tl hlavne siroke" onclick={skopiruj}>{txt().rodina.kodSkopirovat}</button>
  <p class="kluc" translate="no">{kluc}</p>
  {#if jadro().odkazy.autor}<p class="male tlmene">{txt().odkazy.autor.somPlati}</p>{/if}
</Okno>

<style>
  .kluc {
    /* Má vyše štyritisíc znakov; číta ho len stroj. */
    max-height: 8rem;
    margin: var(--m-4) 0;
    padding: 14px;
    overflow-y: auto;
    border-radius: var(--r-ovladac);
    background: var(--papier-2);
    font-size: var(--p-2);
    overflow-wrap: anywhere;
    user-select: all;
  }
  .male {
    margin-top: var(--m-3);
  }
</style>
