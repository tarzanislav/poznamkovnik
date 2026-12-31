// SPDX-License-Identifier: MPL-2.0
// Nastaví deň alebo noc ešte pred prvým vykreslením, aby okno v noci nebliklo na bielo.
// Je to samostatný súbor, lebo pravidlá bezpečnosti (CSP) nedovoľujú skript priamo v stránke.
;(() => {
  let v = {}
  try {
    v = JSON.parse(localStorage.getItem('poznamkovnik-vzhlad') || '{}') || {}
  } catch {}
  const noc = v.rezim === 'noc' || (v.rezim !== 'den' && matchMedia('(prefers-color-scheme: dark)').matches)
  const koren = document.documentElement
  koren.dataset.rezim = noc ? 'noc' : 'den'
  if (/^(salvia|salvia-tmava|krajina|pastel|vychod|vychod-kresba|klasik|grafit|slivka)$/.test(v.farba)) koren.dataset.farba = v.farba
  if (/^(bezne|vacsie|najvacsie)$/.test(v.pismo)) koren.dataset.pismo = v.pismo
  if (/^(nizke|bezne|vysoke)$/.test(v.riadky)) koren.dataset.riadky = v.riadky
  if (/^(sk|cs|en|de|ru)$/.test(v.jazyk)) koren.lang = v.jazyk
})()
