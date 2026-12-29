<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Všetky klávesové skratky na jednom mieste. Kto pridá skratku do kódu, doplní ju aj sem. -->
<script lang="ts">
  import { jadro } from '../../lib/app.svelte'
  import { jeApple } from '../../lib/klavesy'
  import { txt } from '../../lib/vzhlad.svelte'
  import Okno from '../../prvky/Okno.svelte'

  let { zavri }: { zavri: () => void } = $props()

  const ctrl = $derived(jeApple() ? '⌘' : txt().kod.startsWith('de') ? 'Strg' : 'Ctrl')
  const alt = jeApple() ? '⌥' : 'Alt'
  const shift = '⇧ Shift'
  /** Skratka, ktorú si človek volí v Nastaveniach a platí aj mimo aplikácie; má ju len Windows. */
  let zInehoProgramu = $state.raw<readonly (readonly [readonly string[], string])[]>([])
  if (__WINDOWS__) {
    $effect(() => {
      void import('../windows/nacitaj').then((m) => m.skratkaDoZoznamu(jadro())).then((s) => (zInehoProgramu = s), () => {})
    })
  }
  const casti = $derived.by((): readonly { nadpis: string; skratky: readonly (readonly [readonly string[], string])[] }[] => {
    const t = txt()
    return [
      {
        nadpis: t.skratky.vsade,
        skratky: [
          [[alt, 'N'], t.zapis.nadpis],
          ...zInehoProgramu,
          [[ctrl, 'K'], t.poznamky.hladat],
          [[ctrl, 'Z'], t.skratky.vratZmazane],
          [[ctrl, 'Enter'], t.skratky.ulozZapis],
          [['Esc'], t.skratky.zavri],
        ],
      },
      {
        nadpis: t.skratky.vPoznamke,
        skratky: [
          [[ctrl, 'B'], t.editor.tucne],
          [[ctrl, 'I'], t.editor.kurziva],
          [[ctrl, 'Z'], t.editor.krokSpat],
          [[ctrl, 'Y'], t.editor.krokZnova],
          [[ctrl, 'Enter'], t.skratky.zaskrtni],
          [['Tab'], t.editor.odsadit],
          [[shift, 'Tab'], t.editor.predsadit],
        ],
      },
      {
        nadpis: t.skratky.naZaciatku,
        skratky: [
          [['-'], t.editor.odrazky],
          [['1.'], t.editor.cisla],
          [['[]'], t.editor.ulohy],
          [['#'], t.editor.nadpis],
        ],
      },
    ]
  })
</script>

<Okno nadpis={txt().skratky.nadpis} {zavri}>
  {#each casti as c (c.nadpis)}
    <h3>{c.nadpis}</h3>
    <dl>
      {#each c.skratky as [klavesy, co] (co)}
        <div><dt>{co}</dt><dd>{#each klavesy as k, i (i)}{i > 0 ? ' + ' : ''}<kbd>{k}</kbd>{/each}</dd></div>
      {/each}
    </dl>
  {/each}
</Okno>

<style>
  dl {
    margin: 0 0 var(--m-5);
  }
  div {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 4px var(--m-4);
    min-height: var(--riadok);
    padding: var(--rv) 0;
    border-bottom: 1px solid var(--linka);
  }
  dd {
    margin: 0;
    color: var(--text-2);
  }
  kbd {
    padding: 2px 8px;
    border: 1px solid var(--obrys);
    border-radius: 6px;
    background: var(--papier-2);
    color: var(--text);
    font: 590 var(--p-2) / 1.4 var(--pismo);
  }
</style>
