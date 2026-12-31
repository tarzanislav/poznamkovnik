// SPDX-License-Identifier: MPL-2.0
import type { TextyWindows } from './sk'

export const de: TextyWindows = {
  ponuka: { otvorit: 'Öffnen', listky: 'Zettel anzeigen', ukoncit: 'Beenden (Erinnerungen melden sich nicht)' },
  zavrete: 'Läuft neben der Uhr weiter, damit sich Erinnerungen melden. Zum Beenden klicke mit der rechten Maustaste auf das Symbol.',

  listok: {
    prilepit: 'An den Desktop heften',
    zlozit: 'Vom Desktop nehmen',
    zlozitVsetky: 'Alle Zettel abnehmen',
    pridatRiadok: 'Zeile hinzufügen',
    kresba: 'Bild',
    bezKresby: 'Ohne Bild',
    pridatPripomienku: 'Erinnerung hinzufügen',
    ziadnePripomienky: 'Die nächsten sieben Tage hast du frei.',
    ziadneDni: 'In den nächsten 60 Tagen steht nichts an.',
    nadpis: 'Zettel auf dem Desktop',
    akoPrilepit: 'Notizen und Einkaufslisten heftest du über ihre drei Punkte an.',
    plno: (n) => `Auf den Desktop passen höchstens ${n} Zettel. Nimm zuerst einen ab.`,
    meno: 'Zettel auf dem Desktop',
    posunut: 'Zettel verschieben. Mit den Pfeiltasten verschiebst du ihn, mit Umschalt änderst du seine Größe.',
    nastavenie: 'Farbe und weitere Optionen',
    otvorit: 'In Poznámkovník öffnen',
    poZapnuti: 'Nach dem Einschalten des Computers sind die Zettel nur da, wenn Poznámkovník mit Windows startet.',
    zapnut: 'Einschalten',
    neulozene: 'Das ist noch nicht gespeichert. Lass den Zettel auf dem Desktop, es wird weiter versucht.',
    fotky: (n) => (n === 1 ? 'Das Foto ist in Poznámkovník' : `Die Fotos (${n}) sind in Poznámkovník`),
  },

  nastavenie: {
    nadpis: 'Auf diesem Computer',
    spustanie: 'Mit Windows starten',
    spustaniePopis: 'Nach dem Anmelden öffnet sich die App still neben der Uhr und die Erinnerungen melden sich.',
    spustanieNejde: 'Das hat nicht geklappt. Vielleicht erlaubt es dieser Computer nicht.',
    zvuk: 'Ton bei Mitteilungen',
    zvukPopis: 'Ohne Ton erscheint die Mitteilung nur, und Neues auf dem Zettel blinkt sanft, bis du ihn berührst.',
    skratka: 'Von überall schreiben',
    skratkaPopis: (skratka) => `${skratka} öffnet die Schnellnotiz, auch wenn du gerade in einem anderen Programm arbeitest.`,
    zmenit: 'Tastenkürzel ändern',
    stlac: 'Drücke das neue Tastenkürzel: Umschalt, dazu Strg oder Alt und noch einen Buchstaben, eine Ziffer oder die Leertaste. Esc bricht ab.',
    obsadena: (skratka) => `${skratka} benutzt schon ein anderes Programm. Wähle ein anderes Tastenkürzel.`,
    nehodiSa: 'Dieses Tastenkürzel geht nicht. Nötig sind Umschalt, dazu Strg oder Alt und noch ein Buchstabe, eine Ziffer oder die Leertaste.',
    priHodinach: 'Wenn du das Fenster schließt, läuft Poznámkovník weiter. Das Symbol bleibt neben der Uhr, manchmal unter dem kleinen Pfeil. Zum Beenden klicke mit der rechten Maustaste darauf.',
    medzernik: 'Leertaste',
    zInehoProgramu: 'Schnellnotiz aus einem anderen Programm',
  },

  verzia: {
    nadpis: 'Neue Version',
    text: 'Unter Windows aktualisiert sich die App noch nicht von selbst. Die neuere lädst du auf unserer Seite herunter und installierst sie über diese. Deine Notizen bleiben.',
  },

  dorucenie: {
    prepinac: 'Auch melden, wenn das Fenster geschlossen ist',
    prepinacPopis: 'Solange Poznámkovník neben der Uhr läuft. Wenn du es beendest, meldet es sich nicht. Gilt für dieses Gerät.',
    ponuka: 'Poznámkovník kann sich auch melden, wenn sein Fenster geschlossen ist. Du musst es nur hier einschalten.',
    nepodariloSa: 'Die Mitteilungen ließen sich nicht einschalten. Versuche es noch einmal.',
    vTelefone: 'Meldet sich, solange Poznámkovník läuft, auch bei geschlossenem Fenster. Wenn du es beendest, meldet es sich nicht.',
    vTelefoneNepresne: 'Meldet sich, solange Poznámkovník läuft, auch bei geschlossenem Fenster. Wenn du es beendest, meldet es sich nicht.',
    neskor: 'Meldet sich, wenn Poznámkovník dann läuft.',
    preco: { telefon_odmietnute: 'Mitteilungen von Poznámkovník sind in Windows ausgeschaltet. Du schaltest sie in den Windows-Einstellungen bei den Benachrichtigungen ein.' },
    nastaveniaTelefonu: 'Windows-Einstellungen öffnen',
    ineZariadenie: 'Eine Erinnerung von einem anderen Gerät kommt innerhalb einer Viertelstunde hier an, wenn es Internet gibt.',
  },
}
