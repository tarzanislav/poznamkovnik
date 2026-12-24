// SPDX-License-Identifier: MPL-2.0
import { sPoctom } from '../mnozne'
import type { TextyUcitela } from './sk'

export const cs: TextyUcitela = {
  vypinac: 'Prázdniny a termíny školního roku, porady, úkoly a odkazy pro učitele.',
  otvorit: 'Otevřít',

  prazdniny: {
    nadpis: 'Prázdniny',
    druhy: { jesenne: 'Podzimní prázdniny', vianocne: 'Vánoční prázdniny', polrocne: 'Pololetní prázdniny', jarne: 'Jarní prázdniny', velkonocne: 'Velikonoční prázdniny', letne: 'Letní prázdniny' },
    dni: { zaciatok: 'První den vyučování', polrok: 'Konec 1. pololetí', koniec: 'Poslední den vyučování' },
    doSkoly: (kedy) => `do školy ${kedy}`,
    skolaOd: (den) => `Do školy: ${den}`,
    potom: 'Potom',
    celyRok: 'Celý školní rok',
  },

  oblast: {
    nadpis: 'Okres nebo kraj školy',
    preco: 'Podle něj se liší jarní prázdniny.',
    vybrat: 'Vybrat',
    zmenit: 'Změnit',
    krajiny: { SK: 'Slovensko', CZ: 'Česko' },
  },

  rok: {
    nadpis: (rok) => `Školní rok ${rok}`,
    vytlacit: 'Vytisknout na jednu stranu',
    jarneInde: 'Jarní prázdniny podle krajů a okresů',
    bezOblasti: 'Vyber okres nebo kraj a přibudou i jarní prázdniny.',
    vysvetlivky: { prazdniny: 'prázdniny', volno: 'svátek, den volna', vyznacne: 'konec pololetí a vyučování' },
    dolezite: 'Důležité termíny',
  },

  terminy: {
    nadpis: 'Důležité termíny',
    dokedy: (den) => `do ${den}`,
    prebieha: (den) => `probíhá do ${den}`,
    pripomenut: (co) => `Připomenout: ${co}`,
    pripomenieSa: (co) => `Připomene se: ${co}. Otevřít připomínku`,
    vsetky: (n) => `Ukázat všechny (${n})`,
    menej: 'Ukázat méně',
    zdroj: (kde) => `Zdroj: ${kde}`,
    ziadne: 'V tomto školním roce už žádný termín není.',
    cesko: 'Termíny maturity a přijímacích zkoušek tu máme jen pro Slovensko. České zveřejňuje ministerstvo:',
  },

  udalosti: {
    nadpis: 'Porady a akce',
    nova: 'Nová připomínka:',
    druhy: { porada: 'Porada', rada: 'Pedagogická rada', rodicia: 'Třídní schůzky', akcia: 'Školní akce', dozor: 'Dozor' },
    sukromie: 'Nepiš sem jména žáků, známky ani docházku. Patří do systému školy.',
    vsetky: 'Všechny připomínky',
  },

  navrhy: {
    nadpis: 'Co se teď hodí',
    text: 'Návrhy podle školního roku. Nic se nevytvoří samo.',
    den: (den) => `Připomene se: ${den}`,
    pridat: (co) => `Přidat mezi připomínky: ${co}`,
    nechcem: (co) => `Neukazovat: ${co}`,
    skryte: 'Návrh se už neukáže',
  },

  odkazy: {
    nadpis: 'Odkazy pro učitele',
    popis: (n) => `${sPoctom(n, 'ověřený zdroj', 'ověřené zdroje', 'ověřených zdrojů')} podle oblasti`,
    hladat: 'Hledat v odkazech',
    vsetko: 'Všechno',
    nic: 'Takový odkaz tu není.',
    von: 'Odkazy vedou mimo Poznámkovník. Jsou tu jen oficiální stránky a stránky s otevřenou licencí.',
    oblasti: { zakony: 'Zákony a pokyny', osnovy: 'Osnovy', hodina: 'Na hodinu', skusky: 'Testy a zkoušky', podpora: 'Podpora žáků', obcan: 'Média a etika', financie: 'Finance', digitalne: 'Digitální', jazyky: 'Cizí jazyky', rozvoj: 'Pro učitele' },
    jazyky: { sk: 'slovensky', cs: 'česky', en: 'anglicky', de: 'německy', fr: 'francouzsky' },
  },

  platnost: {
    plati: (rok) => `Údaje platí pro školní rok ${rok}.`,
    prazdniny: (den) => `Prázdniny jsou ověřené ${den}.`,
    terminy: (den) => `Termíny jsou ověřené ${den}.`,
    odkazy: (den) => `Odkazy jsou ověřené ${den}.`,
    skontroluj: 'Ministerstvo je může změnit, před důležitým termínem se podívej na zdroj.',
    skoncil: (rok) => `Školní rok ${rok} skončil`,
    skoncilText: 'Prázdniny a termíny na nový školní rok přijdou s novou verzí aplikace. Staré tu raději neukazujeme.',
  },
}
