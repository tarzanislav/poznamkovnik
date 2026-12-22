<!-- SPDX-License-Identifier: MPL-2.0 -->
<script lang="ts">
  import { jadro, skus } from '../../lib/app.svelte'
  import { sleduj } from '../../lib/sleduj.svelte'
  import { ulozRozpisane } from '../../lib/rozpisane'
  import { oznam, oznamChybu } from '../../lib/toasty.svelte'
  import { FARBY, JAZYKY, nastavVzhlad, PISMA, REZIMY, txt, vzhlad } from '../../lib/vzhlad.svelte'
  import { platforma } from '../../platforma'
  import Ikona from '../../prvky/Ikona.svelte'
  import type { MenoIkony } from '../../prvky/ikony'
  import Segment from '../../prvky/Segment.svelte'
  import { cs } from '../../texty/cs'
  import { sk } from '../../texty/sk'
  import ZachrannyKod from '../rodina/ZachrannyKod.svelte'
  import Licencie from './Licencie.svelte'
  import NaPlochu from './NaPlochu.svelte'
  import ZmazanieUctu from './ZmazanieUctu.svelte'

  let { casti: _casti }: { casti: readonly string[] } = $props()

  const IKONY_REZIMU: Readonly<Record<(typeof REZIMY)[number], MenoIkony>> = { auto: 'podla', den: 'slnko', noc: 'mesiac' }
  const NAZVY_JAZYKOV = { sk: sk.nazovJazyka, cs: cs.nazovJazyka }
  const meno = $props.id()

  let okno = $state<'licencie' | 'zmazanie' | 'plocha' | 'kod'>()
  const odlozeny = sleduj(() => jadro().ucet.kodJeOdlozeny)
  let pripravuje = $state(false)
  let instalacia = $state(platforma.instalacia())
  let vyberSuboru: HTMLInputElement

  $effect(() => platforma.priInstalacii(() => (instalacia = platforma.instalacia())))

  async function exportuj() {
    pripravuje = true
    await ulozRozpisane()
    const subor = await skus(() => jadro().zaloha.exportuj())
    pripravuje = false
    if (!subor) return
    const den = new Date().toISOString().slice(0, 10)
    const v = await platforma.ulozSubor(`poznamkovnik-${den}.zip`, subor)
    if (v === 'hotovo') oznam(txt().nastavenia.exportHotovo)
    else if (v === 'nejde') oznamChybu()
  }

  async function importuj(e: Event) {
    const pole = e.currentTarget as HTMLInputElement
    const subor = pole.files?.[0]
    pole.value = ''
    if (!subor) return
    try {
      const v = await jadro().zaloha.importuj(subor)
      if (v.pridane === 0 && v.chyby.length > 0) oznamChybu(txt().nastavenia.importZle)
      else oznam(txt().nastavenia.importHotovo(v.pridane))
    } catch {
      oznamChybu(txt().nastavenia.importZle)
    }
  }

  async function naPlochu() {
    if (instalacia === 'tlacidlo') await platforma.nainstaluj()
    else okno = 'plocha'
  }
</script>

<div class="stranka">
  <header><h1>{txt().moduly.nastavenia}</h1></header>

  <section class="harok karta" aria-label={txt().nastavenia.vzhlad}>
    <div>
      <h3>{txt().nastavenia.rezim}</h3>
      <Segment
        popis={txt().nastavenia.rezim}
        hodnota={vzhlad.teraz.rezim}
        zmena={(rezim) => nastavVzhlad({ rezim })}
        moznosti={REZIMY.map((id) => ({ id, text: txt().nastavenia.rezimy[id], ikona: IKONY_REZIMU[id] }))}
      />
    </div>
    <fieldset>
      <legend>{txt().nastavenia.farba}</legend>
      <div class="farby">
        {#each FARBY as f (f)}
          <label data-farba={f}>
            <input type="radio" name="{meno}-farba" checked={vzhlad.teraz.farba === f} onchange={() => nastavVzhlad({ farba: f })} />
            <span class="vzorka vzorka-{f}" aria-hidden="true"></span>
            <span>{txt().nastavenia.farby[f]}</span>
          </label>
        {/each}
      </div>
    </fieldset>
    <div>
      <h3>{txt().nastavenia.pismo}</h3>
      <Segment popis={txt().nastavenia.pismo} hodnota={vzhlad.teraz.pismo} zmena={(pismo) => nastavVzhlad({ pismo })} moznosti={PISMA.map((id) => ({ id, text: txt().nastavenia.pisma[id] }))} />
    </div>
    <div>
      <h3>{txt().nastavenia.jazyk}</h3>
      <Segment popis={txt().nastavenia.jazyk} hodnota={vzhlad.teraz.jazyk} zmena={(jazyk) => nastavVzhlad({ jazyk })} moznosti={JAZYKY.map((id) => ({ id, text: NAZVY_JAZYKOV[id] }))} />
    </div>
  </section>

  {#if instalacia !== 'netreba'}
    <section class="harok karta plocha">
      <div><h3>{txt().nastavenia.naPlochu}</h3><p class="male tlmene">{txt().nastavenia.naPlochuText}</p></div>
      <button class="tl" onclick={naPlochu}><Ikona meno="telefon" velkost={22} />{txt().nastavenia.naPlochu}</button>
    </section>
  {/if}

  <section aria-labelledby="{meno}-data">
    <h2 id="{meno}-data">{txt().nastavenia.data}</h2>
    <ul class="harok s-okrajom">
      <li>
        <button class="riadok" onclick={() => (okno = 'kod')}>
          <Ikona meno="kluc" /><span class="obsah stlpec"><b>{txt().rodina.kodNadpis}</b><span class="male" class:tlmene={odlozeny.hodnota} class:neodlozeny={!odlozeny.hodnota}>{odlozeny.hodnota ? txt().rodina.kodOdlozeny : txt().rodina.kodNeodlozeny}</span></span>
        </button>
      </li>
      <li>
        <button class="riadok" disabled={pripravuje} onclick={exportuj}>
          <Ikona meno="ulozit" /><span class="obsah stlpec"><b>{pripravuje ? txt().nastavenia.exportPripravuje : txt().nastavenia.export}</b><span class="male tlmene">{txt().nastavenia.exportText}</span></span>
        </button>
      </li>
      <li>
        <button class="riadok" onclick={() => vyberSuboru.click()}><Ikona meno="obnovit" /><span class="obsah"><b>{txt().nastavenia.import}</b></span></button>
      </li>
      <li>
        <button class="riadok zmazat" onclick={() => (okno = 'zmazanie')}><Ikona meno="kos" /><span class="obsah"><b>{txt().nastavenia.zmazatUcet}</b></span></button>
      </li>
    </ul>
    <input class="len-citacka" type="file" accept=".zip,application/zip" tabindex="-1" aria-hidden="true" bind:this={vyberSuboru} onchange={importuj} />
  </section>

  <section aria-labelledby="{meno}-o">
    <h2 id="{meno}-o">{txt().nastavenia.oAplikacii}</h2>
    <ul class="harok s-okrajom">
      <li>
        <a class="riadok" href={__STRANKA__} target="_blank" rel="noopener noreferrer"><Ikona meno="info" /><span class="obsah"><b>{txt().nastavenia.navody}</b></span></a>
      </li>
      <li>
        <button class="riadok" onclick={() => (okno = 'licencie')}><Ikona meno="poznamky" /><span class="obsah"><b>{txt().nastavenia.licencie}</b></span></button>
      </li>
    </ul>
    <p class="male tlmene pata">{txt().nastavenia.zadarmo} {txt().nastavenia.verzia(platforma.verzia)}</p>
  </section>
</div>

{#if okno === 'kod'}<ZachrannyKod zavri={() => (okno = undefined)} />{/if}
{#if okno === 'licencie'}<Licencie zavri={() => (okno = undefined)} />{/if}
{#if okno === 'zmazanie'}<ZmazanieUctu {exportuj} zavri={() => (okno = undefined)} />{/if}
{#if okno === 'plocha'}<NaPlochu zavri={() => (okno = undefined)} />{/if}

<style>
  .karta {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--m-5);
    padding: var(--m-4);
  }
  h3,
  legend {
    margin-bottom: 8px;
    padding: 0;
    font-size: var(--p-3);
    font-weight: 700;
  }
  fieldset {
    min-width: 0;
    margin: 0;
    padding: 0;
    border: 0;
  }
  .farby {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 8px;
  }
  label {
    position: relative;
    display: flex;
    flex-direction: column;
    gap: 6px;
    align-items: center;
    padding: 6px 6px 8px;
    border: 2px solid transparent;
    border-radius: 12px;
    font-size: var(--p-2);
    font-weight: 600;
    cursor: pointer;
  }
  label:has(:checked) {
    border-color: var(--pero);
  }
  label:has(:focus-visible) {
    outline: 3px solid var(--pero);
    outline-offset: 2px;
  }
  input[type='radio'] {
    position: absolute;
    inset: 0;
    margin: 0;
    opacity: 0;
    cursor: pointer;
  }
  /* Malý hárok v danej farbe: papier, okraj a tri riadky perom. */
  .vzorka {
    width: 100%;
    height: 64px;
    border-radius: 6px;
    background:
      linear-gradient(var(--okraj-ciara), var(--okraj-ciara)) 18px 0 / 1.5px 100% no-repeat,
      linear-gradient(var(--pero), var(--pero)) 27px 16px / 48% 7px no-repeat,
      linear-gradient(var(--obrys), var(--obrys)) 27px 32px / 56% 4px no-repeat,
      linear-gradient(var(--obrys), var(--obrys)) 27px 45px / 34% 4px no-repeat,
      var(--papier);
    box-shadow: 0 0 0 1px var(--linka);
  }
  .plocha {
    gap: var(--m-3);
    justify-items: start;
  }
  .plocha h3 {
    margin-bottom: 2px;
  }
  ul {
    overflow: hidden;
  }
  .riadok {
    color: inherit;
    text-decoration: none;
  }
  .riadok :global(> svg) {
    color: var(--text-2);
  }
  a.riadok:hover {
    background: var(--papier-2);
  }
  .stlpec.obsah {
    flex-direction: column;
    gap: 0;
    align-items: flex-start;
  }
  b {
    font-weight: 650;
  }
  .neodlozeny {
    color: var(--pozor);
    font-weight: 600;
  }
  .zmazat b,
  .zmazat :global(> svg) {
    color: var(--chyba);
  }
  .pata {
    margin-top: var(--m-3);
  }
</style>
