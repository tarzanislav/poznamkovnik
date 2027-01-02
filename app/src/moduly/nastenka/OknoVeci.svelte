<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Ktorú vec alebo obrazovku z aplikácie pripnúť. Na spoločnú len to, čo vidí celá rodina; na moju aj moje, aj rodinné (0025). -->
<script lang="ts">
  import { type DruhPripnutej, type Karticka, najblizsieDni, type Priestor, PRIPNUTY_JEDALNICEK } from '@poznamkovnik/jadro'
  import { untrack } from 'svelte'
  import { jadro } from '../../lib/app.svelte'
  import { denSuboru } from '../../lib/cas'
  import { sledujListu } from '../../lib/lista.svelte'
  import { sleduj, sledujVsetky } from '../../lib/sleduj.svelte'
  import { normalizuj } from '../../lib/text'
  import { txt } from '../../lib/vzhlad.svelte'
  import Ikona from '../../prvky/Ikona.svelte'
  import Okno from '../../prvky/Okno.svelte'
  import Segment from '../../prvky/Segment.svelte'
  import type { CastAplikacie } from '../casti/katalog'
  import { nacitajKatalog, nacitajVyber } from '../casti/nacitaj'
  import { sledujLudi } from '../dni/zdroje.svelte'
  import { nazovZoznamu, zoradZoznamy } from '../nakupy/veci'
  import { nahlad } from '../poznamky/logika'
  import { rtxt } from '../recepty/texty.svelte'
  import { idDna, inaFarba, MODUL_VECI, VZHLAD_VECI } from './logika'
  import { natxt } from './texty.svelte'
  import { pridajKarticku } from './ukony'

  let { priestor, nastenka, karticky, zavri }: { priestor: Priestor; nastenka: string; karticky: readonly Karticka[]; zavri: () => void } = $props()

  type Vec = Exclude<DruhPripnutej, 'termin'>
  /** `cast`: obrazovka aplikácie alebo aktivita Oddychu (0033). */
  type Druh = Vec | 'cast'
  const VECI: readonly Vec[] = ['zoznam', 'poznamka', 'pripomienka', 'recept', 'jedalnicek', 'osoba']
  const lista = sledujListu()
  let zvoleny = $state<Druh>()
  let hladane = $state('')

  const rodina = sleduj(() => jadro().rodina.priestor)
  const spolocna = $derived(priestor.info.hodnota().druh === 'rodina')
  /** Dôležité dni má každý len pre seba, na spoločnú sa nedajú dať. */
  const druhy = $derived<readonly Druh[]>([...VECI.filter((d) => lista.zapnuty(MODUL_VECI[d]) && !(d === 'osoba' && spolocna)), 'cast'])
  const druh = $derived(zvoleny ?? druhy[0]!)
  const odkial = $derived<readonly Priestor[]>(spolocna || !rodina.hodnota ? [priestor] : [priestor, rodina.hodnota])
  // Čo vidia len dospelí, by na spoločnej nástenke dieťa videlo ako prázdnu kartičku.
  const vidno = (x: { readonly okruh: string }) => !spolocna || x.okruh === 'vsetci'
  const zoznamy = sledujVsetky(() => odkial.map((p) => p.zoznamy.hlavicky.vsetky))
  const poznamky = sledujVsetky(() => odkial.map((p) => p.poznamky.hlavicky))
  const pripomienky = sledujVsetky(() => odkial.map((p) => p.pripomienky.vsetky))
  const recepty = sledujVsetky(() => odkial.map((p) => p.recepty.vlastne))
  const ludia = sledujLudi(untrack(() => !spolocna))
  const veci = $derived.by((): readonly { readonly id: string; readonly priestor: string; readonly nazov: string }[] => {
    if (druh === 'zoznam') return zoradZoznamy(zoznamy.hodnota.filter(vidno), odkial, rodina.hodnota).map((z) => ({ id: z.id, priestor: z.priestor, nazov: nazovZoznamu(z, rodina.hodnota, txt()) }))
    if (druh === 'poznamka') return [...poznamky.hodnota].filter(vidno).sort((a, b) => b.upravene - a.upravene).map((p) => ({ id: p.id, priestor: p.priestor, nazov: nahlad(p, txt()).nazov }))
    if (druh === 'pripomienka') return pripomienky.hodnota.filter((p) => vidno(p) && p.stav !== 'hotova').map((p) => ({ id: p.id, priestor: p.priestor, nazov: p.nazov }))
    if (druh === 'jedalnicek') return odkial.map((p) => ({ id: PRIPNUTY_JEDALNICEK, priestor: p.info.hodnota().id, nazov: odkial.length === 1 ? rtxt().jedalnicek : p === priestor ? rtxt().plan.moj : rtxt().plan.spolocny }))
    if (druh === 'osoba') {
      const dni = najblizsieDni(ludia.dni, denSuboru(new Date())).map((v) => ({ id: idDna(v.den), priestor: priestor.info.hodnota().id, nazov: v.den.nazov }))
      return dni.filter((v, i) => dni.findIndex((x) => x.id === v.id) === i)
    }
    return recepty.hodnota.filter(vidno).map((r) => ({ id: r.id, priestor: r.priestor, nazov: r.nazov }))
  })
  const najdene = $derived(veci.filter((v) => normalizuj(v.nazov).includes(normalizuj(hladane))).slice(0, 60))
  const kdeJe = (v: { readonly priestor: string }) => (v.priestor === priestor.info.hodnota().id ? undefined : ('rodina' as const))
  const uzJe = (v: (typeof veci)[number]) => karticky.some((k) => k.vec_id === v.id && k.vec_druh === druh && k.vec_kde === kdeJe(v))

  async function pripniCast({ kam, nazov }: CastAplikacie) {
    zavri()
    const { vzhladCasti } = await nacitajKatalog()
    void pridajKarticku(priestor, nastenka, { druh: 'cast', nazov, cast: kam, symbol: vzhladCasti(kam).symbol, farba: inaFarba(karticky[0]?.farba) })
  }
  function pripni(v: (typeof veci)[number]) {
    if (druh === 'cast') return
    zavri()
    const vec_kde = kdeJe(v)
    void pridajKarticku(priestor, nastenka, { druh: 'vec', nazov: '', vec_druh: druh, vec_id: v.id, ...(vec_kde ? { vec_kde } : {}), ...VZHLAD_VECI[druh] })
  }
</script>

<Okno nadpis={natxt().vyberVec} {zavri}>
  <div class="druhy"><Segment popis={natxt().vyberVec} hodnota={druh} zmena={(d) => (zvoleny = d)} moznosti={druhy.map((id) => ({ id, text: natxt().druhVeci[id] }))} /></div>
  {#if druh === 'cast'}
    {#await nacitajVyber() then VyberCasti}<VyberCasti {spolocna} jeVybrana={(kam) => karticky.some((k) => k.cast === kam)} vyber={(c) => void pripniCast(c)} />{:catch}<p class="tlmene">{natxt().casti.nejde}</p>{/await}
  {:else}
  {#if spolocna}<p class="male tlmene">{natxt().lenRodinne}</p>{/if}
  {#if veci.length > 8 || hladane}<input class="pole" type="search" bind:value={hladane} placeholder={natxt().hladatVec} aria-label={natxt().hladatVec} autocomplete="off" />{/if}
  <ul>
    {#each najdene as v (v.priestor + v.id)}
      <li><button class="vec" disabled={uzJe(v)} onclick={() => pripni(v)}><span>{v.nazov}</span>{#if uzJe(v)}<small>{natxt().uzJe}</small>{:else}<Ikona meno="pripnut" velkost={20} />{/if}</button></li>
    {/each}
  </ul>
  {#if najdene.length === 0}<p class="tlmene">{natxt().niesuVeci}</p>{/if}
  {/if}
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
