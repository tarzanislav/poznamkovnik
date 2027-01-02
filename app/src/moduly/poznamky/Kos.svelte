<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Kôš: poznámky, nákupné zoznamy, pripomienky, termíny, recepty, ľudia, darčeky, nápady, nástenky a rozpočet zmazané za posledných 30 dní, s jedným ťuknutím na obnovu. -->
<script lang="ts">
  import { type Darcek, type Karticka, type KategoriaRozpoctu, type Napad, type Nastenka, nazovNapadu, type Osoba, type PlanDarcekov, type Poznamka, type PravidelnaPlatba, type Priestor, type Prilezitost, type Pripomienka, type Recept, type Termin, type Transakcia, type Zoznam } from '@poznamkovnik/jadro'
  import { kamVedieOdkaz } from '@poznamkovnik/jadro/nastenka'
  import { jadro, skus } from '../../lib/app.svelte'
  import { type Sledovana } from '../../lib/sleduj.svelte'
  import { sledujVsetky } from '../../lib/sleduj.svelte'
  import { oznam, zavriOznamO } from '../../lib/toasty.svelte'
  import { txt } from '../../lib/vzhlad.svelte'
  import Ikona from '../../prvky/Ikona.svelte'
  import Prazdne from '../../prvky/Prazdne.svelte'
  import { sumaSlovom } from '../dni/logika'
  import { ptxt, pripravTexty } from '../pripomienky/texty.svelte'
  import { nazovKategorie } from '../rozpocet/logika'
  import { dniVKosi, nahlad } from './logika'

  let { priestory, dozadu }: { priestory: Sledovana<readonly Priestor[]>; dozadu: () => void } = $props()

  const kos = sledujVsetky(() => (priestory.hodnota ?? []).map((p) => p.poznamky.kos))
  const zoznamy = sledujVsetky(() => (priestory.hodnota ?? []).map((p) => p.zoznamy.hlavicky.kos))
  const pripomienky = sledujVsetky<Pripomienka | Termin>(() => (priestory.hodnota ?? []).flatMap((p) => [p.pripomienky.kos, p.terminy.kos]))
  // Ľudia, dni a darčeky sú len v mojom priestore.
  type ZLudi = Osoba | Prilezitost | Darcek | PlanDarcekov
  const DRUHY_LUDI = ['osoby', 'prilezitosti', 'darceky', 'plany'] as const
  const ludia = DRUHY_LUDI.map((k) => sledujVsetky<ZLudi>(() => (jadro().sukromny ? [jadro().sukromny!.ludia[k].kos] : [])))
  const nazovLudi = (z: ZLudi) => ('meno' in z ? [z.meno, z.priezvisko].filter(Boolean).join(' ') : 'sezona' in z ? z.sezona : z.nazov)
  const napady = sledujVsetky<Napad>(() => (jadro().sukromny ? [jadro().sukromny!.napady.kos] : []))
  const recepty = sledujVsetky(() => (priestory.hodnota ?? []).map((p) => p.recepty.kos))
  const nastenky = sledujVsetky<Nastenka | Karticka>(() => (priestory.hodnota ?? []).flatMap((p) => [p.nastenky.nastenky.kos, p.nastenky.karticky.kos]))
  /** Odopnutá vec v koši nie je: ostala na svojom mieste a pripne sa znova. */
  const zNastenky = $derived(nastenky.hodnota.filter((z) => !('druh' in z && z.druh === 'vec')))
  const nazovZNastenky = (z: Nastenka | Karticka) => z.nazov || ('adresa' in z && z.adresa ? kamVedieOdkaz(z.adresa) : txt().moduly.nastenka)
  // Rozpočet spoločného priestoru vidia len dospelí; ostatným je zoznam rozpočtov prázdny.
  const rozpocty = sledujVsetky(() => (priestory.hodnota ?? []).map((p) => p.rozpocty.vsetky))
  const otvorene = $derived(rozpocty.hodnota.map((r) => jadro().priestor(r.priestor)!.rozpocty.otvor(r.id)))
  const zapisy = sledujVsetky<Transakcia>(() => otvorene.map((r) => r.kosTransakcii))
  const zRozpoctu = sledujVsetky<PravidelnaPlatba | KategoriaRozpoctu>(() => otvorene.flatMap((r) => [r.pravidelne.kos, r.kategorie.kos]))
  /** Vstavaná kategória má názov v textoch, ktoré sa načítavajú zvlášť. */
  let sNazvami = $state(false)
  void pripravTexty().then(() => (sNazvami = true), () => {})
  const menaZ = (z: Transakcia) => z.mena ?? rozpocty.hodnota.find((r) => r.priestor === z.priestor)?.mena ?? 'EUR'
  const nazovRozpoctu = (z: Transakcia | PravidelnaPlatba | KategoriaRozpoctu) => ('datum' in z ? [z.poznamka, sumaSlovom(z.suma, menaZ(z), txt().kod)].filter(Boolean).join(', ') : z.nazov || ('druh' in z && sNazvami ? nazovKategorie(z, ptxt()) : txt().moduly.rozpocet))
  type Vec = { readonly druh: 'poznamka'; readonly z: Poznamka } | { readonly druh: 'zoznam'; readonly z: Zoznam } | { readonly druh: 'pripomienka'; readonly z: Pripomienka | Termin } | { readonly druh: 'recept'; readonly z: Recept } | { readonly druh: 'ludia'; readonly z: ZLudi } | { readonly druh: 'napad'; readonly z: Napad } | { readonly druh: 'nastenka'; readonly z: Nastenka | Karticka } | { readonly druh: 'rozpocet'; readonly z: Transakcia | PravidelnaPlatba | KategoriaRozpoctu }
  const IKONY = { poznamka: 'poznamky', zoznam: 'nakupy', pripomienka: 'pripomienky', recept: 'recepty', ludia: 'darcek', napad: 'ziarovka', nastenka: 'nastenka', rozpocet: 'rozpocet' } as const
  const zoradene = $derived(
    [...kos.hodnota.map((z): Vec => ({ druh: 'poznamka', z })), ...zoznamy.hodnota.map((z): Vec => ({ druh: 'zoznam', z })), ...pripomienky.hodnota.map((z): Vec => ({ druh: 'pripomienka', z })), ...recepty.hodnota.map((z): Vec => ({ druh: 'recept', z })), ...ludia.flatMap((k) => k.hodnota.map((z): Vec => ({ druh: 'ludia', z }))), ...napady.hodnota.map((z): Vec => ({ druh: 'napad', z })), ...zNastenky.map((z): Vec => ({ druh: 'nastenka', z })), ...[...zapisy.hodnota, ...zRozpoctu.hodnota].map((z): Vec => ({ druh: 'rozpocet', z }))].sort((a, b) => (b.z.zmazane ?? 0) - (a.z.zmazane ?? 0)),
  )
  const nazov = (v: Vec): string => (v.druh === 'poznamka' ? nahlad(v.z, txt()).nazov : v.druh === 'ludia' ? nazovLudi(v.z) : v.druh === 'napad' ? nazovNapadu(v.z.text) : v.druh === 'nastenka' ? nazovZNastenky(v.z) : v.druh === 'rozpocet' ? nazovRozpoctu(v.z) : v.z.nazov || txt().nakupy.predvolenyNazov)

  async function obnov(v: Vec) {
    const { druh, z } = v
    const vysledok = await skus(async () => {
      const p = jadro().priestor(z.priestor)!
      if (druh === 'rozpocet') {
        const r = p.rozpocty.otvor(rozpocty.hodnota.find((x) => x.priestor === z.priestor)!.id)
        await ('datum' in z ? r.obnovTransakciu(z.id) : 'dalsia' in z ? r.pravidelne.obnov(z.id) : r.kategorie.obnov(z.id))
      } else if (druh === 'ludia') await p.ludia[DRUHY_LUDI[ludia.findIndex((k) => k.hodnota.some((x) => x.id === z.id))]!].obnov(z.id)
      else await (druh === 'poznamka' ? p.poznamky : druh === 'zoznam' ? p.zoznamy.hlavicky : druh === 'recept' ? p.recepty : druh === 'napad' ? p.napady : druh === 'nastenka' ? ('nastenka' in z ? p.nastenky.karticky : p.nastenky.nastenky) : 'termin' in z ? p.pripomienky : p.terminy).obnov(z.id)
      return true
    })
    if (!vysledok) return
    zavriOznamO(z.id)
    oznam(druh === 'poznamka' ? txt().poznamky.obnovena : druh === 'zoznam' ? txt().nakupy.zoznamObnoveny : druh === 'recept' ? txt().poznamky.obnovene(z.nazov) : druh === 'ludia' || druh === 'napad' || druh === 'nastenka' || druh === 'rozpocet' ? txt().poznamky.obnovene(nazov(v)) : txt().poznamky.obnovenaPripomienka)
  }
</script>

<div class="kos">
  <header>
    <button class="tl-ikona" aria-label={txt().spolocne.spat} onclick={dozadu}><Ikona meno="dozadu" /></button>
    <h1>{txt().poznamky.kos}</h1>
  </header>
  {#if zoradene.length > 0}
    <p class="tlmene">{txt().poznamky.kosText}</p>
    <ul class="harok">
      {#each zoradene as v (v.z.id)}
        <li class="riadok">
          <span class="ikona"><Ikona meno={IKONY[v.druh]} /></span>
          <span class="obsah">
            <span class="text">
              <span class="nazov">{nazov(v)}</span>
              <span class="male tlmene">{#if v.druh === 'zoznam'}{txt().nakupy.zoznam}.{' '}{:else if v.druh === 'rozpocet'}{txt().moduly.rozpocet}.{' '}{:else if v.druh === 'nastenka'}{txt().moduly.nastenka}.{' '}{/if}{txt().poznamky.zmazane(dniVKosi(v.z.zmazane ?? 0, Date.now()))}</span>
            </span>
            <button class="tl" aria-label="{txt().spolocne.obnovit}: {nazov(v)}" onclick={() => obnov(v)}>{txt().spolocne.obnovit}</button>
          </span>
        </li>
      {/each}
    </ul>
  {:else if kos.nacitane && zoznamy.nacitane && pripomienky.nacitane && recepty.nacitane && nastenky.nacitane && ludia.every((k) => k.nacitane) && napady.nacitane && zapisy.nacitane && zRozpoctu.nacitane}
    <Prazdne obraz="kos" nadpis={txt().poznamky.kosPrazdny} text={txt().poznamky.kosText} />
  {/if}
</div>

<style>
  .kos {
    flex: 1;
    min-height: 0;
    padding: calc(var(--hore) + 10px) calc(16px + var(--vpravo)) max(var(--m-6), var(--pod-oznamom, 0px)) calc(16px + var(--vlavo));
    overflow-y: auto;
  }
  header {
    display: flex;
    align-items: center;
    gap: 4px;
    margin-left: -10px;
    padding-bottom: 6px;
  }
  p {
    margin-bottom: var(--m-4);
  }
  .ikona {
    color: var(--text-3);
  }
  .obsah {
    flex-wrap: wrap;
  }
  .text {
    display: flex;
    flex: 1 1 8rem;
    flex-direction: column;
    min-width: 0;
  }
  .nazov {
    font-weight: 620;
    line-height: 1.3;
    overflow-wrap: break-word;
  }
  @media (min-width: 900px) {
    .kos {
      padding-top: 0;
    }
  }
</style>
