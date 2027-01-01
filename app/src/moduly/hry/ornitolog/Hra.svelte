<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Ornitológ: päť prostredí na pozorovanie ďalekohľadom, denník, hlasy, vták na mieru, kvíz a rady. -->
<script lang="ts">
  import { zavibruj } from '../pohyb'
  import Kviz from '../objavy/Kviz.svelte'
  import { Obsah } from '../objavy/obsah.svelte'
  import Obrazovka from '../objavy/Obrazovka.svelte'
  import { zbierka } from '../objavy/zbierka.svelte'
  import { obrazokHry, pripravObrazky } from '../obrazky'
  import { htxt } from '../texty.svelte'
  import { pripravZvuky, zahraj } from '../zvuky.svelte'
  import Dennik from './Dennik.svelte'
  import Hlasy from './Hlasy.svelte'
  import Krajinka from './Krajinka.svelte'
  import NaMieru from './NaMieru.svelte'
  import Pomoc from './Pomoc.svelte'
  import Pozorovanie from './Pozorovanie.svelte'
  import { zahodListy } from './vtak'
  import { type IdVtaka, ktoJeTu, OBDOBIA, obdobieDna, type ObsahOrnitologa, PROSTREDIA, type Prostredie, ULOHY, VTAKY, vtakId } from './vtaky'

  type Kde = { readonly druh: 'mapa' | 'hlasy' | 'mieru' | 'kviz' | 'pomoc' } | { readonly druh: 'dennik'; readonly id?: IdVtaka | undefined; /** Odkiaľ sa prišlo; tam sa aj vráti. */ readonly z?: Prostredie } | { readonly druh: 'pozorovanie'; readonly p: Prostredie }
  void pripravObrazky(['les', 'vtak-sykorka', 'titul-spev', 'vtak-kacica', 'titul-kviz', 'titul-krmidlo'].map((m) => obrazokHry(m)!))
  const obsah = new Obsah<ObsahOrnitologa>('ornitolog')
  const t = $derived(htxt().ornitolog)
  let pripravene = $state(obsah.priprav())
  let kde = $state.raw<Kde>({ druh: 'mapa' })
  let obdobie = $state(obdobieDna(new Date()))

  function chod(k: Kde) {
    pripravZvuky()
    zahraj('vyber')
    kde = k
  }
  const spat = () => (kde = kde.druh === 'dennik' && kde.z ? { druh: 'pozorovanie', p: kde.z } : { druh: 'mapa' })
  $effect(() => zahodListy)
  // Každá časť sa začína hore, aj keď bol človek na rozcestníku posunutý nižšie.
  $effect(() => {
    void kde
    document.querySelector('.objavy > .obsah')?.scrollTo(0, 0)
  })
  const ma = (id: string) => zbierka.ma('ornitolog', id)
  const najdene = $derived(VTAKY.filter((v) => ma(v.id)).length)
  const splnene = $derived(ULOHY.filter((u) => ma(`mieru-${u.id}`)).length)
  /** Hľadaný vták tu v zvolenom období nemusí byť; vtedy sa prepne obdobie. */
  function hladat(p: Prostredie, id: IdVtaka) {
    const kedy = vtakId(id)!.kedy
    if (!kedy.includes(obdobie)) {
      obdobie = kedy[0]!
      zavibruj(12)
    }
    chod({ druh: 'pozorovanie', p })
  }
  const nazov = $derived(kde.druh === 'mapa' ? undefined : kde.druh === 'pozorovanie' ? t.prostredia[kde.p] : kde.druh === 'kviz' ? htxt().objavy.kviz : t[kde.druh])
</script>

{#await pripravene}
  <Obrazovka id="ornitolog"><span></span></Obrazovka>
{:then}
  {@const o = obsah.teraz}
  <Obrazovka
    id="ornitolog"
    {nazov}
    podnadpis={kde.druh === 'mapa' || kde.druh === 'dennik' ? htxt().objavy.objavene(najdene, VTAKY.length) : kde.druh === 'pozorovanie' ? t.obdobia[obdobie] : undefined}
    spat={kde.druh === 'mapa' ? undefined : () => (zahraj('vyber'), spat())}
    pevna={kde.druh === 'pozorovanie'}
  >
    {#if kde.druh === 'mapa'}
      <div class="obdobia" role="group" aria-label={t.obdobie}>
        {#each OBDOBIA as x (x)}<button type="button" aria-pressed={obdobie === x} onclick={() => ((obdobie = x), zahraj('vyber'))}>{t.obdobia[x]}</button>{/each}
      </div>
      <div class="kraje">
        {#each PROSTREDIA as p (p)}
          {@const tu = ktoJeTu(p, obdobie)}
          <button type="button" class="kraj" onclick={() => chod({ druh: 'pozorovanie', p })}>
            <span class="obraz"><Krajinka kde={p} {obdobie} /></span>
            <span class="stitok"><b>{t.prostredia[p]}</b><i>{t.najdenych(tu.filter((v) => ma(v.id)).length, tu.length)}</i></span>
          </button>
        {/each}
      </div>
      <!-- Maľované obrázky na maľovanej lúke; všetkých päť, aby rad pôsobil ako celok. -->
      <div class="casti" style:--les="url({obrazokHry('les')})">
        {#each [['dennik', 'vtak-sykorka', t.dennik, t.najdenych(najdene, VTAKY.length)], ['hlasy', 'titul-spev', t.hlasy, ''], ['mieru', 'vtak-kacica', t.mieru, t.najdenych(splnene, ULOHY.length)], ['kviz', 'titul-kviz', htxt().objavy.kviz, ''], ['pomoc', 'titul-krmidlo', t.pomoc, '']] as const as [druh, obraz, meno, kolko], i (druh)}
          <button type="button" class="cast" onclick={() => chod({ druh })}><span class="vtak" style:--i={i}><img src={obrazokHry(obraz)} alt="" draggable="false" /></span><span class="meno"><b>{meno}</b>{#if kolko}<i>{kolko}</i>{/if}</span></button>
        {/each}
      </div>
    {:else if kde.druh === 'pozorovanie'}
      {#key kde.p}<Pozorovanie obsah={o} kde={kde.p} {obdobie} dennik={(id) => kde.druh === 'pozorovanie' && chod({ druh: 'dennik', id, z: kde.p })} />{/key}
    {:else if kde.druh === 'dennik'}
      <Dennik obsah={o} otvoreny={kde.id} {hladat} />
    {:else if kde.druh === 'hlasy'}
      <Hlasy obsah={o} hotovo={() => chod({ druh: 'mapa' })} />
    {:else if kde.druh === 'mieru'}
      <NaMieru obsah={o} hotovo={() => chod({ druh: 'mapa' })} />
    {:else if kde.druh === 'pomoc'}
      <Pomoc obsah={o} />
    {:else}
      <div class="kviz-obal"><Kviz otazky={o.kviz} pocet={12} hotovo={() => chod({ druh: 'mapa' })} /></div>
    {/if}
  </Obrazovka>
{:catch}
  <Obrazovka id="ornitolog">
    <p class="harok chyba" role="alert">{htxt().objavy.nestiahlo}</p>
    <button type="button" class="tl hlavne" onclick={() => (pripravene = obsah.priprav())}>{htxt().objavy.esteRaz}</button>
  </Obrazovka>
{/await}

<style>
  .chyba {
    margin: 0;
    padding: var(--m-4);
  }
  .kviz-obal {
    display: grid;
    min-height: 100%;
  }
  /* Dvanásť bodiek postupu sa zmestí aj na 320 bodov. */
  .kviz-obal :global(.kolko i) {
    width: clamp(12px, 4.6vw, 26px);
  }
  .obdobia {
    display: flex;
    gap: 4px;
    padding: 4px;
    border-radius: 18px;
    background: var(--papier);
    box-shadow: var(--hrana), var(--tien-1);
  }
  .obdobia button {
    flex: 1 1 0;
    min-width: 0;
    min-height: 44px;
    padding: 0 4px;
    border: 0;
    border-radius: 14px;
    background: none;
    color: var(--text);
    font-size: min(1rem, 4.1vw);
    font-weight: 600;
    cursor: pointer;
  }
  .obdobia [aria-pressed='true'] {
    background: var(--pero);
    color: var(--na-pere);
  }
  /* Dva stĺpce, pri veľkom písme jeden. */
  .kraje {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, max(8rem, 40%)), 1fr));
    gap: 10px;
  }
  .kraj {
    display: grid;
    padding: 0;
    overflow: hidden;
    border: 0;
    border-radius: 22px;
    background: var(--papier);
    box-shadow: var(--hrana), var(--tien-2);
    color: var(--text);
    cursor: pointer;
  }
  .kraj:first-child {
    grid-column: 1 / -1;
  }
  .obraz {
    display: block;
    height: 124px;
    overflow: hidden;
  }
  .kraj:first-child .obraz {
    height: 176px;
  }
  .stitok,
  .meno {
    display: flex;
    flex-wrap: wrap;
    gap: 0 10px;
    align-items: center;
    justify-content: space-between;
    min-height: 44px;
    padding: 6px 14px;
    line-height: 1.2;
    text-align: left;
  }
  .stitok {
    position: relative;
    z-index: 1;
    background: var(--papier);
  }
  i {
    color: var(--text-2);
    font-size: 0.875rem;
    font-style: normal;
    white-space: nowrap;
  }
  .casti {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, max(150px, 9.3rem)), 1fr));
    gap: 10px;
  }
  .cast {
    display: grid;
    grid-template-columns: 74px 1fr;
    align-items: stretch;
    min-height: 74px;
    padding: 0;
    overflow: hidden;
    border: 0;
    border-radius: 20px;
    background: var(--papier);
    box-shadow: var(--hrana), var(--tien-1);
    color: var(--text);
    cursor: pointer;
  }
  .cast:first-child {
    grid-column: 1 / -1;
  }
  .vtak {
    display: grid;
    place-items: end center;
    padding-bottom: 5px;
    background: var(--les) calc(var(--i) * 25%) 40% / auto 170% #cfe3b4;
    filter: var(--cf);
  }
  :global([data-rezim='noc']) .vtak {
    background-color: #6f8a78;
    background-blend-mode: multiply;
  }
  .vtak img {
    width: 62px;
    height: 62px;
    object-fit: contain;
    object-position: 50% 100%;
    filter: drop-shadow(0 3px 2px rgb(30 45 10 / 0.4));
  }
  .cast .meno {
    padding: 8px 10px;
    font-size: min(1rem, 7vw);
    overflow-wrap: anywhere;
    hyphens: auto;
  }
  @media (min-width: 720px) {
    .kraje {
      grid-template-columns: repeat(6, 1fr);
    }
    .kraj,
    .kraj:first-child {
      grid-column: span 2;
    }
    .kraj:nth-child(-n + 2) {
      grid-column: span 3;
    }
    .obraz {
      height: 170px;
    }
    .kraj:nth-child(-n + 2) .obraz {
      height: 220px;
    }
    .casti {
      grid-template-columns: repeat(5, 1fr);
    }
    .cast,
    .cast:first-child {
      grid-template-rows: auto 1fr;
      grid-template-columns: 1fr;
      grid-column: auto;
    }
    .vtak {
      height: 110px;
    }
    .vtak img {
      width: 92px;
      height: 92px;
    }
  }
</style>
