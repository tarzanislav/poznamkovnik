<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Rodina a účet: členovia, moje zariadenia, záchranný kód. -->
<script lang="ts">
  import type { Clen, Zariadenie } from '@poznamkovnik/jadro'
  import { jadro, jeSpolocne, kodChyby, skus } from '../../lib/app.svelte'
  import { naOkraj, videneZariadenie } from '../../lib/cas'
  import { vymen } from '../../lib/cesta.svelte'
  import { sleduj } from '../../lib/sleduj.svelte'
  import { oznamChybu } from '../../lib/toasty.svelte'
  import { txt } from '../../lib/vzhlad.svelte'
  import Ikona from '../../prvky/Ikona.svelte'
  import type { MenoIkony } from '../../prvky/ikony'
  import Okno from '../../prvky/Okno.svelte'
  import Otazka from '../../prvky/Otazka.svelte'
  import Znak from '../../prvky/Znak.svelte'
  import Pripojenie from '../../start/Pripojenie.svelte'
  import OknoClena from './OknoClena.svelte'
  import OknoMena from './OknoMena.svelte'
  import OknoPridania from './OknoPridania.svelte'
  import ZachrannyKod from './ZachrannyKod.svelte'

  let { casti }: { casti: readonly string[] } = $props()

  const rodina = sleduj(() => jadro().rodina.priestor)
  const info = sleduj(() => rodina.hodnota?.info)
  const vsetci = sleduj(() => jadro().rodina.clenovia)
  const ja = sleduj(() => jadro().rodina.ja)
  const profil = sleduj(() => jadro().ucet.profil)
  const zariadenia = sleduj(() => jadro().ucet.zariadenia)
  const predzvesti = sleduj(() => jadro().synchronizacia.predzvesti)
  const odlozeny = sleduj(() => jadro().ucet.kodJeOdlozeny)

  const clenovia = $derived((vsetci.hodnota ?? []).filter((c) => c.odobrany === undefined))
  const spravujem = $derived(ja.hodnota?.rola === 'hlavny' && ja.hodnota.odobrany === undefined)
  /** Rodinu ma niekto odobral: jej veci v zariadení ostali, ale už sa nemenia ani nedopĺňajú. */
  const odobrany = $derived(!!rodina.hodnota && ja.hodnota?.odobrany !== undefined)

  const spolocne = jeSpolocne()

  type Druh = 'clen' | 'spolocne' | 'odpojit' | 'zariadenie' | 'kod' | 'zaloz' | 'vstup' | 'inam' | 'rodina' | 'odist'
  let okno = $state<Druh>()
  let clen = $state.raw<Clen>()
  let zariadenie = $state.raw<Zariadenie>()

  // Odkaz #/rodina/kod otvorí rovno záchranný kód; adresa sa hneď zmení, aby sa okno neotváralo znova.
  $effect(() => {
    if (casti[0] !== 'kod') return
    if (!spolocne) okno = 'kod'
    vymen('rodina')
  })

  const ikonaZariadenia = (z: Zariadenie): MenoIkony => (z.platforma === 'windows' || /Windows|Mac|Linux|Chromebook/.test(z.nazov) ? 'pocitac' : 'telefon')

  async function zaloz(udaje: { meno: string; nazov: string }) {
    okno = undefined
    await skus(async () => {
      if (udaje.meno !== profil.hodnota?.meno) await jadro().ucet.upravProfil({ meno: udaje.meno })
      await jadro().rodina.zaloz(udaje.nazov)
    })
  }

  /** Spoločné zariadenie sa vráti na začiatok, akoby Poznámkovník nikdy nevidelo. */
  async function vymazSpolocne() {
    okno = undefined
    try {
      await jadro().ucet.zmazUcet()
      location.replace('/')
    } catch (e) {
      oznamChybu(kodChyby(e) === 'offline' ? txt().rodina.spolocneOffline : undefined)
    }
  }

  async function odid(kopia: boolean) {
    okno = undefined
    try {
      await jadro().rodina.opusti({ kopia })
    } catch (e) {
      oznamChybu(kodChyby(e) === 'bez_prava' ? txt().rodina.odistPosledny : undefined)
    }
  }
</script>

<div class="stranka">
  <header>
    <h1>{info.hodnota?.nazov || txt().moduly.rodina}</h1>
    {#if rodina.hodnota && spravujem}<button class="tl-ikona" aria-label={txt().rodina.premenovat} onclick={() => (okno = 'rodina')}><Ikona meno="pero" /></button>{/if}
  </header>

  {#if spolocne && (odobrany || (rodina.nacitane && !rodina.hodnota))}
    <section class="uvod harok">
      <h2>{txt().rodina.spolocneOdobrane}</h2>
      <p>{txt().rodina.spolocneOdobraneText}</p>
      <button class="tl hlavne siroke" onclick={vymazSpolocne}>{txt().rodina.spolocneVymazat}</button>
    </section>
  {:else if odobrany}
    <section class="uvod harok">
      <h2>{txt().rodina.odobranyNadpis}</h2>
      <p>{txt().rodina.odobranyText}</p>
      <button class="tl hlavne siroke" onclick={() => odid(true)}>{txt().rodina.odobranyKopia}</button>
      <button class="tl siroke" onclick={() => odid(false)}>{txt().rodina.odobranyBez}</button>
    </section>
  {:else if rodina.hodnota}
    <section aria-label={txt().rodina.clenovia}>
      <ul class="harok">
        {#each clenovia as c (c.id)}
          <li>
            <button class="riadok" onclick={() => (clen = c)}>
              <Znak meno={c.meno} farba={c.farba} />
              <span class="obsah">
                <span class="text"><span class="nazov">{c.meno}{#if c.somToJa}<span class="tlmene">, {spolocne ? txt().rodina.toto : txt().spolocne.ja}</span>{/if}</span><span class="male tlmene">{txt().rodina.roly[c.rola]}</span></span>
                <Ikona meno="dalej" velkost={20} />
              </span>
            </button>
          </li>
        {/each}
        {#if spravujem}
          <li>
            <button class="riadok pridat" onclick={() => (okno = 'clen')}><Ikona meno="plus" /><span class="obsah">{txt().rodina.pridatClena}</span></button>
          </li>
          <li>
            <button class="riadok pridat" onclick={() => (okno = 'spolocne')}>
              <Ikona meno="plus" /><span class="obsah"><span class="text">{txt().rodina.pridatSpolocne}<span class="male tlmene">{txt().rodina.pridatSpolocnePopis}</span></span></span>
            </button>
          </li>
        {/if}
      </ul>
      {#if !spravujem && !spolocne}<p class="male tlmene pod">{txt().rodina.pridaLen}</p>{/if}
    </section>
  {:else if rodina.nacitane}
    <section class="uvod harok">
      <div class="znaky" aria-hidden="true"><Znak meno="M" farba={2} velkost={52} /><Znak meno="O" farba={0} velkost={52} /><Znak meno="E" farba={3} velkost={52} /></div>
      <h2>{txt().rodina.uvodNadpis}</h2>
      <p>{txt().rodina.uvodText}</p>
      <button class="tl hlavne siroke" onclick={() => (okno = 'zaloz')}>{txt().rodina.zalozit}</button>
      <button class="tl siroke" onclick={() => (okno = 'vstup')}><Ikona meno="qr" velkost={22} />{txt().rodina.pripojitSa}</button>
    </section>
  {/if}

  {#if spolocne}
    {#if rodina.hodnota && !odobrany}
      <section class="uvod harok">
        <h2>{txt().rodina.spolocneNadpis}</h2>
        <p>{txt().rodina.spolocneText}</p>
      </section>
    {/if}
  {:else}
    <section aria-labelledby="moje-zariadenia">
      <h2 id="moje-zariadenia">{txt().rodina.zariadenia}</h2>
      <ul class="harok">
        {#each zariadenia.hodnota ?? [] as z (z.id)}
          {@const meska = predzvesti.hodnota?.find((p) => p.zariadenie === z.id)}
          <li>
            <button class="riadok" class:odpojene={z.zablokovane} disabled={!!z.zablokovane} onclick={() => (zariadenie = z)}>
              <span class="ikona"><Ikona meno={ikonaZariadenia(z)} /></span>
              <span class="obsah">
                <span class="text">
                  <span class="nazov">{z.nazov}</span>
                  <span class="male tlmene">{z.zablokovane ? txt().rodina.odpojene : z.totoZariadenie ? txt().rodina.toto : z.naposledyVidene ? videneZariadenie(z.naposledyVidene, Date.now(), txt()) : ''}</span>
                  {#if meska && !z.zablokovane}<span class="male">{txt().sync.ine.dlho(naOkraj(meska.od, Date.now(), txt()))}</span>{/if}
                </span>
                {#if !z.zablokovane}<Ikona meno="dalej" velkost={20} />{/if}
              </span>
            </button>
          </li>
        {/each}
        <li>
          <button class="riadok pridat" onclick={() => (okno = 'zariadenie')}><Ikona meno="plus" /><span class="obsah">{txt().rodina.pridatZariadenie}</span></button>
        </li>
        {#if rodina.nacitane && !rodina.hodnota}
          <li>
            <button class="riadok pridat" onclick={() => (okno = 'inam')}>
              <Ikona meno="qr" /><span class="obsah"><span class="text">{txt().pripojenie.pripojInam}<span class="male tlmene">{txt().pripojenie.pripojInamPopis}</span></span></span>
            </button>
          </li>
        {/if}
      </ul>
    </section>

    <section aria-labelledby="zachranny-kod">
      <h2 id="zachranny-kod">{txt().rodina.kodNadpis}</h2>
      <div class="harok kod">
        <span class="kluc" class:hotovy={odlozeny.hodnota}><Ikona meno={odlozeny.hodnota ? 'fajka' : 'kluc'} /></span>
        <p>{txt().rodina.kodText} <b>{odlozeny.hodnota ? txt().rodina.kodOdlozeny : txt().rodina.kodNeodlozeny}</b></p>
        <button class="tl" onclick={() => (okno = 'kod')}>{txt().rodina.kodUkazat}</button>
      </div>
    </section>
  {/if}

  {#if rodina.hodnota && !odobrany && spolocne}
    <button class="tl tiche nebezpecny" onclick={() => (okno = 'odpojit')}><Ikona meno="odist" velkost={22} />{txt().rodina.spolocneOdpojit}</button>
  {:else if rodina.hodnota && !odobrany}
    <button class="tl tiche nebezpecny" onclick={() => (okno = 'odist')}><Ikona meno="odist" velkost={22} />{clenovia.length > 1 ? txt().rodina.odist : txt().rodina.zmazatRodinu}</button>
  {/if}
</div>

{#if okno === 'clen' || okno === 'zariadenie'}
  <OknoPridania ucel={okno} zavri={() => (okno = undefined)} />
{:else if okno === 'spolocne'}
  <OknoPridania ucel="clen" spolocne zavri={() => (okno = undefined)} />
{:else if okno === 'odpojit'}
  <Otazka nadpis={txt().rodina.spolocneOdpojitOtazka} text={txt().rodina.spolocneOdpojitText} tlacidlo={txt().rodina.spolocneOdpojit} zavri={() => (okno = undefined)} ano={() => void vymazSpolocne()} />
{:else if okno === 'kod'}
  <ZachrannyKod zavri={() => (okno = undefined)} />
{:else if okno === 'zaloz'}
  <OknoMena nadpis={txt().rodina.zalozit} meno={profil.hodnota?.meno ?? ''} nazov={txt().rodina.nazovPredvoleny} zavri={() => (okno = undefined)} hotovo={zaloz} />
{:else if okno === 'rodina'}
  <OknoMena nadpis={txt().rodina.premenovat} nazov={info.hodnota?.nazov ?? ''} zavri={() => (okno = undefined)} hotovo={({ nazov }) => ((okno = undefined), void skus(() => jadro().rodina.premenuj(nazov)))} />
{:else if okno === 'vstup'}
  <Okno nadpis={txt().rodina.pripojitSa} zavri={() => (okno = undefined)}>
    <Pripojenie zaciatok={() => jadro().ucet.pripojInam()} len="clen" meno={profil.hodnota?.meno ?? ''} hotovo={() => (okno = undefined)} />
  </Okno>
{:else if okno === 'inam'}
  <Okno nadpis={txt().pripojenie.nadpis} zavri={() => (okno = undefined)}>
    <Pripojenie zaciatok={() => jadro().ucet.pripojInam()} len="moje" hotovo={() => (okno = undefined)} />
  </Okno>
{:else if okno === 'odist'}
  {#if clenovia.length > 1}
    <Okno nadpis={txt().rodina.odistOtazka} zavri={() => (okno = undefined)}>
      <p>{txt().rodina.odistText}</p>
      <div class="tlacidla">
        <button class="tl" onclick={() => odid(true)}>{txt().rodina.odistSKopiou}</button>
        <button class="tl nebezpecne" onclick={() => odid(false)}>{txt().rodina.odistBez}</button>
      </div>
    </Okno>
  {:else}
    <Otazka nadpis={txt().rodina.zmazatRodinuOtazka} text={txt().rodina.zmazatRodinuText} tlacidlo={txt().rodina.zmazatRodinu} zavri={() => (okno = undefined)} ano={() => void skus(() => jadro().rodina.zmazRodinu())} />
  {/if}
{/if}

{#if clen}<OknoClena {clen} {spravujem} zavri={() => (clen = undefined)} />{/if}
{#if zariadenie}
  {@const z = zariadenie}
  {#if z.totoZariadenie}
    <OknoMena nadpis={txt().rodina.toto} nazov={z.nazov} zavri={() => (zariadenie = undefined)} hotovo={({ nazov }) => (void skus(() => jadro().ucet.premenujZariadenie(z.id, nazov)), (zariadenie = undefined))} />
  {:else}
    <Otazka nadpis={txt().rodina.odpojitOtazka(z.nazov)} text={txt().rodina.odpojitText} tlacidlo={txt().rodina.odpojit} zavri={() => (zariadenie = undefined)} ano={() => void skus(() => jadro().ucet.zablokujZariadenie(z.id))} />
  {/if}
{/if}

<style>
  h1 {
    flex: 1;
  }
  ul {
    overflow: hidden;
  }
  .riadok .obsah :global(svg) {
    color: var(--text-3);
  }
  .text {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-width: 0;
  }
  .nazov {
    font-weight: 590;
    overflow-wrap: anywhere;
  }
  .nazov span {
    font-weight: 450;
  }
  .ikona {
    color: var(--text-2);
  }
  .pridat {
    color: var(--pero);
    font-weight: 590;
  }
  .odpojene {
    opacity: 0.65;
    cursor: default;
  }
  .pod {
    margin-top: 8px;
  }
  .uvod {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--m-3);
    padding: var(--m-5);
  }
  .uvod p {
    margin-bottom: var(--m-2);
    color: var(--text-2);
  }
  .znaky {
    display: flex;
  }
  .znaky :global(svg:not(:first-child)) {
    margin-left: -10px;
  }
  .kod {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr);
    gap: var(--m-3) var(--m-4);
    align-items: center;
    padding: var(--m-4);
  }
  .kod .tl {
    grid-column: 2;
    justify-self: start;
  }
  .kluc {
    display: grid;
    place-items: center;
    width: 46px;
    height: 46px;
    border-radius: 50%;
    background: var(--pero-jemne);
    color: var(--pero);
  }
  .kluc.hotovy {
    background: var(--pero-jemne);
    color: var(--pero);
  }
  .nebezpecny {
    justify-self: start;
    color: var(--chyba);
  }
  .tlacidla {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin-top: var(--m-5);
  }
</style>
