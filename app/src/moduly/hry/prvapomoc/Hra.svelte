<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Prvá pomoc: volanie, postupy po krokoch, ktoré sa vetvia podľa odpovede, a kvíz. Texty sú len z overených odporúčaní (docs/rozhodnutia/0031). -->
<script lang="ts">
  import { untrack } from 'svelte'
  import { cesta as adresa } from '../../../lib/cesta.svelte'
  import { ulozNaNeskor } from '../../../lib/pismo'
  import { txt, vzhlad } from '../../../lib/vzhlad.svelte'
  import IkonaHry from '../IkonaHry.svelte'
  import type { Otazka } from '../objavy/kviz'
  import Kviz from '../objavy/Kviz.svelte'
  import { nacitajZdroje, Obsah, type Zdroj } from '../objavy/obsah.svelte'
  import Obrazovka from '../objavy/Obrazovka.svelte'
  import { zbierka } from '../objavy/zbierka.svelte'
  import Krokovanie from '../kroky/Krokovanie.svelte'
  import Malba from '../kroky/Malba.svelte'
  import Minutka from '../kroky/Minutka.svelte'
  import { htxt } from '../texty.svelte'
  import { pripravZvuky, zahraj } from '../zvuky.svelte'
  import { akNereaguje, cislaVolania, DALEJ, MINUTY, ODBOCKY, OZIVUJE, rezimPre, type Situacia, SKRYTE, VOLBY } from './logika'
  import Metronom from './Metronom.svelte'
  import { malba, vsetkyMalby, ZNAKY } from './obrazky'
  import { Rytmus } from './rytmus.svelte'
  import Volanie from './Volanie.svelte'

  interface Texty {
    readonly povedzNadpis: string
    readonly kedyNadpis: string
    readonly upozornenie: string
    /** Kde platí ktoré číslo. */
    readonly zahranicie: string
    /** Podľa čoho sú postupy napísané. */
    readonly podla: string
    readonly povedz: readonly { readonly id: string; readonly nazov: string; readonly text: string }[]
    readonly kedy: readonly string[]
    readonly situacie: readonly Situacia[]
    readonly kviz: readonly Otazka[]
  }
  const obsah = new Obsah<Texty>('prvapomoc')
  // Len sa uložia; dekódovať všetky naraz by malému telefónu vzalo pamäť.
  for (const a of vsetkyMalby()) if (a.startsWith('/')) ulozNaNeskor(a)
  let slub = $state(obsah.priprav())
  let zdroje = $state.raw<readonly Zdroj[]>([])
  void nacitajZdroje('prvapomoc').then((z) => (zdroje = z.filter((x) => x.hlavny)), () => {})
  const ODTIENE: Readonly<Record<string, number>> = {
    nereaguje: 20, vek: 20, vekvoda: 20, kpr: 20, kprdieta: 20, kprdojca: 20, aed: 20, stabilizovana: 235, uraz: 235, dusenie: 62, kasle: 62, dojca: 95, krvacanie: 8, tlacdalej: 8, hrudrana: 8,
    topenie: 205, popalenina: 45, mrtvica: 300, infarkt: 350, odpadnutie: 150, teplo: 75, upal: 75, nos: 330,
  }

  const t = $derived(htxt().prvapomoc)
  const cislo = $derived(cislaVolania(vzhlad.teraz.jazyk).at(-1)!)
  /** Z kartičky na nástenke sa otvorí rovno jedna situácia (#/hry/prvapomoc/krvacanie). */
  let kde = $state(untrack(() => [adresa.teraz.casti[1]].find((id) => id !== undefined && id in ZNAKY && !SKRYTE.includes(id))))
  /** Krok v rámci toho, čo človek vidí; postup sa môže začať aj uprostred (`od`), predtým bolo niečo pre iný prípad. */
  let krok = $state(0)
  let od = $state(0)
  /** Cesta, ktorou sa sem prišlo cez odpovede; späť sa ide po nej. */
  let cesta = $state.raw<readonly { readonly kde: string; readonly krok: number; readonly od: number }[]>([])
  const rytmus = new Rytmus()
  $effect(() => () => rytmus.zastav())

  function domov() {
    kde = undefined
    cesta = []
    rytmus.zastav()
  }
  const hotovo = () => (zbierka.objav('prvapomoc', cesta[0]?.kde ?? kde!), domov())
  function otvor(id: string) {
    pripravZvuky()
    zahraj('vyber')
    cesta = []
    ;[kde, krok, od] = [id, 0, 0]
  }
  /** Na miesto podľa zápisu v logika.ts. */
  function prejdi(ciel: string) {
    pripravZvuky()
    if (ciel === 'domov') return hotovo()
    zahraj('vyber')
    const [kam, k] = ciel.split(':') as [string, string?]
    const id = kam === '<' ? cesta.at(-1)!.kde : kam
    const z = k ? obsah.teraz.situacie.find((x) => x.id === id)!.kroky.findIndex((x) => x.id === k) : 0
    cesta = [...cesta, { kde: kde!, krok, od }]
    if (id.startsWith('kpr')) rytmus.prepni(rezimPre(id))
    ;[kde, krok, od] = [id, 0, z]
  }
  function spat() {
    const p = cesta.at(-1)
    if (!p) return domov()
    cesta = cesta.slice(0, -1)
    ;[kde, krok, od] = [p.kde, p.krok, p.od]
  }
  // Rytmus sa pustí sám, keď človek príde na jeho krok; ďalej beží, kým ho nezastaví.
  $effect(() => {
    // Kto prišiel z kartičky, má situáciu vybranú skôr, než sa stiahne jej text.
    const naRytme = kde !== undefined && (obsah.teraz as Texty | undefined)?.situacie.find((x) => x.id === kde)?.kroky[od + krok]?.id === 'rytmus'
    const dalej = kde === 'aed'
    untrack(() => {
      if (naRytme && !rytmus.bezi) rytmus.spusti()
      else if (!naRytme && !dalej && rytmus.bezi) rytmus.zastav()
    })
  })
</script>

{#snippet metronom()}<Metronom {rytmus} />{/snippet}
{#snippet obrazokKroku()}{@const id = `${kde}-${obsah.teraz.situacie.find((x) => x.id === kde)?.kroky[od + krok]?.id}`}{#key id}<Malba {...malba(id, cislo)} />{/key}{/snippet}

{#await slub}
  <Obrazovka id="prvapomoc"><Volanie velke /></Obrazovka>
{:then}
  {@const o = obsah.teraz}
  {@const s = o.situacie.find((x) => x.id === kde)}
  {#if s}
    {@const k = s.kroky[od + krok]!}
    {@const id = `${s.id}-${k.id}`}
    {@const inam = DALEJ[id]}
    <Obrazovka id="prvapomoc" nazov={s.kratko} {spat} pevna>
      {#key `${s.id} ${od} ${cesta.length}`}
        <Krokovanie spolu={s.kroky.length - od} bind:krok text={k.text} pozor={k.pozor} pozn={k.pozn} odtien={ODTIENE[s.id] ?? 210} scena={k.id === 'rytmus' ? metronom : obrazokKroku} koniec={hotovo} naspat={cesta.length ? spat : undefined} inam={inam ? () => prejdi(inam) : undefined} otazka={k.volby !== undefined}>
          {#snippet pod()}
            {#if k.odbocka}<button type="button" class="tl siroke" onclick={() => prejdi(ODBOCKY[id]!)}>{k.odbocka}<IkonaHry meno="vpravo" /></button>{/if}
            {#if MINUTY[id]}{#key id}<Minutka minut={MINUTY[id]} {id} />{/key}{/if}
            {#if rytmus.bezi && k.id !== 'rytmus'}<button type="button" class="tl siroke rytmus" aria-label={t.zastavit} onclick={() => rytmus.zastav()}><b class="cisla">{rytmus.teraz.cislo}</b>{rytmus.teraz.faza === 'vdych' ? t.vdych : t.stlac}<IkonaHry meno="zastavit" velkost={20} /></button>{/if}
          {/snippet}
          {#snippet odpovede()}{#if k.volby}<div class="volby">{#each k.volby as v, i (v)}<button type="button" class="tl siroke" onclick={() => prejdi(VOLBY[id]![i]!)}>{v}<IkonaHry meno="vpravo" /></button>{/each}</div>{/if}{/snippet}
          {#snippet lista()}
            <div class="lista"><Volanie nereaguje={OZIVUJE.includes(s.id) ? undefined : { text: s.id === 'stabilizovana' || s.id === 'uraz' ? t.ozivovat : t.nereaguje, klik: () => prejdi(akNereaguje(s.id)) }} />{#if !k.volby}<p class="male">{o.upozornenie}</p>{/if}</div>
          {/snippet}
        </Krokovanie>
      {/key}
    </Obrazovka>
  {:else if kde === 'kviz'}
    <Obrazovka id="prvapomoc" nazov={htxt().objavy.kviz} spat={domov}>
      <Kviz otazky={o.kviz} pocet={o.kviz.length} hotovo={() => (zbierka.objav('prvapomoc', 'kviz'), domov())} />
      <p class="harok poznamka male">{o.upozornenie}</p>
    </Obrazovka>
  {:else}
    <Obrazovka id="prvapomoc">
      <section class="harok volaj">
        <Volanie velke />
        <p class="male">{o.zahranicie}</p>
        <h2>{o.povedzNadpis}</h2>
        <ol>{#each o.povedz as p, i (p.id)}<li><span class="cislo" aria-hidden="true">{i + 1}</span><span><b>{p.nazov}</b> <span class="male">{p.text}</span></span></li>{/each}</ol>
        <details><summary>{o.kedyNadpis}</summary><ul>{#each o.kedy as x (x)}<li>{x}</li>{/each}</ul></details>
      </section>
      <p class="harok poznamka male">{o.upozornenie}</p>
      <h2 class="nadpis-casti">{t.situacie}</h2>
      <div class="situacie">
        {#each o.situacie.filter((x) => !SKRYTE.includes(x.id)) as x (x.id)}
          <button type="button" class="harok" onclick={() => otvor(x.id)}>
            <span class="obr" style:--o={ODTIENE[x.id]}><Malba {...malba(ZNAKY[x.id]!, cislo)} znacky={[]} /></span>
            <span class="popis"><b>{x.kratko}</b><span class="male">{x.nazov}</span></span>
            {#if zbierka.ma('prvapomoc', x.id)}<span class="ma" role="img" aria-label={t.prejdene}><IkonaHry meno="kontrola" velkost={18} /></span>{/if}
          </button>
        {/each}
      </div>
      <button type="button" class="harok kviz" onclick={() => otvor('kviz')}><span class="hviezda"><IkonaHry meno="pomoc" velkost={28} /></span><span class="popis"><b>{htxt().objavy.kviz}</b><span class="male">{t.kvizVeta}</span></span><IkonaHry meno="vpravo" /></button>
      <section class="harok zdroje">
        <h2>{htxt().objavy.zdroje}</h2>
        <p>{o.podla}</p>
        {#if zdroje.length}<ul>{#each zdroje as z (z.odkaz)}<li><a href={z.odkaz} target="_blank" rel="noopener noreferrer">{z.nazov}</a><span class="male">{z.citacia ?? z.kto}</span></li>{/each}</ul>{/if}
      </section>
    </Obrazovka>
  {/if}
{:catch}
  <Obrazovka id="prvapomoc">
    <Volanie velke />
    <p class="harok poznamka" role="alert">{htxt().objavy.nestiahlo}</p>
    <button class="tl hlavne" onclick={() => (slub = obsah.priprav())}>{txt().spolocne.obnovit}</button>
  </Obrazovka>
{/await}

<style>
  .volaj {
    display: grid;
    gap: 12px;
    padding: 14px;
    border-radius: 24px;
  }
  .volaj > p {
    margin: 0;
    line-height: 1.35;
  }
  .volby {
    display: grid;
    flex: none;
    gap: 6px;
  }
  .volby .tl {
    justify-content: space-between;
    min-height: 52px;
    font-size: var(--p-3);
    font-weight: 650;
    line-height: 1.2;
    text-align: left;
  }
  h2 {
    margin: 0;
    font-size: var(--p-4);
  }
  ol,
  ul {
    display: grid;
    gap: 8px;
    margin: 0;
    padding: 0;
    list-style: none;
  }
  ol li {
    display: flex;
    gap: 10px;
    align-items: start;
    line-height: 1.35;
  }
  .cislo {
    display: grid;
    flex: none;
    place-items: center;
    width: 30px;
    height: 30px;
    border-radius: 50%;
    background: #c9212f;
    color: #fff;
    font-weight: 750;
  }
  ol b {
    display: block;
    font-size: var(--p-3);
  }
  details ul {
    padding: 4px 4px 4px 1.3em;
    list-style: disc;
  }
  details li {
    display: list-item;
  }
  summary {
    min-height: 44px;
    padding: 11px 4px;
    color: var(--pero);
    font-weight: 620;
    cursor: pointer;
  }
  .poznamka {
    margin: 0;
    padding: 10px 14px;
    border-left: 5px solid #e9a91c;
    border-radius: 14px;
    line-height: 1.4;
  }
  .situacie {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(100%, 300px), 1fr));
    gap: 10px;
  }
  .situacie button,
  .kviz {
    position: relative;
    display: flex;
    gap: 12px;
    align-items: center;
    width: 100%;
    min-height: 96px;
    padding: 8px 12px 8px 8px;
    border: 0;
    border-radius: 20px;
    color: var(--text);
    font: inherit;
    text-align: left;
  }
  /* Pri veľkom písme ide text pod kresbu, aby mal celú šírku. */
  .situacie button {
    flex-wrap: wrap;
  }
  .situacie .popis {
    flex-basis: 8.5rem;
  }
  .situacie button:active,
  .kviz:active {
    transform: translateY(1px);
  }
  .obr {
    --s1: 95%;
    --s2: 84%;
    flex: none;
    width: 124px;
    aspect-ratio: 320 / 220;
    overflow: hidden;
    border-radius: 14px;
    background: linear-gradient(165deg, oklch(var(--s1) calc(0.04 * var(--cs)) var(--o)), oklch(var(--s2) calc(0.08 * var(--cs)) var(--o)));
  }
  :global([data-rezim='noc']) .obr {
    --s1: 80%;
    --s2: 66%;
  }
  .popis {
    display: grid;
    flex: 1;
    gap: 2px;
    min-width: 0;
    line-height: 1.25;
  }
  .popis b {
    font-size: min(var(--p-4), 8vw);
    overflow-wrap: break-word;
    hyphens: auto;
  }
  .ma {
    position: absolute;
    top: 6px;
    left: 6px;
    display: grid;
    place-items: center;
    width: 28px;
    height: 28px;
    border-radius: 50%;
    background: #2c8a56;
    color: #fff;
  }
  .zdroje {
    display: grid;
    gap: 10px;
    padding: 14px;
    border-radius: 20px;
    line-height: 1.4;
  }
  .zdroje p {
    margin: 0;
  }
  .zdroje li {
    display: grid;
    gap: 2px;
    padding-top: 8px;
    border-top: 1px solid var(--linka);
    overflow-wrap: anywhere;
  }
  .zdroje a {
    padding-block: 4px;
    color: var(--pero);
    font-weight: 620;
  }
  .hviezda {
    display: grid;
    flex: none;
    place-items: center;
    width: 56px;
    height: 56px;
    border-radius: 18px;
    background: #ffcf4a;
    color: #4a3200;
  }
  .kviz {
    min-height: 76px;
  }
  .lista {
    display: grid;
    flex: none;
    gap: 6px;
    padding: 8px;
    border-radius: 18px;
    background: var(--papier);
    box-shadow: var(--hrana), var(--tien-1);
  }
  .lista p {
    margin: 0;
    padding: 0 4px;
    font-size: 0.82rem;
    line-height: 1.3;
  }
  .rytmus b {
    min-width: 2ch;
    font-size: 1.3em;
  }
  @media (orientation: landscape) and (max-height: 560px) {
    .volby {
      grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
    }
    .volby .tl {
      min-height: 46px;
    }
    .lista {
      gap: 3px;
      padding: 6px;
    }
    .lista p {
      font-size: 0.74rem;
      line-height: 1.2;
    }
  }
  @media (max-width: 359px) {
    .obr {
      width: 96px;
    }
  }
</style>
