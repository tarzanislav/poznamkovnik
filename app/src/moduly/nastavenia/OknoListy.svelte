<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Poradie častí na lište a pod „Viac“. Mení sa hneď a ovláda sa tlačidlami, takže funguje aj s čítačkou. -->
<script lang="ts">
  import { jadro, skus } from '../../lib/app.svelte'
  import { KLUC_LISTY, NA_LISTE, sledujListu } from '../../lib/lista.svelte'
  import { txt } from '../../lib/vzhlad.svelte'
  import Ikona from '../../prvky/Ikona.svelte'
  import Okno from '../../prvky/Okno.svelte'
  import Prepinac from '../../prvky/Prepinac.svelte'
  import { MODULY } from '../register'
  import ZnakCasti from '../../prvky/ZnakCasti.svelte'

  let { zavri }: { zavri: () => void } = $props()

  const lista = sledujListu()
  const t = $derived(txt().nastavenia.lista)

  /** Vymení modul so susedom, ktorého človek vidí; vypnuté medzi nimi sa preskočia. */
  function vymen(i: number, o: -1 | 1) {
    const [a, b] = [lista.moduly[i]!.id, lista.moduly[i + o]!.id]
    const poradie = lista.poradie.map((id) => (id === a ? b : id === b ? a : id))
    void skus(() => jadro().nastavenia.nastavZariadenie(KLUC_LISTY, poradie))
  }
</script>

<Okno nadpis={t.nadpis} {zavri}>
  <p class="tlmene">{t.text}</p>
  <h3>{t.naListe}</h3>
  <ol>
    {#each lista.moduly as m, i (m.id)}
      {@const nazov = m.nazov(txt())}
      <li>
        {#if i === NA_LISTE}<h3>{t.podViac}</h3>{/if}
        <div class="cast">
          <ZnakCasti cast={m.id} velkost={32} />
          <span class="nazov">{nazov}</span>
          <button class="tl-ikona" disabled={i === 0} aria-label={txt().nakupy.vyssie(nazov)} onclick={() => vymen(i, -1)}><Ikona meno="nahor" /></button>
          <button class="tl-ikona" disabled={i === lista.moduly.length - 1} aria-label={txt().nakupy.nizsie(nazov)} onclick={() => vymen(i, 1)}><Ikona meno="nadol" /></button>
        </div>
      </li>
    {/each}
  </ol>
  <h3>{t.zapnute}</h3>
  {#each MODULY.filter((m) => m.daSaVypnut && !m.predvoleneVypnuty && lista.poradie.includes(m.id)) as m (m.id)}
    <Prepinac nazov={m.nazov(txt())} zapnute={lista.zapnuty(m.id)} zmena={(ano) => void skus(() => jadro().nastavenia.nastavModul(m.id, ano))} />
  {/each}
  <p class="male tlmene">{t.vypnuteText}</p>
  <button class="tl hlavne siroke" onclick={zavri}>{txt().spolocne.hotovo}</button>
</Okno>

<style>
  h3 {
    margin-top: var(--m-4);
  }
  .cast {
    display: flex;
    /* Pri veľkom písme prejdú šípky pod názov, aby sa slovo nelámalo. */
    flex-wrap: wrap;
    align-items: center;
    justify-content: flex-end;
    gap: 2px;
    min-height: var(--riadok-2);
    border-bottom: 1px solid var(--linka);
  }
  .cast > :global(svg) {
    color: var(--text-2);
  }
  .nazov {
    flex: 1 1 auto;
    max-width: calc(100% - 34px);
    font-size: min(var(--p-3), 9vw);
    margin-left: 8px;
    font-weight: 550;
    overflow-wrap: break-word;
  }
  .hlavne {
    margin-top: var(--m-4);
  }
</style>
