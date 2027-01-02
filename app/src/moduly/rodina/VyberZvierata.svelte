<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Zvieratko člena. „Žiadne“ je dnešná podoba so začiatočným písmenom. -->
<script lang="ts">
  import { obrazokZvierata, ZVIERATA, type Zviera } from '../../lib/zvierata'
  import { vzhlad } from '../../lib/vzhlad.svelte'
  import MriezkaObrazkov from '../../prvky/MriezkaObrazkov.svelte'
  import Znak from '../../prvky/Znak.svelte'
  import { TEXTY_ZVIERAT } from '../../texty/zvierata'

  let { zviera, meno, farba, zmena }: { zviera: string | undefined; meno: string; farba: number; zmena: (zviera: string | undefined) => void } = $props()

  const t = $derived(TEXTY_ZVIERAT[vzhlad.teraz.jazyk])
  const moznosti = $derived<readonly { readonly id: Zviera | ''; readonly text: string }[]>([{ id: '', text: t.ziadne }, ...ZVIERATA.map((id) => ({ id, text: t.mena[id] }))])
</script>

{#snippet obrazok(id: Zviera | '')}
  <Znak meno={id && !obrazokZvierata(id) ? t.mena[id] : meno} {farba} zviera={id || undefined} velkost={48} />
{/snippet}

<div><MriezkaObrazkov popis={t.nadpis} {moznosti} hodnota={zviera ?? ''} zmena={(id) => zmena(id || undefined)} {obrazok} /></div>

<style>
  /* Aby sa dlhšie mená (Jednorožec, Korytnačka) nedelili. */
  div {
    --stlpec: 4.9rem;
  }
</style>
