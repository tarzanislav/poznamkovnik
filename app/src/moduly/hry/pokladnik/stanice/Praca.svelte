<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Ktorá stanica patrí k zadaniu. Pokladňa a celá smena majú vlastnú obrazovku (Pokladna.svelte). -->
<script lang="ts">
  import type { Obchod, Odpoved, Zadanie } from '@poznamkovnik/predajna'
  import Ceny from './Ceny.svelte'
  import Inventura from './Inventura.svelte'
  import Objednavka from './Objednavka.svelte'
  import Prijem from './Prijem.svelte'
  import Sklad from './Sklad.svelte'
  import Smena from './Smena.svelte'
  import Vykladanie from './Vykladanie.svelte'
  import Zakaznik from './Zakaznik.svelte'

  let { z, d, odovzdaj }: { z: Zadanie; d: Obchod; odovzdaj: (a: Odpoved) => void } = $props()

  const o = $derived(d.predajna)
  const dodavatel = (id: string): string => d.dodavatelia.find((x) => x.id === id)?.nazov ?? id
</script>

{#if z.stanica === 'prijem'}<Prijem {z} {o} {dodavatel} {odovzdaj} />
{:else if z.stanica === 'sklad'}<Sklad {z} {o} {odovzdaj} />
{:else if z.stanica === 'vykladanie'}<Vykladanie {z} {o} {odovzdaj} />
{:else if z.stanica === 'ceny'}<Ceny {z} {o} {odovzdaj} />
{:else if z.stanica === 'objednavka'}<Objednavka {z} {o} {dodavatel} {odovzdaj} />
{:else if z.stanica === 'inventura'}<Inventura {z} {o} {odovzdaj} />
{:else if z.stanica === 'zakaznik'}<Zakaznik {z} {o} {odovzdaj} />
{:else if z.stanica === 'smena'}<Smena {z} {odovzdaj} />{/if}
