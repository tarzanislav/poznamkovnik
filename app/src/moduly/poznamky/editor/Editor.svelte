<!-- SPDX-License-Identifier: MPL-2.0 -->
<script lang="ts" module>
  import type { DruhBloku } from './schema'

  export interface StavNastrojov {
    readonly druh: DruhBloku | undefined
    readonly uroven: number
    readonly tucne: boolean
    readonly kurziva: boolean
    readonly vZozname: boolean
    readonly krokSpat: boolean
    readonly krokZnova: boolean
  }

  export type Nastroj = 'tucne' | 'kurziva' | 'nadpis' | 'bod' | 'cislo' | 'uloha' | 'odsadit' | 'predsadit' | 'krokSpat' | 'krokZnova'
</script>

<script lang="ts">
  import type { OtvorenaPoznamka } from '@poznamkovnik/jadro'
  import { LoroMap, LoroText, UndoManager, type LoroDoc } from 'loro-crdt'
  import { canRedo, canUndo, LoroSyncPlugin, LoroUndoPlugin, redo, undo } from 'loro-prosemirror'
  import { baseKeymap, chainCommands, toggleMark } from 'prosemirror-commands'
  import { keymap } from 'prosemirror-keymap'
  import type { Node } from 'prosemirror-model'
  import { EditorState, Plugin, type Command } from 'prosemirror-state'
  import { Decoration, DecorationSet, EditorView, type NodeView } from 'prosemirror-view'
  import { onMount, untrack } from 'svelte'
  import { txt } from '../../../lib/vzhlad.svelte'
  import { druhVyberu, naKoniec, novyRiadok, odsad, pridajNaKoniec, prepniBlok, prepniHotovo, skratky, vybraneBloky, zrusZnacku } from './prikazy'
  import { jeVZozname, poznaTelo, schema } from './schema'
  import { blokyZHtml, blokyZTextu, rez } from './vkladanie'

  let {
    otvorena,
    nastroje,
    lenCitanie,
  }: {
    otvorena: OtvorenaPoznamka
    nastroje: (stav: StavNastrojov) => void
    lenCitanie: (ano: boolean) => void
  } = $props()

  let miesto: HTMLDivElement
  let pohlad: EditorView | undefined

  /** Mená formátov použitých v texte; `toJSON()` ich neobsahuje. */
  function znackyTela(telo: LoroMap): string[] {
    const v = new Set<string>()
    const bloky = telo.get('children') as { toArray?: () => unknown[] } | undefined
    for (const b of bloky?.toArray?.() ?? []) {
      if (!(b instanceof LoroMap)) continue
      const deti = b.get('children') as { toArray?: () => unknown[] } | undefined
      for (const t of deti?.toArray?.() ?? []) {
        if (!(t instanceof LoroText)) continue
        for (const usek of t.toDelta()) for (const z of Object.keys(usek.attributes ?? {})) v.add(z)
      }
    }
    return [...v]
  }

  /** Riadok na zaškrtnutie: skutočné tlačidlo na okraji a text vedľa neho. */
  function riadokUlohy(uzol: Node, view: EditorView, kde: () => number | undefined): NodeView {
    const dom = document.createElement('div')
    const tl = document.createElement('button')
    const contentDOM = document.createElement('div')
    tl.type = 'button'
    tl.tabIndex = -1
    tl.contentEditable = 'false'
    tl.setAttribute('role', 'checkbox')
    dom.append(tl, contentDOM)
    const nastav = (n: Node) => {
      dom.className = 'uloha'
      dom.dataset.o = String(n.attrs.odsadenie)
      dom.dataset.hotovo = String(n.attrs.hotovo)
      tl.setAttribute('aria-checked', String(n.attrs.hotovo))
      tl.setAttribute('aria-label', n.textContent || txt().editor.hotove)
    }
    nastav(uzol)
    // Zaškrtnutie nesmie presunúť kurzor ani vysunúť klávesnicu.
    tl.addEventListener('pointerdown', (e) => e.preventDefault())
    tl.addEventListener('mousedown', (e) => e.preventDefault())
    tl.addEventListener('click', () => {
      const p = kde()
      const n = p === undefined ? undefined : view.state.doc.nodeAt(p)
      if (p === undefined || !n || !view.editable) return
      view.dispatch(view.state.tr.setNodeAttribute(p, 'hotovo', !n.attrs.hotovo))
    })
    return {
      dom,
      contentDOM,
      update(n) {
        if (n.type !== uzol.type) return false
        nastav(n)
        return true
      },
      stopEvent: (e) => e.target === tl,
      // Enter na telefóne spraví najprv prehliadač a editor ho spozná až podľa nového riadka vedľa textu.
      // Keby sa táto zmena prehliadla, ďalšie riadky by sa písali mimo poznámky a stratili by sa.
      ignoreMutation: (m) => m.type === 'attributes' || tl.contains(m.target),
    }
  }

  /** Šedý nápis v prázdnej poznámke. */
  const napoveda = () =>
    new Plugin({
      props: {
        decorations(stav) {
          const prvy = stav.doc.firstChild
          if (stav.doc.childCount !== 1 || !prvy || prvy.content.size > 0 || prvy.type.name !== 'odsek') return null
          return DecorationSet.create(stav.doc, [Decoration.node(0, prvy.nodeSize, { class: 'prazdny', 'data-napoveda': txt().editor.piste })])
        },
      },
    })

  function ohlas(stav: EditorState) {
    const vyber = druhVyberu(stav)
    const { from, to, empty } = stav.selection
    const ma = (meno: 'tucne' | 'kurziva') => {
      const z = schema.marks[meno]!
      return empty ? !!z.isInSet(stav.storedMarks ?? stav.selection.$from.marks()) : stav.doc.rangeHasMark(from, to, z)
    }
    nastroje({
      druh: vyber?.druh,
      uroven: vyber?.uroven ?? 0,
      tucne: ma('tucne'),
      kurziva: ma('kurziva'),
      vZozname: vybraneBloky(stav).some(({ blok }) => jeVZozname(blok.type.name)),
      krokSpat: canUndo(stav),
      krokZnova: canRedo(stav),
    })
  }

  const PRIKAZY: Readonly<Record<Nastroj, Command>> = {
    tucne: toggleMark(schema.marks.tucne!),
    kurziva: toggleMark(schema.marks.kurziva!),
    // Nadpis má dve veľkosti: prvé ťuknutie veľký, druhé menší, tretie obyčajný text.
    nadpis: (s, p) => {
      const v = druhVyberu(s)
      return v?.druh === 'nadpis' ? prepniBlok('nadpis', { uroven: 2 })(s, p) : prepniBlok('nadpis', { uroven: 1 })(s, p)
    },
    bod: prepniBlok('bod'),
    cislo: prepniBlok('cislo'),
    uloha: prepniBlok('uloha'),
    odsadit: odsad(1),
    predsadit: odsad(-1),
    krokSpat: undo,
    krokZnova: redo,
  }

  export function pouzi(nastroj: Nastroj): void {
    if (!pohlad?.editable) return
    PRIKAZY[nastroj](pohlad.state, pohlad.dispatch, pohlad)
    pohlad.focus()
  }

  /** Text na koniec poznámky ako ďalší riadok, bez toho, aby sa pohol kurzor (pole „Pridať“ na lístku). */
  export function pridajRiadok(text: string): boolean {
    if (!pohlad?.editable) return false
    otvorena.oznamPisanie()
    pridajNaKoniec(text)(pohlad.state, pohlad.dispatch)
    pohlad.dom.lastElementChild?.scrollIntoView({ block: 'nearest' })
    return true
  }

  export function zaostri(): void {
    if (!pohlad?.editable) return
    naKoniec(pohlad.state, pohlad.dispatch)
    pohlad.focus()
  }

  onMount(() => {
    const doc = otvorena.dokument as LoroDoc
    const telo = otvorena.kontajner as LoroMap
    const citanie = otvorena.lenNaCitanie || !poznaTelo(telo.toJSON(), znackyTela(telo))
    lenCitanie(citanie)

    const kroky = new UndoManager(doc, { excludeOriginPrefixes: ['sys:init', 'jadro:'], mergeInterval: 600, maxUndoSteps: 200 })
    pohlad = new EditorView(miesto, {
      state: EditorState.create({
        schema,
        plugins: [
          LoroSyncPlugin({ doc: doc as never, containerId: telo.id }),
          LoroUndoPlugin({ doc, undoManager: kroky }),
          skratky(),
          napoveda(),
          keymap({
            'Mod-z': undo,
            'Mod-y': redo,
            'Mod-Shift-z': redo,
            'Mod-b': PRIKAZY.tucne,
            'Mod-i': PRIKAZY.kurziva,
            'Mod-Enter': prepniHotovo,
            Enter: novyRiadok,
            'Shift-Enter': novyRiadok,
            Backspace: zrusZnacku,
            // Mimo zoznamu Tab normálne opustí editor, aby sa v ňom nikto s klávesnicou nezasekol.
            Tab: odsad(1),
            'Shift-Tab': odsad(-1),
          }),
          keymap({ ...baseKeymap, Backspace: chainCommands(zrusZnacku, baseKeymap.Backspace!) }),
        ],
      }),
      editable: () => !citanie,
      attributes: () => ({
        class: 'telo-poznamky',
        role: 'textbox',
        'aria-multiline': 'true',
        'aria-label': txt().editor.text,
        spellcheck: 'true',
        lang: txt().kod,
      }),
      nodeViews: { uloha: riadokUlohy },
      // Schránka: vlastné čistenie namiesto všeobecného prevodu HTML. DOMParser stránku len prečíta,
      // skripty v nej nespustí a nič z nej nenačíta.
      handlePaste: (p, udalost) => {
        const html = udalost.clipboardData?.getData('text/html') ?? ''
        const text = udalost.clipboardData?.getData('text/plain') ?? ''
        const zHtml = html ? blokyZHtml(new DOMParser().parseFromString(html, 'text/html').body) : []
        const bloky = zHtml.length ? zHtml : text ? blokyZTextu(text) : []
        if (bloky.length === 0) return true
        otvorena.oznamPisanie()
        p.dispatch(p.state.tr.replaceSelection(rez(bloky)).scrollIntoView())
        return true
      },
      // Pretiahnutie myšou ide cez všeobecnú cestu, čistí sa rovnako.
      transformPastedHTML: (html) => html.replaceAll('data-pm-slice', 'data-x'),
      clipboardParser: { parseSlice: (dom: HTMLElement) => rez(blokyZHtml(dom)) } as never,
      clipboardTextParser: (text) => rez(blokyZTextu(text)),
      clipboardTextSerializer: (r) => {
        const v: string[] = []
        r.content.forEach((b) => {
          const zaciatok = '  '.repeat(Number(b.attrs.odsadenie ?? 0))
          const znak = b.type.name === 'bod' ? '- ' : b.type.name === 'cislo' ? '1. ' : b.type.name === 'uloha' ? (b.attrs.hotovo ? '- [x] ' : '- [ ] ') : ''
          v.push((r.content.childCount === 1 && r.openStart > 0 ? '' : zaciatok + znak) + b.textContent)
        })
        return v.join('\n')
      },
      dispatchTransaction(tr) {
        const p = pohlad
        if (!p) return
        const novy = p.state.apply(tr)
        p.updateState(novy)
        ohlas(novy)
      },
      handleDOMEvents: {
        beforeinput: (p, e) => {
          otvorena.oznamPisanie()
          // Klávesnica telefónu neposiela Backspace ako kláves. Na začiatku riadka by prehliadač premiestnil text mimo neho.
          if (e.inputType !== 'deleteContentBackward' || !e.cancelable || !zrusZnacku(p.state, p.dispatch)) return false
          e.preventDefault()
          return true
        },
        keydown: (_p, e) => {
          if (e.key.length === 1 || e.key === 'Enter' || e.key === 'Backspace') otvorena.oznamPisanie()
          return false
        },
        compositionupdate: () => {
          otvorena.oznamPisanie()
          return false
        },
      },
    })
    untrack(() => pohlad && ohlas(pohlad.state))

    return () => {
      pohlad?.destroy()
      pohlad = undefined
      kroky.free()
    }
  })
</script>

<div class="editor" bind:this={miesto}></div>

<style>
  .editor {
    display: flex;
    flex: 1;
    flex-direction: column;
  }
  .editor :global(.telo-poznamky) {
    flex: 1;
    min-height: 40vh;
    padding: 0 var(--m-4) var(--m-7) 0;
    outline: none;
    counter-reset: c0 c1 c2 c3 c4;
    white-space: pre-wrap;
    overflow-wrap: break-word;
    word-break: break-word;
    font-size: 1.125rem;
    line-height: 1.6;
  }
  /* Obsah sa začína za červenou čiarou; značky odrážok stoja na okraji. */
  .editor :global(.telo-poznamky > *) {
    position: relative;
    margin: 0;
    padding: 3px 0 3px calc(var(--okraj) + var(--m-2));
  }
  .editor :global(h2) {
    padding-top: var(--m-4);
    font-size: 1.42rem;
    font-weight: 640;
    line-height: 1.3;
    letter-spacing: -0.012em;
  }
  .editor :global(h3) {
    padding-top: var(--m-3);
    font-size: 1.18rem;
    font-weight: 620;
  }
  .editor :global(.telo-poznamky > :first-child) {
    padding-top: 3px;
  }
  .editor :global([data-o='1']) { margin-left: 44px; }
  .editor :global([data-o='2']) { margin-left: 74px; }
  .editor :global([data-o='3']) { margin-left: 104px; }
  .editor :global([data-o='4']) { margin-left: 134px; }

  .editor :global(.bod::before) {
    content: '';
    position: absolute;
    top: calc(3px + 0.8em - 4px);
    left: calc(var(--okraj) - 26px);
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: var(--pero);
  }
  .editor :global(.bod:not([data-o='0'])::before) {
    border: 2px solid var(--pero);
    background: transparent;
  }

  .editor :global(.cislo::before) {
    position: absolute;
    left: calc(var(--okraj) - 48px);
    width: 38px;
    color: var(--pero);
    font-weight: 620;
    font-variant-numeric: tabular-nums;
    text-align: right;
  }
  .editor :global(.cislo[data-o='0']) { counter-increment: c0; counter-reset: c1 c2 c3 c4; }
  .editor :global(.cislo[data-o='1']) { counter-increment: c1; counter-reset: c2 c3 c4; }
  .editor :global(.cislo[data-o='2']) { counter-increment: c2; counter-reset: c3 c4; }
  .editor :global(.cislo[data-o='3']) { counter-increment: c3; counter-reset: c4; }
  .editor :global(.cislo[data-o='4']) { counter-increment: c4; }
  .editor :global(.cislo[data-o='0']::before) { content: counter(c0) '.'; }
  .editor :global(.cislo[data-o='1']::before) { content: counter(c1) '.'; }
  .editor :global(.cislo[data-o='2']::before) { content: counter(c2) '.'; }
  .editor :global(.cislo[data-o='3']::before) { content: counter(c3) '.'; }
  .editor :global(.cislo[data-o='4']::before) { content: counter(c4) '.'; }
  .editor :global(p),
  .editor :global(h2),
  .editor :global(h3),
  .editor :global(.bod[data-o='0']),
  .editor :global(.uloha[data-o='0']) {
    counter-reset: c0 c1 c2 c3 c4;
  }

  .editor :global(.uloha > button) {
    position: absolute;
    top: calc(3px + 0.8em - 22px);
    left: calc(var(--okraj) - 48px);
    width: 44px;
    height: 44px;
    padding: 0;
    border: 0;
    background: none;
  }
  .editor :global(.uloha > button::before) {
    content: '';
    position: absolute;
    inset: 10px;
    border: 2px solid var(--obrys);
    border-radius: 7px;
    background: var(--papier);
    transition: background-color var(--rychlo);
  }
  .editor :global(.uloha > button[aria-checked='true']::before) {
    border-color: var(--pero);
    background: var(--pero);
  }
  .editor :global(.uloha > button[aria-checked='true']::after) {
    content: '';
    position: absolute;
    top: 14px;
    left: 18px;
    width: 7px;
    height: 12px;
    border: solid var(--na-pere);
    border-width: 0 2.5px 2.5px 0;
    transform: rotate(43deg);
  }
  .editor :global(.uloha[data-hotovo='true'] > div) {
    color: var(--text-3);
    text-decoration: line-through;
    text-decoration-thickness: 1.5px;
  }
  .editor :global(.prazdny::before) {
    content: attr(data-napoveda);
    position: absolute;
    color: var(--text-3);
    pointer-events: none;
  }
  .editor :global(strong) {
    font-weight: 620;
  }
</style>
