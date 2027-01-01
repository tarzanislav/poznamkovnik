// SPDX-License-Identifier: MPL-2.0
import { tvarDvoch } from '../mnozne'
import type { TextyPridania } from './sk'

export const de: TextyPridania = {
  ciele: { spolocna: 'Gemeinsame Pinnwand', moja: 'Meine Pinnwand', nastenka: 'Pinnwand', nakup: 'Einkauf', poznamka: 'Notiz', pripomienka: 'Erinnerung', recept: 'Rezept' },
  vidi: { rodina: 'sieht die Familie', ja: 'nur ich' },
  coZToho: 'Was davon',
  formy: { odkaz: 'Link', kod: 'Code', text: 'Text', fotka: 'Foto' },
  fotiek: (n: number) => `${n} ${tvarDvoch(n, 'Foto', 'Fotos')}`,
  pozera: 'Das Foto wird auf einen Code geprüft…',
  uklada: 'Wird gespeichert…',
  upravitText: 'Text ändern',
  upravit: 'Ändern',
  hotovo: { spolocna: 'Hängt an der gemeinsamen Pinnwand', moja: 'Hängt an deiner Pinnwand', poznamka: 'Steht in den Notizen', pripomienka: (kedy: string) => `Erinnerung: ${kedy}`, recept: 'Steht in den Rezepten' },
  nic: 'Nichts wurde hinzugefügt',
  otvoritZnova: 'Noch mal wählen',
  vlozit: 'Kopiertes einfügen',
  vybrat: 'Foto auswählen',
  prazdna: 'Es ist nichts kopiert.',
  podrz: 'Halte den Finger im Feld und wähle Einfügen.',
  stlac: (klaves: string) => `Klicke ins Feld und drücke ${klaves} + V.`,
  pusti: 'Hier loslassen',
  neznamy: 'Hier passt ein Link, Text oder Bild hin.',
  ako: 'So kommt etwas hierher',
  android: ['Tippe in einer beliebigen App auf Teilen und wähle Poznámkovník.', 'Dann tippe an, wohin es soll. Fertig.', 'Beim QR-Code genügt ein Foto oder Screenshot, er wird von selbst gelesen.'],
  iphone: ['Tippe bei einem Link, Text oder Foto auf Kopieren.', 'Tippe hier auf „An die Pinnwand“ und dann auf „Kopiertes einfügen“.', 'Beim QR-Code genügt ein Foto oder ein kopierter Screenshot, er wird von selbst gelesen.'],
  pocitac: (klaves: string) => [`Kopiere einen Link, Text oder ein Bild und drücke hier ${klaves} + V.`, 'Oder ziehe es mit der Maus direkt hierher.', 'Ein QR-Code auf einem Bild wird von selbst gelesen.'],
}
