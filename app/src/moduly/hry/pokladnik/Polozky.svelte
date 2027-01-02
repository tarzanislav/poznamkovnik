<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Ľavá časť obrazovky pokladnice: položky nákupu a stály súčet. Stornované riadky ostávajú prečiarknuté, aby bolo vidno,
     čo sa stalo. -->
<script lang="ts">
  import { type Polozka, sumaZa, type Zlava } from '@poznamkovnik/predajna'
  import { nazovTovaru } from './obsah'
  import type { Stanica } from './stanica.svelte'
  import { eur, kg, ptxt, suma } from './texty.svelte'

  let { s }: { s: Stanica } = $props()

  const d = $derived(ptxt().doklad)
  const n = $derived(s.p.nakup)
  const polozky = $derived<readonly Polozka[]>(n.polozky)
  const nazov = (x: Pick<Polozka, 'druh' | 'tovar'>): string => (x.druh === 'obal' ? d.obal[x.tovar as keyof typeof d.obal] : nazovTovaru(s.o, x.tovar))
  const sumaRiadka = (x: Polozka): number => (x.vaha ? sumaZa({ predaj: 'vaha', cena: x.cena }, x.mnozstvo) : x.cena * x.mnozstvo)
  const zlavaText = (z: Zlava): string => ('percent' in z ? `${z.percent} %` : eur(z.centy))
  const zaplatene = $derived(s.sucet.spolu + n.platby.reduce((z, x) => z + x.zaokruhlenie, 0))
  const [popis, spolu] = $derived<readonly [string, number]>(
    s.p.stav === 'medzisucet' ? [s.ostava < 0 ? d.vratit : d.zostava, s.ostava]
    : s.p.stav === 'vydavok' ? [d.vratit, n.vydavok]
    : s.p.stav === 'hotovo' ? [d.zaplatene, zaplatene]
    : [s.sucet.spolu < 0 ? d.vratit : d.spolu, s.sucet.spolu],
  )
  let zoznam: HTMLElement
  // Posledný riadok je vždy vidno, ako na skutočnej pokladnici.
  $effect(() => {
    void polozky.length
    zoznam.scrollTop = zoznam.scrollHeight
  })
</script>

<section>
  <div class="zoznam" bind:this={zoznam}>
    {#if polozky.length === 0 && !n.vratenie}
      <p class="prazdny">{d.prazdny}</p>
    {/if}
    {#if n.vratenie}
      {#each n.vratenie.riadky as r (r.riadok)}
        <div class="polozka">
          <span class="nazov">{nazovTovaru(s.o, r.tovar)}</span>
          <span class="cena">{suma(r.spolu + r.zaloha)}</span>
          <span class="male">{r.vaha ? kg(r.mnozstvo) : r.mnozstvo} × {suma(r.cena)}</span>
        </div>
      {/each}
    {/if}
    {#each polozky as x (x.riadok)}
      <button class="polozka" class:storno={x.storno} class:vybrany={s.vybrany === x.riadok} disabled={x.storno} aria-pressed={s.vybrany === x.riadok} onmousedown={(e) => e.preventDefault()} onclick={() => (s.vybrany = s.vybrany === x.riadok ? undefined : x.riadok)}>
        <span class="nazov">{nazov(x)}</span>
        <span class="cena">{suma(sumaRiadka(x))}</span>
        <span class="male">
          {x.vaha ? `${kg(x.mnozstvo)} × ${suma(x.cena)} €/kg` : `${x.mnozstvo} × ${suma(x.cena)}`}
          {#if x.storno}<em>{d.storno}</em>{/if}
          {#if x.zlava}<em class="zlava">{d.zlava} {zlavaText(x.zlava)}</em>{/if}
          {#if x.zaloha > 0}<em>{d.zaloha} {suma(x.zaloha * x.mnozstvo)}</em>{:else if x.druh === 'tovar' && x.obal}<em class="chyba">{d.bezZalohy}</em>{/if}
        </span>
      </button>
    {/each}
  </div>
  <div class="sucet" aria-live="polite">
    <div class="male">
      <span>{d.kusov(s.sucet.kusov)}</span>
      {#if s.sucet.zlavy > 0}<span>{d.zlavy} −{suma(s.sucet.zlavy)}</span>{/if}
      {#if s.sucet.zalohy > 0}<span>{d.zalohy} {suma(s.sucet.zalohy)}</span>{/if}
    </div>
    <div class="spolu">
      <span>{popis}</span>
      <b>{eur(Math.abs(spolu))}</b>
    </div>
    {#if s.p.stav === 'medzisucet'}<div class="hotovost">{d.vHotovosti(eur(Math.abs(s.ostavaHotovost)))}</div>{/if}
  </div>
</section>

<style>
  section {
    display: flex;
    flex-direction: column;
    min-width: 0;
    min-height: 0;
    overflow: hidden;
    border-radius: 0.6em;
    background: #fbfbf8;
    color: #17201c;
  }
  .zoznam {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    overscroll-behavior: contain;
  }
  .prazdny {
    display: grid;
    place-items: center;
    height: 100%;
    padding: 1em;
    color: #56615a;
    text-align: center;
  }
  .polozka {
    display: grid;
    grid-template-columns: 1fr auto;
    gap: 0 0.8em;
    width: 100%;
    padding: 0.42em 0.8em;
    border: 0;
    border-bottom: 1px solid #e0e4de;
    background: none;
    color: inherit;
    font: inherit;
    text-align: left;
    cursor: pointer;
  }
  .polozka.vybrany {
    background: #fbe6c2;
    box-shadow: inset 0.3em 0 0 #c77a12;
  }
  .polozka:focus-visible {
    outline: 3px solid #245a96;
    outline-offset: -3px;
  }
  .nazov {
    overflow: hidden;
    font-weight: 620;
    text-overflow: ellipsis;
  }
  .cena,
  .spolu b {
    font-variant-numeric: tabular-nums;
  }
  .cena {
    font-weight: 650;
  }
  .male {
    display: flex;
    flex-wrap: wrap;
    gap: 0 0.9em;
    grid-column: 1 / -1;
    color: #4d5952;
    font-size: 0.86em;
    font-variant-numeric: tabular-nums;
  }
  em {
    font-style: normal;
    font-weight: 620;
  }
  .zlava {
    color: #8a4b00;
  }
  .chyba {
    color: #9c2a20;
  }
  .storno .nazov,
  .storno .cena {
    color: #6a746e;
    text-decoration: line-through;
  }
  .storno em {
    color: #9c2a20;
  }
  .sucet {
    padding: 0.55em 0.8em 0.6em;
    background: #10201a;
    color: #f1f7f3;
  }
  .sucet .male {
    color: #bcd0c5;
  }
  .spolu {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 0.5em;
    line-height: 1.15;
  }
  .spolu b {
    font-size: 2.3em;
    font-weight: 720;
    letter-spacing: -0.01em;
    white-space: nowrap;
  }
  .hotovost {
    color: #ffd58a;
    font-variant-numeric: tabular-nums;
    text-align: right;
  }
</style>
