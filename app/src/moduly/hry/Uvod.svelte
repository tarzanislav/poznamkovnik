<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Úvod: rozohrané hry navrchu a kartičky podľa kategórií. Kategória bez hier sa neukazuje. -->
<script lang="ts">
  import { chod, zloz } from '../../lib/cesta.svelte'
  import { txt } from '../../lib/vzhlad.svelte'
  import ZnakCasti from '../../prvky/ZnakCasti.svelte'
  import IkonaHry from './IkonaHry.svelte'
  import { type Hra, KATEGORIE_HIER } from './rozhranie'
  import { htxt } from './texty.svelte'
  import Titulok from './Titulok.svelte'
  import { casom, nacitajZaznam, type Rozohrana } from './zaznam'
  import { HRY, hryKategorie } from './zoznam'

  let rozohrane = $state.raw<readonly { hra: Hra; r: Rozohrana }[]>([])
  void Promise.all(HRY.map(async (hra) => ({ hra, r: (await nacitajZaznam(hra)).rozohrana }))).then((v) => {
    rozohrane = v.filter((x): x is { hra: Hra; r: Rozohrana } => x.r !== undefined).sort((a, b) => b.r.kedy - a.r.kedy).slice(0, 3)
  })

  function prejdi(e: MouseEvent, id: string) {
    if (e.ctrlKey || e.metaKey || e.shiftKey || e.button !== 0) return
    e.preventDefault()
    chod('hry', id)
  }
</script>

<div class="stranka hry">
  <header><ZnakCasti cast="hry" hlava /><h1>{txt().moduly.hry}</h1></header>

  {#if rozohrane.length > 0}
    <section>
      <h2>{htxt().uvod.rozohrate}</h2>
      <ul class="pasy">
        {#each rozohrane as { hra, r } (hra.id)}
          <li>
            <a class="harok pas" href={zloz('hry', hra.id)} onclick={(e) => prejdi(e, hra.id)}>
              <span class="maly"><Titulok {hra} siroky /></span>
              <span class="popis"><b>{htxt().hry[hra.id]!.nazov}</b><span class="male tlmene cisla">{[htxt().hry[hra.id]!.obtaznosti?.[r.obtaznost], casom(r.sekund)].filter(Boolean).join(' · ')}</span></span>
              <span class="hrat"><IkonaHry meno="hrat" velkost={22} /></span>
            </a>
          </li>
        {/each}
      </ul>
    </section>
  {/if}

  {#each KATEGORIE_HIER as k (k)}
    {@const hry = hryKategorie(k)}
    {#if hry.length > 0}
      <section>
        <h2>{htxt().kategorie[k]}</h2>
        <ul class="mriezka">
          {#each hry as hra (hra.id)}
            <li>
              <a class="harok karta" href={zloz('hry', hra.id)} onclick={(e) => prejdi(e, hra.id)}>
                <Titulok {hra} />
                <span class="text"><b>{htxt().hry[hra.id]!.nazov}</b><span class="male">{htxt().hry[hra.id]!.veta}</span></span>
              </a>
            </li>
          {/each}
        </ul>
      </section>
    {/if}
  {/each}
</div>

<style>
  .hry {
    --stlpec: 9.6rem;
  }
  .mriezka {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(100%, var(--stlpec)), 1fr));
    gap: var(--m-3);
  }
  .mriezka li {
    display: grid;
    min-width: 0;
  }
  .karta,
  .pas {
    display: flex;
    overflow: hidden;
    color: var(--text);
    text-decoration: none;
    transition: transform var(--rychlo) var(--krivka);
  }
  .karta {
    flex-direction: column;
    border-radius: 20px;
    box-shadow: var(--hrana), var(--tien-2);
  }
  .karta:active,
  .pas:active {
    transform: scale(0.98);
  }
  .text {
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: 2px;
    padding: 10px 14px 14px;
  }
  .text b {
    font-size: min(var(--p-4), 9vw);
    font-weight: 660;
    line-height: 1.25;
    letter-spacing: -0.01em;
  }
  .text .male {
    color: var(--text-2);
    text-wrap: pretty;
  }
  .pasy {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 17rem), 1fr));
    gap: var(--m-3);
  }
  .pas {
    align-items: center;
    gap: var(--m-3);
    min-height: 72px;
    padding-right: var(--m-4);
    border-radius: 20px;
    box-shadow: var(--hrana), var(--tien-2);
  }
  .maly {
    flex: none;
    align-self: stretch;
    width: 92px;
  }
  .popis {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-width: 0;
    padding: 8px 0;
  }
  .popis b {
    font-size: min(var(--p-3), 9vw);
  }
  .hrat {
    display: grid;
    flex: none;
    place-items: center;
    width: 44px;
    height: 44px;
    border-radius: 50%;
    background: var(--lesk-pera), var(--pero);
    box-shadow: var(--tien-2);
    color: var(--na-pere);
  }
  @media (min-width: 900px) {
    .hry {
      --stlpec: 13rem;
    }
    /* Hry potrebujú viac miesta než nastavenia. */
    .hry > :global(*) {
      max-width: 1080px;
    }
    .mriezka,
    .pasy {
      gap: var(--m-4);
    }
  }
</style>
