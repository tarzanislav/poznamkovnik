<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Sklad: kartóny na správne miesto a policu, potom v akom poradí ide tovar do predajne. Ťukne sa na kartón a potom na policu. -->
<script lang="ts">
  import { hmotnostKartonu, type Miesto, type Odpoved, POLIC, type Predajna, SKLADOVANIA, type Ulozene, type ZadanieSkladu } from '@poznamkovnik/predajna'
  import ObrazokTovaru from '../ObrazokTovaru.svelte'
  import { nazovTovaru, slovo } from '../obsah'
  import { datum, kg, ptxt } from '../texty.svelte'
  import Pracovisko from './Pracovisko.svelte'

  let { z, o, odovzdaj }: { z: ZadanieSkladu; o: Predajna; odovzdaj: (a: Odpoved) => void } = $props()

  const t = $derived(ptxt().sklad)
  let vybrany = $state<string>()
  let ulozene = $state.raw<readonly Ulozene[]>([])
  let poradie = $state.raw<readonly string[]>([])
  const caka = $derived(z.kartony.filter((k) => !ulozene.some((u) => u.tovar === k.tovar)))
  const police = Array.from({ length: POLIC }, (_, i) => POLIC - 1 - i)

  function poloz(miesto: Miesto, polica: number): void {
    const tovar = vybrany ?? caka[0]?.tovar
    if (tovar === undefined) return
    ulozene = [...ulozene.filter((u) => u.tovar !== tovar), { tovar, miesto, polica }]
    vybrany = undefined
  }
  function prepni(id: string): void {
    poradie = poradie.includes(id) ? poradie.filter((x) => x !== id) : [...poradie, id]
  }
</script>

<Pracovisko nadpis={t.nadpis} veta={t.veta} pata={t.odovzdat} hotovo={caka.length === 0 && poradie.length === z.vydaj.sarze.length} odovzdaj={() => odovzdaj({ stanica: 'sklad', ulozene, poradie })}>
  <div class="kartony" role="group" aria-label={t.kartony}>
    {#each caka as k (k.tovar)}
      {@const tovar = o.tovar.get(k.tovar)!}
      {@const nazov = nazovTovaru(o, k.tovar)}
      <button class="karton" aria-pressed={vybrany === k.tovar} onclick={() => (vybrany = vybrany === k.tovar ? undefined : k.tovar)}>
        <span class="obr"><ObrazokTovaru t={tovar} {nazov} /></span>
        <b>{nazov}</b>
        <small>{t.kartonov(k.kartonov)}{hmotnostKartonu(tovar) > 0 ? `, ${t.jeden(kg(hmotnostKartonu(tovar)))}` : ''}</small>
      </button>
    {:else}<p class="vsetko">{t.vsetkoUlozene}</p>{/each}
  </div>
  <div class="miesta">
    {#each SKLADOVANIA as m (m)}
      <section>
        <h3>{slovo('skladovanie', m)}</h3>
        {#each police as p (p)}
          <div class="polica">
            <button class="sem" disabled={caka.length === 0 && vybrany === undefined} aria-label={`${slovo('skladovanie', m)}, ${t.polica(p)}`} onclick={() => poloz(m, p)}>{t.polica(p)}</button>
            {#each ulozene.filter((u) => u.miesto === m && u.polica === p) as u (u.tovar)}
              <button class="ulozeny" aria-pressed={vybrany === u.tovar} onclick={() => (vybrany = vybrany === u.tovar ? undefined : u.tovar)}>{nazovTovaru(o, u.tovar)}</button>
            {/each}
          </div>
        {/each}
      </section>
    {/each}
  </div>
  <h3 class="druhy">{t.vydaj(nazovTovaru(o, z.vydaj.tovar))}</h3>
  <p class="tichy">{t.vydajVeta}</p>
  <div class="sarze">
    {#each z.vydaj.sarze as s (s.id)}
      <button class="pk-karta" aria-pressed={poradie.includes(s.id)} onclick={() => prepni(s.id)}>
        <span class="kolky">{poradie.includes(s.id) ? poradie.indexOf(s.id) + 1 : '–'}</span>
        <dl class="pk-udaje"><dt>{t.datum}</dt><dd>{s.datum ? datum(s.datum) : '–'}</dd><dt>{t.prijate}</dt><dd>{datum(s.prijate)}</dd></dl>
      </button>
    {/each}
  </div>
</Pracovisko>

<style>
  .kartony {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5em;
    min-height: 7em;
    padding: 0.6em;
    border-radius: 0.7em;
    background: #3a2f22;
  }
  .karton {
    display: grid;
    justify-items: center;
    gap: 0.15em;
    width: 9em;
    padding: 0.5em;
    border: 3px solid transparent;
    border-radius: 0.4em;
    background: #e3c79b;
    color: #2a1c05;
    font: inherit;
    line-height: 1.15;
    cursor: pointer;
  }
  .karton[aria-pressed='true'],
  .ulozeny[aria-pressed='true'] {
    border-color: #fff;
    box-shadow: 0 0 0 3px #c77a12;
  }
  .obr {
    height: 2.8em;
  }
  small {
    font-size: 0.85em;
  }
  .vsetko {
    margin: auto;
  }
  .miesta {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 14em), 1fr));
    gap: 0.6em;
    margin-top: 0.7em;
  }
  section {
    display: grid;
    gap: 0.3em;
    padding: 0.6em;
    border-radius: 0.7em;
    background: #26312c;
  }
  .polica {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.3em;
    min-height: 3.1em;
    padding: 0.2em;
    border-bottom: 0.3em solid #7f8f87;
  }
  .sem {
    min-height: 2.6em;
    padding: 0 0.6em;
    border: 1px dashed #7f8f87;
    border-radius: 0.4em;
    background: none;
    color: #c9d7cf;
    font: inherit;
    font-size: 0.9em;
    cursor: pointer;
  }
  .ulozeny {
    min-height: 2.6em;
    padding: 0.2em 0.6em;
    border: 2px solid transparent;
    border-radius: 0.3em;
    background: #e3c79b;
    color: #2a1c05;
    font: 620 0.9em var(--pismo);
    cursor: pointer;
  }
  .druhy {
    margin-top: 1em;
    font-size: 1.2em;
  }
  .tichy {
    color: #c9d7cf;
  }
  .sarze {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 15em), 1fr));
    gap: 0.6em;
    margin-top: 0.5em;
  }
  .sarze .pk-karta {
    grid-template-columns: auto 1fr;
    align-items: center;
    border: 3px solid transparent;
    font: inherit;
    text-align: left;
    cursor: pointer;
  }
  .sarze .pk-karta[aria-pressed='true'] {
    border-color: #1a6d49;
  }
  .kolky {
    font-size: 1.8em;
    font-weight: 750;
  }
  button:focus-visible {
    outline: 3px solid #ffd58a;
  }
</style>
