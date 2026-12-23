<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Počasie v zvolenej obci. Najprv posledná uložená predpoveď s časom, novšia sa dotiahne popri tom na to isté miesto. -->
<script lang="ts" module>
  import type { Cas } from '@poznamkovnik/jadro'

  /** Kedy sa sťahovanie naposledy nepodarilo; prežije odchod z Prehľadu. */
  let chyba: Cas = 0
</script>

<script lang="ts">
  import { jadro } from '../../lib/app.svelte'
  import { kedy } from '../../lib/cas'
  import { txt } from '../../lib/vzhlad.svelte'
  import { ptxt } from '../pripomienky/texty.svelte'
  import ObrazokPocasia from './ObrazokPocasia.svelte'
  import { druhPocasia, KLUC_PREDPOVEDE, platna, stiahni, trebaStiahnut } from './pocasie'
  import { htxt } from './texty.svelte'
  import type { sledujPocasie, Spolocne } from './zdroje.svelte'

  let { zdroj, spolocne, nazov }: { zdroj: ReturnType<typeof sledujPocasie>; spolocne: Spolocne; nazov: string } = $props()

  const t = $derived(htxt().pocasie)
  const p = $derived(zdroj.predpoved && platna(zdroj.predpoved, spolocne.dnes, spolocne.cas.teraz))
  const dnes = $derived(p?.dni[0])
  const stupne = (n: number) => `${Math.round(n)}°`.replace('-', '−')
  const denTyzdna = (datum: string) => ptxt().cas.dniSkratky[(new Date(`${datum}T12:00:00`).getDay() + 6) % 7]

  let stahuje = false
  $effect(() => {
    const { obec, predpoved } = zdroj
    const { teraz } = spolocne.cas
    if (!obec || stahuje || !navigator.onLine || document.visibilityState !== 'visible' || !trebaStiahnut(predpoved, chyba, teraz)) return
    stahuje = true
    stiahni(obec, Date.now())
      // Kým sa sťahovalo, mohol človek zvoliť inú obec alebo počasie vypnúť.
      .then((nova) => (zdroj.obec === obec ? jadro().nastavenia.nastavZariadenie(KLUC_PREDPOVEDE, nova) : undefined))
      .catch(() => (chyba = Date.now()))
      .finally(() => (stahuje = false))
  })
</script>

<section class="harok obloha" class:v-noci={p?.teraz?.noc} aria-label={nazov}>
  <h2>{nazov}: {zdroj.obec?.nazov}</h2>
  <div class="telo">
    {#if zdroj.predpoved && dnes}
      <div class="dnes">
        <ObrazokPocasia kod={p?.teraz?.kod ?? dnes.kod} noc={p?.teraz?.noc} velkost={84} />
        <p>
          <b>{#if p?.teraz}{stupne(p.teraz.teplota)} {t.teraz}, {t.druhy[druhPocasia(p.teraz.kod)]}{:else}{t.druhy[druhPocasia(dnes.kod)]}{/if}</b>
          <span>{t.rozsah(stupne(dnes.najviac), stupne(dnes.najmenej))}</span>
          <span>{t.zrazky(dnes.zrazky)}</span>
        </p>
      </div>
      <ul>
        {#each p!.dni.slice(1) as d (d.datum)}
          <li>
            <span>{denTyzdna(d.datum)}</span>
            <ObrazokPocasia kod={d.kod} velkost={46} />
            <span class="len-citacka">{t.druhy[druhPocasia(d.kod)]}</span>
            <span><b>{stupne(d.najviac)}</b> <span class="noc">{stupne(d.najmenej)}</span></span>
          </li>
        {/each}
      </ul>
      <p class="male">{t.stiahnute(kedy(zdroj.predpoved.stiahnute, spolocne.cas.teraz, txt()))} · <a href="https://open-meteo.com/" target="_blank" rel="noopener noreferrer">{t.zdroj}</a></p>
    {:else}
      <p>{t.caka}</p>
    {/if}
  </div>
</section>

<style>
  /* Obrázky sú perlové, na bielom papieri by zanikli. Panel je preto plná modrá obloha s bielym písmom, vo dne aj v noci. */
  @media not ((prefers-contrast: more) or (forced-colors: active)) {
    .obloha {
      --text: #fff;
      --text-2: #e6effa;
      --pero: #fff;
      --hore: #1f4c88;
      --dole: #2f629f;
      /* Hárok bez vlastnej plochy (vzhľad Grafit) nemá okraj; obloha ho potrebuje vždy. */
      --vnutro: var(--m-4);
      background: linear-gradient(175deg, var(--hore), var(--dole));
      color: var(--text);
    }
    :global([data-rezim='noc']) .obloha {
      --hore: #17386a;
      --dole: #244e84;
    }
    .obloha.v-noci {
      --hore: #0b1630;
      --dole: #1f3666;
    }
  }
  /* Miesto je pripravené aj skôr, než sa stiahne prvá predpoveď, aby panely pod ním neposkočili. */
  .telo {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--m-3);
    align-content: start;
    min-height: 11.5rem;
    padding: 4px var(--m-4) var(--m-4) var(--vnutro);
  }
  .dnes {
    display: flex;
    gap: var(--m-3);
    align-items: center;
  }
  .dnes p {
    display: grid;
    min-width: 0;
    line-height: 1.35;
  }
  .dnes b {
    font-size: 1.125rem;
  }
  .dnes span,
  .noc,
  .male {
    color: var(--text-2);
  }
  ul {
    display: flex;
    flex-wrap: wrap;
    gap: 8px var(--m-3);
    justify-content: space-between;
  }
  li {
    position: relative;
    display: grid;
    gap: 2px;
    justify-items: center;
    line-height: 1.3;
  }
</style>
