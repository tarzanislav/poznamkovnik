<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Rozloženie doskovej hry: súper hore, doska čo najväčšia, hráč dole a nástroje. Všetko má šírku dosky. -->
<script lang="ts">
  import type { Snippet } from 'svelte'

  let { hore, doska, dole, nastroje, pomer = 1, najviac = 760 }: { hore: Snippet; doska: Snippet; dole: Snippet; nastroje: Snippet; /** Šírka dosky k výške. */ pomer?: number; najviac?: number } = $props()
</script>

<div class="stolik" style:--pomer={pomer} style:--najviac="{najviac}px">
  <div class="stlpec">
    <div class="hore">{@render hore()}</div>
    <div class="doska">{@render doska()}</div>
    <div class="dole">{@render dole()}</div>
    <div class="nastroje">{@render nastroje()}</div>
  </div>
</div>

<style>
  .stolik {
    display: grid;
    flex: 1;
    min-height: 0;
    place-items: center;
    container-type: size;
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
