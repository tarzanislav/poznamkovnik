<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Okná Záhradky: semienka, album, ozdoby, záhrada slovami a ako to funguje. -->
<script lang="ts" module>
  export type Otvorene = 'semienka' | 'album' | 'ozdoby' | 'slovami' | 'ako'
</script>

<script lang="ts">
  import type { StavZahrady } from '@poznamkovnik/jadro'
  import { denSlovne, mesiacSRokom } from '../../../lib/cas'
  import { txt } from '../../../lib/vzhlad.svelte'
  import Okno from '../../../prvky/Okno.svelte'
  import Znak from '../../../prvky/Znak.svelte'
  import { obrazokHry } from '../obrazky'
  import { htxt } from '../texty.svelte'
  import { album, DORASTENA, type IdOzdoby, jeRastlina, kvapiek, naZahone, RASTLINY, stadium } from './logika'

  interface Clovek { readonly id: string; readonly meno: string; readonly farba: number; readonly zviera?: string | undefined }
  let {
    co, zavri, s, ludia, ja, ozdoby, maKvapku, zasad, polej, postav, odloz,
  }: {
    co: Otvorene; zavri: () => void; s: StavZahrady; ludia: readonly Clovek[]; ja: string | undefined; ozdoby: readonly IdOzdoby[]; maKvapku: boolean
    zasad: (druh: string) => void; polej: (clen: string) => void; postav: (id: IdOzdoby) => void; odloz: (id: IdOzdoby) => void
  } = $props()

  const t = $derived(htxt().zahradka)
  const jazyk = $derived(txt())
  const nazov = (druh: string) => (jeRastlina(druh) ? t.rastliny[druh] : t.neznama)
  const NARAZ = 48
  let kolko = $state(NARAZ)
  const obrate = $derived(album(s))
  /** Podľa mesiacov, najnovšie navrchu. */
  const mesiace = $derived.by(() => {
    const von: { readonly mesiac: string; readonly rastliny: (typeof obrate)[number][] }[] = []
    for (const r of obrate.slice(0, kolko)) {
      const m = r.obrate!.slice(0, 7)
      if (von.at(-1)?.mesiac !== m) von.push({ mesiac: m, rastliny: [] })
      von.at(-1)!.rastliny.push(r)
    }
    return von
  })
  /** Koho rodina už nepozná, toho rastlinka v albume ostáva bez mena. */
  const kto = (id: string) => ludia.find((c) => c.id === id)
</script>

{#if co === 'semienka'}
  <Okno nadpis={t.coZasadis} {zavri} siroke>
    <ul class="mriezka">
      {#each RASTLINY as id, i (id)}
        <li><button class="vrecko" style:--o={[88, 28, 8, 338, 52, 128, 285, 40, 352][i]} onclick={() => zasad(id)}><img src={obrazokHry(`${id}-4`)} alt="" loading="lazy" /><span>{t.rastliny[id]}</span></button></li>
      {/each}
    </ul>
  </Okno>
{:else if co === 'album'}
  <Okno nadpis={t.album} {zavri} siroke>
    {#if obrate.length === 0}
      <div class="prazdne"><img src={obrazokHry('slnecnica-2')} alt="" /><p>{t.albumPrazdny}</p></div>
    {/if}
    {#each mesiace as m (m.mesiac)}
      <section>
        <h3>{mesiacSRokom(`${m.mesiac}-01`, jazyk)}</h3>
        <ul class="mriezka listy">
          {#each m.rastliny as r (`${r.clen}|${r.cislo}`)}
            {@const c = kto(r.clen)}
            <li class="list">
              <span class="foto"><img src={obrazokHry(`${r.druh}-4`) ?? obrazokHry('slnecnica-4')} alt="" loading="lazy" /></span>
              <b>{nazov(r.druh)}</b>
              <span class="kto">{#if c?.meno}<Znak meno={c.meno} farba={c.farba} zviera={c.zviera} velkost={20} /><span>{c.meno}</span>{:else}<span>{denSlovne(r.obrate!, jazyk)}</span>{/if}</span>
            </li>
          {/each}
        </ul>
      </section>
    {/each}
    {#if obrate.length > kolko}<button class="tl siroke" onclick={() => (kolko += NARAZ)}>{t.starsie}</button>{/if}
  </Okno>
{:else if co === 'ozdoby'}
  <Okno nadpis={t.ozdobyNazov} {zavri} siroke>
    {#if ozdoby.length > 0}
      <ul class="mriezka">
        {#each ozdoby as id (id)}
          {@const stoji = id in s.ozdoby}
          <li class="ozdoba">
            <img src={obrazokHry(id)} alt="" loading="lazy" /><b>{t.ozdoby[id]}</b>
            {#if ja !== undefined}
              <button class="tl" class:hlavne={!stoji} aria-label="{stoji ? t.presunut : t.postavit}: {t.ozdoby[id]}" onclick={() => postav(id)}>{stoji ? t.presunut : t.postavit}</button>
              {#if stoji}<button class="tl" aria-label="{t.odlozit}: {t.ozdoby[id]}" onclick={() => odloz(id)}>{t.odlozit}</button>{/if}
            {/if}
          </li>
        {/each}
      </ul>
    {/if}
    <p class="tlmene vysvetli">{ozdoby.length > 0 ? t.ozdobyDalsie : t.ozdobyPrazdne}</p>
  </Okno>
{:else if co === 'slovami'}
  <Okno nadpis={t.slovami} {zavri}>
    <ul class="slovami">
      {#each [...ludia].reverse() as c (c.id)}
        {@const r = naZahone(s, c.id)}
        {@const kv = r ? kvapiek(s, r) : 0}
        <li>
          {#if c.meno}<Znak meno={c.meno} farba={c.farba} zviera={c.zviera} velkost={40} />{/if}
          <span class="co">{#if c.meno}<b>{c.meno}</b>{/if}<span>{r ? `${nazov(r.druh)}, ${t.stadia[stadium(kv) - 1]}` : t.zahon}</span></span>
          {#if r && kv < DORASTENA && maKvapku}<button class="tl" aria-label="{t.poliat}: {[c.meno, nazov(r.druh)].filter(Boolean).join(', ')}" onclick={() => polej(c.id)}>{t.poliat}</button>{/if}
        </li>
      {/each}
    </ul>
    {#if Object.keys(s.ozdoby).length > 0}<p class="vysvetli">{t.ozdobyNazov}: {ozdoby.filter((id) => id in s.ozdoby).map((id) => t.ozdoby[id]).join(', ')}</p>{/if}
  </Okno>
{:else}
  <Okno nadpis={t.ako} {zavri}>
    <ul class="ako">
      {#each htxt().hry['zahradka']!.pravidla as p, i (p)}<li><img src={obrazokHry(['krhla', 'jahoda-2', 'ruza-4'][i]!)} alt="" /><p>{p}</p></li>{/each}
    </ul>
  </Okno>
{/if}

<style>
  .mriezka {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(100%, 6.4rem), 1fr));
    gap: var(--m-3);
  }
  img {
    display: block;
    filter: var(--cf);
  }
  /* Vrecko so semienkami: farebný papier a okienko s tým, čo z neho vyrastie. */
  .vrecko {
    display: grid;
    justify-items: center;
    align-content: start;
    gap: 6px;
    width: 100%;
    height: 100%;
    padding: 12px 6px 10px;
    border: 0;
    border-radius: 14px 14px 18px 18px;
    background:
      repeating-linear-gradient(90deg, oklch(100% 0 0 / 0.55) 0 4px, transparent 4px 9px) top / 100% 5px no-repeat,
      linear-gradient(oklch(93% calc(0.055 * var(--cs)) var(--o)), oklch(84% calc(0.09 * var(--cs)) var(--o)));
    box-shadow: var(--hrana), var(--tien-2);
    color: oklch(28% 0.03 var(--o));
    font-size: min(var(--p-2), 6vw);
    font-weight: 640;
    line-height: 1.2;
    transition: transform var(--rychlo) var(--krivka);
    overflow-wrap: anywhere;
  }
  .vrecko:active {
    transform: scale(0.95);
  }
  .vrecko img {
    width: min(92px, 100%);
    border-radius: 50%;
    background: radial-gradient(#fffef6 40%, rgb(255 254 246 / 0.55) 62%, transparent 70%);
  }
  section + section {
    margin-top: var(--m-5);
  }
  h3 {
    margin-bottom: var(--m-2);
    font-size: var(--p-3);
  }
  h3::first-letter {
    text-transform: uppercase;
  }
  .listy {
    gap: var(--m-3) var(--m-3);
  }
  /* Lisovaná rastlinka na papieri albumu. */
  .list {
    display: grid;
    justify-items: center;
    gap: 3px;
    min-width: 0;
    padding: 6px 6px 9px;
    border-radius: 6px;
    background: linear-gradient(#fffdf4, #f7f0dd);
    box-shadow: 0 1px 2px rgb(60 40 10 / 0.25), 0 5px 12px -3px rgb(60 40 10 / 0.25);
    color: #3b3022;
    font-size: min(var(--p-2), 6vw);
    line-height: 1.2;
    text-align: center;
    overflow-wrap: anywhere;
    filter: var(--cf);
  }
  .list:nth-child(3n + 1) {
    transform: rotate(-1.4deg);
  }
  .list:nth-child(3n) {
    transform: rotate(1.2deg);
  }
  .foto {
    display: block;
    width: 100%;
    border-radius: 4px;
    background: linear-gradient(#cdeaf7, #e4f3d3 72%, #b9d98c);
  }
  .foto img {
    width: 100%;
    max-width: 128px;
    margin: 0 auto;
  }
  .kto {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 5px;
    max-width: 100%;
    color: #5f523f;
  }
  .kto > span:last-child {
    min-width: 0;
  }
  .prazdne {
    display: grid;
    justify-items: center;
    gap: var(--m-3);
    padding: var(--m-4);
    text-align: center;
  }
  .prazdne img {
    width: 140px;
  }
  .ozdoba {
    display: grid;
    justify-items: center;
    align-content: start;
    gap: 6px;
    text-align: center;
    overflow-wrap: anywhere;
  }
  .ozdoba img {
    width: min(104px, 100%);
  }
  .ozdoba .tl {
    width: 100%;
    padding-inline: 6px;
    font-size: min(var(--p-2), 6vw);
  }
  .vysvetli {
    margin-top: var(--m-4);
  }
  .slovami,
  .ako {
    display: grid;
    gap: var(--m-3);
  }
  .slovami li,
  .ako li {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--m-2) var(--m-3);
    min-height: 48px;
  }
  .ako li {
    flex-wrap: nowrap;
  }
  .ako img {
    flex: none;
    width: 64px;
  }
  .co {
    display: grid;
    flex: 1 1 7rem;
    min-width: 0;
    line-height: 1.35;
  }
</style>
