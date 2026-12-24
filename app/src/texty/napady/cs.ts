// SPDX-License-Identifier: MPL-2.0

import { sPoctom } from '../mnozne'
import type { TextyNapadov } from './sk'

export const cs: TextyNapadov = {
  lenTy: 'Vidíš to jen ty. Rodina tvoje nápady neuvidí.',
  stavy: { novy: 'Nové', rozpracovany: 'Rozpracované', hotovy: 'Hotové' },
  prazdne: {
    nadpis: 'Co tě právě napadlo?',
    text: 'Napiš to jednou větou. Název ani sešit nejsou potřeba.',
    novy: 'Nic nového tu nečeká.',
    rozpracovany: 'Když se do některého nápadu pustíš, najdeš ho tady.',
    hotovy: 'Co dokončíš, zůstane tu na památku.',
  },
  zapis: {
    pole: 'Nový nápad',
    priklad: 'Zahrádka na balkoně',
    podobne: 'Něco podobného už máš',
    pridany: 'Nápad je zapsaný',
  },

  okno: {
    nadpis: 'Nápad',
    text: 'Co tě napadlo',
    chybaText: 'Napiš aspoň jedno slovo.',
    stav: 'Jak je na tom',
    pripomen: 'Připomenu ti',
    tyzden: 'Za týden',
    mesiac: 'Za měsíc',
    prazdniny: 'Na prázdniny',
    zapisany: (kedy) => `Zapsáno ${kedy}`,
    rozpracovat: 'Rozpracovat v poznámce',
    poznamka: 'Otevřít poznámku',
    zahodit: 'Zahodit',
    zahodeny: 'Nápad je v koši',
    vPoznamke: 'Z nápadu je poznámka',
  },

  prezretie: {
    nadpis: 'Co tě tento týden napadlo',
    caka: (n) => `${sPoctom(n, 'nový nápad', 'nové nápady', 'nových nápadů')} k projití`,
    ponechat: 'Ponechat',
    rozpracovat: 'Rozpracovat',
    zahodit: 'Zahodit',
    pre: (co, text) => `${co}: ${text}`,
    neskor: 'Teď ne',
    prezriet: 'Projít',
  },

  spomienka: {
    nadpis: 'Pamatuješ si?',
    zavriet: 'Dnes už neukazovat',
    prepinac: 'Připomínat starší nápady',
    prepinacPopis: 'Přehled občas ukáže jeden starší nápad, nejvýš jednou za den.',
  },

  rychly: {
    kam: 'Kam to patří',
    ciele: { poznamka: 'Poznámka', pripomienka: 'Připomínka', nakup: 'Nákup', napad: 'Nápad', den: 'Důležitý den', vydavok: 'Výdaj' },
    veci: (n) => sPoctom(n, 'věc', 'věci', 'věcí'),
    doplnit: 'Doplnit do poznámky',
    doplnitKam: 'Text přibude na konci poznámky, kterou vybereš.',
    doplnene: (nazov) => `Doplněno na konec: ${nazov}`,
    ziadna: 'Takovou poznámku jsme nenašli. Zkus jiné slovo.',
  },

  diktovanie: {
    tlacidlo: 'Diktovat',
    iphone: 'Ťukni na mikrofon dole na klávesnici.',
    android: 'Ťukni na mikrofon na klávesnici telefonu.',
    windows: 'Stiskni najednou klávesy Windows a H.',
    mac: 'V nabídce Úpravy zvol „Spustit diktování“.',
    spracuje: 'Řeč zpracuje zařízení podle svého nastavení, možná i přes internet. Poznámkovník zvuk nedostane.',
    prepinac: 'Tlačítko na diktování',
    prepinacPopis: 'U rychlého zápisu a nápadů ukáže, kde je mikrofon. Platí pro toto zařízení.',
  },
}
