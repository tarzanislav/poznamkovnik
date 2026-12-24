<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Fotky v otvorenej poznámke. Pravdivo povie, kto ich uvidí a čo ostáva len tu. -->
<script lang="ts">
  import type { Poznamka } from '@poznamkovnik/jadro'
  import { jadro, skus } from '../../../lib/app.svelte'
  import Ikona from '../../../prvky/Ikona.svelte'
  import Lenivo from '../../../prvky/Lenivo.svelte'
  import Otazka from '../../../prvky/Otazka.svelte'
  import { sleduj } from '../../../lib/sleduj.svelte'
  import Fotka from './Fotka.svelte'
  import { nacitajPrezerac } from './nacitaj'
  import { popisStavu, type StavFotky } from './stav'
  import { ftxt } from './texty.svelte'

  let { poznamka, rodinna, mozeMenit }: { poznamka: Poznamka; rodinna: boolean; mozeMenit: boolean } = $props()

  let otvorena = $state<string>()
  let naZmazanie = $state<string>()
  /** Čo o sebe povedala každá fotka; pod nimi je len jedna veta za každý druh, nie pri každej tá istá. */
  let stavy = $state<Record<string, StavFotky | undefined>>({})
  const spojenie = sleduj(() => jadro().synchronizacia.stav)
  const komu = $derived(!rodinna ? 'ja' : poznamka.okruh)
  const vety = $derived([...new Set(poznamka.prilohy.flatMap((f) => stavy[f] ?? []))].map((s) => popisStavu(s, komu, ftxt())))
</script>

<div class="fotky">
  <ul>
    {#each poznamka.prilohy as f, i (f)}
      <li><Fotka id={f} poznamka={poznamka.id} popis={ftxt().otvorit(i + 1, poznamka.prilohy.length)} otvor={() => (otvorena = f)} stav={(s) => (stavy[f] = s)} /></li>
    {/each}
  </ul>
  {#each vety as veta (veta)}<p class="male tlmene"><Ikona meno="info" velkost={18} />{veta}</p>{/each}
  {#if (spojenie.hodnota?.fotkyBezMiesta ?? 0) > 0}<p class="male tlmene"><Ikona meno="info" velkost={18} />{ftxt().plnoRada}</p>{/if}
</div>

{#if otvorena !== undefined && poznamka.prilohy.includes(otvorena)}
  <Lenivo
    nacitaj={nacitajPrezerac}
    vlastnosti={{ poznamka, komu, prva: otvorena, mozeMenit, zavri: () => (otvorena = undefined), zmaz: (id: string) => (naZmazanie = id) }}
  />
{/if}
{#if naZmazanie !== undefined}
  {@const f = naZmazanie}
  <Otazka
    nadpis={ftxt().odstranitOtazka}
    text={ftxt().odstranitText}
    tlacidlo={ftxt().odstranit}
    zavri={() => (naZmazanie = undefined)}
    ano={() => void skus(() => jadro().prilohy.zmaz(f, poznamka.id))}
  />
{/if}

<style>
  .fotky {
    display: grid;
    gap: 8px;
  }
  ul {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }
  p {
    display: flex;
    gap: 6px;
  }
</style>
