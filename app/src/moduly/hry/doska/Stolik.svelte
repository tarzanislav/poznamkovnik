<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Rozloženie doskovej hry: súper hore, doska čo najväčšia, hráč dole a nástroje. Všetko má šírku dosky. -->
<script lang="ts">
  import type { Snippet } from 'svelte'

  let { hore, doska, dole, nastroje, pomer = 1, najviac = 760 }: { hore: Snippet; doska: Snippet; dole: Snippet; nastroje: Snippet; /** Šírka dosky k výške. */ pomer?: number; najviac?: number } = $props()
</script>

<div class="stolik" style:--pomer={pomer} style:--najviac="{najviac}px">
  <div class="stlpec">
    {@render hore()}
    {@render doska()}
    {@render dole()}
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
  .nastroje {
    display: flex;
    justify-content: center;
    gap: 8px;
  }
</style>
