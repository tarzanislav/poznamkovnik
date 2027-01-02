<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Príjem tovaru: objednávka, dodací list a to, čo naozaj stojí na rampe. Čo žiak nespočíta, neprečíta a neodmeria, to nevie. -->
<script lang="ts">
  import { type Dodane, jeChladne, type Odpoved, type Predajna, type Rozhodnutie, ROZHODNUTIA, type ZadaniePrijmu } from '@poznamkovnik/predajna'
  import ObrazokTovaru from '../ObrazokTovaru.svelte'
  import { nazovTovaru, slovo } from '../obsah'
  import { datum, kg, ptxt } from '../texty.svelte'
  import Mnozstvo from './Mnozstvo.svelte'
  import Pracovisko from './Pracovisko.svelte'

  let { z, o, dodavatel, odovzdaj }: { z: ZadaniePrijmu; o: Predajna; dodavatel: (id: string) => string; odovzdaj: (a: Odpoved) => void } = $props()

  const t = $derived(ptxt().prijem)
  // Zadanie sa počas úlohy nemení; nová úloha je nový komponent.
  // svelte-ignore state_referenced_locally
  const d = z.dodavka
  interface Riadok { spocitane: boolean; datum: boolean; teplota: boolean; rozhodnutie?: Rozhodnutie; mnozstvo: number | undefined }
  const mnozstvo = (r: readonly { tovar: string; mnozstvo: number }[], id: string): number => r.find((x) => x.tovar === id)?.mnozstvo ?? 0
  const riadky = $state<Riadok[]>(d.dodane.map((x) => ({ spocitane: false, datum: false, teplota: false, mnozstvo: mnozstvo(d.list.riadky, x.tovar) })))
  const kolko = (id: string, n: number): string => (o.tovar.get(id)!.predaj === 'vaha' ? kg(n) : `${n} ks`)
  const naObale = (x: Dodane): string => {
    const { teplota } = o.tovar.get(x.tovar)!
    return teplota ? t.odDo(teplota.od, teplota.do) : ''
  }
  const TRIEDA: Record<Rozhodnutie, string> = { prijat: '', vyhrada: 'pozor', odmietnut: 'zle' }

  const posli = (): void =>
    odovzdaj({
      stanica: 'prijem',
      rozhodnutia: Object.fromEntries(d.dodane.map((x, i) => {
        const r = riadky[i]!
        return [x.tovar, { rozhodnutie: r.rozhodnutie!, ...(r.rozhodnutie === 'vyhrada' ? { mnozstvo: r.mnozstvo ?? 0 } : {}) }]
      })),
    })
</script>

<Pracovisko nadpis={t.nadpis} veta={t.veta} vpravo={t.dnes(datum(d.dnes))} pata={t.odovzdat} hotovo={riadky.every((r) => r.rozhodnutie !== undefined)} odovzdaj={posli}>
  <p class="papiere">{dodavatel(d.list.dodavatel)} · {t.objednavka} {d.objednavka.cislo} · {t.list} {d.list.cislo}</p>
  <div class="pk-mriezka">
    {#each d.dodane as x, i (x.tovar)}
      {@const tovar = o.tovar.get(x.tovar)!}
      {@const nazov = nazovTovaru(o, x.tovar)}
      {@const r = riadky[i]!}
      <article class="pk-karta">
        <div class="pk-hlava"><span><ObrazokTovaru t={tovar} {nazov} /></span><span>{nazov}</span></div>
        <dl class="pk-udaje">
          <dt>{t.objednane}</dt><dd>{mnozstvo(d.objednavka.riadky, x.tovar) === 0 ? '–' : kolko(x.tovar, mnozstvo(d.objednavka.riadky, x.tovar))}</dd>
          <dt>{t.naListe}</dt><dd>{kolko(x.tovar, mnozstvo(d.list.riadky, x.tovar))}</dd>
          <dt>{t.naRampe}</dt>
          <dd>{#if r.spocitane}{kolko(x.tovar, x.mnozstvo)}{#if x.poskodene > 0}<br /><em>{t.poskodene(kolko(x.tovar, x.poskodene))}</em>{/if}{:else}<button class="pk-tl" onclick={() => (r.spocitane = true)}>{t.spocitat}</button>{/if}</dd>
          {#if x.datum}<dt>{slovo('datumy', tovar.datum)}</dt><dd>{#if r.datum}{datum(x.datum)}{:else}<button class="pk-tl" onclick={() => (r.datum = true)}>{t.pozriet}</button>{/if}</dd>{/if}
          {#if jeChladne(tovar)}
            <dt>{t.teplota}<br /><small>{t.naObale(naObale(x))}</small></dt>
            <dd>{#if r.teplota}{t.stupne(x.teplota ?? 0)}{:else}<button class="pk-tl" onclick={() => (r.teplota = true)}>{t.zmerat}</button>{/if}</dd>
          {/if}
        </dl>
        <div class="pk-volby" role="group" aria-label={nazov}>
          {#each ROZHODNUTIA as c (c)}<button class="pk-tl {TRIEDA[c]}" aria-pressed={r.rozhodnutie === c} onclick={() => (r.rozhodnutie = c)}>{slovo('rozhodnutia', c)}</button>{/each}
        </div>
        {#if r.rozhodnutie === 'vyhrada'}<label class="zapis">{t.naPrijemku} <Mnozstvo bind:hodnota={r.mnozstvo} vaha={tovar.predaj === 'vaha'} popis={t.naPrijemku} /></label>{/if}
      </article>
    {/each}
  </div>
</Pracovisko>

<style>
  .papiere {
    margin-bottom: 0.6em;
    color: #c9d7cf;
  }
  em {
    color: #9c2a20;
    font-style: normal;
  }
  small {
    color: #47514b;
  }
  .zapis {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.6em;
  }
</style>
