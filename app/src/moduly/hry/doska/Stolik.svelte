<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Rozloženie doskovej hry: súper hore, doska čo najväčšia, hráč dole a nástroje. Všetko má šírku dosky a leží na
     drevenom stole (hra-stol.webp), spoločnom pre všetky doskové hry. -->
<script lang="ts">
  import type { Snippet } from 'svelte'
  import { obrazokHry, pripravObrazky } from '../obrazky'

  let { hore, doska, dole, nastroje, pomer = 1, najviac = 760 }: { hore: Snippet; doska: Snippet; dole: Snippet; nastroje: Snippet; /** Šírka dosky k výške. */ pomer?: number; najviac?: number } = $props()
  const stol = obrazokHry('stol')
  if (stol) void pripravObrazky([stol])
</script>

<div class="stolik" style:--pomer={pomer} style:--najviac="{najviac}px" style:--stol={stol ? `url("${stol}")` : undefined}>
  <div class="stlpec">
    <div class="hore">{@render hore()}</div>
    <div class="doska">{@render doska()}</div>
    <div class="dole">{@render dole()}</div>
    <div class="nastroje">{@render nastroje()}</div>
  </div>
</div>

<style>
  /* Stôl ide o kúsok do okraja obrazovky, aby doske neubral miesto. */
  .stolik {
    position: relative;
    isolation: isolate;
    display: grid;
    flex: 1;
    min-height: 0;
    place-items: center;
    margin-inline: -4px;
    padding: 8px 4px;
    container-type: size;
  }
  /* Obrázok sú štyri celé dosky od škáry po škáru, preto sa dá zvisle opakovať. */
  .stolik::before {
    position: absolute;
    inset: 0;
    z-index: -1;
    border-radius: 20px;
    background: linear-gradient(oklch(100% 0 0 / 0.1), oklch(30% 0.06 50 / 0.12)), var(--stol, none) 50% 0 / max(100%, 600px) auto, oklch(80% calc(0.1 * var(--cs)) 72);
    box-shadow: inset 0 0 0 1px oklch(35% 0.07 50 / 0.3), inset 0 1.5px 0 oklch(100% 0 0 / 0.4), var(--tien-2);
    filter: saturate(calc(0.8 * var(--cs))) brightness(0.95);
    content: '';
  }
  :global([data-rezim='noc']) .stolik::before {
    filter: saturate(calc(0.75 * var(--cs))) brightness(0.42);
  }
  /* 162 bodov zaberú oba pásy hráčov, nástroje a medzery. */
  .stlpec {
    display: grid;
    gap: 8px;
    width: min(100cqw, max(240px, (100cqh - 168px) * var(--pomer)), var(--najviac));
  }
  .stlpec > div {
    min-width: 0;
  }
  .nastroje {
    display: flex;
    justify-content: center;
    gap: 8px;
  }
  /* Telefón naležato: doska na celú výšku, všetko ostatné vedľa nej. */
  @media (min-width: 900px) {
    .stolik {
      margin-inline: 0;
      padding: 12px;
    }
  }
  @media (max-height: 480px) {
    .stolik {
      padding-block: 4px;
    }
  }
  @container (max-height: 460px) and (min-width: 480px) {
    .stlpec {
      grid-template: 'doska hore' auto 'doska dole' auto 'doska nastroje' 1fr / min(100cqh * var(--pomer), 62cqw) minmax(150px, 280px);
      align-items: start;
      column-gap: 12px;
      width: auto;
    }
    .hore {
      grid-area: hore;
    }
    .doska {
      grid-area: doska;
    }
    .dole {
      grid-area: dole;
    }
    .nastroje {
      grid-area: nastroje;
      flex-wrap: wrap;
      align-self: end;
    }
  }
</style>
