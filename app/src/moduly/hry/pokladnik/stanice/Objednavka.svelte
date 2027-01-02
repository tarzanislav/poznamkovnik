<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Objednávka: z predaja, zásoby a dodacej lehoty rozhodnúť, koľko celých balení objednať. -->
<script lang="ts">
  import type { Odpoved, Predajna, ZadanieObjednavky } from '@poznamkovnik/predajna'
  import ObrazokTovaru from '../ObrazokTovaru.svelte'
  import { nazovTovaru } from '../obsah'
  import { ptxt } from '../texty.svelte'
  import Pracovisko from './Pracovisko.svelte'

  let { z, o, dodavatel, odovzdaj }: { z: ZadanieObjednavky; o: Predajna; dodavatel: (id: string) => string; odovzdaj: (a: Odpoved) => void } = $props()

  const t = $derived(ptxt().objednavka)
  // svelte-ignore state_referenced_locally
  const baleni = $state<(number | undefined)[]>(z.riadky.map(() => undefined))
  const pridaj = (i: number, n: number): void => void (baleni[i] = Math.max(0, (baleni[i] ?? 0) + n))
</script>

<Pracovisko nadpis={t.nadpis} veta={t.veta} vpravo={dodavatel(z.dodavatel)} pata={t.odovzdat} hotovo={baleni.every((b) => b !== undefined)} odovzdaj={() => odovzdaj({ stanica: 'objednavka', mnozstva: z.riadky.map((r, i) => (baleni[i] ?? 0) * r.podklad.balenie) })}>
  <div class="pk-mriezka">
    {#each z.riadky as { tovar, podklad: p }, i (tovar)}
      {@const nazov = nazovTovaru(o, tovar)}
      {@const najviac = Math.max(1, ...p.predaje)}
      <article class="pk-karta">
        <div class="pk-hlava"><span><ObrazokTovaru t={o.tovar.get(tovar)!} {nazov} /></span><span>{nazov}</span></div>
        <div>
          <span class="pk-tichy">{t.predaje(p.predaje.length)}</span>
          <div class="dni">{#each p.predaje as n, d (d)}<span style:--v={n / najviac}><i></i>{n}</span>{/each}</div>
        </div>
        <dl class="pk-udaje">
          <dt>{t.zasoba}</dt><dd>{p.zasoba} ks</dd>
          {#if p.naCeste > 0}<dt>{t.naCeste}</dt><dd>{p.naCeste} ks</dd>{/if}
          <dt>{t.pride}</dt><dd>{t.dni(p.lehota)}</dd>
          <dt>{t.dalsia}</dt><dd>{t.dni(p.interval)}</dd>
          <dt>{t.poistna}</dt><dd>{p.poistna} ks</dd>
          {#if p.trvanlivost !== undefined}<dt>{t.trvanlivost}</dt><dd>{t.dni(p.trvanlivost)}</dd>{/if}
          <dt>{t.balenie}</dt><dd>{p.balenie} ks</dd>
        </dl>
        <div class="kolko">
          <button class="pk-tl" aria-label={t.menej} onclick={() => pridaj(i, -1)}>−</button>
          <b>{baleni[i] === undefined ? '–' : t.baleni(baleni[i]!, baleni[i]! * p.balenie)}</b>
          <button class="pk-tl" aria-label={t.viac} onclick={() => pridaj(i, 1)}>+</button>
        </div>
      </article>
    {/each}
  </div>
</Pracovisko>

<style>
  .dni {
    display: grid;
    grid-auto-columns: 1fr;
    grid-auto-flow: column;
    align-items: end;
    gap: 0.3em;
    height: 4.6em;
    margin-top: 0.2em;
    font-variant-numeric: tabular-nums;
    text-align: center;
  }
  .dni span {
    display: grid;
    align-content: end;
  }
  i {
    height: calc(var(--v) * 2.9em + 2px);
    border-radius: 0.2em 0.2em 0 0;
    background: #2f6fb4;
  }
  .kolko {
    display: grid;
    grid-template-columns: 3.4em 1fr 3.4em;
    align-items: center;
    text-align: center;
  }
  .kolko .pk-tl {
    font-size: 1.4em;
  }
</style>
