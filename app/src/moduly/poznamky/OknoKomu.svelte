<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Kto poznámku alebo recept uvidí. Pri poznámke sa otvára ťuknutím na vetu pod názvom, ktorá to stále hovorí. -->
<script lang="ts">
  import type { Okruh } from '@poznamkovnik/jadro'
  import { txt } from '../../lib/vzhlad.svelte'
  import Ikona from '../../prvky/Ikona.svelte'
  import type { MenoIkony } from '../../prvky/ikony'
  import Okno from '../../prvky/Okno.svelte'

  let { teraz, dospeli, nadpis = txt().editor.komu, zavri, zmen }: { teraz: 'ja' | Okruh; nadpis?: string; /** Dieťa voľbu pre dospelých nevidí. */ dospeli: boolean; zavri: () => void; zmen: (komu: 'ja' | Okruh) => void } = $props()

  const moznosti = $derived<readonly { id: 'ja' | Okruh; ikona: MenoIkony; text: string }[]>([
    { id: 'ja', ikona: 'clovek', text: txt().nakupy.lenJa },
    { id: 'vsetci', ikona: 'rodina', text: txt().nakupy.vidiRodina },
    ...(dospeli ? [{ id: 'dospeli' as const, ikona: 'zamok' as const, text: txt().editor.lenDospeli }] : []),
  ])

  function vyber(id: 'ja' | Okruh) {
    // Po zatvorení okna už vlastnosti nie sú.
    const [bolo, urob] = [teraz, zmen]
    zavri()
    if (id !== bolo) urob(id)
  }
</script>

<Okno {nadpis} {zavri}>
  <ul>
    {#each moznosti as m (m.id)}
      <li>
        <button class="riadok" aria-pressed={m.id === teraz} onclick={() => vyber(m.id)}>
          <Ikona meno={m.ikona} />
          <span class="obsah"><span class="text">{m.text}</span>{#if m.id === teraz}<Ikona meno="fajka" />{/if}</span>
        </button>
      </li>
    {/each}
  </ul>
</Okno>

<style>
  .riadok {
    --okraj: 44px;
    --vnutro: 4px;
    font-weight: 590;
  }
  .text {
    flex: 1;
    min-width: 0;
  }
  .riadok[aria-pressed='true'] {
    color: var(--pero);
  }
</style>
