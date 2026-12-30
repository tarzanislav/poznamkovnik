// SPDX-License-Identifier: MPL-2.0
// DOČASNÉ, len na meranie (0015, „čo overiť prototypom“): lístok ako samostatná stránka s vlastnou knižnicou Loro a editorom.
import './styl/tokeny.css'
import './styl/zaklad.css'
import { mount } from 'svelte'
import { kniznica } from './lib/loro'

if (location.pathname === '/prototyp.html') void (async () => {
  await kniznica.priprav()
  const { LoroDoc, LoroList, LoroMap } = await import('loro-crdt')
  const { default: Editor } = await import('./moduly/poznamky/editor/Editor.svelte')
  const doc = new LoroDoc()
  const telo = doc.getMap('telo')
  telo.set('nodeName', 'telo')
  telo.setContainer('attributes', new LoroMap())
  const odsek = telo.setContainer('children', new LoroList()).insertContainer(0, new LoroMap())
  odsek.set('nodeName', 'odsek')
  odsek.setContainer('attributes', new LoroMap())
  odsek.setContainer('children', new LoroList())
  doc.commit()
  const nic = { subscribe: () => () => {}, hodnota: () => 0, nacitane: () => true, pripravene: async () => 0 }
  mount(Editor, {
    target: document.getElementById('app')!,
    props: {
      otvorena: { id: 'x', dokument: doc, kontajner: telo, lenNaCitanie: false, cakajuceZmeny: nic, pouziCakajuce: async () => {}, oznamPisanie() {}, prijmi: async () => {}, zatvor: async () => {} },
      nastroje: () => {},
      lenCitanie: () => {},
    },
  })
  document.title = 'hotovo'
})()
