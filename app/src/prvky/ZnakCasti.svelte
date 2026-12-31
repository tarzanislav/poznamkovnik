<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Farebný znak časti aplikácie v mäkkej dlaždici: v menu, pri nadpise obrazovky a pri bloku na Prehľade. Je to ozdoba,
     vedľa vždy stojí slovo. Kresba menu-<id>.webp (96 × 96, priehľadné pozadie) má prednosť pred vektorovou menu-<id>.svg;
     stačí ju vložiť do priečinka obrazky. -->
<script lang="ts" module>
  const SUBORY = import.meta.glob<string>('../obrazky/{menu,blok}-*.{webp,svg}', { eager: true, query: '?url', import: 'default' })
</script>

<script lang="ts">
  let { cast, velkost = 34, obraz = `menu-${cast}` }: { /** Id modulu, alebo „viac“; určuje farbu. */ cast: string; velkost?: number; /** Iný obrázok v tej istej farbe, napríklad `blok-agenda`. */ obraz?: string } = $props()
  const subor = $derived(SUBORY[`../obrazky/${obraz}.webp`] ?? SUBORY[`../obrazky/${obraz}.svg`])
</script>

<span class="znak-casti c-{cast}" style:--k="{velkost}px" aria-hidden="true"><img src={subor} alt="" draggable="false" /></span>

<style>
  .znak-casti {
    display: grid;
    flex: none;
    place-items: center;
    width: var(--k);
    height: var(--k);
    border-radius: 31%;
    background: linear-gradient(160deg, oklch(var(--cl1) calc(var(--cc1) * var(--cs) * var(--cn, 1)) var(--hc)), oklch(var(--cl2) calc(var(--cc2) * var(--cs) * var(--cn, 1)) var(--hc)));
    box-shadow: var(--hrana), var(--tien-2);
  }
  img {
    width: 74%;
    height: 74%;
    object-fit: contain;
    filter: var(--cf);
  }
  @media print {
    .znak-casti {
      box-shadow: none;
    }
  }
</style>
