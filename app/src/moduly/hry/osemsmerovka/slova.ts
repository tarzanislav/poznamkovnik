// SPDX-License-Identifier: MPL-2.0
// Tematické slová do osemsmerovky, písané pre každý jazyk zvlášť, so znamienkami (nemčina bez ß).

import type { Jazyk } from '../../../texty/jazyky'

export const TEMY = ['zvierata', 'kuchyna', 'priroda', 'skola', 'mesto', 'domov'] as const
export type Tema = (typeof TEMY)[number]

export const SADY: Readonly<Record<Jazyk, Readonly<Record<Tema, string>>>> = {
  sk: {
    zvierata: 'mačka pes líška medveď zajac koza kohút sova jež vlk žaba motýľ jeleň veverička slon tiger korytnačka kačka delfín',
    kuchyna: 'hrniec lyžica miska nôž polievka chlieb soľ cukor múka pohár vidlička koláč syr maslo mlieko panvica rožok džem varecha',
    priroda: 'strom kvet rieka hora tráva oblak dúha slnko jazero list huba potok skala lúka vietor mach búrka jahoda hviezda',
    skola: 'kniha pero tabuľa zošit guma krieda lavica taška učiteľ úloha mapa farby lepidlo ceruzka prestávka abeceda písmeno trieda',
    mesto: 'ulica park most obchod vlak auto divadlo škola stanica semafor námestie veža trh kino banka lampa pošta autobus múzeum',
    domov: 'posteľ stôl okno dvere lampa skriňa koberec zrkadlo vankúš schody záhrada kľúč balkón obraz vaňa kreslo strecha hodiny perina',
  },
  cs: {
    zvierata: 'kočka pes liška medvěd zajíc koza kohout sova ježek vlk žába motýl jelen veverka slon tygr želva kachna delfín',
    kuchyna: 'hrnec lžíce miska nůž polévka chléb sůl cukr mouka sklenice vidlička koláč sýr máslo mléko pánev rohlík džem vařečka',
    priroda: 'strom květ řeka hora tráva oblak duha slunce jezero list houba potok skála louka vítr mech bouřka jahoda hvězda',
    skola: 'kniha pero tabule sešit guma křída lavice taška učitel úkol mapa barvy lepidlo tužka přestávka abeceda písmeno třída',
    mesto: 'ulice park most obchod vlak auto divadlo škola stanice semafor náměstí věž trh kino banka lampa pošta autobus muzeum',
    domov: 'postel stůl okno dveře lampa skříň koberec zrcadlo polštář schody zahrada klíč balkon obraz vana křeslo střecha hodiny peřina',
  },
  en: {
    zvierata: 'cat dog fox bear rabbit goat rooster owl hedgehog wolf frog butterfly deer squirrel elephant tiger turtle duck dolphin',
    kuchyna: 'pot spoon bowl knife soup bread salt sugar flour glass fork cake cheese butter milk pan roll jam kettle',
    priroda: 'tree flower river hill grass cloud rainbow sun lake leaf mushroom stream rock meadow wind moss storm berry star',
    skola: 'book pen board notebook eraser chalk desk bag teacher homework map colours glue pencil break alphabet letter class',
    mesto: 'street park bridge shop train car theatre school station crossing square tower market cinema bank lamp post bus museum',
    domov: 'bed table window door lamp wardrobe carpet mirror pillow stairs garden key balcony picture bath armchair roof clock blanket',
  },
  de: {
    zvierata: 'katze hund fuchs bär hase ziege hahn eule igel wolf frosch falter hirsch elefant tiger ente delfin schaf biene maus',
    kuchyna: 'topf löffel schale messer suppe brot salz zucker mehl glas gabel kuchen käse butter milch pfanne brezel honig kanne',
    priroda: 'baum blume fluss berg wiese wolke sonne see blatt pilz bach felsen wald wind moos sturm beere stern regen',
    skola: 'buch stift tafel heft lineal kreide bank tasche lehrer aufgabe karte farben kleber pinsel pause alphabet klasse schere',
    mesto: 'park brücke laden zug auto theater schule bahnhof ampel platz turm markt kino bank laterne post bus museum gasse',
    domov: 'bett tisch fenster lampe schrank teppich spiegel kissen treppe garten balkon bild wanne sessel dach uhr decke sofa regal',
  },
  ru: {
    zvierata: 'кошка собака лиса медведь заяц коза петух сова ёжик волк жаба бабочка олень белка слон тигр черепаха утка дельфин',
    kuchyna: 'ложка миска нож суп хлеб соль сахар мука стакан вилка пирог сыр масло молоко чайник булка варенье тарелка каша',
    priroda: 'дерево цветок река гора трава облако радуга солнце озеро лист гриб ручей скала поляна ветер мох гроза ягода звезда',
    skola: 'книга ручка доска тетрадь ластик мел парта портфель учитель задача карта краски клей карандаш перемена алфавит буква класс',
    mesto: 'улица парк мост магазин поезд машина театр школа вокзал светофор площадь башня рынок кино банк фонарь почта автобус музей',
    domov: 'кровать стол окно дверь лампа шкаф ковёр зеркало подушка лестница сад ключ балкон картина ванна кресло крыша часы одеяло',
  },
}

/** Začiatky slov, ktoré sa vo výplni nesmú objaviť ani náhodou, ani odzadu; bez znamienok. Latinkové platia pre všetky jazyky
 *  s latinkou, lebo deti poznajú aj cudzie. */
export const NEVHODNE: Readonly<Record<'latinka' | 'azbuka', readonly string[]>> = {
  latinka: 'KOKOT PICA PICE PICU KURV JEBA JEBE HOVN SRAC SRAT SRAL RITA CURA MRDA KUND BUZER DEBIL IDIOT NEGER NIGG SEX VRAH FUCK SHIT CUNT COCK DICK TITS ASS FAG SLUT WHOR RAPE PISS CUM ARSE FICK ARSCH FOTZ HURE SCHEI NAZI HITL TITT WICHS PORN DROG KILL PENIS ANAL'.split(' '),
  azbuka: 'ХУЙ ХУЕ ХУЯ ПИЗД ЕБА ЕБУ ЕБЕ БЛЯ СУКА ЖОП ГОВН МУДА ПИДОР СЕКС НЕГР ХЕР СРАТ СРАЛ ШЛЮХ НАЦИ'.split(' '),
}
