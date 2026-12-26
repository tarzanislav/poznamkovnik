<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Čo z riadka vzniklo: suma, kategória a deň, so štítkami a oknom na zmenu; naposledy použité kategórie sú po ruke na
     jedno ťuknutie. Pod poľom rozpočtu aj v rýchlom zápise. -->
<script lang="ts">
  import type { Datum, Id, Novy, Transakcia } from '@poznamkovnik/jadro'
  import { jadro } from '../../lib/app.svelte'
  import { denSlovne } from '../../lib/cas'
  import { txt, vzhlad } from '../../lib/vzhlad.svelte'
  import Stitky, { type Stitok } from '../../prvky/Stitky.svelte'
  import { ptxt } from '../pripomienky/texty.svelte'
  import { naposledyPouzite, nazovKategorie, sumaZapisu } from './logika'
  import OknoZapisu from './OknoZapisu.svelte'
  import { rozpoznajZapis } from './rozpoznaj'
  import { btxt } from './texty.svelte'
  import { menoRozpoctu, pridajZapis } from './ukony'
  import type { ZdrojRozpoctu } from './zdroje.svelte'

  let {
    text, zdroj, zapisy, dnes, odosiela, ulozene, prepni,
  }: { text: string; zdroj: ZdrojRozpoctu; zapisy: readonly Transakcia[]; dnes: Datum; /** Ukladá sa a text už netreba. */ odosiela?: () => void; /** Uložené z okna. */ ulozene: () => void; /** Zapisuje sa z inej obrazovky: na štítku je, čí rozpočet to je, a ťuknutím sa prepne. */ prepni?: () => void } = $props()

  let hlaska = $state('')
  let okno = $state(false)
  /** Kategória, na ktorú človek ťukol; platí, kým sa tento riadok neuloží. */
  let zvolena = $state<Id>()
  $effect(() => {
    void text
    hlaska = ''
  })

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

  const kam = $derived(prepni && menoRozpoctu(zdroj))
  const stitky = $derived<readonly Stitok[]>([
    ...(kategoria ? [{ ikona: 'stitok' as const, text: nazov(kategoria) }] : []),
    ...(r.suma === undefined ? [] : [{ ikona: 'rozpocet' as const, text: `${sumaZapisu({ suma: r.suma, mena: r.mena, druh }, zdroj.mena, txt().kod)}${druh === 'vratka' ? ` ${btxt().zapisy.vratka}` : ''}` }]),
    ...(r.datum === dnes ? [] : [{ ikona: 'kalendar' as const, text: denSlovne(r.datum, txt(), r.datum.slice(0, 4) !== dnes.slice(0, 4)) }]),
  ])
  const sRozpoctom = $derived<readonly Stitok[]>(kam ? [...stitky, { ikona: zdroj.jeSpolocny ? 'rodina' : 'zamok', text: kam, prepni: { popis: btxt().koho, spusti: prepni! } }] : stitky)
  const naposledy = $derived(naposledyPouzite(zapisy, zdroj.kategorie).filter((k) => k !== kategoria))

  /** Vráti `false`, keď sa neuložilo a text má ostať. */
  export async function odosli(): Promise<boolean> {
    const { suma } = novy
    // Rozpočet sa práve prepína a jeho kategórie ešte nie sú načítané.
    if (!zdroj.nacitane) return false
    if (suma === undefined) return ((hlaska = btxt().zapis.chybaSuma), false)
    // Po vyčistení poľa sa zmení aj to, čo je z textu odvodené.
    const [cely, kde, inde] = [{ ...novy, suma }, zdroj, prepni !== undefined]
    const popis = [stitky.slice(1).map((s) => s.text).join(', '), novy.poznamka ?? stitky[0]?.text].filter(Boolean).join(', ')
    odosiela?.()
    return pridajZapis(kde, cely, popis, inde)
  }
</script>

<Stitky stitky={sRozpoctom} zmenit={btxt().zapis.zmenit} otvor={() => (okno = true)} {hlaska}>
  {#if r.mena !== undefined && r.mena !== zdroj.mena}<p class="male">{btxt().mesiac.inaMena}</p>{/if}
  {#if naposledy.length > 0}
    <div class="rada" role="group" aria-label={btxt().zapis.naposledy}>
      {#each naposledy as k (k.id)}<button type="button" onclick={() => (zvolena = k.id)}>{nazov(k)}</button>{/each}
    </div>
  {/if}
</Stitky>

{#if okno}<OknoZapisu {zdroj} {zapisy} predloha={novy} inde={prepni !== undefined} zavri={() => (okno = false)} {ulozene} />{/if}

<style>
  .rada {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
    min-width: 0;
  }
  button {
    max-width: 100%;
    min-height: var(--dotyk);
    padding: 4px 14px;
    border: 1px solid var(--obrys);
    border-radius: 999px;
    background: none;
    color: var(--text-2);
    font-size: var(--p-2);
    font-weight: 590;
    text-align: left;
  }
</style>
