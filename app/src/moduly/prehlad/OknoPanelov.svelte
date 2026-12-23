<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Poradie a výber panelov na tomto zariadení, krajina sviatkov a čím sa aplikácia otvorí. Mení sa hneď a ovláda sa
     tlačidlami, takže funguje aj s čítačkou; rovnako ako poradie lišty v Nastaveniach. -->
<script lang="ts">
  import { KRAJINY } from '@poznamkovnik/jadro'
  import { jadro, skus } from '../../lib/app.svelte'
  import { sledujListu } from '../../lib/lista.svelte'
  import { sleduj } from '../../lib/sleduj.svelte'
  import { start } from '../../lib/start.svelte'
  import { txt } from '../../lib/vzhlad.svelte'
  import Ikona from '../../prvky/Ikona.svelte'
  import Okno from '../../prvky/Okno.svelte'
  import Prepinac from '../../prvky/Prepinac.svelte'
  import { KLUC_KRAJINY } from './logika'
  import OknoObce from './OknoObce.svelte'
  import { KLUC_OBCE, KLUC_PREDPOVEDE, type Obec } from './pocasie'
  import { sledujRozlozenie } from './rozlozenie.svelte'
  import { htxt } from './texty.svelte'
  import { sledujKrajinu } from './zdroje.svelte'

  let { zavri }: { zavri: () => void } = $props()

  const lista = sledujListu()
  const rozlozenie = sledujRozlozenie()
  const krajina = sledujKrajinu()
  const t = $derived(htxt().uprava)
  const id = $props.id()
  const obec = sleduj(() => jadro().nastavenia.zariadenie<Obec | null>(KLUC_OBCE, null))
  let vybera = $state(false)
  /** Panel vypnutého modulu by sa neukázal ani zapnutý; počasie má namiesto prepínača výber obce. */
  const mozne = $derived(rozlozenie.panely.filter((p) => (p.modul === undefined || lista.zapnuty(p.modul)) && (p.id !== 'pocasie' || obec.hodnota)))
  const zapnute = $derived(mozne.filter((p) => rozlozenie.zapnuty(p.id)))

  /** Vymení panel so susedom, ktorého človek vidí; vypnuté medzi nimi sa preskočia. */
  function vymen(i: number, o: -1 | 1) {
    const [a, b] = [zapnute[i]!.id, zapnute[i + o]!.id]
    rozlozenie.zorad(rozlozenie.panely.map(({ id }) => (id === a ? b : id === b ? a : id)))
  }

  /** Obec ani predpoveď po vypnutí v zariadení neostanú. */
  const vypniPocasie = () => void skus(() => Promise.all([KLUC_OBCE, KLUC_PREDPOVEDE].map((k) => jadro().nastavenia.nastavZariadenie(k, null))))
</script>

<Okno nadpis={txt().nastavenia.lista.prehlad} {zavri}>
  <p class="tlmene">{t.text}</p>
  <h3>{t.poradie}</h3>
  <ol>
    {#each zapnute as p, i (p.id)}
      {@const nazov = p.nazov(htxt())}
      <li>
        <span class="nazov">{nazov}</span>
        <button class="tl-ikona" disabled={i === 0} aria-label={txt().nakupy.vyssie(nazov)} onclick={() => vymen(i, -1)}><Ikona meno="nahor" /></button>
        <button class="tl-ikona" disabled={i === zapnute.length - 1} aria-label={txt().nakupy.nizsie(nazov)} onclick={() => vymen(i, 1)}><Ikona meno="nadol" /></button>
      </li>
    {/each}
  </ol>
  <h3>{t.ukazat}</h3>
  {#each mozne.filter((p) => p.id !== 'pocasie') as p (p.id)}
    <Prepinac nazov={p.nazov(htxt())} zapnute={rozlozenie.zapnuty(p.id)} zmena={(ano) => rozlozenie.zapni(p.id, ano)} />
  {/each}
  <h3>{htxt().panely.pocasie}{#if obec.hodnota}: {obec.hodnota.nazov}{/if}</h3>
  <div class="tlacidla">
    <button class="tl" onclick={() => (vybera = true)}><Ikona meno="polojasno" velkost={22} />{obec.hodnota ? htxt().pocasie.zmenit : htxt().pocasie.zapnut}</button>
    {#if obec.hodnota}<button class="tl tiche" onclick={vypniPocasie}>{htxt().pocasie.vypnut}</button>{/if}
  </div>
  <label class="popis-pola krajina" for="{id}-krajina">{t.krajina}</label>
  <select class="pole" id="{id}-krajina" value={krajina.krajina ?? ''} onchange={(e) => void skus(() => jadro().nastavenia.nastavZariadenie(KLUC_KRAJINY, e.currentTarget.value))}>
    {#each KRAJINY as k (k)}<option value={k}>{htxt().krajiny[k]}</option>{/each}
    <option value="">{t.ziadna}</option>
  </select>
  <p class="male tlmene">{t.krajinaPopis}</p>
  <div class="start"><Prepinac nazov={t.start} popis={t.startPopis} zapnute={start.prehladom} zmena={(ano) => start.nastav(ano)} /></div>
  <button class="tl hlavne siroke" onclick={zavri}>{txt().spolocne.hotovo}</button>
</Okno>

{#if vybera}<OknoObce zavri={() => (vybera = false)} />{/if}

<style>
  h3 {
    margin-top: var(--m-4);
  }
  li {
    display: flex;
    /* Pri veľkom písme prejdú šípky pod názov, aby sa slovo nelámalo. */
    flex-wrap: wrap;
    align-items: center;
    justify-content: flex-end;
    gap: 2px;
    min-height: 50px;
    border-bottom: 1px solid var(--linka);
  }
  .nazov {
    flex: 1 1 auto;
    max-width: 100%;
    font-size: min(var(--p-3), 9vw);
    font-weight: 550;
  }
  .tlacidla {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin-top: 6px;
  }
  .krajina,
  .start,
  .hlavne {
    margin-top: var(--m-4);
  }
  .male {
    margin-top: 6px;
  }
</style>
