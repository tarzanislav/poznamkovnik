<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Praktické rady: kartičky podľa skupín, hľadanie a každá rada po krokoch s kresbou. „Viem to“ sa pamätá v zbierke objavov. -->
<script lang="ts">
  import { untrack } from 'svelte'
  import { cesta } from '../../../lib/cesta.svelte'
  import { txt } from '../../../lib/vzhlad.svelte'
  import Ikona from '../../../prvky/Ikona.svelte'
  import { konfety } from '../iskry'
  import IkonaHry from '../IkonaHry.svelte'
  import Krokovanie from '../kroky/Krokovanie.svelte'
  import Malba from '../kroky/Malba.svelte'
  import Minutka from '../kroky/Minutka.svelte'
  import Tvary from '../kroky/Tvary.svelte'
  import { Obsah } from '../objavy/obsah.svelte'
  import Obrazovka from '../objavy/Obrazovka.svelte'
  import { zbierka } from '../objavy/zbierka.svelte'
  import { obrazokHry, pripravObrazky } from '../obrazky'
  import { htxt } from '../texty.svelte'
  import { pripravZvuky, zahraj, zahrajSilno } from '../zvuky.svelte'
  import { SIROKY, UZKY } from './kravata'
  import { KRESBY, najde, RADY } from './kresby'
  import { malba, malbyRady, podViazanim } from './obrazky'

  interface Texty {
    readonly skupiny: readonly { readonly id: string; readonly nazov: string }[]
    readonly rady: readonly { readonly id: string; readonly nazov: string; readonly veta: string; /** Mená a adresy do kresby, v každej reči vymyslené. */ readonly vzor?: readonly string[]; readonly kroky: readonly { readonly text: string; readonly pozn?: string }[] }[]
  }
  const obsah = new Obsah<Texty>('akonato')
  let slub = $state(obsah.priprav())
  const t = $derived(htxt().akonato)

  /** Z kartičky na nástenke sa otvorí rovno jedna rada (#/hry/akonato/kravata). */
  let otvorena = $state(untrack(() => RADY.find((r) => r.id === cesta.teraz.casti[1])?.id))
  let krok = $state(0)
  let hladane = $state('')
  /** Ako ťa vidí iný; predvolene je kresba ako v zrkadle. */
  let inak = $state(false)

  if (untrack(() => otvorena)) void pripravObrazky(malbyRady(untrack(() => otvorena!)))

  const domov = () => void (otvorena = undefined)
  function otvor(id: string) {
    pripravZvuky()
    zahraj('vyber')
    krok = 0
    otvorena = id
    void pripravObrazky(malbyRady(id))
  }
  function viem(id: string) {
    if (!zbierka.objav('akonato', id)) return
    zahrajSilno('hviezda')
    konfety()
  }
  /** Maľované kartičky, až keď má obrázok každá rada; inak by v zozname boli dva štýly. */
  const maluj = RADY.every((r) => obrazokHry(`rada-${r.obrazok}`))
  if (maluj) void pripravObrazky([...new Set(RADY.map((r) => obrazokHry(`rada-${r.obrazok}`)!))])
  const vies = $derived(RADY.filter((r) => zbierka.ma('akonato', r.id)).length)
</script>

{#snippet obrazokKroku()}{@const m = malba(otvorena!, krok)}{#if m}{#key krok}<Malba {...m} />{/key}{/if}{/snippet}
{#snippet viazanie()}{@const r = obsah.teraz.rady.find((x) => x.id === otvorena)!}<div class="viazanie"><Tvary tvary={KRESBY[r.id]![krok]!(r.vzor)} {...podViazanim(r.id, krok, r.kroky.length)} zrkadlovo={inak} /></div>{/snippet}

{#await slub}
  <Obrazovka id="akonato"><span></span></Obrazovka>
{:then}
  {@const o = obsah.teraz}
  {@const text = o.rady.find((x) => x.id === otvorena)}
  {@const rada = RADY.find((x) => x.id === otvorena)}
  {#if text && rada}
    <Obrazovka id="akonato" nazov={text.nazov} spat={domov} pevna>
      {#key rada.id}
        <Krokovanie spolu={text.kroky.length} bind:krok text={text.kroky[krok]!.text} pozn={text.kroky[krok]!.pozn} tvary={KRESBY[rada.id]![krok]!(text.vzor)} odtien={rada.odtien} scena={malba(rada.id, krok) ? obrazokKroku : rada.naSebe ? viazanie : undefined} zrkadlovo={rada.naSebe === true && inak} koniec={domov}>
          {#snippet pod()}
            {#if rada.caka?.[0] === krok}<Minutka minut={rada.caka[1]} id={rada.id} />{/if}
            {#if krok === text.kroky.length - 1}
              {#if zbierka.ma('akonato', rada.id)}<p class="vies"><IkonaHry meno="kontrola" />{t.vies}</p>{:else}<button type="button" class="tl siroke" onclick={() => viem(rada.id)}><Ikona meno="fajka" />{t.viem}</button>{/if}
            {/if}
          {/snippet}
          {#snippet lista()}
            {#if rada.naSebe}
              <div class="zrkadlo">
                {#if rada.id === 'kravata' || rada.id === 'windsor'}<p class="male"><span><i style:background={SIROKY}></i>{t.siroky}</span><span><i style:background={UZKY}></i>{t.uzky}</span></p>{/if}
                <div role="group" aria-label={t.zrkadlo}>{#each [false, true] as x (x)}<button type="button" aria-pressed={inak === x} onclick={() => (inak = x)}>{x ? t.akoIny : t.akoZrkadlo}</button>{/each}</div>
              </div>
            {/if}
          {/snippet}
        </Krokovanie>
      {/key}
    </Obrazovka>
  {:else}
    {@const vidno = RADY.filter((r) => !hladane.trim() || najde(hladane.trim(), ...o.rady.filter((x) => x.id === r.id).flatMap((x) => [x.nazov, x.veta, ...x.kroky.flatMap((k) => [k.text, k.pozn ?? ''])])))}
    <Obrazovka id="akonato">
      <div class="hladaj">
        <input class="pole" type="search" bind:value={hladane} placeholder={t.hladat} aria-label={t.hladat} enterkeyhint="search" autocomplete="off" />
        <p class="harok stav" aria-label="{t.viem}: {htxt().objavy.objavene(vies, RADY.length)}"><IkonaHry meno="kontrola" /><b class="cisla">{vies}/{RADY.length}</b></p>
      </div>
      {#each o.skupiny as s (s.id)}
        {@const rady = vidno.filter((r) => r.skupina === s.id)}
        {#if rady.length > 0}
          <section>
            <h2 class="nadpis-casti">{s.nazov}</h2>
            <ul>
              {#each rady as r (r.id)}
                {@const x = o.rady.find((y) => y.id === r.id)!}
                <li>
                  <button type="button" class="harok" onclick={() => otvor(r.id)}>
                    <span class="obr" style:--o={r.odtien}>{#if maluj}<span class="malba"><img src={obrazokHry(`rada-${r.obrazok}`)} alt="" loading="lazy" decoding="async" draggable="false" style:--f="{r.farba ?? 0}deg" /></span>{:else}<Tvary tvary={KRESBY[r.id]!.at(r.titul ?? -1)!(x.vzor)} zive={false} />{/if}</span>
                    <span class="popis"><b>{x.nazov}</b><span class="male">{x.veta}</span></span>
                    {#if zbierka.ma('akonato', r.id)}<span class="ma" role="img" aria-label={t.vies}><IkonaHry meno="kontrola" velkost={18} /></span>{/if}
                  </button>
                </li>
              {/each}
            </ul>
          </section>
        {/if}
      {:else}<span></span>{/each}
      {#if vidno.length === 0}<p class="harok nic" role="status">{t.nic}</p>{/if}
    </Obrazovka>
  {/if}
{:catch}
  <Obrazovka id="akonato">
    <p class="harok nic" role="alert">{htxt().objavy.nestiahlo}</p>
    <button class="tl hlavne" onclick={() => (slub = obsah.priprav())}>{txt().spolocne.obnovit}</button>
  </Obrazovka>
{/await}

<style>
  .viazanie {
    width: 100%;
    height: 100%;
    min-height: 0;
    padding: 4px;
    filter: var(--cf);
  }
  .hladaj {
    display: flex;
    gap: 8px;
    align-items: stretch;
  }
  input {
    flex: 1;
    min-width: 0;
    min-height: 50px;
    border-radius: 16px;
  }
  .stav {
    display: flex;
    gap: 6px;
    align-items: center;
    margin: 0;
    padding: 0 14px;
    border-radius: 16px;
    color: var(--pero);
  }
  section {
    display: grid;
    gap: 8px;
  }
  h2 {
    margin: 4px 0 0;
    font-size: var(--p-4);
  }
  ul {
    display: grid;
    /* Pri veľkom písme jeden stĺpec. */
    grid-template-columns: repeat(auto-fill, minmax(min(100%, max(min(150px, 47%), 8.6rem)), 1fr));
    gap: 10px;
    margin: 0;
    padding: 0;
    list-style: none;
  }
  li {
    display: grid;
  }
  li button {
    position: relative;
    display: flex;
    flex-direction: column;
    width: 100%;
    min-width: 0;
    overflow: hidden;
    padding: 0;
    border: 0;
    border-radius: 20px;
    color: var(--text);
    font: inherit;
    text-align: left;
  }
  li button:active {
    transform: translateY(1px);
  }
  .obr {
    --s1: 95%;
    --s2: 83%;
    display: grid;
    flex: none;
    place-items: center;
    width: 100%;
    aspect-ratio: 320 / 220;
    overflow: hidden;
    background:
      radial-gradient(60% 60% at 24% 8%, oklch(100% 0 0 / 0.55), transparent),
      linear-gradient(165deg, oklch(var(--s1) calc(0.045 * var(--cs)) var(--o)), oklch(var(--s2) calc(0.085 * var(--cs)) var(--o)));
  }
  .obr :global(svg),
  .malba {
    filter: var(--cf);
  }
  .malba {
    display: grid;
    place-items: center;
    width: 100%;
  }
  :global([data-rezim='noc']) .obr {
    --s1: 68%;
    --s2: 50%;
  }
  /* Obrázok má 240 bodov; väčší by sa na jemnom displeji rozmazal. */
  img {
    width: min(68%, 120px);
    aspect-ratio: 1;
    object-fit: contain;
    filter: hue-rotate(var(--f)) drop-shadow(0 3px 3px oklch(25% 0.05 260 / 0.28));
  }
  @media (min-resolution: 2.5dppx) {
    img {
      max-width: 92px;
    }
  }
  .popis {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 2px;
    align-content: start;
    padding: 9px 12px 12px;
    line-height: 1.25;
    overflow-wrap: break-word;
    hyphens: auto;
  }
  .popis b {
    font-size: min(var(--p-3), 7vw);
  }
  .ma {
    position: absolute;
    top: 8px;
    right: 8px;
    display: grid;
    place-items: center;
    width: 30px;
    height: 30px;
    border-radius: 50%;
    background: #2c8a56;
    color: #fff;
  }
  .nic {
    margin: 0;
    padding: 16px;
    border-radius: 16px;
  }
  .vies {
    display: flex;
    gap: 8px;
    align-items: center;
    margin: 0;
    color: var(--pero);
    font-weight: 620;
  }
  .zrkadlo {
    display: grid;
    flex: none;
    gap: 6px;
  }
  .zrkadlo p {
    display: flex;
    flex-wrap: wrap;
    gap: 4px 16px;
    justify-content: center;
    margin: 0;
    padding: 4px 10px;
    border-radius: 12px;
    background: var(--papier);
  }
  .zrkadlo p span {
    display: inline-flex;
    gap: 6px;
    align-items: center;
  }
  .zrkadlo i {
    width: 16px;
    height: 16px;
    border-radius: 5px;
    box-shadow: inset 0 0 0 1px oklch(0% 0 0 / 0.25);
  }
  .zrkadlo div {
    display: flex;
    gap: 4px;
    padding: 4px;
    border-radius: 16px;
    background: var(--papier);
    box-shadow: var(--hrana), var(--tien-1);
  }
  .zrkadlo button {
    flex: 1;
    min-height: 44px;
    padding: 4px 8px;
    border: 0;
    border-radius: 12px;
    background: none;
    color: var(--text);
    font-size: var(--p-2);
    font-weight: 600;
    line-height: 1.15;
  }
  .zrkadlo [aria-pressed='true'] {
    background: var(--pero);
    color: var(--na-pere);
  }
  @media (min-width: 700px) {
    ul {
      grid-template-columns: repeat(auto-fill, minmax(190px, 1fr));
    }
  }
</style>
