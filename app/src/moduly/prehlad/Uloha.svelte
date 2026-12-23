<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Riadok z Pripomienok na Prehľade: ťuknutím sa otvorí v Pripomienkach, odložiť sa dá, len čo je dnešný alebo mešká. -->
<script lang="ts">
  import { oKolkoDni, type Pripomienka } from '@poznamkovnik/jadro'
  import { chod } from '../../lib/cesta.svelte'
  import { kedyPripomienky, skupina } from '../pripomienky/logika'
  import OknoOdlozenia from '../pripomienky/OknoOdlozenia.svelte'
  import Riadok from '../pripomienky/Riadok.svelte'
  import { jePripomienka, type Uloha } from '../pripomienky/ukony'
  import type { Spolocne } from './zdroje.svelte'

  let { uloha, spolocne, vDni = false }: { uloha: Uloha; spolocne: Spolocne; /** Deň je napísaný nad riadkom. */ vDni?: boolean } = $props()

  const meska = $derived(jePripomienka(uloha) && skupina(uloha, spolocne.cas.teraz) === 'zmeskane')
  const daSaOdlozit = $derived(jePripomienka(uloha) && oKolkoDni(kedyPripomienky(uloha).datum, spolocne.cas.teraz) <= 0)
  let odklada = $state(false)
</script>

<Riadok
  {uloha}
  clenovia={spolocne.clenovia.hodnota}
  teraz={spolocne.cas.teraz}
  skupina={meska ? 'zmeskane' : vDni ? 'dnes' : undefined}
  otvor={() => chod('pripomienky', uloha.id)}
  odloz={daSaOdlozit ? () => (odklada = true) : undefined}
/>
{#if odklada}<OknoOdlozenia pripomienka={uloha as Pripomienka} zavri={() => (odklada = false)} />{/if}
