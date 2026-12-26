<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Doplniť napísané na koniec poznámky, ktorú si človek nájde alebo ktorú má medzi najpodobnejšími. -->
<script lang="ts">
  import type { Poznamka } from '@poznamkovnik/jadro'
  import { jadro, skus } from '../lib/app.svelte'
  import { chod } from '../lib/cesta.svelte'
  import { sleduj, sledujVsetky } from '../lib/sleduj.svelte'
  import { oznamSoSpat } from '../lib/toasty.svelte'
  import { txt } from '../lib/vzhlad.svelte'
  import { ntxt } from '../moduly/napady/texty.svelte'
  import { nahlad } from '../moduly/poznamky/logika'
  import Ikona from '../prvky/Ikona.svelte'
  import Okno from '../prvky/Okno.svelte'

  let { text, zavri, doplnene }: { text: string; zavri: () => void; doplnene: () => void } = $props()

  /** Koľko poznámok sa ponúkne naraz; viac netreba, stačí dopísať slovo do hľadania. */
  const NAJVIAC = 8
  /** Podobné sa môžu prvý raz po otvorení čítať dlho; potom stačia naposledy upravené. */
  const NA_PODOBNE = 400

  const priestory = sleduj(() => jadro().priestory)
  const hlavicky = sledujVsetky<Poznamka>(() => (priestory.hodnota ?? []).map((p) => p.poznamky.hlavicky))
  const zive = $derived(new Map(hlavicky.hodnota.filter((p) => !p.archivovana).map((p) => [p.id, p])))
  const naposledy = $derived([...zive.values()].sort((a, b) => b.upravene - a.upravene || (a.id < b.id ? 1 : -1)))

  let hladat = $state('')
  /** `undefined`, kým sa hľadá. */
  let najdene = $state.raw<readonly string[]>()
  let podobne = $state.raw<readonly string[]>()
  /* svelte-ignore state_referenced_locally */
  void Promise.race([
    jadro().hladanie.podobnePoznamky(text, 3).then((p) => p.map((x) => x.id)),
    new Promise<readonly string[]>((s) => setTimeout(() => s([]), NA_PODOBNE)),
  ]).then((p) => (podobne = p), () => (podobne = []))

  $effect(() => {
    const co = hladat.trim()
    if (!co) return void (najdene = undefined)
    const zrus = new AbortController()
    jadro()
      .hladanie.hladaj(co, { druhy: ['poznamka'], najviac: NAJVIAC }, { signal: zrus.signal, priebezne: ({ vysledky }) => (najdene = vysledky.map((v) => v.id)) })
      .then((v) => (najdene = v.map((x) => x.id)), () => {})
    return () => zrus.abort()
  })
  const ponuka = $derived.by((): readonly Poznamka[] | undefined => {
    if (hladat.trim()) return najdene?.flatMap((id) => zive.get(id) ?? [])
    if (!podobne || !hlavicky.nacitane) return undefined
    return [...new Set([...podobne.flatMap((id) => zive.get(id) ?? []), ...naposledy])].slice(0, NAJVIAC)
  })

  /** Druhé rýchle ťuknutie nesmie doplniť to isté znova. */
  let doplna = false
  async function dopln(p: Poznamka) {
    if (doplna) return
    doplna = true
    const { poznamky } = jadro().priestor(p.priestor)!
    const v = await skus(() => poznamky.dopln(p.id, text.trim(), 'koniec'))
    doplna = false
    if (!v) return
    zavri()
    doplnene()
    oznamSoSpat(ntxt().rychly.doplnene(nahlad(p, txt()).nazov), v, 'pridane', undefined, () => chod('poznamky', p.id))
  }
</script>

<Okno nadpis={ntxt().rychly.doplnit} {zavri}>
  <p class="male tlmene">{ntxt().rychly.doplnitKam}</p>
  <label class="hladanie">
    <Ikona meno="hladaj" velkost={22} />
    <input class="pole" type="search" bind:value={hladat} placeholder={txt().poznamky.hladat} aria-label={txt().poznamky.hladat} autocomplete="off" enterkeyhint="search" />
  </label>
  <ul aria-live="polite">
    {#each ponuka ?? [] as p (p.id)}
      {@const n = nahlad(p, txt())}
      <li>
        <button data-doplnit={p.id} onclick={() => void dopln(p)}><b>{n.nazov}</b>{#if n.riadky.length > 0}<span class="male">{n.riadky.map((r) => r.text).join(', ')}</span>{/if}</button>
      </li>
    {/each}
  </ul>
  {#if ponuka?.length === 0}<p class="nic">{hladat.trim() ? ntxt().rychly.ziadna : txt().poznamky.prazdneNadpis}</p>{/if}
</Okno>

<style>
  .hladanie {
    position: relative;
    display: block;
    margin: var(--m-3) 0 var(--m-2);
  }
  .hladanie > :global(svg) {
    position: absolute;
    top: 13px;
    left: 13px;
    color: var(--text-3);
    pointer-events: none;
  }
  input {
    padding-left: 44px;
  }
  li:not(:last-child) {
    border-bottom: 1px solid var(--linka);
  }
  button {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    width: 100%;
    min-height: 56px;
    padding: 8px 4px;
    border: 0;
    background: none;
    line-height: 1.3;
    text-align: left;
  }
  b,
  span {
    display: -webkit-box;
    overflow: hidden;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    line-clamp: 2;
    overflow-wrap: anywhere;
  }
  span {
    color: var(--text-2);
    -webkit-line-clamp: 1;
    line-clamp: 1;
  }
  .nic {
    padding: var(--m-3) 4px;
    color: var(--text-2);
  }
  @media (hover: hover) {
    button:hover {
      background: var(--papier-2);
    }
  }
</style>
