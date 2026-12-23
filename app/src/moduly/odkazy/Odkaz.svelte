<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Jeden odkaz u autora: celý text, údaje o zariadení, odpoveď, vybavenie a zmazanie. -->
<script lang="ts">
  import { type AutorOdkazov, NAJDLHSI_ODKAZ, type OdkazOdCloveka } from '@poznamkovnik/jadro'
  import { untrack } from 'svelte'
  import { kodChyby, skus } from '../../lib/app.svelte'
  import { kedy } from '../../lib/cas'
  import { oznam, oznamChybu } from '../../lib/toasty.svelte'
  import { txt } from '../../lib/vzhlad.svelte'
  import Okno from '../../prvky/Okno.svelte'
  import Otazka from '../../prvky/Otazka.svelte'

  let { autor, odkaz, zavri }: { autor: AutorOdkazov; odkaz: OdkazOdCloveka; zavri: () => void } = $props()

  const meno = $props.id()
  let text = $state(untrack(() => odkaz.odpoved ?? ''))
  let odosiela = $state(false)
  let maze = $state(false)

  async function odpovedz(e: SubmitEvent) {
    e.preventDefault()
    if (odosiela || text.trim() === '') return
    odosiela = true
    try {
      await autor.odpovedz(odkaz.id, text)
      oznam(txt().odkazy.autor.odpovedOdoslana)
      zavri()
    } catch (e) {
      const k = kodChyby(e)
      oznamChybu(k === 'offline' ? txt().odkazy.autor.offline : k === 'neplatne' ? txt().odkazy.autor.uzPrevzata : k === 'nenajdene' ? txt().odkazy.autor.uzNieJe : undefined)
    }
    odosiela = false
  }
  async function vybav() {
    if (await skus(async () => (await autor.vybav(odkaz.id), true))) zavri()
  }
</script>

<Okno nadpis={odkaz.druh ? txt().odkazy.druhy[odkaz.druh] : txt().odkazy.nadpis} {zavri}>
  <p class="cudzi">{odkaz.text || txt().odkazy.bezTextu}</p>
  <p class="male tlmene">{kedy(odkaz.prislo, Date.now(), txt())}</p>
  {#if odkaz.udaje}<pre>{odkaz.udaje}</pre>{/if}

  {#if odkaz.vybavene}
    {#if odkaz.odpoved}<p class="popis-pola nad">{txt().odkazy.autor.tvojaOdpoved}</p><p class="cudzi">{odkaz.odpoved}</p>{/if}
  {:else}
    <form onsubmit={odpovedz}>
      <label class="popis-pola" for="{meno}-odpoved">{txt().odkazy.autor.tvojaOdpoved}</label>
      <textarea id="{meno}-odpoved" class="pole" rows="4" maxlength={NAJDLHSI_ODKAZ} bind:value={text}></textarea>
      <button class="tl hlavne siroke" type="submit" disabled={text.trim() === '' || text === odkaz.odpoved} aria-disabled={odosiela}>{txt().odkazy.autor.odpovedat}</button>
    </form>
  {/if}
  <div class="tlacidla">
    {#if !odkaz.vybavene}<button class="tl" onclick={vybav}>{txt().odkazy.autor.vybavit}</button>{/if}
    <button class="tl nebezpecne" onclick={() => (maze = true)}>{txt().spolocne.zmazat}</button>
  </div>
</Okno>

{#if maze}
  <Otazka
    nadpis={txt().odkazy.autor.zmazatOtazka}
    text={txt().odkazy.autor.zmazatText}
    tlacidlo={txt().spolocne.zmazat}
    zavri={() => (maze = false)}
    ano={() => void skus(async () => (await autor.zmaz([odkaz.id]), true)).then((v) => v && zavri())}
  />
{/if}

<style>
  .cudzi {
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }
  .male {
    margin-top: 4px;
  }
  pre {
    margin: var(--m-3) 0 0;
    padding: 12px 14px;
    border-radius: var(--r-ovladac);
    background: var(--papier-2);
    color: var(--text-2);
    font: 400 var(--p-1) / 1.55 var(--pismo);
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }
  form {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--m-2);
    margin-top: var(--m-5);
  }
  .nad {
    margin-top: var(--m-5);
  }
  textarea {
    resize: vertical;
  }
  .tlacidla {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(9rem, 100%), 1fr));
    gap: var(--m-2);
    margin-top: var(--m-3);
  }
</style>
