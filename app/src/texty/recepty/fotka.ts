// SPDX-License-Identifier: MPL-2.0
// Čítanie receptu z fotky. Slovníky rozpoznania sú len slovenský a český; v ostatných jazykoch je na tom mieste návod.

const sk = {
  uvod: 'Odfoť stranu z kuchárky zhora, zblízka a pri dobrom svetle. Číta sa tlačený text po slovensky a po česky, písaný rukou nie.',
  sukromie: 'Fotka ostane v tomto zariadení. Nikam sa neposiela ani neukladá.',
  prvyRaz: (mb: number) => `Prvý raz sa stiahne asi ${mb} MB, potom to funguje aj bez internetu.`,
  odfotit: 'Odfotiť',
  vybrat: 'Vybrať fotku',
  ina: 'Iná fotka',
  stahuje: 'Sťahujem, čo treba na čítanie',
  cita: 'Čítam text z fotky',
  skontroluj: 'Skontroluj čísla podľa fotky.',
  otaznik: 'Kde je otáznik, číslo sa prečítať nedalo. Doplň ho.',
  nejasna: 'Fotka je nejasná, chýb môže byť viac.',
  pole: 'Text z fotky',
  foto: 'Fotka receptu',
  zvacsit: 'Zväčšiť fotku',
  zmensit: 'Zmenšiť fotku',
  nic: 'Z tejto fotky sa text prečítať nedá. Skús ju odfotiť znova, alebo text skopíruj podľa návodu.',
  siet: 'Na prvé použitie treba internet. Zatiaľ môžeš text skopírovať podľa návodu.',
  inak: 'Alebo skopíruj text z fotky inak',
}
export type TextyFotky = typeof sk

const cs: TextyFotky = {
  uvod: 'Vyfoť stránku z kuchařky shora, zblízka a za dobrého světla. Čte se tištěný text česky a slovensky, psaný rukou ne.',
  sukromie: 'Fotka zůstane v tomto zařízení. Nikam se neposílá ani neukládá.',
  prvyRaz: (mb: number) => `Poprvé se stáhne asi ${mb} MB, potom to funguje i bez internetu.`,
  odfotit: 'Vyfotit',
  vybrat: 'Vybrat fotku',
  ina: 'Jiná fotka',
  stahuje: 'Stahuji, co je potřeba ke čtení',
  cita: 'Čtu text z fotky',
  skontroluj: 'Zkontroluj čísla podle fotky.',
  otaznik: 'Kde je otazník, číslo se přečíst nedalo. Doplň ho.',
  nejasna: 'Fotka je nejasná, chyb může být víc.',
  pole: 'Text z fotky',
  foto: 'Fotka receptu',
  zvacsit: 'Zvětšit fotku',
  zmensit: 'Zmenšit fotku',
  nic: 'Z této fotky se text přečíst nedá. Zkus ji vyfotit znovu, nebo text zkopíruj podle návodu.',
  siet: 'Pro první použití je potřeba internet. Zatím můžeš text zkopírovat podle návodu.',
  inak: 'Nebo zkopíruj text z fotky jinak',
}

export const fotka = { sk, cs }
