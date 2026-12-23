// SPDX-License-Identifier: MPL-2.0
import { tvarDvoch } from '../mnozne'
import type { TextyPripomienok } from './sk'

const s = (n: number, jeden: string, viac: string) => `${n} ${tvarDvoch(n, jeden, viac)}`
const PORADIE: Readonly<Record<number, string>> = { 1: 'first', 2: 'second', 3: 'third', 4: 'fourth' }
/** 1st, 2nd, 3rd, 11th, 21st. */
const radova = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' }[n % 10] ?? 'th')}`

export const en: TextyPripomienok = {
  pripomienky: 'Reminders',
  terminy: 'Deadlines',
  prazdneNadpis: 'Nothing here yet',
  prazdneText: 'Write what and when, for example “tomorrow 7:00 bring the costume”.',
  prazdneTerminyNadpis: 'Nothing here yet',
  prazdneTerminyText: 'This is for things that run out: car inspection, insurance, passport, warranty. Write for example “passport 15 March”.',
  vsetkoVybavene: 'Everything’s done',
  skupiny: { zmeskane: 'Missed', dnes: 'Today', zajtra: 'Tomorrow', neskor: 'Later', vybavene: 'Done', do30: 'Within 30 days' },

  zapis: {
    pripomienka: 'New reminder',
    termin: 'New deadline',
    prikladPripomienky: 'tomorrow 7:00 bring the costume',
    prikladTerminu: 'passport 15 March 2027',
    kedy: 'When?',
    ktoryDen: 'Which day?',
    ktoryCas: 'What time?',
    akoCasto: 'How often?',
    vyber: 'Tap the one that’s right.',
    chybaNazov: 'Write what you want to be reminded of too.',
    uzBolo: 'This time has already passed. Change it.',
    zmenit: (co) => `Change: ${co}`,
    ulozene: (kedy) => `Reminder set: ${kedy}`,
    terminUlozeny: (kedy) => `Deadline: ${kedy}`,
  },

  cas: {
    dnes: 'today',
    zajtra: 'tomorrow',
    celyDen: 'all day',
    sHodinou: (den, hodina) => `${den} ${hodina}`,
    dni: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
    dniSkratky: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
    ostava: (dni) => (dni === 0 ? 'today' : dni === 1 ? 'tomorrow' : `in ${s(dni, 'day', 'days')}`),
    po: (dni) => `${s(dni, 'day', 'days')} overdue`,
  },

  opakovanie: {
    nadpis: 'Repeat',
    nie: 'Don’t repeat',
    dni: (n) => (n === 1 ? 'every day' : `every ${n} days`),
    tyzdne: (n) => (n === 1 ? 'every week' : `every ${n} weeks`),
    mesiace: (n) => (n === 1 ? 'every month' : `every ${n} months`),
    roky: (n) => (n === 1 ? 'every year' : `every ${n} years`),
    pracovne: 'every weekday',
    poradie: (poradie, _den, meno) => `${PORADIE[poradie] ?? 'last'} ${meno}`,
    denVMesiaci: (den) => (den === -1 ? 'last day' : `on the ${radova(den)}`),
    ine: 'repeats',
  },

  predstih: {
    nadpis: 'Alert me',
    vcas: 'At that time',
    rano: 'At 8:00 in the morning',
    minut: (n) => `${s(n, 'minute', 'minutes')} before`,
    hodin: (n) => (n === 1 ? 'an hour before' : `${n} hours before`),
    dni: (n) => (n === 1 ? 'a day before' : `${n} days before`),
    tyzden: 'a week before',
  },

  detail: {
    pripomienka: 'Reminder',
    termin: 'Deadline',
    co: 'What to remind you of',
    coTermin: 'Name',
    den: 'Day',
    cas: 'Time',
    celyDen: 'All day',
    celyDenPopis: 'No exact time',
    rano: 'Morning',
    vecer: 'Evening',
    oTyzden: 'In a week',
    kategoria: 'Kind',
    miesto: 'Place',
    miestoPriklad: 'For example 4 Forest Road',
    vziat: 'What to bring',
    vziatPriklad: 'For example insurance card',
    poVybaveni: 'Once it’s done',
    znova: (mesiacov) => (mesiacov % 12 === 0 ? `Again in ${s(mesiacov / 12, 'year', 'years')}` : `Again in ${s(mesiacov, 'month', 'months')}`),
    raz: 'It doesn’t repeat',
    poznamka: 'Note',
    zoznam: 'Shopping list',
    pridatPoznamku: 'Add a note',
    odpojit: (co) => `Detach: ${co}`,
    kalendar: 'Add to calendar',
    kalendarHotovo: 'The file is ready. Open it and your calendar will save it.',
    naposledyVybavene: (kedy) => `Last done ${kedy}`,
  },

  komu: {
    nadpis: 'For',
    lenJa: 'Just me',
    rodina: 'The whole family',
    pre: (kto) => `For: ${kto}`,
    od: (kto) => `From: ${kto}`,
    nevidene: (kto) => `${kto}: not seen yet`,
    videne: (kto, kedy) => `${kto}: seen ${kedy}`,
    beriem: 'I’ll do it',
    beriesTo: 'You’re doing it',
    berie: (kto) => `${kto} is doing it`,
    hotovo: 'Done',
    vybavene: (kto, kedy) => `Done: ${kto}, ${kedy}`,
  },

  ukony: {
    vybavit: (co) => `Done: ${co}`,
    vratit: (co) => `Mark as not done: ${co}`,
    vybavena: (co) => `Done: ${co}`,
    najblizsie: (co, kedy) => `Done: ${co}. Next ${kedy}`,
    odlozit: 'Remind me later',
    odlozitCo: (co) => `Remind me later: ${co}`,
    oHodinu: 'In an hour',
    naVecer: 'This evening',
    naZajtra: 'Tomorrow morning',
    vlastny: 'Another time',
    odlozena: (kedy) => `Moved to: ${kedy}`,
    zmazana: (co) => `Deleted: ${co}`,
    pripomenut: 'Remind me',
    otvorit: 'Open',
  },

  upozornenie: {
    teraz: 'Reminder',
    zmeskane: (n) => s(n, 'missed reminder', 'missed reminders'),
    este: (n) => `and ${n} more`,
    ukazat: 'Show',
    lenOtvorena: 'For now, Poznámkovník can only alert you while it’s open. Anything you miss will be here as soon as you open it.',
    kalendar: 'If you want your phone to alert you at other times too, open the reminder and tap “Add to calendar”.',
    rozumiem: 'Got it',
  },

  ticho: {
    nadpis: 'Quiet hours',
    text: 'Poznámkovník doesn’t disturb you during this time. Anything due then comes all at once afterwards.',
    zapnute: 'Don’t disturb me at night',
    od: 'From',
    do: 'To',
    prideAz: (cas) => `It doesn’t disturb you in quiet hours, so it will come at ${cas}.`,
  },

  kategorie: { lekar: 'Doctor', zubar: 'Dentist', veterinar: 'Vet', zaruka: 'Warranty', licencia: 'Licence', poistka: 'Insurance', stk: 'Car inspection', ek: 'Emissions test', doklad: 'ID or document', ine: 'Other' },
}
