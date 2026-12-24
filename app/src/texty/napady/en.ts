// SPDX-License-Identifier: MPL-2.0

import { tvarDvoch } from '../mnozne'
import type { TextyNapadov } from './sk'

export const en: TextyNapadov = {
  lenTy: 'Only you can see this. Your family won’t see your ideas.',
  stavy: { novy: 'New', rozpracovany: 'In progress', hotovy: 'Done' },
  prazdne: {
    nadpis: 'What’s on your mind?',
    text: 'Write it in one sentence. No title or notebook needed.',
    novy: 'Nothing new is waiting here.',
    rozpracovany: 'When you start on an idea, you’ll find it here.',
    hotovy: 'Whatever you finish stays here as a keepsake.',
  },
  zapis: {
    pole: 'New idea',
    priklad: 'A garden on the balcony',
    podobne: 'You already have something similar',
    pridany: 'Idea saved',
  },

  okno: {
    nadpis: 'Idea',
    text: 'What came to mind',
    chybaText: 'Write at least one word.',
    stav: 'How it’s going',
    pripomen: 'I’ll remind you',
    tyzden: 'In a week',
    mesiac: 'In a month',
    prazdniny: 'In the summer holidays',
    zapisany: (kedy) => `Written ${kedy}`,
    rozpracovat: 'Work on it in a note',
    poznamka: 'Open the note',
    zahodit: 'Discard',
    zahodeny: 'The idea is in the trash',
    vPoznamke: 'The idea is now a note',
  },

  prezretie: {
    nadpis: 'What came to mind this week',
    caka: (n) => `${n} new ${tvarDvoch(n, 'idea', 'ideas')} to look through`,
    ponechat: 'Keep',
    rozpracovat: 'Work on it',
    zahodit: 'Discard',
    pre: (co, text) => `${co}: ${text}`,
    neskor: 'Not now',
    prezriet: 'Look through',
  },

  spomienka: {
    nadpis: 'Do you remember?',
    zavriet: 'Don’t show again today',
    prepinac: 'Bring back older ideas',
    prepinacPopis: 'The Overview sometimes shows one older idea, at most once a day.',
  },

  rychly: {
    kam: 'Where it belongs',
    ciele: { poznamka: 'Note', pripomienka: 'Reminder', nakup: 'Shopping', napad: 'Idea', den: 'Special day', vydavok: 'Expense' },
    veci: (n) => `${n} ${tvarDvoch(n, 'item', 'items')}`,
    doplnit: 'Add to a note',
    doplnitKam: 'The text goes to the end of the note you choose.',
    doplnene: (nazov) => `Added to the end of: ${nazov}`,
    ziadna: 'We found no such note. Try another word.',
  },

  diktovanie: {
    tlacidlo: 'Dictate',
    iphone: 'Tap the microphone at the bottom of the keyboard.',
    android: 'Tap the microphone on your phone’s keyboard.',
    windows: 'Press the Windows and H keys together.',
    mac: 'In the Edit menu, choose “Start Dictation”.',
    spracuje: 'Your device turns speech into text according to its own settings, possibly over the internet. Poznámkovník never gets the sound.',
    prepinac: 'Dictation button',
    prepinacPopis: 'Shows where the microphone is in quick notes and ideas. Applies to this device.',
  },
}
