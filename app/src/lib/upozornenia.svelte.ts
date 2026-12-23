// SPDX-License-Identifier: MPL-2.0
// Čo o upozorneniach vie zvyšok aplikácie, aby nemusel načítať celý modul Pripomienky.

/**
 * Čo na tomto zariadení príde aj pri zavretej aplikácii. Dnes nič: doručovanie (0009 B) ešte nie je.
 * Keď pribudne, tu sa podľa platformy a povolenia vyberie iná veta z textov modulu (`upozornenie`) a nový kľúč,
 * aby si ju človek prečítal znova. Nikdy tu nesmie byť sľub, ktorý zariadenie nesplní.
 */
export const vetaOUpozorneni = { text: 'lenOtvorena', kluc: 'm7.veta-otvorena' } as const

/** Niečo sa zmeškalo alebo mi niekto niečo pridelil; na lište pri Pripomienkach svieti bodka. */
export const caka = $state<{ nieco: boolean }>({ nieco: false })
