<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Hotová pohľadnica: náhľad v plnej veľkosti, uloženie ako obrázok a poslanie cez zdieľanie zariadenia. -->
<script lang="ts">
  import { onMount } from 'svelte'
  import { denSuboru } from '../../../lib/cas'
  import { zaznamenajChybu } from '../../../lib/chyby'
  import { pocas } from '../../../lib/pokoj'
  import { oznamChybu } from '../../../lib/toasty.svelte'
  import Okno from '../../../prvky/Okno.svelte'
  import { platforma } from '../../../platforma'
  import IkonaHry from '../IkonaHry.svelte'
  import { konfety } from '../iskry'
  import { htxt } from '../texty.svelte'
  import { ulozObrazok } from '../tvorive/ulozenie'
  import { zahrajSilno } from '../zvuky.svelte'
  import { obrazKarty } from './kresli'
  import { nahladKarty } from './nahlady'
  import { type Karta, sirka, type VlastnaNalepka, vyska } from './logika'

  let { karta, vlastne, zavri }: { karta: Karta; vlastne: readonly VlastnaNalepka[]; zavri: () => void } = $props()

  const t = $derived(htxt().pohladnice)
  // Obrázok vznikne hneď, aby zdieľanie po ťuknutí nečakalo; prehliadač ho pustí len krátko po dotyku.
  let png = $state.raw<Blob>()
  let plocha = $state<HTMLElement>()
  onMount(() => {
    zahrajSilno('hviezda')
    konfety()
    void obrazKarty(karta, vlastne)
      .then((p) => {
        plocha?.replaceChildren(p)
        return new Promise<Blob | null>((s) => p.toBlob(s, 'image/png'))
      })
      .then((b) => {
        if (b) png = b
        else oznamChybu()
      })
      .catch((chyba: unknown) => (zaznamenajChybu(chyba), oznamChybu()))
  })
  const subor = $derived(png && new File([png], `pohladnica-${denSuboru(new Date())}.png`, { type: 'image/png' }))
  // Obal pre Windows a Android súbor okolím neposiela, tam ostáva uloženie.
  const daSaPoslat = $derived(platforma.platforma === 'web' && subor !== undefined && navigator.canShare?.({ files: [subor] }) === true)

  async function posli() {
    if (!subor) return
    try {
      await pocas('zdielanie', () => navigator.share({ files: [subor] }))
    } catch (chyba) {
      // Zavreté okno zdieľania nie je chyba.
      if ((chyba as Error)?.name !== 'AbortError') (zaznamenajChybu(chyba), oznamChybu())
    }
  }
</script>

<Okno nadpis={t.hotova} {zavri}>
  <div class="hotovo">
    <div class="obraz" bind:this={plocha} style:--p={sirka(karta) / vyska(karta)} aria-hidden="true"><canvas {@attach nahladKarty(karta, vlastne)}></canvas></div>
    <div class="dole">
      {#if daSaPoslat}<button type="button" class="tl hlavne siroke" onclick={posli}><IkonaHry meno="poslat" velkost={21} />{t.poslat}</button>{/if}
      <button type="button" class="tl siroke" class:hlavne={!daSaPoslat} disabled={!png} onclick={() => void ulozObrazok('pohladnica', () => document.createElement('canvas'), png)}><IkonaHry meno="stiahnut" velkost={21} />{t.ulozitObrazok}</button>
    </div>
    {#if daSaPoslat}<p class="male tlmene">{t.poslatVeta}</p>{/if}
  </div>
</Okno>

<style>
  .hotovo {
    display: grid;
    gap: 14px;
    justify-items: center;
    padding-top: 4px;
  }
  .obraz {
    width: min(100%, 52dvh * var(--p));
    aspect-ratio: var(--p);
    border-radius: 6px;
    background: var(--papier-2);
    box-shadow:
      0 1px 2px oklch(20% 0.03 300 / 0.24),
      0 12px 28px -8px oklch(20% 0.03 300 / 0.45);
  }
  /* Najprv malý náhľad, potom ho vymení hotový obrázok. */
  .obraz :global(canvas) {
    display: block;
    width: 100%;
    height: 100%;
    border-radius: 6px;
  }
  .dole {
    display: grid;
    gap: 8px;
    width: 100%;
  }
  .tl {
    display: flex;
    gap: 8px;
    align-items: center;
    justify-content: center;
  }
  p {
    text-align: center;
  }
</style>
