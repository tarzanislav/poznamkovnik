<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Dôležité dni: zápis jedným riadkom, najbližších 60 dní, plány darčekov a ľudia. Človek a plán majú vlastnú obrazovku. -->
<script lang="ts">
  import { najblizsieDni, type VyskytDna } from '@poznamkovnik/jadro'
  import { untrack } from 'svelte'
  import StavOdosielania from '../../kostra/StavOdosielania.svelte'
  import { jeSpolocne } from '../../lib/app.svelte'
  import { denSlovne, denSuboru } from '../../lib/cas'
  import { chod, vymen } from '../../lib/cesta.svelte'
  import { sledujListu } from '../../lib/lista.svelte'
  import { txt } from '../../lib/vzhlad.svelte'
  import Ikona from '../../prvky/Ikona.svelte'
  import Kresba from '../../prvky/Kresba.svelte'
  import Menu from '../../prvky/Menu.svelte'
  import Prazdne from '../../prvky/Prazdne.svelte'
  import Znak from '../../prvky/Znak.svelte'
  import { ptxt } from '../pripomienky/texty.svelte'
  import { sledujCas } from '../pripomienky/zdroje.svelte'
  import Clovek from './Clovek.svelte'
  import { celeMeno, DOPREDU, farbaOsoby, obrazPlanu, zoradLudi } from './logika'
  import type { KrajinaMenin } from './meniny'
  import OknoDna from './OknoDna.svelte'
  import OknoKrokov from './OknoKrokov.svelte'
  import OknoPlanu from './OknoPlanu.svelte'
  import Plan from './Plan.svelte'
  import RiadokDna from './RiadokDna.svelte'
  import { dtxt } from './texty.svelte'
  import { mojaKrajina } from './ukony'
  import Zapis from './Zapis.svelte'
  import { sledujLudi } from './zdroje.svelte'
  import ZnakCasti from '../../prvky/ZnakCasti.svelte'

  let { casti }: { casti: readonly string[] } = $props()

  let listky = $state.raw<typeof import('../windows/listky.svelte')>()
  if (__WINDOWS__) void import('../windows/nacitaj').then((m) => m.nacitajListky()).then((m) => (listky = m), () => {})

  const ludia = sledujLudi()
  const cas = sledujCas()
  const lista = sledujListu()
  /** Mení sa až o polnoci. */
  const dnes = $derived(denSuboru(new Date(cas.teraz)))
  const najblizsie = $derived(najblizsieDni(ludia.dni, dnes, DOPREDU))
  const zoradeni = $derived(zoradLudi(ludia.osoby, ludia.dni, dnes, txt().kod))
  /** Dni bez človeka, ktoré medzi najbližšími nie sú; inak by sa k nim nedalo dostať. */
  const ine = $derived(najblizsieDni(ludia.dni.filter((d) => d.osoba === undefined), dnes).filter((v) => v.o >= DOPREDU))
  const nic = $derived(ludia.osoby.length === 0 && ludia.prilezitosti.length === 0 && ludia.plany.length === 0)

  const osoba = $derived(casti[0] && casti[0] !== 'plan' ? ludia.osoby.find((o) => o.id === casti[0]) : undefined)
  const plan = $derived(casti[0] === 'plan' ? ludia.plany.find((p) => p.id === casti[1]) : undefined)

  let okno = $state<{ co: 'kroky' | 'plan' } | { co: 'den'; id: string }>()
  const den = $derived.by(() => {
    const o = okno
    return o?.co === 'den' ? ludia.prilezitosti.find((p) => p.id === o.id) : undefined
  })
  let krajina = $state<KrajinaMenin>()
  void mojaKrajina().then((k) => (krajina = k))

  /** Človek z iného zariadenia môže po ťuknutí na upozornenie ešte len prichádzať zo servera; toľko sa naňho počká. */
  const NA_ZAZNAM = 15_000
  // Adresa #/dni/<id> z upozornenia: človek má svoju obrazovku, výročie sa otvorí v okne nad zoznamom.
  $effect(() => {
    const id = casti[0]
    if (!id || !ludia.nacitane || osoba || plan) return
    if (ludia.prilezitosti.some((p) => p.id === id)) {
      untrack(() => (okno ??= { co: 'den', id }))
      return vymen('dni')
    }
    const casovac = setTimeout(() => vymen('dni'), NA_ZAZNAM)
    return () => clearTimeout(casovac)
  })

  const otvor = ({ den: d }: VyskytDna) => (d.osoba === undefined ? (okno = { co: 'den', id: d.id }) : chod('dni', d.osoba))
</script>

{#if osoba}
  {#key osoba.id}<Clovek {osoba} {ludia} {dnes} />{/key}
{:else if plan}
  {#key plan.id}<Plan {plan} {ludia} />{/key}
{:else}
  <div class="dni">
    <div class="posun">
      <header>
        <ZnakCasti cast="dni" hlava /><h1>{txt().moduly.dni}</h1>
        <span class="len-telefon"><StavOdosielania /></span>
        <Menu popis={txt().spolocne.viac} polozky={[...(listky ? [listky.polozkaMenu('dni', listky.VSETKO)] : []), { text: dtxt().kroky.preVsetkych, ikona: 'pripomienky', akcia: () => (okno = { co: 'kroky' }) }, { text: txt().poznamky.kos, ikona: 'obnovit', akcia: () => chod('poznamky', 'kos') }]} />
      </header>
      {#if !jeSpolocne()}
        <div class="siroke"><Zapis {krajina} naPocitaci /></div>
        <p class="harok lenTy"><Ikona meno="zamok" velkost={20} /><span>{dtxt().lenTy}</span></p>
      {/if}

      {#if ludia.nacitane}
        {#if nic}
          <Prazdne obraz="dni" nadpis={dtxt().prazdneNadpis} text={dtxt().prazdneText} />
        {:else}
          <section class="harok" aria-label={dtxt().najblizsie}>
            <h2>{dtxt().najblizsie}</h2>
            <ul>{#each najblizsie as v (v.den.id)}<li><RiadokDna vyskyt={v} otvor={() => otvor(v)} /></li>{/each}</ul>
            {#if najblizsie.length === 0}<p class="prazdna">{dtxt().najblizsiePrazdne}</p>{/if}
          </section>

          {#if ludia.osoby.length > 0 || ludia.plany.length > 0}
            <section class="harok" aria-label={dtxt().plan.nadpis}>
              {#if ludia.plany.length > 0}
                <h2>{dtxt().plan.nadpis}</h2>
                <ul>
                  {#each ludia.plany as p (p.id)}
                    <li>
                      <button class="riadok" onclick={() => chod('dni', 'plan', p.id)}>
                        <Kresba meno={obrazPlanu(p.sezona)} />
                        <span class="obsah"><span class="meno">{p.sezona}</span><span class="male tlmene">{dtxt().plan.pocet(ludia.osoby.filter((o) => p.osoby[o.id]).length)}</span></span>
                      </button>
                    </li>
                  {/each}
                </ul>
              {/if}
              <button class="tl tiche siroke naplanovat" onclick={() => (okno = { co: 'plan' })}><Ikona meno={ludia.plany.length > 0 ? 'plus' : 'darcek'} velkost={22} />{ludia.plany.length > 0 ? dtxt().plan.novy : dtxt().plan.naplanovat}</button>
            </section>
          {/if}

          {#if zoradeni.length > 0}
            <section class="harok" aria-label={dtxt().ludia}>
              <h2>{dtxt().ludia}</h2>
              <ul>
                {#each zoradeni as { osoba: o, den: v } (o.id)}
                  <li>
                    <button class="riadok" data-osoba={o.id} onclick={() => chod('dni', o.id)}>
                      <Znak meno={o.meno} farba={farbaOsoby(o)} velkost={36} />
                      <span class="obsah">
                        <span class="meno">{celeMeno(o)}{#if o.vztah}<span class="male tlmene">{o.vztah}</span>{/if}</span>
                        <span class="male tlmene kedy">{v ? `${ptxt().den.druhy[v.den.druh]} ${denSlovne(v.datum, txt())}` : dtxt().bezDatumu}</span>
                      </span>
                    </button>
                  </li>
                {/each}
              </ul>
            </section>
          {/if}

          {#if ine.length > 0}
            <section class="harok" aria-label={dtxt().ine}>
              <h2>{dtxt().ine}</h2>
              <ul>{#each ine as v (v.den.id)}<li><RiadokDna vyskyt={v} otvor={() => otvor(v)} /></li>{/each}</ul>
            </section>
          {/if}
        {/if}
      {/if}
    </div>
    {#if !jeSpolocne()}<div class="uzke"><Zapis {krajina} /></div>{/if}
  </div>
{/if}

{#if okno?.co === 'kroky'}
  <OknoKrokov zavri={() => (okno = undefined)} />
{:else if okno?.co === 'plan'}
  <OknoPlanu {ludia} zavri={() => (okno = undefined)} />
{:else if den}
  {#key den.id}<OknoDna {den} zavri={() => (okno = undefined)} />{/key}
{/if}

<style>
  .dni {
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
  }
  .lenTy {
    display: flex;
    gap: 8px;
    align-items: flex-start;
    margin-bottom: var(--m-3);
    padding: 10px var(--m-4);
    color: var(--text-2);
    font-size: var(--p-2);
    line-height: 1.4;
  }
  section {
    overflow: hidden;
    margin-bottom: var(--m-3);
  }
  h2 {
    padding: 12px var(--m-4) 4px;
    font-size: var(--p-3);
  }
  li:not(:last-child, :has(> .riadok)) {
    border-bottom: 1px solid var(--linka);
  }
  .prazdna {
    padding: 4px var(--m-4) var(--m-4);
    color: var(--text-2);
  }
  .riadok {
    --okraj: 64px;
    --vnutro: 14px;
  }
  .riadok > .obsah {
    flex-wrap: wrap;
    justify-content: space-between;
    gap: 0 var(--m-3);
  }
  .meno {
    display: grid;
    flex: 1 1 7rem;
    min-width: 0;
    font-weight: 550;
    line-height: 1.3;
    overflow-wrap: anywhere;
  }
  .meno .male {
    font-weight: 400;
  }
  /* Karta obrys fokusu odreže, preto je vnútri riadka. */
  section button:focus-visible {
    outline-offset: -3px;
  }
  .naplanovat {
    min-height: 52px;
    border-radius: 0;
  }
  .siroke:not(.tl) {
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
    .siroke:not(.tl) {
      display: block;
      margin-bottom: var(--m-3);
    }
    .posun {
      padding: 18px 28px max(var(--m-6), var(--pod-oznamom, 0px)) 8px;
    }
    .posun > :global(*) {
      max-width: 720px;
    }
  }
</style>
