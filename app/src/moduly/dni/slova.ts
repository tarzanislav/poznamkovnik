// SPDX-License-Identifier: MPL-2.0
// Slová, podľa ktorých sa v riadku „Katka, sestra, 12. 3. 1985“ spozná vzťah a druh dňa. Bez diakritiky a malými písmenami,
// ako ich pripraví rozpoznaj.ts; `\p{L}*` je ľubovoľná koncovka.

import type { Jazyk } from '../../texty/jazyky'

export interface SlovaDni {
  /** Vzťah, ktorý stojí vedľa mena: „Katka sestra“, „sestra Katka“. */
  readonly vztahy: string
  /** Slovo, ktorým človeka oslovujeme; patrí k menu: „teta Eva“, „stará mama“. */
  readonly oslovenia: string
  readonly vyrocie: string
  readonly pamiatka: string
  /** Čo z názvu pamätného dňa vypadne: „Stará mama zomrela“ → „Stará mama“. */
  readonly umrtie: string
  readonly meniny: string
  /** Slová okolo dátumu narodenia, ktoré nič nepridávajú. */
  readonly narodenie: string
}

const slova = (zapis: string): string => zapis.trim().split(/\s+/).join('|')

export const SLOVA_DNI: Readonly<Record<Jazyk, SlovaDni>> = {
  sk: {
    vztahy: slova(`sestra brat manzel manzelka muz zena priatel priatelka partner partnerka frajer frajerka snubenec snubenica syn dcera vnuk vnucka synovec neter bratranec sesternica
      svagor svagrina zat nevesta svokra svokor kamarat kamaratka kamos kamoska kolega kolegyna sef sefka sused suseda spoluziak spoluziacka spolubyvajuca spolubyvajuci krstna krstny krstniatko
      ucitel ucitelka trener trenerka mama mamka otec ocko tato tatko babka dedko`),
    oslovenia: slova('mama mamka mami otec ocko oci tato tatko babka babicka dedko dedo deda stara stary starka starky teta tetka ujo ujko stryko stryna strycko krstna krstny svokra svokor pani pan'),
    vyrocie: String.raw`vyroci\p{L}*|svadb\p{L}*|sobas\p{L}*`,
    pamiatka: String.raw`umrel\p{L}*|zomrel\p{L}*|umrti\p{L}*|spomienk\p{L}*|pamiatk\p{L}*|†`,
    umrtie: String.raw`umrel\p{L}*|zomrel\p{L}*|†`,
    meniny: 'meniny|ma meniny',
    narodenie: String.raw`narodeniny|ma narodeniny|narod\p{L}*|nar\.?|\*`,
  },
  cs: {
    vztahy: slova(`sestra bratr manzel manzelka muz zena pritel pritelkyne partner partnerka snoubenec snoubenka syn dcera vnuk vnucka synovec neter bratranec sestrenice
      svagr svagrova zet snacha tchyne tchan kamarad kamaradka kolega kolegyne sef sefova soused sousedka spoluzak spoluzacka spolubydlici kmotr kmotra
      ucitel ucitelka trener trenerka mama maminka tata tatinek babicka deda dedecek`),
    oslovenia: slova('mama maminka mami tata tatinek tati babicka babi deda dedecek teta tetinka stryc stryda strejda kmotr kmotra tchyne tchan pani pan'),
    vyrocie: String.raw`vyroci\p{L}*|svatb\p{L}*`,
    pamiatka: String.raw`umrel\p{L}*|zemrel\p{L}*|umrti\p{L}*|vzpomink\p{L}*|pamatk\p{L}*|†`,
    umrtie: String.raw`umrel\p{L}*|zemrel\p{L}*|†`,
    meniny: 'jmeniny|ma jmeniny|svatek|ma svatek',
    narodenie: String.raw`narozeniny|ma narozeniny|naroz\p{L}*|nar\.?|\*`,
  },
  en: {
    vztahy: slova(`sister brother husband wife boyfriend girlfriend partner fiance fiancee son daughter grandson granddaughter nephew niece cousin friend colleague boss neighbour neighbor
      teacher coach classmate flatmate roommate godmother godfather godson goddaughter mum mom dad mother father grandma grandpa`),
    oslovenia: slova('mum mom mummy dad daddy mother father grandma grandpa granny nan nana aunt auntie uncle mr mrs ms miss dr'),
    vyrocie: String.raw`(?:\p{L}+ )?anniversary|wedding`,
    pamiatka: String.raw`died|passed away|death|memorial|remembrance|in memory|†`,
    umrtie: 'died|passed away|†',
    meniny: 'name ?day',
    narodenie: String.raw`birthday|born(?: on)?|b\.|\*`,
  },
  de: {
    vztahy: slova(`schwester bruder mann frau ehemann ehefrau freund freundin partner partnerin verlobter verlobte sohn tochter enkel enkelin neffe nichte cousin cousine
      schwager schwagerin schwiegersohn schwiegertochter kollege kollegin chef chefin nachbar nachbarin mitbewohner mitbewohnerin lehrer lehrerin trainer trainerin
      patentante patenonkel mama papa mutter vater oma opa`),
    oslovenia: slova('mama mutti mutter papa vati vater oma opa omi opi tante onkel herr frau'),
    vyrocie: String.raw`hochzeitstag|hochzeit|jahrestag|jubilaum`,
    pamiatka: String.raw`gestorben|verstorben|todestag|gedenktag|gedenken|†`,
    umrtie: 'gestorben|verstorben|†',
    meniny: 'namenstag',
    narodenie: String.raw`geburtstag|geboren(?: am)?|geb\.?|\*`,
  },
  ru: {
    vztahy: slova(`сестра брат муж жена друг подруга парень девушка партнер жених невеста сын дочь дочка внук внучка племянник племянница кузен кузина
      зять свекровь свекор теща тесть коллега начальник начальница сосед соседка одноклассник одноклассница учитель учительница тренер крестный крестная мама папа бабушка дедушка`),
    oslovenia: slova('мама мамочка папа папочка бабушка бабуля дедушка дед дедуля тетя дядя крестный крестная'),
    vyrocie: String.raw`годовщин\p{L}*|свадьб\p{L}*|юбиле\p{L}*`,
    pamiatka: String.raw`умер\p{L}*|смерт\p{L}*|памят\p{L}*|скончал\p{L}*|†`,
    umrtie: String.raw`умер\p{L}*|скончал\p{L}*|†`,
    meniny: 'именины',
    narodenie: String.raw`день рождения|родил\p{L}*|рожд\p{L}*|р\.|\*`,
  },
}
