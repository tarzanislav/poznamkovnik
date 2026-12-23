<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Nový človek alebo výročie jedným riadkom. Čo sa z neho rozpoznalo, svieti ako štítky; ťuknutím sa dajú zmeniť. -->
<script lang="ts">
  import { denSlovne } from '../../lib/cas'
  import { txt, vzhlad } from '../../lib/vzhlad.svelte'
  import Ikona from '../../prvky/Ikona.svelte'
  import type { MenoIkony } from '../../prvky/ikony'
  import { ptxt } from '../pripomienky/texty.svelte'
  import { jeKrstneMeno, type KrajinaMenin } from './meniny'
  import OknoDna from './OknoDna.svelte'
  import OknoOsoby from './OknoOsoby.svelte'
  import PoleRiadka from './PoleRiadka.svelte'
  import { rozpoznajRiadok } from './rozpoznaj'
  import { dtxt } from './texty.svelte'
  import { novyClovek, pridajCloveka, pridajDen, zoRiadka } from './ukony'

  let { krajina, naPocitaci = false }: { krajina: KrajinaMenin | undefined; naPocitaci?: boolean } = $props()

  let text = $state('')
  let hlaska = $state('')
  let okno = $state(false)

  const r = $derived(rozpoznajRiadok(text, { jazyk: vzhlad.teraz.jazyk, dnes: new Date(), mesiacPrvy: txt().kod === 'en-US', jeMeno: jeKrstneMeno }))
  const clovek = $derived(r.co === 'clovek' ? novyClovek(r, krajina) : undefined)

  /** Rok len v jedinom prípade, keď ho vieme; 2024 je priestupný, takže 29. február ostane 29. */
  const den = (d: string, rok?: number) => denSlovne(`${rok ?? 2024}-${d}`, txt(), rok !== undefined)
  const stitky = $derived.by((): readonly { ikona: MenoIkony; text: string }[] => {
    const { druhy } = ptxt().den
    if (r.co === 'den') return r.den ? [{ ikona: 'kalendar', text: `${druhy[r.druh]} ${den(r.den, r.rok)}` }] : []
    const meniny = clovek?.meniny_rucne?.[0] ?? clovek?.meniny
    return [
      ...(r.narodeniny ? [{ ikona: 'kalendar' as const, text: `${druhy.narodeniny} ${den(r.narodeniny, r.rok)}` }] : []),
      ...(r.vztah ? [{ ikona: 'clovek' as const, text: r.vztah }] : []),
      ...(meniny ? [{ ikona: 'hviezda' as const, text: `${druhy.meniny} ${den(meniny)}` }] : []),
    ]
  })
  /** Bez dňa sa výročie nemá kedy pripomenúť; človek sa uloží aj bez neho. */
  const chybaDen = $derived(r.co === 'den' && !r.den)

  const vycisti = () => (text = hlaska = '')

  async function odosli(): Promise<boolean> {
    if (r.co === 'den') {
      if (!r.den || !r.nazov) return ((okno = true), false)
      const novy = zoRiadka(r)
      vycisti()
      return (await pridajDen(novy)) !== undefined
    }
    if (!r.meno) return ((hlaska = dtxt().zapis.chybaMeno), false)
    const novy = clovek!
    vycisti()
    return (await pridajCloveka(novy)) !== undefined
  }
</script>

<PoleRiadka bind:text nazov={dtxt().zapis.pole} priklad={dtxt().zapis.priklad} {odosli} zmena={() => (hlaska = '')} dole={naPocitaci}>
  {#if stitky.length > 0 || chybaDen || hlaska}
    <div class="stitky" aria-live="polite">
      {#each stitky as s (s.ikona)}<button type="button" aria-label={dtxt().zapis.zmenit(s.text)} onclick={() => (okno = true)}><Ikona meno={s.ikona} velkost={18} />{s.text}</button>{/each}
      {#if chybaDen}<button type="button" class="chyba" onclick={() => (okno = true)}><Ikona meno="kalendar" velkost={18} />{dtxt().zapis.kedy}</button>{/if}
      {#if hlaska}<p class="zle" role="alert">{hlaska}</p>{/if}
    </div>
  {/if}
</PoleRiadka>

{#if okno && r.co === 'den'}
  <OknoDna predloha={r} zavri={() => (okno = false)} ulozene={vycisti} />
{:else if okno && clovek}
  <OknoOsoby predloha={clovek} zavri={() => (okno = false)} ulozene={vycisti} />
{/if}

<style>
  .stitky {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
    /* Na malom telefóne s klávesnicou musí pole na písanie ostať vidieť. */
    max-height: calc(var(--vyska, 100dvh) - 170px);
    padding: 10px 12px;
    border-radius: 16px;
    background: var(--papier);
    overflow-y: auto;
  }
  button {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    max-width: 100%;
    min-height: var(--dotyk);
    padding: 4px 14px 4px 11px;
    border: 2px solid transparent;
    border-radius: 999px;
    background: var(--pero-jemne);
    color: var(--pero);
    font-size: var(--p-2);
    font-weight: 590;
    text-align: left;
  }
  .chyba {
    border-color: var(--pero);
    background: none;
  }
  .zle {
    color: var(--chyba);
    font-weight: 550;
  }
</style>
