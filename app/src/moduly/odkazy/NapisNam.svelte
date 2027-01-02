<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Napíš nám: nový odkaz autorovi a pod ním odkazy z tohto zariadenia s odpoveďami. -->
<script lang="ts">
  import Kresba from '../../prvky/Kresba.svelte'
  import type { DruhOdkazu, MojOdkaz, NovyOdkaz } from '@poznamkovnik/jadro'
  import { untrack } from 'svelte'
  import { jadro, skus } from '../../lib/app.svelte'
  import { kedy } from '../../lib/cas'
  import { spat } from '../../lib/cesta.svelte'
  import { strazRozpisane } from '../../lib/rozpisane'
  import { sleduj } from '../../lib/sleduj.svelte'
  import { oznam } from '../../lib/toasty.svelte'
  import { txt } from '../../lib/vzhlad.svelte'
  import Ikona from '../../prvky/Ikona.svelte'
  import Formular from './Formular.svelte'
  import { DRUHY, IKONY_DRUHOV } from './logika'
  import { mojeUdaje } from './moje-udaje'

  let { druh }: { druh?: DruhOdkazu | undefined } = $props()

  const ROZPISANE = 'm0.odkaz'
  const { odkazy, nastavenia, synchronizacia } = jadro()
  const moje = sleduj(() => odkazy.moje)
  const stav = sleduj(() => synchronizacia.stav)
  const udaje = $derived(mojeUdaje(stav.hodnota))

  /** Rozpísaný text ostane v zariadení, kým ho človek neodošle alebo nezmaže. */
  const nacitane = nastavenia.zariadenie<{ druh?: unknown; text?: unknown }>(ROZPISANE, {}).pripravene().then(
    // Voľba patrí k rozpísanému textu; bez neho sa začína odznova.
    (r) => (typeof r.text === 'string' && r.text !== '' ? { druh: DRUHY.find((d) => d === r.druh), text: r.text } : { druh: undefined, text: '' }),
    () => ({ druh: undefined, text: '' }),
  )
  let neulozene: { druh: DruhOdkazu; text: string } | undefined
  let casovac: ReturnType<typeof setTimeout> | undefined
  async function uloz() {
    clearTimeout(casovac)
    const h = neulozene
    neulozene = undefined
    if (h) await nastavenia.nastavZariadenie(ROZPISANE, h)
  }
  function zmena(d: DruhOdkazu, text: string) {
    neulozene = { druh: d, text }
    clearTimeout(casovac)
    casovac = setTimeout(() => void uloz().catch(() => {}), 600)
  }
  $effect(() => {
    const zrus = strazRozpisane(uloz)
    return () => {
      zrus()
      void uloz().catch(() => {})
    }
  })

  // Odpoveď, ktorú človek práve uvidel, prestane svietiť pri Nastaveniach; tu ostane označená, kým neodíde.
  let nove = $state.raw<ReadonlySet<string>>(new Set())
  $effect(() => {
    const nevidene = (moje.hodnota ?? []).filter((x) => x.odpoved?.videna === false).map((x) => x.id)
    if (nevidene.length === 0) return
    untrack(() => (nove = new Set([...nove, ...nevidene])))
    void odkazy.oznacVidene().catch(() => {})
  })

  const zoradene = $derived([...(moje.hodnota ?? [])].sort((a, b) => Number(nove.has(b.id)) - Number(nove.has(a.id))))

  async function posli(odkaz: NovyOdkaz): Promise<boolean> {
    const v = await skus(() => odkazy.posli(odkaz))
    if (v === undefined) return false
    oznam(v === 'odoslane' ? txt().odkazy.odoslane : txt().odkazy.caka, { ms: 6000 })
    return true
  }
  const stavOdkazu = (x: MojOdkaz) => (x.odoslane === undefined ? txt().odkazy.cakaNaOdoslanie : txt().odkazy.odoslaneKedy(kedy(x.odoslane, Date.now(), txt())))
</script>

{#snippet zoznam()}
  {#if zoradene.length > 0}
    <section aria-labelledby="moje-odkazy">
      <h2 id="moje-odkazy">{txt().odkazy.moje}</h2>
      <ul class="harok">
        {#each zoradene as x (x.id)}
          <li class="riadok">
            <span class="ikona"><Ikona meno={IKONY_DRUHOV[x.druh]} /></span>
            <div class="obsah">
              <div class="text">
                <p class="cudzi">{x.text || txt().odkazy.bezTextu}</p>
                <p class="male tlmene stav"><Kresba meno="nastroj-{x.odoslane === undefined ? 'caka' : 'odoslane'}" velkost={22} />{stavOdkazu(x)}</p>
                {#if x.odpoved}
                  <div class="odpoved">
                    <p class="male"><b>{txt().odkazy.odpoved}</b>{#if nove.has(x.id)}{' '}<span class="nove">{txt().odkazy.nove}</span>{/if}</p>
                    <p class="cudzi">{x.odpoved.text}</p>
                  </div>
                {/if}
              </div>
              <button class="tl-ikona" aria-label="{txt().odkazy.odstranit}: {x.text || txt().odkazy.bezTextu}" onclick={() => void skus(() => odkazy.zmaz(x.id))}><Ikona meno="kos" velkost={22} /></button>
            </div>
          </li>
        {/each}
      </ul>
      <p class="pod male tlmene">{txt().odkazy.mojeText}</p>
    </section>
  {/if}
{/snippet}

<div class="stranka">
  <header>
    <button class="tl-ikona" aria-label={txt().spolocne.spat} onclick={() => spat('nastavenia')}><Ikona meno="dozadu" /></button>
    <h1>{txt().odkazy.nadpis}</h1>
  </header>

  <!-- Kto prišiel za novou odpoveďou, má ju vidieť hneď. -->
  {#if nove.size > 0}{@render zoznam()}{/if}
  <section class="harok karta" aria-label={txt().odkazy.nadpis}>
    {#await nacitane then r}
      <Formular druh={druh ?? r.druh} text={r.text} {udaje} {posli} {zmena} />
    {/await}
  </section>

  {#if nove.size === 0}{@render zoznam()}{/if}
</div>

<style>
  .stav {
    display: flex;
    align-items: center;
    gap: 6px;
  }
  .karta {
    padding: var(--m-4);
  }
  li.riadok {
    align-items: start;
  }
  .ikona {
    margin-top: 16px;
    color: var(--text-2);
  }
  .obsah.obsah {
    align-items: flex-start;
    padding-right: var(--m-2);
  }
  .text {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    flex: 1;
    gap: 4px;
    min-width: 0;
    padding-top: 2px;
  }
  .cudzi {
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }
  .odpoved {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 2px;
    margin-top: 8px;
    padding: 10px 14px;
    border-radius: var(--r-ovladac);
    background: var(--pero-jemne);
  }
  .nove {
    margin-left: 8px;
    padding: 1px 8px;
    border-radius: 999px;
    background: var(--pero);
    color: var(--na-pere);
    font-weight: 620;
  }
  .pod {
    margin-top: var(--m-3);
  }
</style>
