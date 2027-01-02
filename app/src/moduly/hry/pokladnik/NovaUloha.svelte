<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Voľby pred úlohou: číslo, koľko zákazníkov a čo sa môže pokaziť. Učiteľ povie triede číslo a všetci majú to isté. -->
<script lang="ts">
  import { type NastavenieUlohy, type Obchod, moznePoruchy, PORUCHY, type Porucha, type Stanica } from '@poznamkovnik/predajna'
  import Klaves from './Klaves.svelte'
  import { slovo } from './obsah'
  import { ptxt } from './texty.svelte'

  let { stanica, d, zacni }: { stanica: Stanica; d: Obchod; zacni: (cislo: number, n: NastavenieUlohy) => void } = $props()

  const t = $derived(ptxt().uloha)
  const nahodne = (): number => 100 + Math.floor(Math.random() * 900)
  let cislo = $state(nahodne())
  let kolko = $state(5)
  let pokazi = $state<'nic' | 'same' | 'vyber'>('same')
  let vybrane = $state.raw<readonly Porucha[]>([])
  const MOZNOSTI = ['same', 'nic', 'vyber'] as const
  const soZakaznikmi = $derived(stanica === 'pokladna' || stanica === 'cela_smena')
  const poruchy = $derived.by((): readonly Porucha[] => (soZakaznikmi ? moznePoruchy(d.predajna) : PORUCHY[stanica]))

  const spusti = (): void =>
    zacni(Math.max(1, Math.trunc(cislo) || 1), {
      stanica, ...(soZakaznikmi ? { zakaznikov: kolko } : {}), ...(pokazi === 'same' || poruchy.length === 0 ? {} : { poruchy: pokazi === 'nic' ? [] : vybrane }),
    })
</script>

<div class="nova">
  <h2>{slovo('stanice', stanica)}</h2>
  <p>{t.opis[stanica]}</p>
  <label>
    <span>{t.cislo}</span>
    <input type="number" inputmode="numeric" min="1" max="999999" bind:value={cislo} />
    <Klaves stlac={() => (cislo = nahodne())}>{t.ine}</Klaves>
  </label>
  <p>{t.cisloVeta}</p>
  {#if soZakaznikmi}
    <h3>{t.kolko}</h3>
    <div class="volby" role="group" aria-label={t.kolko}>
      {#each [3, 5, 8, 12] as n (n)}<Klaves farba={kolko === n ? 'jantar' : 'siva'} velky stlac={() => (kolko = n)}>{n}</Klaves>{/each}
    </div>
  {/if}
  {#if poruchy.length > 0}
    <h3>{t.pokazi}</h3>
    <div class="volby tri" role="group" aria-label={t.pokazi}>
      {#each MOZNOSTI as m (m)}<Klaves farba={pokazi === m ? 'jantar' : 'siva'} stlac={() => (pokazi = m)}>{t.moznosti[m]}</Klaves>{/each}
    </div>
    {#if pokazi === 'vyber'}
      <div class="poruchy">
        {#each poruchy as p (p)}
          <Klaves farba={vybrane.includes(p) ? 'jantar' : 'siva'} stlac={() => (vybrane = vybrane.includes(p) ? vybrane.filter((x) => x !== p) : [...vybrane, p])}>{slovo('poruchy', p)}</Klaves>
        {/each}
      </div>
    {/if}
  {/if}
  <Klaves farba="zelena" velky stlac={spusti}>{t.zacat}</Klaves>
</div>

<style>
  .nova {
    display: grid;
    gap: 0.8em;
    width: min(100%, 36em);
    margin: auto;
    padding: 1em;
  }
  h2 {
    font-size: 1.7em;
  }
  h3 {
    margin-top: 0.5em;
  }
  label {
    display: grid;
    grid-template-columns: 1fr 8em auto;
    align-items: center;
    gap: 0.7em;
  }
  input {
    width: 100%;
    min-height: 2.2em;
    padding: 0 0.5em;
    border: 1px solid #6f8278;
    border-radius: 0.4em;
    background: #f7f8f5;
    color: #17201c;
    font: 700 1.35em var(--pismo);
    font-variant-numeric: tabular-nums;
    text-align: center;
  }
  p {
    color: #c9d7cf;
  }
  .volby {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 0.5em;
  }
  .tri {
    grid-template-columns: repeat(3, 1fr);
  }
  .poruchy {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 14em), 1fr));
    gap: 0.4em;
  }
</style>
