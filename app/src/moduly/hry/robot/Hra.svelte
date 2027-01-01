<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Robot: kocky, kód a hľadanie chýb. Tu je rozcestník, kvíz a okno o jazykoch; úlohu kreslí Uloha.svelte. -->
<script lang="ts">
  import { untrack } from 'svelte'
  import { otvorVrstvu } from '../../../lib/cesta.svelte'
  import Okno from '../../../prvky/Okno.svelte'
  import IkonaHry from '../IkonaHry.svelte'
  import { Obsah, nacitajZdroje, type Zdroj } from '../objavy/obsah.svelte'
  import Kviz from '../objavy/Kviz.svelte'
  import Obrazovka from '../objavy/Obrazovka.svelte'
  import { zbierka } from '../objavy/zbierka.svelte'
  import { htxt } from '../texty.svelte'
  import { nacitaj, ukladac } from '../tvorive/ulozenie'
  import { zahraj } from '../zvuky.svelte'
  import type { ObsahRobota } from './obsah'
  import { dalsia, JAZYKY_UKAZKY, jeKarta, type Karta, KAPITOLY, KARTY, overPostup, type Postup, UKAZKY, ZACIATOK } from './postup'
  import Scena from './Scena.svelte'
  import { zMapy } from './svet'
  import UlohaSvelte from './Uloha.svelte'
  import { type Cast, ULOHY } from './urovne'
  import Zvyraznene from './Zvyraznene.svelte'

  const obsah = new Obsah<ObsahRobota>('robot')
  let postup = $state.raw<Postup>(ZACIATOK)
  let kde = $state<'mapa' | 'kviz' | number>('mapa')
  let okno = $state<'jazyky' | Karta>()
  let zdroje = $state.raw<readonly Zdroj[]>([])
  const uklad = ukladac('robot')
  const t = $derived(htxt().robot)

  const nacitanie = () => Promise.all([obsah.priprav(), nacitaj('robot').then((x) => void (postup = overPostup(x)))])
  let slub = $state(nacitanie())
  $effect(() => () => uklad.hned())

  function zmenPostup(co: Partial<Postup>) {
    postup = { ...postup, ...co }
    uklad.zmena(() => postup)
  }
  const index = $derived(typeof kde === 'number' ? kde : -1)
  const uloha = $derived(ULOHY[index])
  const hotovych = $derived(Object.keys(postup.hviezdy).length)
  const odporucana = $derived(dalsia(postup))
  function otvor(id: string) {
    kde = ULOHY.findIndex((u) => u.id === id)
    zahraj('vyber')
  }
  function naMapu() {
    uklad.hned()
    kde = 'mapa'
  }
  // Tlačidlo späť v telefóne ide z úlohy alebo kvízu na prehľad, nie preč z aktivity.
  const hlbsie = $derived(kde !== 'mapa')
  $effect(() => (hlbsie ? untrack(() => otvorVrstvu(naMapu)) : undefined))
  /** Číslo úlohy v jej časti: kocky, písanie a chyby sa číslujú zvlášť. */
  const cislo = (i: number) => ULOHY.slice(0, i + 1).filter((u) => u.cast === ULOHY[i]!.cast).length
  const CASTI: readonly Cast[] = ['kocky', 'pisem', 'chyby']
  const kapitolyCasti = (c: Cast) => KAPITOLY.filter((k) => k.ulohy[0]!.cast === c)

  // Uvítací ostrov
  const ostrov = zMapy([' ..T .s ', '.v...k N', ' ..R T. '])
  const dej = { pred: ostrov, stav: ostrov }
</script>

{#await slub}
  <Obrazovka id="robot"><p class="cakaj" role="status">…</p></Obrazovka>
{:then}
  {@const o = obsah.teraz}
  <Obrazovka id="robot" pevna={uloha !== undefined} nazov={uloha ? `${cislo(index)}. ${o.ulohy[uloha.id]!.nazov}` : kde === 'kviz' ? htxt().objavy.kviz : undefined} podnadpis={uloha ? o.pojmy[uloha.pojem].nazov : undefined} spat={kde === 'mapa' ? undefined : naMapu}>
    {#if uloha}
      {#key uloha.id}
        <UlohaSvelte {uloha} obsah={o} {postup} {zmenPostup} novaKarta={(k) => zbierka.objav('robot', k)} dalej={index + 1 < ULOHY.length ? () => otvor(ULOHY[index + 1]!.id) : undefined} {naMapu} />
      {/key}
    {:else if kde === 'kviz'}
      <Kviz otazky={o.kviz} pocet={7} hotovo={naMapu} />
    {:else}
      <section class="harok uvod">
        <div class="obraz"><Scena {ostrov} {dej} trvanie={0} popis={t.uvitanie} /></div>
        <div class="vedla">
          <h2>{t.uvitanie}</h2>
          <p class="pas" role="img" aria-label={t.hotovych(hotovych, ULOHY.length)}><i style:width="{(hotovych / ULOHY.length) * 100}%"></i></p>
          <p class="cisla male">{t.hotovych(hotovych, ULOHY.length)}</p>
          {#if odporucana}<button type="button" class="tl hlavne siroke" onclick={() => otvor(odporucana.id)}><IkonaHry meno="hrat" velkost={22} />{hotovych === 0 ? t.zacat : hotovych < ULOHY.length ? t.pokracovat : t.lepsie}: {o.ulohy[odporucana.id]!.nazov}</button>
          {:else}<button type="button" class="tl hlavne siroke" onclick={() => (kde = 'kviz')}>{htxt().objavy.kviz}</button>{/if}
        </div>
      </section>

      {#each CASTI as c (c)}
        <section class="cast">
          <h2>{t.casti[c]}</h2>
          <div class="kapitoly" class:jedna={c !== 'kocky'}>
            {#each kapitolyCasti(c) as k (k.pojem)}
              {@const karta = jeKarta(k.pojem) ? k.pojem : undefined}
              <div class="harok kapitola {k.pojem}">
                <div class="hlava">
                  <div><h3>{o.pojmy[k.pojem].nazov}</h3><p>{o.pojmy[k.pojem].veta}</p></div>
                  {#if karta && zbierka.ma('robot', karta)}<button type="button" class="odznak" aria-label="{t.naucil}: {o.pojmy[karta].nazov}" onclick={() => ((okno = karta), zahraj('vyber'))}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.6 14.9 8.7l6.7.9-4.9 4.6 1.2 6.6L12 17.6l-5.9 3.2 1.2-6.6L2.4 9.6l6.7-.9Z" /></svg></button>{/if}
                </div>
                <ol>
                  {#each k.ulohy as x (x.id)}
                    {@const h = postup.hviezdy[x.id] ?? 0}
                    <li><button type="button" class:hotova={h > 0} class:dalsia={x === odporucana && h === 0} aria-label="{cislo(ULOHY.indexOf(x))}. {o.ulohy[x.id]!.nazov}{h ? `, ${t.hviezd(h)}` : ''}" title={o.ulohy[x.id]!.nazov} onclick={() => otvor(x.id)}>
                      <b class="cisla">{cislo(ULOHY.indexOf(x))}</b>
                      <span aria-hidden="true">{#each [1, 2, 3] as n (n)}<i class:ma={h >= n}></i>{/each}</span>
                    </button></li>
                  {/each}
                </ol>
              </div>
            {/each}
          </div>
        </section>
      {/each}

      <div class="dvojica">
        <button type="button" class="harok karticka" onclick={() => ((kde = 'kviz'), zahraj('vyber'))}><svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="21" fill="#7a5bd0" /><path d="M17.5 18.5a6.5 6.5 0 1 1 9.4 5.8c-2 1-2.9 2.1-2.9 4.2" fill="none" stroke="#fff" stroke-width="4.2" stroke-linecap="round" /><circle cx="24" cy="35" r="2.7" fill="#fff" /></svg><span><b>{htxt().objavy.kviz}</b><span>{t.kvizVeta}</span></span></button>
        <button type="button" class="harok karticka" onclick={() => ((okno = 'jazyky'), zahraj('vyber'), void nacitajZdroje('robot').then((z) => (zdroje = z)).catch(() => {}))}><svg viewBox="0 0 48 48" aria-hidden="true"><rect x="3" y="8" width="42" height="32" rx="7" fill="#1f8f8a" /><path d="m16 18-6 6 6 6M32 18l6 6-6 6M27 15l-6 18" fill="none" stroke="#fff" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round" /></svg><span><b>{t.jazyky}</b><span>{t.jazykyVeta}</span></span></button>
      </div>
    {/if}
  </Obrazovka>

  {#if okno === 'jazyky'}
    <Okno nadpis={t.jazyky} zavri={() => (okno = undefined)} siroke>
      <div class="jazyky">
        <p>{o.jazyky.uvod}</p>
        {#each o.jazyky.zoznam as j (j.id)}
          <section><h3>{JAZYKY_UKAZKY[j.id]!.meno}</h3><p>{j.naco}</p><pre><Zvyraznene text={JAZYKY_UKAZKY[j.id]!.kod} jazyk={j.id === 'python' ? 'py' : 'js'} /></pre></section>
        {/each}
        <p>{o.jazyky.zaver}</p>
        {#if zdroje.length > 0}
          <h3>{htxt().objavy.zdroje}</h3>
          <ul>{#each zdroje as z (z.odkaz)}<li><a href={z.odkaz} target="_blank" rel="noopener noreferrer">{z.nazov}</a> <span class="male tlmene">{z.kto}</span></li>{/each}</ul>
        {/if}
      </div>
    </Okno>
  {:else if okno}
    {@const k = KARTY.find((x) => x === okno)!}
    <Okno nadpis={o.pojmy[k].nazov} zavri={() => (okno = undefined)}>
      <div class="jazyky"><p>{o.karty[k]}</p><section><h3>Python</h3><pre><Zvyraznene text={UKAZKY[k].py} /></pre></section><section><h3>JavaScript</h3><pre><Zvyraznene text={UKAZKY[k].js} jazyk="js" /></pre></section></div>
    </Okno>
  {/if}
{:catch}
  <Obrazovka id="robot"><div class="harok nejde"><p role="alert">{htxt().objavy.nestiahlo}</p><button type="button" class="tl hlavne" onclick={() => (slub = nacitanie())}>{htxt().objavy.esteRaz}</button></div></Obrazovka>
{/await}

<style>
  .cakaj {
    margin: auto;
    font-size: 2rem;
  }
  .nejde {
    display: grid;
    gap: var(--m-4);
    margin: auto;
    padding: var(--m-5);
    border-radius: 22px;
  }
  .uvod {
    display: grid;
    overflow: hidden;
    border-radius: 26px;
  }
  .obraz {
    height: clamp(150px, 42vw, 300px);
  }
  .vedla {
    display: grid;
    gap: 8px;
    align-content: center;
    padding: 14px 16px 16px;
  }
  h2 {
    margin: 0;
    font-size: min(1.375rem, 5.6vw);
    line-height: 1.2;
    text-wrap: balance;
  }
  .vedla p {
    margin: 0;
  }
  .vedla .tl {
    display: flex;
  }
  .pas {
    height: 12px;
    overflow: hidden;
    border-radius: 99px;
    background: var(--papier-2);
    box-shadow: var(--vtlacene);
  }
  .pas i {
    display: block;
    height: 100%;
    border-radius: inherit;
    background: linear-gradient(oklch(78% calc(0.15 * var(--cs)) 60), oklch(65% calc(0.17 * var(--cs)) 48));
  }
  .cast {
    display: grid;
    gap: 10px;
  }
  /* Nadpis časti leží na pozadí vzhľadu, preto má vlastnú plochu. */
  .cast > h2 {
    justify-self: start;
    padding: 6px 14px;
    border-radius: 14px;
    background: var(--papier);
    box-shadow: var(--hrana), var(--tien-1);
    font-size: 1.125rem;
  }
  .kapitoly {
    display: grid;
    gap: 10px;
  }
  .kapitola {
    --b: 245;
    display: grid;
    gap: 10px;
    align-content: start;
    padding: 12px 12px 14px;
    border-top: 5px solid oklch(66% calc(0.14 * var(--cs)) var(--b));
    border-radius: 20px;
  }
  .cyklus { --b: 58; }
  .podmienka { --b: 302; }
  .funkcia { --b: 356; }
  .premenna { --b: 28; }
  .spolu { --b: 168; }
  .text.kapitola { --b: 215; }
  .ladenie { --b: 90; }
  .hlava {
    display: flex;
    gap: 8px;
    align-items: start;
    justify-content: space-between;
  }
  h3 {
    margin: 0;
    font-size: 1.0625rem;
    font-weight: 660;
    line-height: 1.25;
  }
  .hlava p {
    margin: 2px 0 0;
    color: var(--text-2);
    font-size: 0.9375rem;
    line-height: 1.35;
  }
  .odznak {
    display: grid;
    flex: none;
    place-items: center;
    width: 46px;
    height: 46px;
    padding: 0;
    border: 0;
    border-radius: 50%;
    background: linear-gradient(oklch(93% calc(0.1 * var(--cs)) 92), oklch(82% calc(0.15 * var(--cs)) 84));
    box-shadow: var(--hrana), var(--tien-2);
  }
  .odznak svg {
    width: 26px;
    fill: #fff8dd;
    stroke: #a8730a;
    stroke-width: 1.5;
    stroke-linejoin: round;
  }
  ol {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(52px, 1fr));
    gap: 8px;
    margin: 0;
    padding: 0;
    list-style: none;
  }
  li button {
    display: grid;
    gap: 3px;
    place-content: center;
    justify-items: center;
    width: 100%;
    height: 60px;
    padding: 0;
    border: 0;
    border-radius: 16px;
    background: var(--lesk), var(--papier-2);
    box-shadow: var(--hrana), var(--tien-2);
    color: var(--text);
  }
  li button:active {
    box-shadow: var(--vtlacene);
    transform: translateY(1px);
  }
  li b {
    font-size: 1.1875rem;
    font-weight: 720;
    line-height: 1;
  }
  li span {
    display: flex;
    gap: 3px;
  }
  li i {
    width: 9px;
    height: 9px;
    border-radius: 50%;
    background: color-mix(in oklab, currentColor 20%, transparent);
  }
  .hotova {
    background: linear-gradient(oklch(58% calc(0.13 * var(--cs)) var(--b)), oklch(46% calc(0.125 * var(--cs)) var(--b)));
    color: #fff;
  }
  .hotova .ma {
    background: #ffd451;
    box-shadow: 0 0 0 1px rgb(90 55 0 / 0.45);
  }
  .dalsia {
    outline: 3px solid oklch(72% calc(0.16 * var(--cs)) 62);
    outline-offset: 1px;
  }
  .dvojica {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
    gap: 10px;
  }
  .karticka {
    display: flex;
    gap: 14px;
    align-items: center;
    min-height: 76px;
    padding: 12px 16px;
    border: 0;
    border-radius: 20px;
    color: var(--text);
    font-size: 1rem;
    text-align: left;
  }
  .karticka svg {
    flex: none;
    width: 48px;
    height: 48px;
    filter: var(--cf);
  }
  .karticka > span {
    display: grid;
    gap: 2px;
  }
  .karticka span span {
    color: var(--text-2);
    font-size: 0.9375rem;
    line-height: 1.3;
  }
  .jazyky {
    display: grid;
    gap: var(--m-4);
  }
  .jazyky p {
    margin: 0;
    line-height: 1.45;
  }
  .jazyky section {
    display: grid;
    gap: 6px;
  }
  .jazyky ul {
    display: grid;
    gap: 8px;
  }
  pre {
    margin: 0;
    padding: 10px 14px;
    overflow-x: auto;
    border-radius: 12px;
    background: var(--papier-2);
    box-shadow: var(--vtlacene);
    font: 500 0.875rem / 1.5 ui-monospace, 'Cascadia Mono', Consolas, Menlo, 'Roboto Mono', monospace;
  }
  @media (min-width: 720px) {
    .uvod {
      grid-template-columns: 1.25fr 1fr;
    }
    .obraz {
      height: 250px;
    }
    .kapitoly:not(.jedna) {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }
</style>
