<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Nový výdavok alebo príjem jedným riadkom. Čo sa z neho rozpoznalo, svieti ako štítky; naposledy použité kategórie sú po
     ruke na jedno ťuknutie. Na nič sa nepýta. -->
<script lang="ts">
  import type { Datum, Id, Novy, Transakcia } from '@poznamkovnik/jadro'
  import { jadro } from '../../lib/app.svelte'
  import { denSlovne } from '../../lib/cas'
  import { txt, vzhlad } from '../../lib/vzhlad.svelte'
  import Ikona from '../../prvky/Ikona.svelte'
  import type { MenoIkony } from '../../prvky/ikony'
  import PoleRiadka from '../dni/PoleRiadka.svelte'
  import { ptxt } from '../pripomienky/texty.svelte'
  import { naposledyPouzite, nazovKategorie, sumaZapisu } from './logika'
  import OknoZapisu from './OknoZapisu.svelte'
  import { rozpoznajZapis } from './rozpoznaj'
  import { btxt } from './texty.svelte'
  import { pridajZapis } from './ukony'
  import type { ZdrojRozpoctu } from './zdroje.svelte'

  let { zdroj, zapisy, dnes, naPocitaci = false }: { zdroj: ZdrojRozpoctu; zapisy: readonly Transakcia[]; dnes: Datum; naPocitaci?: boolean } = $props()

  let text = $state('')
  let hlaska = $state('')
  let okno = $state(false)
  /** Kategória, na ktorú človek ťukol; platí, kým sa tento riadok neuloží. */
  let zvolena = $state<Id>()

  const nazov = (k: (typeof zdroj.kategorie)[number]) => nazovKategorie(k, ptxt())
  const r = $derived(rozpoznajZapis(text, { jazyk: vzhlad.teraz.jazyk, dnes: new Date(), kategorie: zdroj.kategorie, nazov, zapisy, mesiacPrvy: txt().kod === 'en-US' }))
  const kategoria = $derived(zdroj.kategorie.find((k) => k.id === (zvolena ?? r.kategoria)))
  const druh = $derived(kategoria?.druh === 'prijem' ? 'prijem' : r.druh === 'prijem' && zvolena ? 'vydavok' : r.druh)
  const novy = $derived<Omit<Novy<Transakcia>, 'suma'> & { suma?: number }>({
    datum: r.datum, druh, kategoria: kategoria?.id ?? r.kategoria, poznamka: r.poznamka,
    ...(r.suma === undefined ? {} : { suma: r.suma }),
    // V spoločnom je hneď vidno, kto platí; pri príjme sa to nehovorí.
    ...(zdroj.jeSpolocny && druh !== 'prijem' ? { platil: jadro().ja(zdroj.hlavicka!.priestor) } : {}),
    ...(r.mena === undefined || r.mena === zdroj.mena ? {} : { mena: r.mena }),
  })

  const stitky = $derived<readonly { ikona: MenoIkony; text: string }[]>([
    ...(kategoria ? [{ ikona: 'stitok' as const, text: nazov(kategoria) }] : []),
    ...(r.suma === undefined ? [] : [{ ikona: 'rozpocet' as const, text: `${sumaZapisu({ suma: r.suma, mena: r.mena, druh }, zdroj.mena, txt().kod)}${druh === 'vratka' ? ` ${btxt().zapisy.vratka}` : ''}` }]),
    ...(r.datum === dnes ? [] : [{ ikona: 'kalendar' as const, text: denSlovne(r.datum, txt(), r.datum.slice(0, 4) !== dnes.slice(0, 4)) }]),
  ])
  const naposledy = $derived(naposledyPouzite(zapisy, zdroj.kategorie).filter((k) => k !== kategoria))

  const vycisti = () => {
    text = hlaska = ''
    zvolena = undefined
  }

  async function odosli(): Promise<boolean> {
    const { suma } = novy
    if (suma === undefined) return ((hlaska = btxt().zapis.chybaSuma), false)
    const [cely, predtym] = [{ ...novy, suma }, zvolena]
    const popis = [stitky.slice(1).map((s) => s.text).join(', '), novy.poznamka ?? stitky[0]?.text].filter(Boolean).join(', ')
    vycisti()
    const ok = await pridajZapis(zdroj, cely, popis)
    if (!ok) zvolena = predtym
    return ok
  }
</script>

<PoleRiadka bind:text nazov={btxt().zapis.pole} priklad={btxt().zapis.priklad} {odosli} zmena={() => (hlaska = '')} dole={naPocitaci}>
  <div class="stitky">
    <div class="rada" aria-live="polite">
      {#each stitky as s (s.ikona)}<button type="button" aria-label={btxt().zapis.zmenit(s.text)} onclick={() => (okno = true)}><Ikona meno={s.ikona} velkost={18} />{s.text}</button>{/each}
      {#if r.mena !== undefined && r.mena !== zdroj.mena}<p class="male">{btxt().mesiac.inaMena}</p>{/if}
      {#if hlaska}<p class="zle" role="alert">{hlaska}</p>{/if}
    </div>
    {#if naposledy.length > 0}
      <div class="rada" role="group" aria-label={btxt().zapis.naposledy}>
        {#each naposledy as k (k.id)}<button type="button" class="ina" onclick={() => (zvolena = k.id)}>{nazov(k)}</button>{/each}
      </div>
    {/if}
  </div>
</PoleRiadka>

{#if okno}<OknoZapisu {zdroj} {zapisy} predloha={novy} zavri={() => (okno = false)} ulozene={vycisti} />{/if}

<style>
  .stitky {
    display: grid;
    gap: 8px;
    /* Na malom telefóne s klávesnicou musí pole na písanie ostať vidieť. */
    max-height: calc(var(--vyska, 100dvh) - 170px);
    padding: 10px 12px;
    border-radius: 16px;
    background: var(--papier);
    overflow-y: auto;
  }
  .rada {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
    min-width: 0;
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
  .ina {
    padding: 4px 14px;
    border: 1px solid var(--obrys);
    background: none;
    color: var(--text-2);
  }
  .zle {
    color: var(--chyba);
    font-weight: 550;
  }
</style>
