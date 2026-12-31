<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Odkazy nad textom poznámky, pri fotkách. Tie isté sú na jej lístku na ploche (0024). -->
<script lang="ts">
  import { type Odkaz, poradieMedzi, type Poznamka } from '@poznamkovnik/jadro'
  import { kamVedieOdkaz } from '@poznamkovnik/jadro/nastenka'
  import { jadro, kodChyby } from '../../../lib/app.svelte'
  import { textyDlazdic } from '../../../lib/dlazdice'
  import { oznamChybu, oznamSoSpat } from '../../../lib/toasty.svelte'
  import { vzhlad } from '../../../lib/vzhlad.svelte'
  import Dlazdica from '../../../prvky/Dlazdica.svelte'
  import Ikona from '../../../prvky/Ikona.svelte'
  import OknoOdkazu from './OknoOdkazu.svelte'

  let { poznamka, mozeMenit, pridava, dopridane }: { poznamka: Poznamka; mozeMenit: boolean; /** Otvorené okno na nový odkaz. */ pridava: boolean; dopridane: () => void } = $props()

  const t = $derived(textyDlazdic(vzhlad.teraz.jazyk))
  const odkazy = $derived(poznamka.odkazy ?? [])
  const kde = $derived(jadro().priestor(poznamka.priestor)?.poznamky)
  let upravuje = $state<Odkaz>()

  async function zmen(zmena: Parameters<NonNullable<typeof kde>['zmenOdkazy']>[1], veta?: string) {
    try {
      const spat = await kde!.zmenOdkazy(poznamka.id, zmena)
      if (veta) oznamSoSpat(veta, spat, 'zmazane')
    } catch (chyba) {
      oznamChybu(kodChyby(chyba) === 'plne' ? t.plno : undefined)
    }
  }
</script>

{#if odkazy.length > 0}
  <ul class="dlazdice" aria-label={t.odkazy}>
    {#each odkazy as o (o.id)}
      <Dlazdica nazov={o.nazov || kamVedieOdkaz(o.adresa)} popis={kamVedieOdkaz(o.adresa)} symbol={o.symbol} farba={o.farba} href={o.adresa}>
        {#snippet navyse()}{#if mozeMenit}<button class="tl-ikona uprav" aria-label={t.upravit(o.nazov)} onclick={() => (upravuje = o)}><Ikona meno="pero" velkost={17} /></button>{/if}{/snippet}
      </Dlazdica>
    {/each}
  </ul>
{/if}

{#if pridava}
  <OknoOdkazu uloz={(o) => void zmen({ [crypto.randomUUID()]: { ...o, poradie: poradieMedzi(odkazy.at(-1)?.poradie) } })} zavri={dopridane} />
{:else if upravuje}
  {@const o = upravuje}
  <OknoOdkazu odkaz={o} uloz={(n) => void zmen({ [o.id]: { ...n, poradie: o.poradie } })} zmaz={() => void zmen({ [o.id]: null }, t.odstraneny)} zavri={() => (upravuje = undefined)} />
{/if}

<style>
  .dlazdice {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(96px, 1fr));
    gap: 6px 4px;
    margin: 0 0 var(--m-3);
    padding: 0;
    list-style: none;
  }
  .uprav {
    position: absolute;
    top: 0;
    right: 0;
    width: 32px;
    min-width: 0;
    height: 32px;
    min-height: 0;
    background: var(--papier);
    color: var(--text-2);
  }
</style>
