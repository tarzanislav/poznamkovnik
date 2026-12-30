// SPDX-License-Identifier: MPL-2.0
import { tvarDvoch } from '../mnozne'
import type { TextyFotiek } from './sk'

export const de: TextyFotiek = {
  vidiRodina: 'Die Familie sieht ein verkleinertes Foto. Das größere bleibt nur auf diesem Gerät.',
  vidiaDospeli: 'Die Erwachsenen sehen ein verkleinertes Foto. Das größere bleibt nur auf diesem Gerät.',
  vidimJa: 'Auf deinen anderen Geräten ist ein verkleinertes Foto. Das größere bleibt nur auf diesem.',
  zmensena: 'Das ist ein verkleinertes Foto. Das größere ist auf dem Gerät, auf dem es hinzugefügt wurde.',
  lenTu: 'Dieses Foto ist nur auf diesem Gerät. Niemand sonst sieht es.',
  bezMiesta: 'Dieses Foto ist vorerst nur hier, der Platz für Fotos ist voll. Sobald etwas frei wird, wird es von selbst gesendet.',
  neprisla: 'Das Foto ist hier noch nicht angekommen.',
  inde: 'Das Foto ist nur auf dem Gerät gespeichert, auf dem es hinzugefügt wurde.',

  otvorit: (n, spolu) => (spolu === 1 ? 'Foto öffnen' : `Foto ${n} von ${spolu} öffnen`),
  poradie: (n, spolu) => (spolu === 1 ? 'Foto' : `Foto ${n} von ${spolu}`),
  priblizit: 'Vergrößern',
  oddialit: 'Verkleinern',
  otocit: 'Nach rechts drehen',
  ulozit: 'Foto speichern',
  ulozena: 'Das Foto ist gespeichert',
  dalsia: 'Nächstes Foto',
  predosla: 'Voriges Foto',
  poslatRodine: 'Auch der Familie zeigen',
  poslatDospelym: 'Auch den Erwachsenen zeigen',
  poslatMne: 'Auch an meine Geräte senden',
  poslana: 'Das Foto wird an die anderen gesendet',

  odstranit: 'Foto entfernen',
  odstranitOtazka: 'Foto entfernen?',
  odstranitText: 'Es verschwindet auch bei den anderen und lässt sich nicht zurückholen.',

  fotkaReceptu: 'Foto zum Rezept',
  pridat: 'Foto hinzufügen',
  vybrat: 'Foto auswählen',
  odfotitInu: 'Anderes Foto aufnehmen',
  vybratInu: 'Anderes Foto auswählen',
  vymenitOtazka: 'Foto ersetzen?',
  vymenitText: 'Das bisherige verschwindet auch bei den anderen und lässt sich nicht zurückholen.',
  vymenit: 'Ersetzen',

  neotvorila: 'Das Foto ließ sich nicht öffnen. Nimm es noch einmal auf oder wähle ein anderes.',
  naraz: (n) => `Auf einmal gehen höchstens ${n} ${tvarDvoch(n, 'Foto', 'Fotos')}. Füge die übrigen danach hinzu.`,
  vPoznamke: (n) => `In einer Notiz können höchstens ${n} ${tvarDvoch(n, 'Foto', 'Fotos')} sein.`,
  lenObrazky: 'Hier lassen sich nur Fotos und Bilder hinzufügen.',
  plno: 'Der Platz für Fotos ist voll. Das Foto ist auf diesem Gerät geblieben und wird an die anderen gesendet, sobald Platz frei wird.',
  plnoRada: 'Es hilft, alte Fotos aus Notizen und Rezepten zu entfernen. Der Platz wird nach 30 Tagen frei.',
}
