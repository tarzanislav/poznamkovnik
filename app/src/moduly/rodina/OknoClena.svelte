<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Člen rodiny: meno, farba a zvieratko; kto rodinu spravuje, mení aj rolu a odoberá. -->
<script lang="ts">
  import type { Clen } from '@poznamkovnik/jadro'
  import { jadro, kodChyby, skus } from '../../lib/app.svelte'
  import { oznamChybu } from '../../lib/toasty.svelte'
  import { txt } from '../../lib/vzhlad.svelte'
  import Okno from '../../prvky/Okno.svelte'
  import Otazka from '../../prvky/Otazka.svelte'
  import VyberFarby from '../../prvky/VyberFarby.svelte'
  import VyberZvierata from './VyberZvierata.svelte'

  let { clen, spravujem, zavri }: { clen: Clen; spravujem: boolean; zavri: () => void } = $props()

  const ROLY = ['hlavny', 'dospely', 'dieta'] as const
  // svelte-ignore state_referenced_locally
  let meno = $state(clen.meno)
  // svelte-ignore state_referenced_locally
  let farba = $state(clen.farba)
  // svelte-ignore state_referenced_locally
  let zviera = $state(clen.zviera)
  // svelte-ignore state_referenced_locally
  let rola = $state(clen.rola)
  let odobrat = $state(false)
  const smiemMeno = $derived(spravujem || clen.somToJa)
  const skupina = $props.id()

  async function uloz(e: SubmitEvent) {
    e.preventDefault()
    const nove = meno.trim()
    if (!nove) return
    // Po zatvorení okna už `clen` nie je; všetko z neho treba mať odložené.
    const { id, meno: povodneMeno, farba: povodnaFarba, zviera: povodne, rola: povodnaRola } = clen
    const novaRola = rola as (typeof ROLY)[number]
    const zmena = { ...(nove !== povodneMeno ? { meno: nove } : {}), ...(farba !== povodnaFarba ? { farba } : {}), ...(zviera !== povodne ? { zviera: zviera ?? null } : {}) }
    zavri()
    if (Object.keys(zmena).length > 0) await skus(() => jadro().rodina.upravClena(id, zmena))
    if (novaRola === povodnaRola) return
    try {
      await jadro().rodina.zmenRolu(id, novaRola)
    } catch (chyba) {
      oznamChybu(kodChyby(chyba) === 'bez_prava' ? txt().rodina.odistPosledny : undefined)
    }
  }
</script>

{#if odobrat}
  <Otazka nadpis={txt().rodina.odobratOtazka(clen.meno)} text={txt().rodina.odobratText} tlacidlo={txt().rodina.odobrat} {zavri} ano={() => void skus(() => jadro().rodina.odober(clen.id))} />
{:else}
  <Okno nadpis={clen.meno} {zavri}>
    <form onsubmit={uloz}>
      {#if smiemMeno}
        <label><span class="popis-pola">{clen.rola === 'zariadenie' ? txt().spolocne.nazov : clen.somToJa ? txt().rodina.mojeMeno : txt().rodina.meno}</span><input class="pole" bind:value={meno} maxlength="40" autocomplete="off" /></label>
        <VyberFarby {farba} zmena={(f) => (farba = f)} />
        <VyberZvierata {zviera} {meno} {farba} zmena={(z) => (zviera = z)} />
      {/if}
      {#if spravujem && clen.rola !== 'zariadenie'}
        <fieldset>
          <legend class="popis-pola">{txt().rodina.rolaNadpis}</legend>
          {#each ROLY as r (r)}
            <label class="rola">
              <input type="radio" name={skupina} value={r} checked={rola === r} onchange={() => (rola = r)} />
              <span><b>{txt().rodina.rolyDlhe[r]}</b><span class="male tlmene">{txt().rodina.rolyPopis[r]}</span></span>
            </label>
          {/each}
        </fieldset>
      {:else if !smiemMeno}
        <p>{txt().rodina.rolyDlhe[clen.rola as (typeof ROLY)[number]] ?? txt().rodina.roly[clen.rola]}</p>
      {/if}
      {#if smiemMeno}
        <div class="tlacidla">
          <button class="tl hlavne" disabled={!meno.trim()}>{txt().spolocne.ulozit}</button>
          {#if spravujem && !clen.somToJa}<button type="button" class="tl nebezpecne" onclick={() => (odobrat = true)}>{txt().rodina.odobrat}</button>{/if}
        </div>
      {/if}
    </form>
  </Okno>
{/if}

<style>
  form {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--m-5);
  }
  fieldset {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 2px;
    margin: 0;
    padding: 0;
    border: 0;
  }
  .rola {
    display: flex;
    align-items: center;
    gap: var(--m-3);
    min-height: 56px;
    cursor: pointer;
  }
  .rola span {
    display: flex;
    flex-direction: column;
  }
  input[type='radio'] {
    flex: none;
    width: 24px;
    height: 24px;
    margin: 0;
    accent-color: var(--pero);
  }
  .tlacidla {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }
</style>
