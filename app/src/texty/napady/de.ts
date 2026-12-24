// SPDX-License-Identifier: MPL-2.0

import { tvarDvoch } from '../mnozne'
import type { TextyNapadov } from './sk'

export const de: TextyNapadov = {
  lenTy: 'Das siehst nur du. Deine Familie sieht deine Ideen nicht.',
  stavy: { novy: 'Neu', rozpracovany: 'In Arbeit', hotovy: 'Fertig' },
  prazdne: {
    nadpis: 'Was ist dir gerade eingefallen?',
    text: 'Schreib es in einem Satz auf. Titel und Heft braucht es nicht.',
    novy: 'Hier wartet nichts Neues.',
    rozpracovany: 'Wenn du mit einer Idee anfängst, findest du sie hier.',
    hotovy: 'Was du fertig machst, bleibt hier als Erinnerung.',
  },
  zapis: {
    pole: 'Neue Idee',
    priklad: 'Ein Garten auf dem Balkon',
    podobne: 'Etwas Ähnliches hast du schon',
    pridany: 'Die Idee ist notiert',
  },

  okno: {
    nadpis: 'Idee',
    text: 'Was dir eingefallen ist',
    chybaText: 'Schreib wenigstens ein Wort.',
    stav: 'Wie es steht',
    pripomen: 'Ich erinnere dich',
    tyzden: 'In einer Woche',
    mesiac: 'In einem Monat',
    prazdniny: 'In den Sommerferien',
    zapisany: (kedy) => `Notiert ${kedy}`,
    rozpracovat: 'In einer Notiz ausarbeiten',
    poznamka: 'Notiz öffnen',
    zahodit: 'Verwerfen',
    zahodeny: 'Die Idee ist im Papierkorb',
    vPoznamke: 'Aus der Idee ist eine Notiz geworden',
  },

  prezretie: {
    nadpis: 'Was dir diese Woche eingefallen ist',
    caka: (n) => `${n} neue ${tvarDvoch(n, 'Idee', 'Ideen')} zum Durchsehen`,
    ponechat: 'Behalten',
    rozpracovat: 'Ausarbeiten',
    zahodit: 'Verwerfen',
    pre: (co, text) => `${co}: ${text}`,
    neskor: 'Jetzt nicht',
    prezriet: 'Durchsehen',
  },

  spomienka: {
    nadpis: 'Weißt du noch?',
    zavriet: 'Heute nicht mehr zeigen',
    prepinac: 'An ältere Ideen erinnern',
    prepinacPopis: 'Die Übersicht zeigt manchmal eine ältere Idee, höchstens einmal am Tag.',
  },

  rychly: {
    kam: 'Wohin damit',
    ciele: { poznamka: 'Notiz', pripomienka: 'Erinnerung', nakup: 'Einkauf', napad: 'Idee', den: 'Wichtiger Tag', vydavok: 'Ausgabe' },
    veci: (n) => `${n} ${tvarDvoch(n, 'Sache', 'Sachen')}`,
    doplnit: 'Zu einer Notiz hinzufügen',
    doplnitKam: 'Der Text kommt ans Ende der Notiz, die du auswählst.',
    doplnene: (nazov) => `Am Ende ergänzt: ${nazov}`,
    ziadna: 'So eine Notiz haben wir nicht gefunden. Versuch ein anderes Wort.',
  },

  diktovanie: {
    tlacidlo: 'Diktieren',
    iphone: 'Tippe unten auf der Tastatur auf das Mikrofon.',
    android: 'Tippe auf der Tastatur des Handys auf das Mikrofon.',
    windows: 'Drücke die Tasten Windows und H gleichzeitig.',
    mac: 'Wähle im Menü Bearbeiten „Diktat starten“.',
    spracuje: 'Die Sprache verarbeitet das Gerät nach seinen Einstellungen, vielleicht auch über das Internet. Poznámkovník bekommt den Ton nicht.',
    prepinac: 'Taste zum Diktieren',
    prepinacPopis: 'Zeigt bei Schnellnotiz und Ideen, wo das Mikrofon ist. Gilt für dieses Gerät.',
  },
}
