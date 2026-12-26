// SPDX-License-Identifier: MPL-2.0
// Slová, podľa ktorých sa v riadku „23,40 potraviny“ spozná kategória, smer peňazí a deň. Bez diakritiky a malými písmenami,
// ako ich pripraví holyText; hviezdička je ľubovoľná koncovka. Čo tu nie je, ide do Ostatných a pri ďalšom zápise s tou istou
// poznámkou sa zoberie to, čo človek zvolil naposledy.

import type { VstavanaKategoria } from '@poznamkovnik/jadro'
import type { Jazyk } from '../../texty/jazyky'

export interface SlovaRozpoctu {
  /** Slová, ktoré v poznámke nič nepridajú, lebo smer ukáže štítok. */
  readonly vratka: string
  /** Vratka je to aj s nimi, ale v poznámke ostanú: „vrátené tričko“. */
  readonly vratene: string
  readonly dnes: string
  readonly vcera: string
  readonly predvcerom: string
  readonly kategorie: Readonly<Partial<Record<VstavanaKategoria, string>>>
}

/** Obchody, ktoré majú v celej krajine len jedno meno; platia vo všetkých jazykoch. */
export const OBCHODY: Readonly<Partial<Record<VstavanaKategoria, string>>> = {
  potraviny: 'lidl kaufland tesco billa albert penny aldi rewe edeka netto spar coop',
  oblecenie: 'deichmann c&a h&m',
  zdravie: 'rossmann',
  byvanie: 'ikea obi hornbach',
}

export const SLOVA_ROZPOCTU: Readonly<Record<Jazyk, SlovaRozpoctu>> = {
  sk: {
    vratka: 'vratka|refundacia', vratene: String.raw`vraten\p{L}*|vratil\p{L}*|reklamaci\p{L}*`, dnes: 'dnes', vcera: 'vcera', predvcerom: 'predvcerom',
    kategorie: {
      potraviny: 'potrav* jedlo nakup* pekar* chlieb* rozk* pecivo mlieko maso masiar* zelenin* ovoci* drogeri* trh obed* vecer* ranajk* desiat*',
      byvanie: 'najom* prenajom* hypotek* byvani* spravc* nabytok oprav* naradi* kvety zahrad* fond_oprav',
      energie: 'energi* elektrin* plyn* voda vodne kurenie teplo internet* telefon* mobil* pausal* odvoz_smeti smeti',
      doprava: 'doprav* benzin* nafta naftu tankovan* natankovan* palivo mhd elektrick* autobus* vlak* listok_na_vlak taxi parkovan* parkovne dialnic* znamk* servis* auto* pzp stk letenk* bicyk*',
      deti: 'deti det* skolk* jasl* plienk* kruzk* kruzok hrack* vreckove opatrovatelk*',
      zdravie: 'zdravi* liek* lekar* lekaren* zubar* zubn* ockovan* okuliar* vitamin* masaz* poistovn*',
      oblecenie: 'obleceni* saty tricko tricka topank* bund* nohavic* cizm* obuv*',
      volny_cas: 'volny_cas kino divadl* koncert* restaura* kava kavu kaviar* pivo dovolenk* vylet* hotel* knih* hra hry sport* posilnov* plavar* predplatn* pizza pizzu lyz*',
      darceky: 'darcek* dar dary darovan* kytic* svadb*',
      skola: 'skol* ucebnic* zosit* stravne kurz* skolne',
      zvierata: 'zvierat* pes psa psovi psik* macka macke granul* veterinar*',
      sporenie: 'spor* sporeni* investi* dochodkov*',
      mzda: 'mzda mzdu vyplat* plat odmena odmeny brigad*',
      prispevky: 'prispevky pridavk* rodicovsk* matersk* dochodok nemocensk* davk*',
      ine_prijmy: 'predaj* predal* vyhra preplatok uroky',
    },
  },
  cs: {
    vratka: 'vratka|refundace', vratene: String.raw`vracen\p{L}*|vratil\p{L}*|reklamac\p{L}*`, dnes: 'dnes', vcera: 'vcera', predvcerom: 'predevcirem',
    kategorie: {
      potraviny: 'potrav* jidlo nakup* pekar* pecivo chleb* rohlik* mleko maso reznik* zelenin* ovoc* drogeri* trh obed* vecer* snidan* svacin*',
      byvanie: 'najem* najmu pronajem* hypotek* bydleni spravc* nabytek oprav* naradi kvetin* zahrad* fond_oprav',
      energie: 'energi* elektrin* plyn* voda vodne topeni teplo internet* telefon* mobil* pausal* popelnic* odpad*',
      doprava: 'doprav* benzin* nafta naftu tankovan* palivo mhd salin* tramvaj* autobus* vlak* taxi parkovan* parkovne dalnic* znamk* servis* auto* povinne_ruceni stk letenk* kolo',
      deti: 'deti det* skolk* jesl* plink* plenk* krouzk* krouzek hrack* kapesne hlidani chuv*',
      zdravie: 'zdravi* lek lek* leky lekar* zubar* zubn* ockovan* bryl* vitamin* masaz* pojistovn*',
      oblecenie: 'obleceni* saty tricko tricka boty bot bund* kalhot* obuv*',
      volny_cas: 'volny_cas kino divadl* koncert* restaura* kava kavu kavarn* pivo dovolen* vylet* hotel* knih* hra hry sport* posilovn* plavan* predplatn* pizza pizzu lyz*',
      darceky: 'darek darky dark* dar dary kytic* svatb*',
      skola: 'skol* ucebnic* sesit* stravne kurz* skolne',
      zvierata: 'zvirat* pes psa pejsk* kocka kocku kocc* granul* veterinar*',
      sporenie: 'spor* sporeni* investi* penzijni*',
      mzda: 'mzda mzdu vyplat* plat odmena odmeny brigad*',
      prispevky: 'prispevky pridavk* rodicovsk* matersk* duchod nemocensk* davk*',
      ine_prijmy: 'prodej* prodal* vyhra preplatek uroky',
    },
  },
  en: {
    vratka: 'refund', vratene: String.raw`refunded|returned|cashback`, dnes: 'today', vcera: 'yesterday', predvcerom: 'day before yesterday',
    kategorie: {
      potraviny: 'food groceries grocery supermarket bakery bread milk meat butcher veg vegetables fruit toiletries market lunch* dinner* breakfast* snack*',
      byvanie: 'rent mortgage housing furniture repair* tools plants garden* council_tax',
      energie: 'energy electric* gas water heating internet broadband phone* mobile utilities bin_collection',
      doprava: 'transport* petrol diesel fuel bus train* tram taxi cab uber parking toll* car mot flight* bike* metro tube',
      deti: 'kids child* baby babies nursery nappies diaper* toy* pocket_money babysit* daycare',
      zdravie: 'health* medicine* doctor* dentist* pharmacy chemist glasses vitamin* massage* vaccin* prescription*',
      oblecenie: 'clothes clothing dress* shirt* t-shirt* shoes boots jacket* trousers jeans',
      volny_cas: 'leisure cinema theatre theater concert* restaurant* coffee cafe pub beer holiday* vacation* trip* hotel* book* game* sport* gym swimming subscription* pizza ski*',
      darceky: 'gift* present* donation* charity flowers wedding',
      skola: 'school* textbook* notebook* tuition course* class*',
      zvierata: 'pet* dog dogs cat cats vet kibble',
      sporenie: 'saving* invest* pension',
      mzda: 'salary wage* paycheck paycheque payroll bonus',
      prispevky: 'benefit* child_benefit maternity_pay sick_pay state_pension',
      ine_prijmy: 'sold sale winnings interest',
    },
  },
  de: {
    vratka: 'ruckerstattung|erstattung', vratene: String.raw`erstattet|zuruckbekommen|retoure\p{L}*|reklamation`, dnes: 'heute', vcera: 'gestern', predvcerom: 'vorgestern',
    kategorie: {
      potraviny: 'lebensmittel* essen einkauf* supermarkt* backer* brot* milch fleisch* metzger* gemuse* obst drogerie* markt mittagessen abendessen fruhstuck',
      byvanie: 'miete* kaltmiete warmmiete hypothek* wohn* mobel* reparatur* werkzeug* pflanzen garten*',
      energie: 'energie* strom* gas wasser* heizung* internet* telefon* handy* rundfunk* mull*',
      doprava: 'verkehr* benzin* diesel tanken getankt sprit bus bahn* zug zugticket fahrkarte* taxi park* maut auto* tuv flug* fahrrad*',
      deti: 'kind* kita* krippe windel* spielzeug* taschengeld babysitter*',
      zdravie: 'gesundheit* medikament* arzt* zahnarzt* apotheke* brille* vitamin* massage* impfung*',
      oblecenie: 'kleidung* kleid hemd* shirt* schuh* stiefel jacke* hose*',
      volny_cas: 'freizeit* kino* theater* konzert* restaurant* kaffee* cafe bier urlaub* ausflug* hotel* buch bucher spiel* sport* fitness* schwimm* abo abonnement* pizza ski*',
      darceky: 'geschenk* spende* blumen* hochzeit*',
      skola: 'schul* lehrbuch* heft* kurs*',
      zvierata: 'haustier* tier* hund* katze* futter tierarzt*',
      sporenie: 'spar* investi* altersvorsorge',
      mzda: 'gehalt* lohn* pramie bonus',
      prispevky: 'kindergeld elterngeld mutterschaftsgeld krankengeld rente beihilfe*',
      ine_prijmy: 'verkauf* gewinn zinsen steuererstattung',
    },
  },
  ru: {
    vratka: 'возврат', vratene: String.raw`вернул\p{L}*|возвращен\p{L}*`, dnes: 'сегодня', vcera: 'вчера', predvcerom: 'позавчера',
    kategorie: {
      potraviny: 'продукт* еда еду покупк* хлеб* молоко мясо овощ* фрукт* рынок супермаркет* обед* ужин* завтрак* перекус*',
      byvanie: 'аренд* квартплат* жилье ипотек* мебель ремонт* инструмент* сад*',
      energie: 'энерги* электричеств* электроэнерг* свет газ вода отоплени* интернет* телефон* связь мусор*',
      doprava: 'транспорт* бензин* дизел* топливо заправк* автобус* трамва* метро поезд* электричк* такси парковк* машин* авто* проездн* самолет* велосипед*',
      deti: 'дети дет* садик* ясли подгузник* кружок кружк* игрушк* карманны* няня няне',
      zdravie: 'здоровь* лекарств* врач* зубн* стоматолог* аптек* очки витамин* массаж* прививк*',
      oblecenie: 'одежд* платье футболк* обувь ботинк* туфл* куртк* брюки джинсы',
      volny_cas: 'отдых* кино театр* концерт* ресторан* кофе кафе пиво отпуск* поездк* отел* гостиниц* книг* игра игры спорт* спортзал* бассейн* подписк* пицц* лыж*',
      darceky: 'подар* цвет* букет* свадьб* пожертвован*',
      skola: 'школ* учебник* тетрад* курс* учеб*',
      zvierata: 'животн* собак* кошк* кот корм ветеринар*',
      sporenie: 'сбережени* накоплени* инвестици* откладыв*',
      mzda: 'зарплат* преми* аванс оклад*',
      prispevky: 'пособи* декретн* пенси* больничн*',
      ine_prijmy: 'продаж* продал* выигрыш* процент*',
    },
  },
}
