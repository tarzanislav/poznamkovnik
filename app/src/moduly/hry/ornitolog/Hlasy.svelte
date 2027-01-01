<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Kto to spieva: hlas aj jeho obrázok a štyria vtáci na výber. Druhá karta je zoznam všetkých hlasov na učenie. -->
<script lang="ts">
  import { untrack } from 'svelte'
  import IkonaHry from '../IkonaHry.svelte'
  import { konfety } from '../iskry'
  import { nahodaZo, novyZarodok, zamiesaj } from '../nahoda'
  import { ukazDalej } from '../objavy/dalej'
  import { htxt } from '../texty.svelte'
  import { zahraj, zvuk } from '../zvuky.svelte'
  import { ID_HLASOV, type IdHlasu } from './hlasy'
  import Sonogram from './Sonogram.svelte'
  import Vtak from './Vtak.svelte'
  import type { ObsahOrnitologa } from './vtaky'

  let { obsah, hotovo }: { obsah: ObsahOrnitologa; hotovo: () => void } = $props()
  const t = $derived(htxt().ornitolog)
  const o = $derived(htxt().objavy)
  const KOL = 6
  const n = nahodaZo(novyZarodok())
  const nove = () => zamiesaj(ID_HLASOV, n).slice(0, KOL).map((id) => ({ id, z: zamiesaj([id, ...zamiesaj(ID_HLASOV.filter((x) => x !== id), n).slice(0, 3)], n) }))
  let kola = $state.raw(untrack(nove))
  let kde = $state(0)
  let vybrany = $state.raw<IdHlasu>()
  let spravne = $state(0)
  let zoznam = $state(false)
  const k = $derived(kola[kde])

  function odpoved(id: IdHlasu) {
    if (vybrany || !k) return
    vybrany = id
    const dobre = id === k.id
    if (dobre) spravne++
    zahraj(dobre ? 'bod' : 'vyber', spravne)
  }
  function dalej() {
    vybrany = undefined
    kde++
    if (kde < KOL) return
    zahraj(spravne >= KOL - 1 ? 'vyhra' : 'hviezda')
    if (spravne >= KOL - 1) konfety()
  }
  function znova() {
    kola = nove()
    kde = spravne = 0
    vybrany = undefined
  }
</script>

<div class="hlasy">
  <div class="prepinac" role="group" aria-label={t.hlasy}>
    <button type="button" aria-pressed={!zoznam} onclick={() => (zoznam = false)}>{t.hadaj}</button>
    <button type="button" aria-pressed={zoznam} onclick={() => (zoznam = true)}>{t.zoznam}</button>
  </div>

  {#if zoznam}
    <p class="harok pozn">{t.napodobenina}</p>
    <ul>
      {#each ID_HLASOV as id (id)}
        <li class="harok"><span class="maly"><Vtak {id} /></span>
          <div><b>{obsah.vtaky[id].nazov}</b><span class="male">{obsah.hlasy[id]}</span></div>
          <div class="cely"><Sonogram {id} maly popis={obsah.vtaky[id].nazov} /></div>
        </li>
      {/each}
    </ul>
  {:else if k}
    <p class="kolko" aria-label={o.otazka(kde + 1, KOL)}>{#each kola as x, i (x.id)}<i class:hotova={i < kde} class:teraz={i === kde}></i>{/each}</p>
    {#key k.id}
      <section class="harok">
        <h2>{t.ktoToJe}</h2>
        <Sonogram id={k.id} hned={60} />
        <p class="male tlmene">{zvuk.zapnuty ? t.napodobenina : t.ticho}</p>
        <div class="vtaky">
          {#each k.z as id (id)}
            <button type="button" class:dobre={vybrany && id === k.id} class:zle={vybrany === id && id !== k.id} aria-disabled={vybrany !== undefined} onclick={() => odpoved(id)}>
              <span class="obr"><Vtak {id} /></span>
              <span class="meno">{obsah.vtaky[id].nazov}{#if vybrany && id === k.id}<IkonaHry meno="kontrola" velkost={20} />{/if}</span>
            </button>
          {/each}
        </div>
        <div aria-live="polite">{#if vybrany}<p class="preco"><b>{vybrany === k.id ? o.spravne : o.skoro}</b> {obsah.hlasy[k.id]}</p>{/if}</div>
        {#if vybrany}<button type="button" class="tl hlavne siroke" {@attach ukazDalej} onclick={dalej}>{kde + 1 < KOL ? o.dalej : o.vysledok}</button>{/if}
      </section>
    {/key}
  {:else}
    <section class="harok zaver">
      <span class="velky"><Vtak id={kola.at(-1)!.id} /></span>
      <h2>{o.skore(spravne, KOL)}</h2>
      <div class="dvojica">
        <button type="button" class="tl" onclick={znova}>{o.esteRaz}</button>
        <button type="button" class="tl hlavne" onclick={hotovo}>{o.hotovo}</button>
      </div>
    </section>
  {/if}
</div>

<style>
  .hlasy {
    display: grid;
    gap: 12px;
    width: min(100%, 620px);
    margin-inline: auto;
  }
  .prepinac {
    display: flex;
    gap: 4px;
    padding: 4px;
    border-radius: 18px;
    background: var(--papier);
    box-shadow: var(--hrana), var(--tien-1);
  }
  .prepinac button {
    flex: 1;
    min-height: 44px;
    border: 0;
    border-radius: 14px;
    background: none;
    color: var(--text);
    font-weight: 600;
    cursor: pointer;
  }
  .prepinac [aria-pressed='true'] {
    background: var(--pero);
    color: var(--na-pere);
  }
  .pozn {
    margin: 0;
    padding: 10px 14px;
    border-radius: 16px;
    text-align: center;
  }
  ul {
    display: grid;
    gap: 10px;
    margin: 0;
    padding: 0;
    list-style: none;
  }
  li {
    display: grid;
    grid-template-columns: 74px 1fr;
    gap: 8px 10px;
    align-items: center;
    padding: 10px;
    border-radius: 20px;
  }
  .cely {
    grid-column: 1 / -1;
  }
  li div {
    display: grid;
    gap: 2px;
    line-height: 1.3;
  }
  .maly,
  .obr {
    display: block;
    border-radius: 14px;
    background:
      radial-gradient(60% 50% at 30% 16%, rgb(255 255 255 / 0.8), transparent),
      linear-gradient(#cde5f2, #e6efcf);
    filter: var(--cf);
  }
  .kolko {
    display: flex;
    gap: 6px;
    justify-content: center;
    margin: 0;
  }
  .kolko i {
    width: 26px;
    height: 8px;
    border-radius: 99px;
    background: var(--papier);
    box-shadow: var(--hrana);
  }
  .kolko .hotova {
    background: var(--pero);
  }
  .kolko .teraz {
    background: oklch(80% calc(0.15 * var(--cs)) 85);
  }
  section {
    display: grid;
    gap: 10px;
    padding: 14px;
    border-radius: 24px;
  }
  h2,
  section p {
    margin: 0;
  }
  h2 {
    font-size: min(var(--p-4), 6vw);
    text-align: center;
  }
  section .male {
    text-align: center;
  }
  .vtaky {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 8px;
  }
  .vtaky button {
    display: grid;
    grid-template-rows: auto 1fr;
    padding: 0;
    overflow: hidden;
    border: 3px solid transparent;
    border-radius: 18px;
    background: var(--papier-2);
    color: var(--text);
    cursor: pointer;
  }
  .vtaky .obr {
    display: grid;
    place-items: center;
    border-radius: 14px 14px 0 0;
  }
  .vtaky .obr > :global(*) {
    width: min(100%, 128px);
  }
  .meno {
    display: flex;
    gap: 6px;
    align-items: center;
    justify-content: center;
    min-width: 0;
    min-height: 44px;
    padding: 4px;
    font-size: min(1rem, 4.5vw);
    font-weight: 600;
    line-height: 1.15;
  }
  .vtaky .dobre {
    border-color: #2f9e62;
    background: color-mix(in oklab, #2f9e62 18%, var(--papier));
  }
  .vtaky .zle {
    border-color: #d8774a;
    background: color-mix(in oklab, #d8774a 16%, var(--papier));
  }
  .preco {
    line-height: 1.4;
  }
  .zaver {
    justify-items: center;
  }
  .velky {
    width: min(60%, 220px);
  }
  .dvojica {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
    width: 100%;
  }
  .dvojica .tl {
    flex: 1 1 130px;
  }
  @media (min-width: 560px) {
    .vtaky {
      grid-template-columns: repeat(4, 1fr);
    }
  }
</style>
