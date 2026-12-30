<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Poradie oddelení podľa toho, ako človek prechádza obchodom. Ovláda sa tlačidlami, takže funguje aj s čítačkou. -->
<script lang="ts">
  import type { Obchod, Priestor, Zoznam } from '@poznamkovnik/jadro'
  import { skus } from '../../lib/app.svelte'
  import { txt } from '../../lib/vzhlad.svelte'
  import Ikona from '../../prvky/Ikona.svelte'
  import Kresba from '../../prvky/Kresba.svelte'
  import Okno from '../../prvky/Okno.svelte'
  import { poradieOddeleni } from './logika'
  import type { Oddelenie } from './slovnik'

  let { priestor, zoznam, obchod, zavri }: { priestor: Priestor; zoznam: Zoznam; obchod: Obchod | undefined; zavri: () => void } = $props()

  /* svelte-ignore state_referenced_locally */
  let poradie = $state.raw<readonly string[]>(poradieOddeleni(obchod?.poradie_kategorii))
  const nazov = (id: string) => txt().nakupy.kategorie[id as Oddelenie]

  function posun(i: number, o: -1 | 1) {
    const v = [...poradie]
    const [x] = v.splice(i, 1)
    v.splice(i + o, 0, x!)
    poradie = v
  }

  async function uloz() {
    zavri()
    await skus(async () => {
      const obchody = priestor.zoznamy.obchody
      if (obchod) await obchody.uprav(obchod.id, { poradie_kategorii: poradie })
      else {
        const novy = await obchody.pridaj({ nazov: txt().nakupy.obchod, poradie_kategorii: poradie })
        await priestor.zoznamy.hlavicky.uprav(zoznam.id, { obchod: novy.id, triedenie: 'obchod' })
      }
    })
  }
</script>

<Okno nadpis={txt().nakupy.poradie} {zavri}>
  <p class="tlmene">{txt().nakupy.poradieText}</p>
  <ol>
    {#each poradie as id, i (id)}
      <li>
        <Kresba meno="nakup-{id}" velkost={32} />
        <span class="nazov">{nazov(id)}</span>
        <button class="tl-ikona" disabled={i === 0} aria-label={txt().nakupy.vyssie(nazov(id))} onclick={() => posun(i, -1)}><Ikona meno="nahor" /></button>
        <button class="tl-ikona" disabled={i === poradie.length - 1} aria-label={txt().nakupy.nizsie(nazov(id))} onclick={() => posun(i, 1)}><Ikona meno="nadol" /></button>
      </li>
    {/each}
  </ol>
  <button class="tl hlavne siroke" onclick={uloz}>{txt().spolocne.ulozit}</button>
</Okno>

<style>
  ol {
    margin: var(--m-3) 0 var(--m-4);
  }
  li {
    display: flex;
    gap: 10px;
    align-items: center;
    min-height: var(--riadok-2);
    border-bottom: 1px solid var(--linka);
  }
  .nazov {
    flex: 1;
    min-width: 0;
    font-weight: 550;
    overflow-wrap: break-word;
  }
</style>
