<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Čokoľvek z aplikácie na plochu (0033): moje veci majú vlastný lístok, hry a časti aplikácie sú spolu na jednom. Druhé ťuknutie odlepí. -->
<script lang="ts">
  import { jadro } from '../../lib/app.svelte'
  import { sledujListu } from '../../lib/lista.svelte'
  import { sleduj, sledujVsetky } from '../../lib/sleduj.svelte'
  import { normalizuj } from '../../lib/text'
  import { txt } from '../../lib/vzhlad.svelte'
  import type { DruhListka } from '../../listok/spravy'
  import Ikona from '../../prvky/Ikona.svelte'
  import Okno from '../../prvky/Okno.svelte'
  import Segment from '../../prvky/Segment.svelte'
  import ZnakCasti from '../../prvky/ZnakCasti.svelte'
  import { nacitajVyber } from '../casti/nacitaj'
  import { nazovZoznamu, zoradZoznamy } from '../nakupy/veci'
  import { natxt } from '../nastenka/texty.svelte'
  import { sledujNastenky } from '../nastenka/zdroje.svelte'
  import { nahlad } from '../poznamky/logika'
  import { rtxt } from '../recepty/texty.svelte'
  import { NAJVIAC_LISTKOV } from './listky'
  import { jeCastNaPloche, jeNaPloche, kolkoNaPloche, naPlochu, prepniCast, VSETKO } from './listky.svelte'
  import { wtxt } from './texty.svelte'

  let { zavri }: { zavri: () => void } = $props()

  interface Vec {
    readonly druh: DruhListka
    readonly id: string
    readonly nazov: string
  }
  /** Kým človek nehľadá, z každého druhu len toľkoto; poznámok môžu byť tisíce. */
  const PRVYCH = 8

  const t = $derived(wtxt().listok)
  const lista = sledujListu()
  let zalozka = $state<'veci' | 'casti'>('veci')
  let hladane = $state('')

  const priestory = sleduj(() => jadro().priestory)
  const rodina = sleduj(() => jadro().rodina.priestor)
  const zoznamy = sledujVsetky(() => (priestory.hodnota ?? []).map((p) => p.zoznamy.hlavicky.vsetky))
  const poznamky = sledujVsetky(() => (priestory.hodnota ?? []).map((p) => p.poznamky.hlavicky))
  const recepty = sledujVsetky(() => (priestory.hodnota ?? []).map((p) => p.recepty.vlastne))
  const nastenky = sledujNastenky()
  const obe = $derived(rodina.hodnota !== undefined && jadro().sukromny !== undefined)

  const skupiny = $derived.by((): readonly { readonly modul: string; readonly nazov: string; readonly veci: readonly Vec[] }[] => {
    const m = txt().moduly
    return [
      { modul: 'nakupy', nazov: m.nakupy, veci: zoradZoznamy(zoznamy.hodnota, priestory.hodnota ?? [], rodina.hodnota).map((z): Vec => ({ druh: 'zoznam', id: z.id, nazov: nazovZoznamu(z, rodina.hodnota, txt()) })) },
      { modul: 'pripomienky', nazov: m.pripomienky, veci: [{ druh: 'pripomienky', id: VSETKO, nazov: m.pripomienky }] },
      { modul: 'dni', nazov: m.dni, veci: [{ druh: 'dni', id: VSETKO, nazov: m.dni }] },
      {
        modul: 'nastenka',
        nazov: m.nastenka,
        veci: nastenky.nastenky.map((v): Vec => ({ druh: 'nastenka', id: v.kluc, nazov: v.kluc === 'moja' || v.kluc === 'spolocna' ? (obe ? (v.spolocna ? natxt().spolocna : natxt().moja) : natxt().nastenka) : v.nazov })),
      },
      {
        modul: 'recepty',
        nazov: m.recepty,
        veci: [
          ...(jadro().sukromny ? [{ druh: 'jedalnicek' as const, id: 'ja', nazov: obe ? `${rtxt().jedalnicek} (${rtxt().plan.moj.toLocaleLowerCase(txt().kod)})` : rtxt().jedalnicek }] : []),
          ...(rodina.hodnota ? [{ druh: 'jedalnicek' as const, id: 'rodina', nazov: obe ? `${rtxt().jedalnicek} (${rtxt().plan.spolocny.toLocaleLowerCase(txt().kod)})` : rtxt().jedalnicek }] : []),
          ...[...recepty.hodnota].sort((a, b) => a.nazov.localeCompare(b.nazov, txt().kod)).map((r): Vec => ({ druh: 'recept', id: r.id, nazov: r.nazov })),
        ],
      },
      { modul: 'poznamky', nazov: m.poznamky, veci: [...poznamky.hodnota].sort((a, b) => b.upravene - a.upravene).map((p): Vec => ({ druh: 'poznamka', id: p.id, nazov: nahlad(p, txt()).nazov })) },
    ]
  })
  const hlada = $derived(normalizuj(hladane.trim()))
  const ukazane = $derived(
    skupiny
      .filter((s) => s.modul === 'poznamky' || lista.zapnuty(s.modul))
      .map((s) => ({ ...s, veci: hlada ? s.veci.filter((v) => normalizuj(`${v.nazov} ${s.nazov}`).includes(hlada)).slice(0, 40) : [...s.veci].sort((a, b) => Number(jeNaPloche(b.druh, b.id)) - Number(jeNaPloche(a.druh, a.id))).slice(0, PRVYCH) }))
      .filter((s) => s.veci.length > 0),
  )
</script>

<Okno nadpis={t.pridatNaPlochu} {zavri}>
  <div class="hore">
    <Segment popis={t.pridatNaPlochu} hodnota={zalozka} zmena={(z) => (zalozka = z)} moznosti={(['veci', 'casti'] as const).map((id) => ({ id, text: t.zalozky[id] }))} />
    <p class="male tlmene" role="status">{t.kolko(kolkoNaPloche(), NAJVIAC_LISTKOV)}{#if zalozka === 'casti'}{' '}{t.castiPopis}{/if}</p>
    {#if zalozka === 'veci'}<input class="pole" type="search" bind:value={hladane} placeholder={t.hladat} aria-label={t.hladat} autocomplete="off" />{/if}
  </div>
  {#if zalozka === 'casti'}
    {#await nacitajVyber() then VyberCasti}<VyberCasti prepina jeVybrana={jeCastNaPloche} vyber={(c) => void prepniCast(c)} />{/await}
  {:else}
    {#each ukazane as s (s.modul)}
      <h3><ZnakCasti cast={s.modul} velkost={26} />{s.nazov}</h3>
      <ul>
        {#each s.veci as v (v.druh + v.id)}
          {@const je = jeNaPloche(v.druh, v.id)}
          <li><button type="button" class:je aria-pressed={je} onclick={() => naPlochu(v.druh, v.id, !je)}><span>{v.nazov}</span><Ikona meno={je ? 'fajka' : 'pripnut'} velkost={20} /></button></li>
        {/each}
      </ul>
    {:else}
      <p class="tlmene">{natxt().niesuVeci}</p>
    {/each}
  {/if}
</Okno>

<style>
  .hore {
    display: grid;
    gap: var(--m-3);
  }
  h3 {
    display: flex;
    align-items: center;
    gap: 9px;
    margin: var(--m-4) 0 var(--m-2);
    font-size: var(--p-2);
    font-weight: 680;
  }
  ul {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(100%, 14.5rem), 1fr));
    gap: 6px;
    margin: 0;
    padding: 0;
    list-style: none;
  }
  li button {
    display: flex;
    align-items: center;
    gap: 10px;
    width: 100%;
    min-height: 46px;
    padding: 6px 12px;
    border: 1px solid var(--linka);
    border-radius: 12px;
    background: var(--papier);
    color: inherit;
    text-align: left;
  }
  li button:hover {
    background: var(--papier-2);
  }
  .je {
    border-color: var(--pero);
    color: var(--pero);
  }
  span {
    flex: 1;
    min-width: 0;
    overflow-wrap: anywhere;
  }
</style>
