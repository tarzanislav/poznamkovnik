<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Kresba vo voľnom mieste pod textom. Nikdy nie je pod písmom: keď textu pribudne, zmenší sa a napokon zmizne. -->
<script lang="ts" module>
  import nakupene from '../obrazky/kresba-prazdne-vsetko-kupene.webp?url'
  import { kresbaPodla, type MenoKresby } from './kresby'
  import { SUBORY_KRESIEB } from './subory-kresieb'
</script>

<script lang="ts">
  import { stav } from './stav.svelte'

  let { klik, poskoky = 0 }: { klik?: () => void; /** Pri zvýšení kresba poskočí od radosti. */ poskoky?: number } = $props()
  const kupene = $derived(!!stav.veci?.length && stav.veci.every((v) => v.odskrtnute))
  const meno = $derived(stav.kresba ?? kresbaPodla(stav.hlavicka?.druh, stav.farba))
  /** Keď je všetko kúpené, košík vystrieda plná taška. */
  const subor = $derived(meno && (meno === 'kosik' && kupene ? nakupene : SUBORY_KRESIEB[meno as MenoKresby]))
</script>

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div class="miesto" onpointerdown={(e) => klik && (e.preventDefault(), klik())}>
  {#key `${subor} ${poskoky}`}{#if subor}<img src={subor} alt="" draggable="false" class:poskoci={poskoky > 0} />{/if}{/key}
</div>

<style>
  .miesto {
    container: miesto / size;
    display: flex;
    flex: 1 1 0;
    align-items: flex-end;
    justify-content: flex-end;
    min-height: 0;
    overflow: hidden;
  }
  img {
    display: block;
    width: auto;
    max-width: 78cqw;
    height: min(100cqh - 6px, 168px);
    margin: 0 10px 6px 0;
    object-fit: contain;
    object-position: right bottom;
    pointer-events: none;
    animation: prichod calc(var(--pohyb) * 2) cubic-bezier(0.2, 0.9, 0.3, 1.2);
  }
  :global([data-rezim='noc']) img {
    filter: brightness(0.92);
  }
  .poskoci {
    animation: poskok calc(var(--pohyb) * 2) cubic-bezier(0.3, 0.7, 0.4, 1);
  }
  /* Malá kresba je len škvrna; miesto radšej ostane prázdne. */
  @container miesto (height < 46px) {
    img {
      display: none;
    }
  }
  @keyframes prichod {
    from {
      opacity: 0;
      transform: translateY(10px) scale(0.94);
    }
  }
  @keyframes poskok {
    30% {
      transform: translateY(-9px) rotate(-2deg);
    }
    60% {
      transform: translateY(0) scale(1.03, 0.96);
    }
  }
</style>
