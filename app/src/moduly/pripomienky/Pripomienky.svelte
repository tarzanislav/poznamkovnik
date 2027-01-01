<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Jedna obrazovka, dve časti: pripomienky (zmeškané, dnes, zajtra, neskôr) a termíny (do 30 dní, neskôr). -->
<script lang="ts">
  import type { Pripomienka } from '@poznamkovnik/jadro'
  import { untrack } from 'svelte'
  import StavOdosielania from '../../kostra/StavOdosielania.svelte'
  import { jadro } from '../../lib/app.svelte'
  import { chod, vymen } from '../../lib/cesta.svelte'
  import { postupne } from '../../lib/postupne.svelte'
  import { sleduj } from '../../lib/sleduj.svelte'
  import { txt } from '../../lib/vzhlad.svelte'
  import Ikona from '../../prvky/Ikona.svelte'
  import Menu from '../../prvky/Menu.svelte'
  import Prazdne from '../../prvky/Prazdne.svelte'
  import Segment from '../../prvky/Segment.svelte'
  import { rozdelPripomienky, rozdelTerminy, type Skupina } from './logika'
  import OknoOdlozenia from './OknoOdlozenia.svelte'
  import OknoPripomienky from './OknoPripomienky.svelte'
  import OknoTerminu from './OknoTerminu.svelte'
  import OknoTicha from './OknoTicha.svelte'
  import OUpozorneniach from './OUpozorneniach.svelte'
  import Riadok from './Riadok.svelte'
  import { ptxt } from './texty.svelte'
  import { jePripomienka, type Uloha } from './ukony'
  import Zapis from './Zapis.svelte'
  import { sledujCas, sledujClenov, sledujUlohy } from './zdroje.svelte'
  import ZnakCasti from '../../prvky/ZnakCasti.svelte'

  let { casti }: { casti: readonly string[] } = $props()

  let listky = $state.raw<typeof import('../windows/listky.svelte')>()
  if (__WINDOWS__) void import('../windows/nacitaj').then((m) => m.nacitajListky()).then((m) => (listky = m), () => {})

  const cast = $derived(casti[0] === 'terminy' ? 'termin' : 'pripomienka')
  const ulohy = sledujUlohy()
  const clenovia = sledujClenov()
  const cas = sledujCas()
  const pripomienky = $derived(rozdelPripomienky(ulohy.pripomienky, cas.teraz))
  const terminy = $derived(rozdelTerminy(ulohy.terminy, cas.teraz))
  const riadky = postupne(20)

  const skupiny = $derived.by((): readonly { readonly id: Skupina | 'do30'; readonly veci: readonly Uloha[] }[] =>
    cast === 'pripomienka' ? pripomienky.skupiny : ([{ id: 'do30', veci: terminy.do30 }, { id: 'neskor', veci: terminy.neskor }] as const).filter((s) => s.veci.length > 0),
  )
  const vybavene = $derived<readonly Uloha[]>(cast === 'pripomienka' ? pripomienky.vybavene : terminy.vybavene)

  let okno = $state<{ druh: 'uloha' | 'odlozit'; id: string } | { druh: 'ticho' }>()
  const vOkne = $derived.by(() => {
    if (okno === undefined || okno.druh === 'ticho') return undefined
    const { id } = okno
    return [...ulohy.pripomienky, ...ulohy.terminy].find((u) => u.id === id)
  })

  /** Vec z iného zariadenia môže po ťuknutí na upozornenie ešte len prichádzať zo servera; toľko sa na ňu počká. */
  const NA_VEC = 15_000

  // Adresa #/pripomienky/<id> z upozornenia alebo z poznámky otvorí rovno vec; potom sa vráti na zoznam.
  $effect(() => {
    const id = casti[0]
    if (!id || id === 'terminy' || !ulohy.nacitane) return
    const u = [...ulohy.pripomienky, ...ulohy.terminy].find((x) => x.id === id)
    if (!u) {
      const casovac = setTimeout(() => vymen('pripomienky'), NA_VEC)
      return () => clearTimeout(casovac)
    }
    // Kto si medzitým otvoril inú, ostane pri nej.
    untrack(() => (okno ??= { druh: 'uloha', id }))
    vymen('pripomienky', ...(jePripomienka(u) ? [] : ['terminy']))
  })
</script>

<div class="pripomienky">
  <div class="posun">
    <header>
      <ZnakCasti cast="pripomienky" hlava /><h1>{ptxt().pripomienky}</h1>
      <span class="len-telefon"><StavOdosielania /></span>
      <Menu popis={txt().spolocne.viac} polozky={[...(listky ? [listky.polozkaMenu('pripomienky', listky.VSETKO)] : []), { text: ptxt().ticho.nadpis, ikona: 'mesiac', akcia: () => (okno = { druh: 'ticho' }) }, { text: txt().poznamky.kos, ikona: 'obnovit', akcia: () => chod('poznamky', 'kos') }]} />
    </header>
    <div class="prepinac">
      <Segment
        popis={ptxt().pripomienky}
        hodnota={cast}
        zmena={(c) => vymen('pripomienky', ...(c === 'termin' ? ['terminy'] : []))}
        moznosti={[{ id: 'pripomienka', text: ptxt().pripomienky, ikona: 'pripomienky' }, { id: 'termin', text: ptxt().terminy, ikona: 'kalendar' }]}
      />
    </div>
    {#key cast}<div class="pridavanie siroke"><Zapis druh={cast} clenovia={clenovia.hodnota} naPocitaci /></div>{/key}

    {#if cast === 'pripomienka' && ulohy.pripomienky.length > 0}<OUpozorneniach />{/if}

    {#each skupiny as s (s.id)}
      <section class="harok" aria-label={ptxt().skupiny[s.id]}>
        <h2 class:neskoro={s.id === 'zmeskane'}>{ptxt().skupiny[s.id]}</h2>
        <ul>
          {#each s.veci as u (u.id)}
            <li>
              <Riadok
                uloha={u}
                clenovia={clenovia.hodnota}
                teraz={cas.teraz}
                skupina={s.id === 'do30' || cast === 'termin' ? undefined : s.id}
                otvor={() => (okno = { druh: 'uloha', id: u.id })}
                odloz={s.id === 'zmeskane' || s.id === 'dnes' ? () => (okno = { druh: 'odlozit', id: u.id }) : undefined}
              />
            </li>
          {/each}
        </ul>
      </section>
    {/each}

    {#if ulohy.nacitane && skupiny.length === 0}
      {@const terminova = cast === 'termin'}
      {#if vybavene.length > 0}
        <Prazdne obraz="vybavene" nadpis={ptxt().vsetkoVybavene} />
      {:else}
        <Prazdne obraz="pripomienky" nadpis={terminova ? ptxt().prazdneTerminyNadpis : ptxt().prazdneNadpis} text={terminova ? ptxt().prazdneTerminyText : ptxt().prazdneText} />
      {/if}
    {/if}

    {#if vybavene.length > 0}
      <section class="harok vybavene" aria-label={ptxt().skupiny.vybavene}>
        <h2>{ptxt().skupiny.vybavene}</h2>
        <ul>
          {#each vybavene.slice(0, riadky.kolko) as u (u.id)}
            <li><Riadok uloha={u} clenovia={clenovia.hodnota} teraz={cas.teraz} otvor={() => (okno = { druh: 'uloha', id: u.id })} /></li>
          {/each}
        </ul>
        {#if vybavene.length > riadky.kolko}<div class="este" use:riadky.koniec></div>{/if}
      </section>
    {/if}
  </div>
  {#key cast}<div class="pridavanie uzke"><Zapis druh={cast} clenovia={clenovia.hodnota} /></div>{/key}
</div>

{#if okno?.druh === 'ticho'}
  <OknoTicha zavri={() => (okno = undefined)} />
{:else if vOkne && okno?.druh === 'odlozit'}
  <OknoOdlozenia pripomienka={vOkne as Pripomienka} zavri={() => (okno = undefined)} />
{:else if vOkne}
  {#key vOkne.id}
    {#if jePripomienka(vOkne)}
      <OknoPripomienky pripomienka={vOkne} clenovia={clenovia.hodnota} zavri={() => (okno = undefined)} />
    {:else}
      <OknoTerminu termin={vOkne} clenovia={clenovia.hodnota} zavri={() => (okno = undefined)} />
    {/if}
  {/key}
{/if}

<style>
  .pripomienky {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-width: 0;
    min-height: 0;
  }
  .posun {
    --kraj: 16px;
    flex: 1;
    min-height: 0;
    padding: calc(var(--hore) + 10px + var(--obraz, 0px)) calc(var(--kraj) + var(--vpravo)) max(var(--m-5), var(--pod-oznamom, 0px)) calc(var(--kraj) + var(--vlavo));
    overflow-y: auto;
  }
  header {
    display: flex;
    align-items: center;
    margin-right: -10px;
    padding-bottom: 8px;
  }
  h1 {
    flex: 1;
    min-width: 0;
    /* Najdlhší nadpis v aplikácii: pri dvojnásobnom písme sa vedľa stavu a ponuky musí zmestiť jedno slovo. */
    font-size: min(var(--p-6), 8.6vw);
  }
  .prepinac {
    margin-bottom: var(--m-3);
  }
  section {
    margin-bottom: var(--m-3);
  }
  h2 {
    padding: 12px var(--m-4) 0 var(--vnutro);
    font-size: var(--p-3);
  }
  .neskoro {
    color: var(--chyba);
  }
  li:not(:last-child) {
    border-bottom: 1px solid var(--linka);
  }
  .vybavene {
    margin-top: var(--m-5);
  }
  .siroke {
    display: none;
  }
  .uzke {
    padding: 8px calc(12px + var(--vpravo)) 8px calc(12px + var(--vlavo));
    background: var(--stol-dole);
  }
  @media (min-width: 900px) {
    .len-telefon,
    .uzke {
      display: none;
    }
    .siroke {
      display: block;
      margin-bottom: var(--m-4);
    }
    .posun {
      padding: 18px 28px max(var(--m-6), var(--pod-oznamom, 0px)) 8px;
    }
    .posun > :global(*) {
      max-width: 720px;
    }
  }
</style>
