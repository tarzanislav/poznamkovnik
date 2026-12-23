# Očami človeka: celé príbehy v prehliadači

- Stav: 23. 12. 2026 · Vetva: `praca/ocami-cloveka` · Stráži: časti `s` a `t` v `skusky/skusky.py`
- Ako sa skúšalo: skutočný Chrome a skutočný Worker v miestnom workerd, každé zariadenie má vlastný profil. Telefón 390 × 844 a 360 × 600, počítač 1200 × 850, tablet 1024 × 768. Ťuknutia počítala stránka sama (udalosti `click`), snímky sa pozerali očami.
- Neskúšalo sa na skutočnom telefóne ani s ľuďmi. Miesta zaváhania sú odhad podľa toho, čo obrazovka hovorí a čo robí.

## Najdôležitejšie

**Na Androide sa strácal text.** V zaškrtávacom zozname v poznámke sa po prvom Enter všetko písalo mimo poznámky. Na obrazovke to bolo, po zatvorení poznámky zmizlo. Na iPhone tá istá príčina pridávala medzi riadky prázdne miesta. Obyčajný text, odrážky, číslovanie a počítač boli v poriadku.

Príčina: na telefóne robí Enter najprv prehliadač a editor zmenu spozná až potom. Vlastný riadok so štvorčekom editoru povedal, že si ju nemá všímať (`ignoreMutation` v `Editor.svelte`). Skúšky písali do zoznamu len na počítači. Po oprave sa porovnalo 6 náhodných postupností písania, mazania a skladania slov v podobe Androidu, iPhonu a počítača: poznámka je po otvorení rovnaká ako pred zatvorením a na všetkých troch zhodná.

## Čo prvá verzia sľubuje a čo naozaj má

| Sľúbené | Stav |
| --- | --- |
| Poznámky: rýchly zápis, nadpisy, odrážky, zošity, hľadanie, kôš 30 dní | je |
| Zaškrtávanie | na Androide strácalo text, **opravené** |
| Nákup: viac zoznamov, oddelenia, odškrtnuté vidia ostatní | je; druhý telefón videl odškrtnutie za 1,6 s |
| Návrhy z toho, čo kupuje rodina | **bolo len napoly**: ponúkali sa iba veci napísané na tomto zariadení. **Doplnené** |
| Rodina: QR kód, kto spravuje, členovia, spoločný tablet | je |
| Účet bez e-mailu a hesla, druhé zariadenie, záchranný kód | je |
| Bez internetu, export, zmazanie, vzhľady, päť jazykov | je |
| Fotky len v zariadení s jasným upozornením | upozornenie u druhého človeka klamalo, **opravené** |

V rýchlom zápise ostáva „- mlieko“ alebo „[ ] mlieko“ obyčajným textom; na odrážku sa mení len pri písaní v otvorenej poznámke. Vytváranie poznámky v jadre prijíma len text.

## Príbehy a ťuknutia

Písmená a číslice sa nerátajú, ťuknutie do poľa áno.

| Príbeh | Pred | Po | Kde človek zaváha |
| --- | --- | --- | --- |
| Prvé spustenie po prvú uloženú poznámku | 3 | 3 | „Ukladá sa to samo“, ale po zavretí okna poznámky nebolo |
| Nová poznámka jednou rukou zo zoznamu | 2 | 2 | to isté; tlačidlá sú dole pri palci |
| Mama založí rodinu | 4 | 4 | nezaváha |
| Otec sa pridá a vidí spoločný nákup | 9 | 7 | mal ťuknúť na „Už Poznámkovník používam“, hoci ho nikdy nepoužíval; skončil na prázdnych poznámkach |
| Mama pridá otca | 4 | 4 | otec aplikáciu ešte nemá a nikde nie je, odkiaľ ju vziať |
| Osem vecí na nákup | 1 | 1 | nezaváha |
| Ukázať poznámku rodine | 3 | 3 | voľba bola len v ponuke pod tromi bodkami |
| Vziať ukázanie späť | 2 | 1 | – |
| Tablet v kuchyni po spoločný nákup: tablet, mama | 9 a 5 | 8 a 5 | nezaváha; po pripojení sa otvorí nákup |
| Nájsť poznámku spred mesiaca | 2 | 2 | nezaváha, hľadá aj bez dĺžňov v texte |
| Zmazať a vrátiť | 3 a 1 | 3 a 1 | nad „je v koši · Vrátiť“ svietilo staršie „je uložená · Otvoriť“ |
| Vrátiť z koša | 3 | 3 | po vrátení oznam ďalej tvrdil, že poznámka je v koši |
| Odložiť záchranný kód | 2 | 2 | nezaváha |
| Obnova kódom na novom telefóne | 4 | 4 | 32 znakov v jednom reťazci bez počítadla, tlačidlo sivé bez vysvetlenia |
| Späť do obchodu, keď telefón aplikáciu ukončil | 2 | 0 | otvorila sa na poznámkach |
| Späť na druhý zoznam po odskočení k poznámkam | 2 | 1 | otvoril sa hlavný zoznam a vec sa ľahko pripísala inam |

Slabý a žiadny signál: zoznam povie, z kedy je a že ešte neodišiel, nič sa nestratí. Tisíc poznámok: zoznam sa dá posúvať a hľadanie nájde slovo aj v texte (časy sú v správe o rýchlosti). Prázdne obrazovky majú vždy vetu, čo urobiť.

## Nálezy

Zoradené podľa toho, koho a ako často zabolia.

| Koho a kedy | Čo sa dialo | Teraz |
| --- | --- | --- |
| každý s Androidom, pri zozname v poznámke | text od druhého riadka sa stratil | uloží sa; Enter založí riadok, mazanie na začiatku zruší štvorček |
| každý, denne | krížik, ťuknutie vedľa a Späť rýchly zápis potichu schovali; ďalší zápis sa k nemu pripojil | z textu je poznámka a oznam to povie; prázdne okno nič nezaloží, dvojité ťuknutie neurobí dve |
| každý pozvaný člen, raz | nenašiel na úvode vetu, ktorú mu povedala mama | tlačidlo „Pridávam sa k rodine“ je na úvode, nový člen skončí pri spoločnom nákupe |
| kto rodinu zakladá | nemal ako poslať aplikáciu | „Ešte nemá Poznámkovník? Poslať adresu“ vedľa QR kódu |
| dvaja v obchode | tlačidlo dole vracalo poslednú vec hocikoho, teda aj tú, ktorú práve vzal druhý | vracia len moju |
| kto je v obchode | nevedel, že mu doma niečo pripísali | „Pribudlo: Banány“ a krátke zavibrovanie |
| kto je v obchode | po ukončení aplikácie telefónom začínal odznova | hodinu sa vracia rovno do obchodu; „Hotovo“ to zruší |
| rodina, týždenne | návrhy nepoznali nákupy ostatných | učia sa z toho, čo sa kúpilo na zoznamoch, ktoré človek otvoril; ostáva to v zariadení |
| rodina | pri vlastnej poznámke nebolo napísané, kto ju vidí; zošit „Rodina“ zvádza k tomu, že rodina | pod názvom stále stojí „Len ja“ alebo „Vidí rodina“; ťuknutím sa to zmení, jedným ťuknutím vráti |
| rodina, pri fotke | kto fotku nemá, čítal naraz „len v zariadení, kde vznikla“ aj „len v tomto zariadení“ | jedna veta na mieste fotky |
| kto má viac zoznamov | po odskočení k poznámkam sa otvoril hlavný | dve hodiny sa otvára posledný |
| všetci | dva oznamy naraz si protirečili | nový nahradí starší, ktorý už len informuje; ten s návratom ostáva |
| kto stratil telefón | kód sa ťažko odpisoval | delí sa po štyroch znakoch a píše „9 z 32“ |
| kto rodinu nemá | pri prázdnom nákupe sa nedozvedel, že môže byť spoločný | „Nakupovať s rodinou“ |

## Na rozhodnutie vlastníkovi

1. **Zošit „Rodina“.** Je medzi štyrmi predvolenými a volá sa ako časť aplikácie, no poznámky v ňom nikto iný nevidí. Odporúčanie: novým ľuďom ho nezakladať. **Vlastník 23. 12. rozhodol: ostáva len Domov.**
2. **Dvakrát šesť čísel pri pripájaní.** Je to najdlhšia časť pridania člena. Chráni pred podvrhnutým zariadením, preto ostala.
3. **Veľkosť písma v Nastaveniach** bola až pod ôsmimi vzhľadmi. Koordinátor ju dal navrch, staršiemu človeku to pomôže.

## Neopravené a neoverené

- Klávesnice skutočných telefónov. Enter a mazanie sa skúšali v Chrome, ktorý sa ohlásil ako Android a ako iPhone. **Pred vydaním treba na oboch napísať zoznam s piatimi riadkami, zatvoriť a otvoriť poznámku.**
- Zavibrovanie, okno zdieľania s adresou a ukončenie aplikácie skutočným telefónom.
- Kým mama posiela adresu z iného okna, môže kód na pripojenie prestať platiť; aplikácia ponúkne nový.
- „Pridať fotku“ je len v ponuke pod tromi bodkami, na lište s nástrojmi už nie je miesto.
- Pri otvorenej klávesnici na malom telefóne zakryje oznam „Pridané 3 veci“ na deväť sekúnd väčšinu zoznamu.
- `CONTRIBUTING.md`, na ktorý sa odkazuje zadanie, v repozitári nie je.

## Kde budú chýbať ďalšie moduly

Nerobilo sa nič, len poradie podľa príbehov:

1. **Pripomienky:** pri poznámke „Zubár 14. januára o 8:30“. Človek ju napíše a čaká, že sa ozve. Najväčšia medzera.
2. **Recepty:** suroviny z poznámky na nákupný zoznam jedným ťuknutím.
3. **Kalendár:** spoločný prehľad, kto kedy čo má; až po pripomienkach.
4. **Rozpočet:** po „Hotovo“ v obchode, koľko nákup stál. V príbehoch chýbal najmenej.
