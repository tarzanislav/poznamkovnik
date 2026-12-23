// SPDX-License-Identifier: MPL-2.0
import { sPoctom, tvar } from '../mnozne'
import type { TextyPripomienok } from './sk'

const poradove = (poradie: number, den: number): string => {
  if (den === 0) return { 1: 'první', 2: 'druhé', 3: 'třetí', 4: 'čtvrté' }[poradie] ?? 'poslední'
  if (den === 2 || den === 5 || den === 6) return { 1: 'první', 2: 'druhá', 3: 'třetí', 4: 'čtvrtá' }[poradie] ?? 'poslední'
  return { 1: 'první', 2: den === 1 ? 'druhé' : 'druhý', 3: 'třetí', 4: den === 1 ? 'čtvrté' : 'čtvrtý' }[poradie] ?? 'poslední'
}

export const cs: TextyPripomienok = {
  pripomienky: 'Připomínky',
  terminy: 'Termíny',
  prazdneNadpis: 'Zatím tu nic není',
  prazdneText: 'Napiš, co a kdy, například „zítra 7:00 vzít kostým“.',
  prazdneTerminyNadpis: 'Zatím tu nic není',
  prazdneTerminyText: 'Sem patří, co má konec platnosti: STK, pojistka, pas, záruka. Napiš například „STK 15. 3.“.',
  vsetkoVybavene: 'Všechno je vyřízené',
  skupiny: { zmeskane: 'Zmeškané', dnes: 'Dnes', zajtra: 'Zítra', neskor: 'Později', vybavene: 'Vyřízené', do30: 'Do 30 dnů' },

  zapis: {
    pripomienka: 'Nová připomínka',
    termin: 'Nový termín',
    prikladPripomienky: 'zítra 7:00 vzít kostým',
    prikladTerminu: 'STK 15. 3. 2027',
    kedy: 'Kdy?',
    ktoryDen: 'Který den?',
    ktoryCas: 'V kolik?',
    akoCasto: 'Jak často?',
    vyber: 'Klepni na to, co platí.',
    chybaNazov: 'Napiš ještě, co je potřeba připomenout.',
    uzBolo: 'Tenhle čas už byl. Změň ho.',
    zmenit: (co) => `Změnit: ${co}`,
    ulozene: (kedy) => `Připomene se: ${kedy}`,
    terminUlozeny: (kedy) => `Termín: ${kedy}`,
  },

  cas: {
    dnes: 'dnes',
    zajtra: 'zítra',
    celyDen: 'celý den',
    sHodinou: (den, hodina) => `${den} ${hodina}`,
    dni: ['pondělí', 'úterý', 'středa', 'čtvrtek', 'pátek', 'sobota', 'neděle'],
    dniSkratky: ['po', 'út', 'st', 'čt', 'pá', 'so', 'ne'],
    ostava: (dni) => (dni === 0 ? 'dnes' : dni === 1 ? 'zítra' : `za ${sPoctom(dni, 'den', 'dny', 'dní')}`),
    po: (dni) => `${sPoctom(dni, 'den', 'dny', 'dní')} po termínu`,
  },

  opakovanie: {
    nadpis: 'Opakovat',
    nie: 'Neopakovat',
    dni: (n) => (n === 1 ? 'každý den' : n < 5 ? `každé ${n} dny` : `každých ${n} dní`),
    tyzdne: (n) => (n === 1 ? 'každý týden' : n < 5 ? `každé ${n} týdny` : `každých ${n} týdnů`),
    mesiace: (n) => (n === 1 ? 'každý měsíc' : n < 5 ? `každé ${n} měsíce` : `každých ${n} měsíců`),
    roky: (n) => (n === 1 ? 'každý rok' : n < 5 ? `každé ${n} roky` : `každých ${n} let`),
    pracovne: 'každý všední den',
    poradie: (poradie, den, meno) => `${poradove(poradie, den)} ${meno}`,
    denVMesiaci: (den) => (den === -1 ? 'poslední den' : `${den}. den`),
    ine: 'opakuje se',
  },

  predstih: {
    nadpis: 'Upozornit',
    vcas: 'V ten čas',
    rano: 'Ráno v 8:00',
    minut: (n) => `${sPoctom(n, 'minutu', 'minuty', 'minut')} předem`,
    hodin: (n) => (n === 1 ? 'hodinu předem' : `${sPoctom(n, 'hodinu', 'hodiny', 'hodin')} předem`),
    dni: (n) => (n === 1 ? 'den předem' : `${sPoctom(n, 'den', 'dny', 'dní')} předem`),
    tyzden: 'týden předem',
  },

  detail: {
    pripomienka: 'Připomínka',
    termin: 'Termín',
    co: 'Co je potřeba připomenout',
    coTermin: 'Název',
    den: 'Den',
    cas: 'Čas',
    celyDen: 'Celý den',
    celyDenPopis: 'Bez přesné hodiny',
    rano: 'Ráno',
    vecer: 'Večer',
    oTyzden: 'Za týden',
    kategoria: 'Druh',
    miesto: 'Místo',
    miestoPriklad: 'Například Lesní 4',
    vziat: 'Co si vzít',
    vziatPriklad: 'Například průkaz pojištěnce',
    poVybaveni: 'Po vyřízení',
    znova: (mesiacov) => (mesiacov % 12 === 0 ? `Znovu za ${sPoctom(mesiacov / 12, 'rok', 'roky', 'let')}` : `Znovu za ${sPoctom(mesiacov, 'měsíc', 'měsíce', 'měsíců')}`),
    raz: 'Už se neopakuje',
    poznamka: 'Poznámka',
    zoznam: 'Nákupní seznam',
    pridatPoznamku: 'Přidat poznámku',
    odpojit: (co) => `Odpojit: ${co}`,
    kalendar: 'Přidat do kalendáře',
    kalendarHotovo: 'Soubor je připravený. Otevři ho a kalendář si ho uloží.',
    naposledyVybavene: (kedy) => `Naposledy vyřízené ${kedy}`,
  },

  komu: {
    nadpis: 'Komu',
    lenJa: 'Jen mně',
    rodina: 'Celé rodině',
    pre: (kto) => `Komu: ${kto}`,
    od: (kto) => `Od: ${kto}`,
    nevidene: (kto) => `${kto}: zatím neviděné`,
    videne: (kto, kedy) => `${kto}: viděné ${kedy}`,
    beriem: 'Beru',
    beriesTo: 'Bereš to ty',
    berie: (kto) => `Bere to ${kto}`,
    hotovo: 'Hotovo',
    vybavene: (kto, kedy) => `Vyřízené: ${kto}, ${kedy}`,
  },

  ukony: {
    vybavit: (co) => `Vyřízené: ${co}`,
    vratit: (co) => `Vrátit mezi nevyřízené: ${co}`,
    vybavena: (co) => `Vyřízené: ${co}`,
    najblizsie: (co, kedy) => `Vyřízené: ${co}. Příště ${kedy}`,
    odlozit: 'Odložit',
    odlozitCo: (co) => `Odložit: ${co}`,
    oHodinu: 'O hodinu',
    naVecer: 'Na večer',
    naZajtra: 'Na zítra ráno',
    vlastny: 'Jiný čas',
    odlozena: (kedy) => `Odložené na: ${kedy}`,
    zmazana: (co) => `Smazané: ${co}`,
    pripomenut: 'Připomenout',
    otvorit: 'Otevřít',
  },

  upozornenie: {
    teraz: 'Připomínka',
    zmeskane: (n) => `${tvar(n, 'Zmeškaná', 'Zmeškané', 'Zmeškaných')} ${sPoctom(n, 'připomínka', 'připomínky', 'připomínek')}`,
    este: (n) => `a ještě ${n}`,
    ukazat: 'Ukázat',
    lenOtvorena: 'Poznámkovník tě zatím upozorní, jen když je otevřený. Co se zmešká, uvidíš hned po otevření.',
    kalendar: 'Pokud se má telefon ozvat i jindy, otevři připomínku a klepni na „Přidat do kalendáře“.',
    rozumiem: 'Rozumím',
  },

  ticho: {
    nadpis: 'Tiché hodiny',
    text: 'V téhle době tě Poznámkovník neruší. Co v ní vyjde, přijde najednou po ní.',
    zapnute: 'Nerušit v noci',
    od: 'Od',
    do: 'Do',
    prideAz: (cas) => `V tichých hodinách neruší, přijde v ${cas}.`,
  },

  kategorie: { lekar: 'Lékař', zubar: 'Zubař', veterinar: 'Veterinář', zaruka: 'Záruka', licencia: 'Licence', poistka: 'Pojistka', stk: 'STK', ek: 'Měření emisí', doklad: 'Doklad', ine: 'Jiné' },
}
