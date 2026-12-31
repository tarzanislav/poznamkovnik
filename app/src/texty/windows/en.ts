// SPDX-License-Identifier: MPL-2.0
import type { TextyWindows } from './sk'

export const en: TextyWindows = {
  ponuka: { otvorit: 'Open', listky: 'Show desktop notes', ukoncit: 'Quit (reminders won’t ring)' },
  zavrete: 'Still running next to the clock so your reminders can ring. To quit, right-click its icon.',

  listok: {
    prilepit: 'Stick to the desktop',
    zlozit: 'Take off the desktop',
    zlozitVsetky: 'Take all notes off',
    pridatRiadok: 'Add a line',
    kresba: 'Picture',
    bezKresby: 'No picture',
    pridatPripomienku: 'Add a reminder',
    ziadnePripomienky: 'Nothing for the next seven days.',
    ziadneDni: 'Nothing in the next 60 days.',
    nadpis: 'Notes on the desktop',
    akoPrilepit: 'Pin a note or a shopping list from its three-dot menu.',
    plno: (n) => `The desktop holds up to ${n} notes. Take one off first.`,
    meno: 'Desktop note',
    posunut: 'Move the note. Use the arrow keys to move it, with Shift to resize it.',
    nastavenie: 'Colour and more options',
    otvorit: 'Open in Poznámkovník',
    poZapnuti: 'After you turn on the computer, your notes will be on the desktop only if Poznámkovník starts with Windows.',
    zapnut: 'Turn on',
    neulozene: 'This is not saved yet. Leave the note on the desktop, it keeps trying.',
    fotky: (n) => (n === 1 ? 'The photo is in Poznámkovník' : `The photos (${n}) are in Poznámkovník`),
  },

  nastavenie: {
    nadpis: 'On this computer',
    spustanie: 'Start with Windows',
    spustaniePopis: 'After you sign in, it opens quietly next to the clock and your reminders ring.',
    spustanieNejde: 'That didn’t work. This computer may not allow it.',
    zvuk: 'Notification sound',
    zvukPopis: 'Without sound, notifications just appear, and new things on a note blink softly until you touch it.',
    skratka: 'Write from anywhere',
    skratkaPopis: (skratka) => `${skratka} opens a quick note, even while you’re working in another program.`,
    zmenit: 'Change the shortcut',
    stlac: 'Press the new shortcut: Shift, with Ctrl or Alt, plus a letter, a digit or the space bar. Esc cancels.',
    obsadena: (skratka) => `Another program already uses ${skratka}. Choose a different one.`,
    nehodiSa: 'This shortcut can’t be used. It needs Shift, with Ctrl or Alt, plus a letter, a digit or the space bar.',
    priHodinach: 'Closing the window doesn’t quit Poznámkovník. It stays next to the clock, sometimes under the small arrow. To quit, right-click its icon.',
    medzernik: 'Space',
    zInehoProgramu: 'Quick note from another program',
  },

  verzia: {
    nadpis: 'New version',
    text: 'On Windows it doesn’t update itself yet. Download the newer one from our page and install it over this one. Your notes will stay.',
  },

  dorucenie: {
    prepinac: 'Alert me even when the window is closed',
    prepinacPopis: 'As long as Poznámkovník is running next to the clock. Once you quit it, it stays silent. Applies to this device.',
    ponuka: 'Poznámkovník can alert you even when its window is closed. Just turn it on here.',
    nepodariloSa: 'Alerts could not be turned on. Try again.',
    vTelefone: 'It will ring as long as Poznámkovník is running, even with the window closed. Once you quit it, it stays silent.',
    vTelefoneNepresne: 'It will ring as long as Poznámkovník is running, even with the window closed. Once you quit it, it stays silent.',
    neskor: 'It will ring if Poznámkovník is running at that time.',
    preco: { telefon_odmietnute: 'Alerts from Poznámkovník are turned off in Windows. Turn them on in Windows settings, under notifications.' },
    nastaveniaTelefonu: 'Open Windows settings',
    ineZariadenie: 'A reminder from another device gets here within a quarter of an hour, if there is internet.',
  },
}
