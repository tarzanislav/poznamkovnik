// SPDX-License-Identifier: MPL-2.0
import { tvarRu } from '../mnozne'
import type { TextyPripomienok } from './sk'

const s = (n: number, jeden: string, dva: string, vela: string) => `${n} ${tvarRu(n, jeden, dva, vela)}`
/** Понедельник, вторник, четверг мужского рода, воскресенье среднего, остальные женского. */
const RODY = ['ый', 'ый', 'ая', 'ый', 'ая', 'ая', 'ое'] as const
const poradove = (poradie: number, den: number): string => {
  const k = RODY[den]!
  const [m, z, n] = { 1: ['первый', 'первая', 'первое'], 2: ['второй', 'вторая', 'второе'], 3: ['третий', 'третья', 'третье'], 4: ['четвёртый', 'четвёртая', 'четвёртое'] }[poradie] ?? ['последний', 'последняя', 'последнее']
  return (k === 'ый' ? m : k === 'ая' ? z : n)!
}

export const ru: TextyPripomienok = {
  pripomienky: 'Напоминания',
  terminy: 'Сроки',
  prazdneNadpis: 'Здесь пока ничего нет',
  prazdneText: 'Напиши, что и когда, например «завтра 7:00 взять костюм».',
  prazdneTerminyNadpis: 'Здесь пока ничего нет',
  prazdneTerminyText: 'Сюда относится то, что заканчивается: техосмотр, страховка, паспорт, гарантия. Напиши, например, «техосмотр 15 марта».',
  vsetkoVybavene: 'Всё сделано',
  skupiny: { zmeskane: 'Пропущенные', dnes: 'Сегодня', zajtra: 'Завтра', neskor: 'Позже', vybavene: 'Сделано', do30: 'В ближайшие 30 дней' },

  zapis: {
    pripomienka: 'Новое напоминание',
    termin: 'Новый срок',
    prikladPripomienky: 'завтра 7:00 взять костюм',
    prikladTerminu: 'техосмотр 15 марта 2027',
    kedy: 'Когда?',
    ktoryDen: 'Какой день?',
    ktoryCas: 'Во сколько?',
    akoCasto: 'Как часто?',
    vyber: 'Нажми на то, что верно.',
    chybaNazov: 'Напиши ещё, о чём напомнить.',
    uzBolo: 'Это время уже прошло. Измени его.',
    zmenit: (co) => `Изменить: ${co}`,
    ulozene: (kedy) => `Напоминание: ${kedy}`,
    terminUlozeny: (kedy) => `Срок: ${kedy}`,
  },

  cas: {
    dnes: 'сегодня',
    zajtra: 'завтра',
    celyDen: 'весь день',
    sHodinou: (den, hodina) => `${den} ${hodina}`,
    dni: ['понедельник', 'вторник', 'среда', 'четверг', 'пятница', 'суббота', 'воскресенье'],
    dniSkratky: ['пн', 'вт', 'ср', 'чт', 'пт', 'сб', 'вс'],
    ostava: (dni) => (dni === 0 ? 'сегодня' : dni === 1 ? 'завтра' : `через ${s(dni, 'день', 'дня', 'дней')}`),
    po: (dni) => `просрочено на ${s(dni, 'день', 'дня', 'дней')}`,
  },

  opakovanie: {
    nadpis: 'Повторять',
    nie: 'Не повторять',
    dni: (n) => (n === 1 ? 'каждый день' : `раз в ${s(n, 'день', 'дня', 'дней')}`),
    tyzdne: (n) => (n === 1 ? 'каждую неделю' : `раз в ${s(n, 'неделю', 'недели', 'недель')}`),
    mesiace: (n) => (n === 1 ? 'каждый месяц' : `раз в ${s(n, 'месяц', 'месяца', 'месяцев')}`),
    roky: (n) => (n === 1 ? 'каждый год' : `раз в ${s(n, 'год', 'года', 'лет')}`),
    pracovne: 'по будням',
    poradie: (poradie, den, meno) => `${poradove(poradie, den)} ${meno}`,
    denVMesiaci: (den) => (den === -1 ? 'последний день' : `${den}-го числа`),
    ine: 'повторяется',
  },

  predstih: {
    nadpis: 'Напомнить',
    vcas: 'В это время',
    rano: 'Утром в 8:00',
    minut: (n) => `за ${s(n, 'минуту', 'минуты', 'минут')}`,
    hodin: (n) => (n === 1 ? 'за час' : `за ${s(n, 'час', 'часа', 'часов')}`),
    dni: (n) => `за ${s(n, 'день', 'дня', 'дней')}`,
    tyzden: 'за неделю',
  },

  detail: {
    pripomienka: 'Напоминание',
    termin: 'Срок',
    co: 'О чём напомнить',
    coTermin: 'Название',
    den: 'День',
    cas: 'Время',
    celyDen: 'Весь день',
    celyDenPopis: 'Без точного времени',
    rano: 'Утро',
    vecer: 'Вечер',
    oTyzden: 'Через неделю',
    kategoria: 'Вид',
    miesto: 'Место',
    miestoPriklad: 'Например, Лесная, 4',
    vziat: 'Что взять',
    vziatPriklad: 'Например, полис',
    poVybaveni: 'Когда сделано',
    znova: (mesiacov) => (mesiacov % 12 === 0 ? `Снова через ${s(mesiacov / 12, 'год', 'года', 'лет')}` : `Снова через ${s(mesiacov, 'месяц', 'месяца', 'месяцев')}`),
    raz: 'Больше не повторяется',
    poznamka: 'Заметка',
    zoznam: 'Список покупок',
    pridatPoznamku: 'Добавить заметку',
    odpojit: (co) => `Открепить: ${co}`,
    kalendar: 'Добавить в календарь',
    kalendarHotovo: 'Файл готов. Открой его, и календарь его сохранит.',
    naposledyVybavene: (kedy) => `Последний раз сделано ${kedy}`,
  },

  komu: {
    nadpis: 'Кому',
    lenJa: 'Только мне',
    rodina: 'Всей семье',
    pre: (kto) => `Кому: ${kto}`,
    od: (kto) => `От кого: ${kto}`,
    nevidene: (kto) => `${kto}: пока не просмотрено`,
    videne: (kto, kedy) => `${kto}: просмотрено ${kedy}`,
    beriem: 'Беру',
    beriesTo: 'Это берёшь ты',
    berie: (kto) => `Это берёт ${kto}`,
    hotovo: 'Готово',
    vybavene: (kto, kedy) => `Сделано: ${kto}, ${kedy}`,
  },

  ukony: {
    vybavit: (co) => `Сделано: ${co}`,
    vratit: (co) => `Вернуть в несделанные: ${co}`,
    vybavena: (co) => `Сделано: ${co}`,
    najblizsie: (co, kedy) => `Сделано: ${co}. В следующий раз ${kedy}`,
    odlozit: 'Отложить',
    odlozitCo: (co) => `Отложить: ${co}`,
    oHodinu: 'На час',
    naVecer: 'На вечер',
    naZajtra: 'На завтра, утро',
    vlastny: 'Другое время',
    odlozena: (kedy) => `Отложено: ${kedy}`,
    zmazana: (co) => `Удалено: ${co}`,
    pripomenut: 'Напомнить',
    otvorit: 'Открыть',
  },

  upozornenie: {
    teraz: 'Напоминание',
    zmeskane: (n) => s(n, 'пропущенное напоминание', 'пропущенных напоминания', 'пропущенных напоминаний'),
    este: (n) => `и ещё ${n}`,
    ukazat: 'Показать',
    lenOtvorena: 'Пока Poznámkovník напоминает, только когда он открыт. Что пропустишь, увидишь сразу после открытия.',
    kalendar: 'Если телефон должен напомнить и в другое время, открой напоминание и нажми «Добавить в календарь».',
    rozumiem: 'Понятно',
  },

  ticho: {
    nadpis: 'Тихие часы',
    text: 'В это время Poznámkovník тебя не беспокоит. Что на него придётся, придёт сразу после.',
    zapnute: 'Не беспокоить ночью',
    od: 'С',
    do: 'До',
    prideAz: (cas) => `В тихие часы будет тихо, напоминание придёт в ${cas}.`,
  },

  kategorie: { lekar: 'Врач', zubar: 'Стоматолог', veterinar: 'Ветеринар', zaruka: 'Гарантия', licencia: 'Лицензия', poistka: 'Страховка', stk: 'Техосмотр', ek: 'Проверка выбросов', doklad: 'Документ', ine: 'Другое' },
}
