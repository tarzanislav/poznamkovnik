// SPDX-License-Identifier: MPL-2.0
// Čo o upozorneniach vie zvyšok aplikácie, aby nemusel načítať celý modul Pripomienky.

/** Niečo sa zmeškalo alebo mi niekto niečo pridelil; na lište pri Pripomienkach svieti bodka. */
export const caka = $state<{ nieco: boolean }>({ nieco: false })
