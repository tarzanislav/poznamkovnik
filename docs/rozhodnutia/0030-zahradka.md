# 0030 – Rodinná záhradka

- Stav: želanie vlastníka z 31. 12. 2026, vetva `praca/zahradka`.
- **Povedal vlastník:** hra „starám sa o záhradku“, „graficky perfektné, krásne hry, nech máme pôžitok z farby a diania a akcie obrázkov“. Rodinnú záhradku, v ktorej rastlinka rastie, keď sa doma niečo podarí, sme mu navrhli.

## Ako sa hrá

1. Oddych → Naša záhradka → Záhradka. Každý člen má záhon s menom a zvieratkom, môj je vpredu. Kto nemá rodinu, má vlastnú záhradku; keď do rodiny vstúpi, jeho rastlinky prejdú s ním.
2. Zasadím si jednu z deviatich rastlín. K zasadeniu je prvá kvapka, preto rastlinka hneď prvý deň vyrastie.
3. **Kvapku** dá vybavená pripomienka alebo termín, nákup, krok výzvy, daná aj prijatá pochvala. Najviac tri denne, nevyliata počká sedem dní.
4. Kvapku vylejem ťahaním krhly alebo ťuknutím na svoju či cudziu rastlinku. Štádiá sú od 1., 4. a 9. kvapky.
5. Dorastenú rastlinku oberiem do albumu a zasadím si novú. Spoločné kvapky odomykajú jedenásť ozdôb (od 4. do 155.), ktoré si rodina postaví, kam chce.

**Žiadny tlak:** nič nevädne, nič nezvoní, nikde nie sú série, body, poradie ani počty „kto koľko“. Číslo je len pri mojej krhle, aj to pre čítačku; na obrazovke sú to kvapky. Riadok „Máš kvapku pre záhradku“ na Prehľade sa ukáže len na zariadení, kde človek už niečo zasadil, a krížik ho vypne navždy (späť ho zapne ponuka v Záhradke).

## Odkiaľ záhrada vie o kvapkách

**Nič sa nezapisuje pri dokončení veci.** Keď niekto záhradu otvorí, prečíta si, čo v posledných siedmich dňoch dokončil (`zahradka/veci.ts`, `logika.ts`), a zapíše až vyliatu kvapku. Ostatné časti aplikácie preto o záhradke nevedia.

- Kľúč kvapky je `<deň>|<odtlačok veci>`. Tá istá vec má na každom zariadení ten istý kľúč, preto dá kvapku raz: nepomôže zrušiť a znova odškrtnúť, polievať z telefónu aj z počítača, ani urobiť to naraz bez internetu.
- Odtlačok je šesť znakov z Id veci. Nie je z neho vidno, čo to bolo, len že človek v ten deň niečo dokončil.
- Nákup je jedna vec za zoznam a deň. Kto zoznam po nákupe vyprázdni, tomu si deň nákupu zapamätá zariadenie (`m17.nakupy`).
- Opakovaná pripomienka po „Hotovo“ nevie, kto ju vybavil. Kvapku dostane ten, komu je pridelená, inak ten, kto ju založil.
- Nálepky výzvy nemajú dátum, platia najviac tri posledné.
- Spoločné zariadenie nie je človek: záhradu ukáže, kvapky nemá.

## Uloženie

Zvažovali sme nový druh kartičky v dokumente nástenky (ako `vyzva`) a nový druh dokumentu. **Zvolený je nový dokument:**

| | kartička na nástenke | vlastný dokument |
|---|---|---|
| verzia 0.5.0 | ukázala by na nástenke oznam, ktorý sa dá upraviť aj zmazať, a s ním záhradu celej rodiny | nevidí nič, obsah drží a nedotkne sa ho |
| veľkosť | nástenka by rástla s každou kvapkou a číta ju aj Prehľad | číta ho len ten, kto záhradu otvorí |
| server | bez zmeny | bez zmeny |

- `zahrada` (jeden v priestore, okruh `vsetci`): `rastliny` = člen → poradové číslo → `<druh>|<zasadené>|<obraté>`; `ozdoby` = Id → `<x>,<y>` v tisícinách trávnika.
- `zahrada-kvapky` (jeden na štvrťrok, podľa dňa v kľúči): `kvapky` = člen → kľúč → číslo mojej rastlinky, pri cudzej `<začiatok Id člena>.<číslo>`.
- **Súčty sa neukladajú.** Koľko má rastlinka kvapiek, sa spočíta zo záznamov, preto sa dvaja naraz neprepíšu. Obratá rastlinka stojí v spoločnom súčte vždy deväť, takže jej kvapky už nikto nepotrebuje.
- Dve moje zariadenia bez spojenia zasadia to isté poradové číslo: po spojení je rastlinka jedna, nie dve.
- **Veľkosť** (päť ľudí, každý deň nové otvorenie, zmerané 1. 1. 2027): pri pokojnom používaní 37 kB ročne v `zahrada` a 54 kB na štvrťrok v `zahrada-kvapky`, spolu asi 250 kB ročne; keby všetci mali tri kvapky každý deň, 83 a 75 kB. Loro drží históriu, mazanie by nepomohlo; preto štvrťroky. Otvára sa len štvrťrok, v ktorom ešte niečo rastie, a posledné dni, najviac dvanásť.
- Odchod z rodiny s kópiou a záloha prenesú moje rastlinky a kvapky na tej, čo rastie. V rodine album ostáva celý.

### Verzia 0.5.0 v tej istej rodine

Dokumenty prijme, drží aj po reštarte, neukáže ich a nezmení; po aktualizácii je záhrada celá. Jej odchod z rodiny záhradu neporuší. V zálohe, ktorú urobí, záhrada nie je; zálohu z novšej verzie dovezie bez nej a bez chyby. Kto odíde z rodiny ešte vo verzii 0.5.0, svoje rastlinky si neodnesie.

## Obrazovka

- Obloha, kopce, domček, plot, trávnik a záhony sú maľba v plátne (`zahradka/kresli.ts`), kreslí sa raz a pri zmene veľkosti. Nad ňou sa hýbu len `transform` a `opacity`. Mení sa podľa dennej doby (v zime sa stmieva skôr) a ročného obdobia z `lib/krajina.ts`.
- **Pozadie kreslí kód**, nie obrázok: má štyri obdobia, deň, večer a noc a záhony presne tam, kde sú v hre. Maľovaný obrázok záhrady sme vyskúšali 1. 1. 2027; v zime a na jeseň nesedel a mal vlastné záhony na iných miestach.
- Rastlinka je dvakrát ten istý obrázok: hlina stojí, vrch sa kýve skosením od čiary, kde sa stretnú.
- Obmedzený pohyb vypne všetko, čo sa hýbe; rastlinka sa len vymení. Na pozadí a pod otvoreným oknom scéna stojí.
- Záhony sú tlačidlá s menom, rastlinou, štádiom a úkonom; celá záhrada je aj v okne „Záhrada slovami“. Ozdoba sa posúva prstom aj šípkami.
- Hra nemá voľby ani výsledok, v `zoznam.ts` je `samostatna` (0029) a hlavičku si kreslí sama.

## Id

Rastliny `slnecnica`, `rajciak`, `jahoda`, `tulipan`, `tekvica`, `jablon`, `levandula`, `mrkva`, `ruza` a ozdoby `motyle`, `lampas`, `budka`, `jezko`, `lavicka`, `strasiak`, `jazierko`, `vcelin`, `mostik`, `hojdacka`, `sklenik` sú natrvalo. Neznáma rastlina z novšej verzie sa ukáže ako „Rastlinka“.

## Overené

- Súbeh troch členov, dve zariadenia jedného človeka, štvrťroky, odchod, záloha a založenie rodiny: `packages/jadro/test/zahrada.test.ts`. Pravidlá kvapiek, rastu a rozloženia: `app/test/zahradka.test.ts`.
- Dva telefóny so skutočným serverom (kvapka za pripomienku, vstup do rodiny, polievanie naraz bez siete, nové otvorenie, riadok na Prehľade): `skusky/skusky.py`, časť h2 (`zahradka_dvoch`).
- Verzia 0.5.0 s jej skutočným kódom v jednej rodine s novým, jednorazovo 1. 1. 2027.
- Plynulosť v prehliadači bez grafickej karty: 60 snímok v pokoji aj pri polievaní, aj na štvornásobne spomalenom procesore. Scéna sa preto prekreslí, len keď sa záhony pohnú, nie pri každej kvapke.
- **Neoverené:** skutočný telefón (plynulosť, zvuk, vibrovanie), iPhone a čítačka obrazovky so skutočným človekom.
