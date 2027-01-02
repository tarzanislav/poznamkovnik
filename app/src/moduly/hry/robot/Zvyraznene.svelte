<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Riadok alebo celý text kódu s farbami slov; farby prejdú kontrastom vo dne aj v noci. -->
<script lang="ts">
  let { text, jazyk = 'py' }: { text: string; jazyk?: 'py' | 'js' } = $props()

  const PY = /(#.*)|\b(for|in|while|if|elif|else|def|return|pass|break|continue|and|or|not|True|False|None)\b|\b([A-Za-z_]\w*)(?=\s*\()|\b(\d+)\b/g
  const JS = /(\/\/.*)|\b(for|let|while|if|else|function|return)\b|\b([A-Za-z_]\w*)(?=\s*\()|\b(\d+)\b/g
  const casti = $derived.by(() => {
    const v: { readonly d: string; readonly s: string }[] = []
    let i = 0
    for (const m of text.matchAll(jazyk === 'py' ? PY : JS)) {
      if (m.index > i) v.push({ d: '', s: text.slice(i, m.index) })
      v.push({ d: m[1] !== undefined ? 'poznamka' : m[2] ? 'slovo' : m[3] ? 'volanie' : 'cislo', s: m[0] })
      i = m.index + m[0].length
    }
    return i < text.length ? [...v, { d: '', s: text.slice(i) }] : v
  })
</script>

{#each casti as c, i (i)}<span class={c.d}>{c.s}</span>{/each}

<style>
  span {
    white-space: pre;
  }
  .slovo {
    color: oklch(46% calc(0.19 * var(--cs)) 305);
    font-weight: 650;
  }
  .volanie {
    color: oklch(45% calc(0.12 * var(--cs)) 245);
  }
  .cislo {
    color: oklch(48% calc(0.14 * var(--cs)) 40);
  }
  .poznamka {
    color: var(--text-3);
  }
  :global([data-rezim='noc']) .slovo {
    color: oklch(81% calc(0.12 * var(--cs)) 305);
  }
  :global([data-rezim='noc']) .volanie {
    color: oklch(83% calc(0.09 * var(--cs)) 235);
  }
  :global([data-rezim='noc']) .cislo {
    color: oklch(84% calc(0.11 * var(--cs)) 70);
  }
  /* Na žltom vyznačenom riadku platia denné farby vždy. */
  :global(:is([data-rezim='noc'], [data-rezim='den']) .teraz) .slovo {
    color: oklch(40% calc(0.17 * var(--cs)) 305);
  }
  :global(:is([data-rezim='noc'], [data-rezim='den']) .teraz) :is(.volanie, .cislo) {
    color: oklch(36% calc(0.09 * var(--cs)) 250);
  }
</style>
