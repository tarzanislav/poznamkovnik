<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Ktorú vec z aplikácie pripnúť. Na spoločnú len to, čo vidí celá rodina; na moju aj moje, aj rodinné (0025). -->
<script lang="ts">
  import type { DruhPripnutej, Karticka, Priestor } from '@poznamkovnik/jadro'
  import { jadro } from '../../lib/app.svelte'
  import { sleduj, sledujVsetky } from '../../lib/sleduj.svelte'
  import { normalizuj } from '../../lib/text'
  import { txt } from '../../lib/vzhlad.svelte'
  import Ikona from '../../prvky/Ikona.svelte'
  import Okno from '../../prvky/Okno.svelte'
  import Segment from '../../prvky/Segment.svelte'
  import { nazovZoznamu, zoradZoznamy } from '../nakupy/veci'
  import { nahlad } from '../poznamky/logika'
  import { VZHLAD_VECI } from './logika'
  import { natxt } from './texty.svelte'
  import { pridajKarticku } from './ukony'

  let { priestor, nastenka, karticky, zavri }: { priestor: Priestor; nastenka: string; karticky: readonly Karticka[]; zavri: () => void } = $props()

  type Druh = Extract<DruhPripnutej, 'zoznam' | 'poznamka' | 'pripomienka' | 'recept'>
  const DRUHY: readonly Druh[] = ['zoznam', 'poznamka', 'pripomienka', 'recept']
  let druh = $state<Druh>('zoznam')
  let hladane = $state('')

  const rodina = sleduj(() => jadro().rodina.priestor)
  const spolocna = $derived(priestor.info.hodnota().druh === 'rodina')
  const odkial = $derived<readonly Priestor[]>(spolocna || !rodina.hodnota ? [priestor] : [priestor, rodina.hodnota])
  // Čo vidia len dospelí, by na spoločnej nástenke dieťa videlo ako prázdnu kartičku.
  const vidno = (x: { readonly okruh: string }) => !spolocna || x.okruh === 'vsetci'
  const zoznamy = sledujVsetky(() => odkial.map((p) => p.zoznamy.hlavicky.vsetky))
  const poznamky = sledujVsetky(() => odkial.map((p) => p.poznamky.hlavicky))
  const pripomienky = sledujVsetky(() => odkial.map((p) => p.pripomienky.vsetky))
  const recepty = sledujVsetky(() => odkial.map((p) => p.recepty.vlastne))
  const veci = $derived.by((): readonly { readonly id: string; readonly priestor: string; readonly nazov: string }[] => {
    if (druh === 'zoznam') return zoradZoznamy(zoznamy.hodnota.filter(vidno), odkial, rodina.hodnota).map((z) => ({ id: z.id, priestor: z.priestor, nazov: nazovZoznamu(z, rodina.hodnota, txt()) }))
    if (druh === 'poznamka') return [...poznamky.hodnota].filter(vidno).sort((a, b) => b.upravene - a.upravene).map((p) => ({ id: p.id, priestor: p.priestor, nazov: nahlad(p, txt()).nazov }))
    if (druh === 'pripomienka') return pripomienky.hodnota.filter((p) => vidno(p) && p.stav !== 'hotova').map((p) => ({ id: p.id, priestor: p.priestor, nazov: p.nazov }))
    return recepty.hodnota.filter(vidno).map((r) => ({ id: r.id, priestor: r.priestor, nazov: r.nazov }))
  })
  const najdene = $derived(veci.filter((v) => normalizuj(v.nazov).includes(normalizuj(hladane))).slice(0, 60))
  const uzJe = (v: { readonly id: string }) => karticky.some((k) => k.vec_id === v.id && k.vec_druh === druh)

  function pripni(v: (typeof veci)[number]) {
    zavri()
    const zRodiny = v.priestor !== priestor.info.hodnota().id
    void pridajKarticku(priestor, nastenka, { druh: 'vec', nazov: '', vec_druh: druh, vec_id: v.id, ...(zRodiny ? { vec_kde: 'rodina' as const } : {}), ...VZHLAD_VECI[druh] })
  }
</script>

<Okno nadpis={natxt().vyberVec} {zavri}>
  <div class="druhy"><Segment popis={natxt().vyberVec} hodnota={druh} zmena={(d) => (druh = d)} moznosti={DRUHY.map((id) => ({ id, text: natxt().druhVeci[id] }))} /></div>
  {#if spolocna}<p class="male tlmene">{natxt().lenRodinne}</p>{/if}
  {#if veci.length > 8 || hladane}<input class="pole" type="search" bind:value={hladane} placeholder={natxt().hladatVec} aria-label={natxt().hladatVec} autocomplete="off" />{/if}
  <ul>
    {#each najdene as v (v.priestor + v.id)}
      <li><button class="vec" disabled={uzJe(v)} onclick={() => pripni(v)}><span>{v.nazov}</span>{#if uzJe(v)}<small>{natxt().uzJe}</small>{:else}<Ikona meno="pripnut" velkost={20} />{/if}</button></li>
    {/each}
  </ul>
  {#if najdene.length === 0}<p class="tlmene">{natxt().niesuVeci}</p>{/if}
</Okno>

<style>
  .druhy {
    margin-bottom: var(--m-3);
  }
  ul {
    margin: var(--m-2) 0 0;
    padding: 0;
    list-style: none;
  }
  .vec {
    display: flex;
    align-items: center;
    gap: 10px;
    width: 100%;
    min-height: var(--dotyk);
    padding: 6px 4px;
    border: 0;
    border-bottom: 1px solid var(--linka);
    background: none;
    color: inherit;
    text-align: left;
  }
  .vec:disabled {
    color: var(--text-3);
  }
  .vec span {
    flex: 1;
    min-width: 0;
    overflow-wrap: anywhere;
  }
</style>
