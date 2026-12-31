<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Farebný znak časti aplikácie v mäkkej dlaždici: v menu, pri nadpise obrazovky a pri bloku na Prehľade. Je to ozdoba,
     vedľa vždy stojí slovo. Kresba menu-<id>.webp (96 × 96, priehľadné pozadie) má prednosť pred vektorovou menu-<id>.svg;
     stačí ju vložiť do priečinka obrazky. -->
<script lang="ts" module>
  const SUBORY = import.meta.glob<string>('../obrazky/{menu,blok}-*.{webp,svg}', { eager: true, query: '?url', import: 'default' })
</script>

<script lang="ts">
  let { cast, velkost = 34, hlava = false, obraz = `menu-${cast}` }: { /** Id modulu, alebo „viac“; určuje farbu. */ cast: string; velkost?: number; /** Pri nadpise obrazovky; kde by nadpisu nenechal dosť miesta (malý telefón, veľké písmo), tam nie je. */ hlava?: boolean; /** Iný obrázok v tej istej farbe, napríklad `blok-agenda`. */ obraz?: string } = $props()
  const subor = $derived(SUBORY[`../obrazky/${obraz}.webp`] ?? SUBORY[`../obrazky/${obraz}.svg`])
</script>

<span class="znak-casti c-{cast}" class:hlava style:--k={hlava ? undefined : `${velkost}px`} aria-hidden="true"><img src={subor} alt="" draggable="false" /></span>

<style>
  .znak-casti {
    display: grid;
    flex: none;
    place-items: center;
    width: var(--k);
    aspect-ratio: 1;
    border-radius: 31%;
    background: linear-gradient(160deg, oklch(var(--cl1) calc(var(--cc1) * var(--cs) * var(--cn, 1)) var(--hc)), oklch(var(--cl2) calc(var(--cc2) * var(--cs) * var(--cn, 1)) var(--hc)));
    box-shadow: var(--hrana), var(--tien-2);
  }
  img {
    width: 74%;
    aspect-ratio: 1;
    object-fit: contain;
    filter: var(--cf);
  }
  /* Buď celý, alebo vôbec: násobok tisícom urobí z chýbajúceho miesta nulu. rem počíta aj so zväčšeným písmom. */
  .hlava {
    --k: 40px;
    --miesto: calc((100% - 21.5rem) * 1000);
    width: clamp(0px, var(--miesto), var(--k));
    margin-right: clamp(0px, var(--miesto), 12px);
  }
</style>
