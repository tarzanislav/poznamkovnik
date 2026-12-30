# 0003 – Šifrovanie a párovanie

- Stav: **prijaté 22. 12. 2026 po nezávislej kontrole** (dve kolá)
- Súvisí: 0001, 0002, 0004 (prevádzka), `docs/nemenne-hodnoty.md`
- Zmeny z posudku: Z2, Z3, Z16, Z17, Z19 (len miesto), Z21, Z26; nálezy kontroly B1, B2, B3, B10, O2, O3, O5, O11, O15, N1, N2, N4, N5; 22. a 23. 12. 2026 opravy po kontrole kódu (§5.2, §7.1)

## 1. Ciele a hranice

**Chceme:** kto ovláda server, databázu alebo sieť, neprečíta obsah a nepridá sa medzi tých, čo ho čítajú. Kľúče prechádzajú medzi zariadeniami len cez QR kód s potvrdením človeka, alebo zapečatené pre verejný kľúč, ktorý si príjemca takto pripol.

**Zásada mazania (B3): server nikdy nespôsobí vymazanie miestnych dát sám.** Klient maže len na dôkaz, ktorý server nevie vyrobiť:

- zablokovanie zariadenia: výrok podpísaný identitou účtu (§7.3);
- zmazanie dokumentu: náhrobok zašifrovaný kľúčom okruhu (0001 §8);
- zmazanie priestoru: výrok podpísaný identitou vlastníka (§7.5).

Bez platného dôkazu ide o chybu servera: dáta ostanú, stav je `chyba`, zariadenie sa správa ako offline.

**Nesľubujeme:**

- ochranu pred tým, kto vie zmeniť kód aplikácie (vydanie, alebo server, ktorý dodáva webovú verziu);
- ochranu pred členom rodiny, ktorý kľúč okruhu má (vie zapisovať za iných v rámci okruhu);
- ochranu dát v odomknutom zariadení;
- skrytie metadát (§9);
- dostupnosť: server môže kedykoľvek prestať doručovať alebo doručiť starší stav. Čisté zariadenie pri obnove kódom nemá podľa čoho starší stav spoznať (N5, vedome prijaté).

**Žiadne heslá.** Všetky tajomstvá sú náhodné s aspoň 128 bitmi, preto netreba Argon2.

## 2. Knižnica a primitíva

**Klient: `@noble/ciphers` 2.5.0, `@noble/curves` 2.5.0, `@noble/hashes` 2.5.0** (novšie ešte neboli 7 dní zverejnené)**.** Čistý JavaScript bez WASM, rovnaký kód v Safari, WebView Androidu aj WebView2. **Server používa WebCrypto** (SHA-256, Ed25519), nie `@noble` (0002 §2).

**Audity nepokrývajú použité verzie** (zistenie kontroly z README balíkov): `curves` – audit verzie 2.3.0 (Trail of Bits, 2026), najbližšie; `ciphers` – audit 1.0.0 (Cure53, 2024); `hashes` – audit 1.0.0 (Cure53, 2022). Knižnice nemeníme; poistkou sú testy K1 so známymi vektormi a verzie pripnuté aj s odtlačkom.

**Pri štarte počíta vlastné verejné kľúče prehliadač** (WebCrypto, od 23. 12. 2026), lebo na slabom telefóne to knižnici trvá pätinu sekundy. Verejný kľúč sa vedľa tajného neukladá, takže nesprávny uložený kľúč nemôže vzniknúť: vždy sa vypočíta z tajného a porovná s vlastnou kartou a osvedčením vrátane ich podpisov, ešte skôr, než sa jadro otvorí, teda pred každým odoslaním aj podpisom. Keď prehliadač krivky nepozná alebo čokoľvek nesedí, to isté spočíta `@noble` a rozhodne ono (test K11). Cudzie karty, osvedčenia, obálky a reťaz overuje a všetko podpisuje stále len `@noble`.

Zavrhnuté: uložené verejné kľúče overené až po vykreslení (do overenia by aplikácia mohla otvoriť iný, prázdny priestor), `libsodium-wrappers` (ďalší WASM popri Loro), len WebCrypto v klientovi (chýba XChaCha20; Ed25519 a X25519 chýbajú v starších WebView), MLS (pre rodinu do 12 členov zbytočne zložité).

| Účel | Primitívum |
| --- | --- |
| šifrovanie obsahu a balenie kľúčov | XChaCha20-Poly1305, nonce 24 náhodných bajtov |
| podpisy | Ed25519 |
| dohoda na kľúči | X25519 |
| odvodzovanie | HKDF-SHA-256, HMAC-SHA-256 |
| odtlačky, Id | SHA-256 |
| náhoda | `crypto.getRandomValues` |

**Zapečatenie** `zapecat(pk, text, aad)`: jednorazový pár X25519 `(e, E)`; `k = HKDF(X25519(e, pk), soľ = E | pk, "pn1-pecat")`; výstup `E | nonce | XChaCha20-Poly1305(k, nonce, text, aad)`.

### 2.1 Pravidlo pre všetky podpisy a odvodenia

Každý podpísaný alebo odvodzovaný text **začína vlastným reťazcom účelu** a obsahuje Id priestoru, ak sa ho týka. Polia majú pevnú dĺžku, alebo 4-bajtovú dĺžku pred sebou. Presné bajty určuje `packages/protokol/src/podpisy.ts`, ktorý používa klient aj server. Podpis jedného účelu sa tak nedá použiť na iný ani v inom priestore.

| Účel | Čo sa podpisuje | Kto |
| --- | --- | --- |
| `pn1-karta` | verzia, identita_pk, ucet_kx_pk, vydaná | identita |
| `pn1-osvedcenie` | verzia, zar_podpis_pk, zar_kx_pk, identita_pk, platforma, vydané | identita |
| `pn1-ahoj` | priestor, nonce servera | zariadenie |
| `pn1-zaloz` | priestor, nonce servera, druh, karta zakladateľa, hlava posielanej reťaze (pri novom priestore záznam 0, pri súkromnom nuly) | zariadenie |
| `pn1-obalka` | priestor, celá obálka pred podpisom | zariadenie |
| `pn1-clenstvo` | §4 | identita |
| `pn1-epocha` | §7.1 | identita |
| `pn1-zablokuj` | identita_pk, Id zariadenia, čas | identita |
| `pn1-zmaz-priestor` | priestor, čas | identita |
| `pn1-priloha` | priestor, Id prílohy, dĺžka, čas | zariadenie |
| `pn1-zachrana-prepis` | zachrana_id, SHA-256 novej zálohy, čas | identita |
| `pn1-autor` | výzva servera, úkon a jeho telo (0005) | kľúč autora, nie identita |

## 3. Kľúče

```
zariadenie:  zar_podpis (Ed25519)   zar_kx (X25519)        vzniknú v zariadení, nikdy ho neopustia

účet:        koren (32 náhodných bajtov)                    majú ho všetky zariadenia účtu
               ├─ identita        = Ed25519 zo semienka HKDF(koren, "pn1-identita")
               ├─ ucet_kx         = X25519 z HKDF(koren, "pn1-kx")
               ├─ kľúč súkromného priestoru = HKDF(koren, "pn1-sukromny-0")   (epocha 0, nemení sa)
               ├─ semienko súkromného priestoru = HKDF(koren, "pn1-semienko")
               ├─ kľúč pre Id budíkov = HKDF(koren, "pn1-budik")   (0009 B1; HMAC, nič sa ním nešifruje)
               └─ kľúče autora odkazov = X25519 z HKDF(koren, "pn1-autor-kx"), Ed25519 z HKDF(koren, "pn1-autor-podpis")   (0005; používa ich len účet autora)

rodina:      pre každý okruh: kluc[epocha] (32 náhodných bajtov) a semienko (32 náhodných bajtov, nemenné)
príloha:     kluc prílohy (32 náhodných bajtov), uložený v dokumente vlastníka
záchrana:    kod (150 bitov) ─ HKDF ─► zachrana_id, zachrana_kluc
```

- **Id súkromného priestoru** = prvých 16 bajtov `SHA-256("pn1-sukromny" | identita_pk)`. Server pri `zaloz` overí, že sedí s kartou.
- **Id člena** = prvých 16 bajtov `SHA-256("pn1-clen" | identita_pk)`.
- **Id zariadenia** = prvých 16 bajtov `SHA-256("pn1-zariadenie" | zar_podpis_pk)`. Je viazané na kľúč, aby si zablokované zariadenie nevedelo zvoliť iné Id a nikto si nevedel privlastniť cudzie.
- **Karta člena** a **osvedčenie zariadenia**: polia a podpis podľa §2.1. Osvedčením sa zariadenie preukazuje serveru; server nemôže vyrobiť zariadenie účtu, lebo nemá identitu (Z17).
- **Spoločné zariadenie** má vlastný `koren` a kartu, žiadny súkromný priestor, rolu `zariadenie`.
- **Výmena kľúča súkromného priestoru neexistuje**: všetky zariadenia účtu majú `koren`, takže by nič nepriniesla.
- **Kľúčenka** (dokument `ucet`, mergeable mapa, kľúč = `priestor|okruh`): `druh`, `semienko`, `kluce` (mapa epocha → kľúč), `karta_zakladatela`. Druhé zariadenie účtu ju dostane synchronizáciou súkromného priestoru.
- Kľúče okruhov sú navyše zapečatené pre `ucet_kx_pk` každého člena na serveri (tabuľka `kluce`), aby ich dostal aj člen, ktorý bol pri výmene offline.

## 4. Reťaz členstva (B2)

Členstvo, roly a karty určuje **číslovaný rad podpísaných záznamov**, nie dokument Loro.

Záznam `n`:

`"pn1-clenstvo" | priestor | n | SHA-256(záznam n−1) | úkon | id člena | rola | karta | identita podpisujúceho` + podpis tejto identity.

- `úkon`: `pridaj`, `zmen_rolu`, `odober`. Záznam 0 je `pridaj` zakladateľa ako `hlavny`, podpísaný ním samým; pre záznam 0 je odtlačok predchodcu 32 nulových bajtov.
- Záznam platí, len ak podpisujúci bol `hlavny` v stave **po zázname `n−1`**. Výnimka: `odober` seba samého smie každý člen.
- **Posledný hlavný účet** nemôže byť odobratý ani znížený (neplatný záznam; odmietne server aj klient). Ak hlavný účet zmizne, dospelí založia novú rodinu cez `opusti({ kopia: true })` (O5).
- Čo hlavný účet podpísal, kým ním bol, platí aj po jeho odobratí.
- Rola `zariadenie` sa nedá zmeniť na inú ani naopak; zmena na rovnakú rolu je neplatný záznam. Odtlačok záznamu sa počíta z celého záznamu aj s podpisom. Pravidlá sú raz v kóde (`packages/protokol/src/retaz.ts`) pre klienta aj server.
- **Server** drží reťaz v tabuľke `clenstvo`, overuje rovnaké pravidlá a prijme len `n = posledné + 1`; inak `chyba clenstvo`. Dvaja hlavní naraz: prvý vyhrá, druhý si reťaz dočíta a rozhodne sa znova.
- **Klient** si reťaz ukladá a overuje celú od záznamu 0, ktorý pozná z pripnutej karty zakladateľa. Nikdy neprijme kratšiu reťaz ani iný záznam na už známom mieste. Pri rozpore ukáže varovanie, stav `chyba`, a **nezabalí nikomu žiadny kľúč**.
- Zoznam členov, ktorý posiela server mimo reťaze, klient na nič bezpečnostné nepoužíva.
- Nový člen dostane pri párovaní kartu zakladateľa a **hlavu reťaze** (`n` a SHA-256 záznamu `n`); reťaz si potom stiahne a overí, že do tejto hlavy sedí.

| Útočník na serveri | Výsledok |
| --- | --- |
| vloží vlastný záznam | nemá podpis hlavného účtu |
| vráti starý platný záznam (napr. rolu `dospely` po znížení) | má iné `n` a iný odtlačok predchodcu; neplatný |
| zatají posledné záznamy (napr. odobratie) | klienti, ktorí ich už videli, kratšiu reťaz odmietnu; klient, ktorý ich nevidel, o odobratí nevie – preto balík kľúča nesie hlavu reťaze aj číslo záznamu, pri ktorom kľúč vznikol (§7.1); kto o odobratí vie, starším kľúčom nešifruje, ani keď server tvrdí, že novší nie je |
| ukáže dvom členom dve rôzne vetvy | pri dvoch hlavných účtoch naraz môžu vzniknúť dva platne podpísané záznamy `n` a server môže každému ukázať iný. Kľúče tým neuniknú: balík kľúča nesie odtlačok záznamu `n`, takže člen na inej vetve ho odmietne a vidí „Čaká sa na kľúč“ a `podozrivy_server`. |
| prenesie záznam z inej rodiny | podpis obsahuje Id priestoru |

## 5. Postupy krok za krokom

### 5.1 Prvé spustenie (bez otázok)

| # | Krok | Útočník na serveri |
| --- | --- | --- |
| 1 | Zariadenie vygeneruje `koren`, kľúče zariadenia, kartu, osvedčenie a záchranný kód a uloží ich do úschovy (§8): najprv kód, ako posledný záznam `zariadenie`. Od tej chvíle účet je; knižnica dokumentov (Loro) na to netreba, na pomalom internete sa ešte len sťahuje. | nezúčastňuje sa |
| 2 | Keď sa dajú otvárať dokumenty, zapíše kód do dokumentu `ucet` a nahrá záchrannú zálohu (§6). Ak aplikácia medzitým spadla, urobí to pri ďalšom otvorení: pole `novy_kod` v zázname `zariadenie` hovorí, ktorý kód v úschove k novému účtu patrí (testy U21 a U23). Či záloha na serveri je, overuje raz týždenne. | môže zálohu zahodiť alebo vrátiť starú; neprečíta ju |
| 3 | `zaloz { druh: sukromny, karta, podpis }` do priestoru s odvodeným Id. | môže odmietnuť (aplikácia beží offline); nemôže priestor prideliť inému |
| 4 | Na iPhone toto prebehne až v aplikácii pridanej na plochu (Z21). | – |

### 5.2 Párovanie – spoločná časť (B1)

**QR kód:** text `PN1:` + base64url z `verzia (1) | ucel (1 zariadenie, 2 clen) | schranka (16) | T (32)`. Platí 5 minút, na jedno použitie. **Platnosť stráži aj strana, ktorá kód ukazuje**, nielen server.

**Pravidlá, ktoré platia vždy:**

1. **Účel určuje obrazovka, nie QR kód.** Aplikácia sníma len z obrazovky s jasným názvom („Pridať moje zariadenie“, „Pridať člena rodiny“, „Pripojiť toto zariadenie“). Ak sa účel v kóde líši od obrazovky, párovanie skončí `neplatne`. Text `PN1:` prijíma len fotoaparát vnútri aplikácie; nikdy odkaz, schránka ani systémový fotoaparát.
2. **Potvrdenie je povinné vždy**, bez ohľadu na to, kto snímal.
3. **Kontrolný kód so záväzkom (P2).** Snímajúci si zvolí náhodné `r_s` (32 bajtov) a jeho prvá správa nesie `SHA-256(r_s)`. Ukazujúci odpovie svojou prvou správou s náhodným `r_u`. Až potom snímajúci odhalí `r_s` a ukazujúci overí, že sedí so záväzkom. **Prvá správa každej strany nesie aj jej čerstvý verejný kľúč X25519** (`kx`, len na toto párovanie). Obe strany vypočítajú `uvod = SHA-256(prvá správa snímajúceho | prvá správa ukazujúceho | r_s | r_u)` a z neho **12 číslic**: `HKDF(T, soľ = uvod, "pn1-par-kod")`; pred každou správou je v odtlačku jej 4-bajtová dĺžka a záväzok je `SHA-256("pn1-par-zavazok" | r_s)` (§2.1). Bez záväzku by útočník, ktorý QR odfotil a ovláda server, našiel správu s rovnakým kódom (kontrola: 45 sekúnd).
   - **Prvých 6 číslic ukáže strana, ktorá kľúče prijíma; strana, ktorá kľúče odovzdáva, ich musí opísať.**
   - **Potom ukáže druhých 6 číslic odovzdávajúca strana a prijímajúca ich musí opísať. Vždy**, pri ďalšom zariadení aj pri vstupe do rodiny. Meno účtu alebo rodiny na obrazovke je len text od druhej strany; že je druhou stranou naozaj to zariadenie, ktoré má človek pred sebou, dokazujú až číslice. Odovzdávajúca strana ich ukáže, až keď overila prvých šesť, aby bolo jasné, čo opísať skôr.
   - Bez správneho kódu sa nič neodovzdá; tri nesprávne pokusy párovanie zrušia.
   - **Rolu (odovzdáva, prijíma) určuje obrazovka.** Ak obe strany ohlásia rovnakú rolu, párovanie skončí `neplatne`.
4. Odovzdávajúca strana pri opisovaní vidí varovanie: pri zariadení „Toto zariadenie uvidí všetky vaše poznámky a bude môcť spravovať účet.“; pri členovi „*Meno* uvidí spoločné zoznamy rodiny“ (a pri dospelom „aj rozpočet a zdravotné údaje“).
5. Prijímajúca strana pred prijatím ukáže, ku komu sa pripája („Účet: *meno*“, „Rodina: *názov*“).
6. **Číslice overujú aj všetko, čo príde po nich.** Kľúče z `T` šifrujú len úvod (záväzok, číslo, odhalenie). Od chvíle, keď strany majú číslice, šifruje kanál kľúč zo spoločného tajomstva čerstvých kľúčov (nižšie). Čerstvé kľúče sú v prvých správach a tie číslice overili, takže súhlas, tajomstvá ani potvrdenie nevyrobí a neprečíta nikto okrem dvoch zariadení, medzi ktorými človek číslice opísal.
7. **Tajomstvá sú navyše zapečatené pre kľúč príjemcu** z jeho predstavenia (§5.3, §5.5). Kto neskôr získa fotku QR kódu aj záznam komunikácie, `koren` neprečíta: čerstvé kľúče po párovaní nikde nie sú.

**Schránka** (`wss://…/k/<schranka>`) prepošle správy medzi dvoma spojeniami, tretie odmietne (aj keď jedna strana medzitým odišla), po 5 minútach nič neprijme. Nič neukladá.

**Kľúče kanála.** Každý smer má vlastný; AAD je vždy `"pn1-par"` | poradové číslo správy v tom smere | účel.

| Časť | Správy | Kľúč smeru |
| --- | --- | --- |
| úvod | záväzok s predstavením, číslo s predstavením, odhalenie | `HKDF(T, soľ = schranka, "pn1-par-ukazuje")`, resp. `"pn1-par-snima"` |
| po čísliciach | súhlas, tajomstvá, potvrdenie, zrušenie | `HKDF(X25519(čerstvý kľúč, čerstvý kľúč druhej strany) | T, soľ = uvod, "pn1-par-overeny-ukazuje")`, resp. `"pn1-par-overeny-snima"` |

Kľúč malého rádu (spoločné tajomstvo zo samých núl) párovanie ukončí. Keď párovanie zruší ukazujúca strana ešte pred odhalením, správu o tom neposiela, len sa odpojí: druhá strana už môže čakať na správy novým kľúčom a zrušenie jej ohlási server.

**Kto čo dokáže** (celá výmena z pohľadu troch protivníkov):

- **Len odfotený QR kód:** môže sa pripojiť skôr než pravé zariadenie a predstaviť sa cudzím menom. Číslice z pravého zariadenia sú však iné, alebo žiadne, lebo sa už nepripojí.
- **Len server:** nemá `T`, neprečíta ani úvod. Môže správy zahodiť alebo zdržať; párovanie potom skončí a nič sa neuloží. Výnimka je posledné potvrdenie: keď ho zadrží, nové zariadenie je už správne pripojené, len staré namiesto „Pripojené“ ohlási chybu.
- **Oboje naraz:** číta a mení úvod. Ak vymení čokoľvek v prvých správach, teda aj čerstvý kľúč, každá strana počíta číslice z iného úvodu; záväzok mu nedovolí hľadať zhodu, má jediný pokus s pravdepodobnosťou 1 : 1 000 000 pre každý smer. Ak úvod nechá tak, číslice sedia, ale všetko ďalšie šifruje kľúč, ktorý nemá.

| Útok | Výsledok |
| --- | --- |
| server číta, mení, zahadzuje, opakuje správy, pripojí tretieho | nemá `T`: nečíta, zmena zlyhá na overení, opakovanie na poradovom čísle; párovanie skončí `zlyhalo` |
| **cudzí QR kód poslaný obeti** („naskenujte a pridáte sa…“) | obeť ho môže nasnímať len z obrazovky s názvom úkonu; aby odovzdala účet, musela by navyše opísať 6 číslic z útočníkovho zariadenia pod varovaním, že odovzdáva všetky poznámky. Zvyškové riziko: útočník jej číslice nadiktuje. Preto text varovania. |
| **čisté zariadenie nasníma cudzí kód** a pripojí sa k útočníkovmu účtu | pred prijatím vidí meno cudzieho účtu a musí opísať 6 číslic z útočníkovho zariadenia, ktoré pred sebou nemá |
| **zariadenie s vlastnými poznámkami nasníma cudzí kód** | to isté; jeho dáta sa do cudzieho účtu skopírujú, len ak používateľ opíše druhých 6 číslic z cudzieho zariadenia pod textom „Poznámky z tohto zariadenia sa pridajú k účtu *meno*“ |
| útočník odfotil QR **a** ovláda server: úvod nechá prejsť, číslice teda sedia, a **vymení až správu po nich** (súhlas, tajomstvá, potvrdenie) | správu vie zašifrovať len kľúčom z `T`, prijímajúca strana ju už čaká pod kľúčom z čerstvých kľúčov; neotvorí ju, párovanie skončí `neplatne` a nič sa neuloží. (Kým celý kanál šifroval len kľúč z `T`, tento útok prešiel pri ďalšom zariadení, vstupe do rodiny aj spoločnom zariadení; našlo ho overenie opráv 23. 12. 2026.) |
| ten istý útočník **vymení čerstvý kľúč** v prvej správe jednej alebo oboch strán | číslice sa počítajú z prvých správ, preto na žiadnej strane nesedia |
| útočník odfotil QR **a** ovláda server: vydáva sa za nové zariadenie | odovzdávajúca strana čaká číslice z **pravého** nového zariadenia; záväzok `r_s` mu nedovolí vybrať správu tak, aby sa zhodovali |
| útočník odfotil QR **a** ovláda server: vydáva sa za staré zariadenie alebo za hlavný účet a chce nové zariadenie pripojiť k **svojmu** účtu alebo rodine | prijímajúca strana čaká číslice z **pravého** odovzdávajúceho zariadenia; to v tom prípade buď neukáže nič, alebo číslice iného párovania. Nové zariadenie sa nepripojí a nič neuloží. (Kým číslice opisovala len odovzdávajúca strana, tento útok prešiel; našla ho kontrola kódu 22. 12. 2026.) |
| **odfotený QR „Pridať člena“** – útočník sa pripojí prvý s menom „Peter“ | hlavný účet musí opísať kód, ktorý ukazuje **Petrov** telefón; útočníkov kód je iný (iné prvé správy), takže opísaný kód nesedí |

Ručne písaný kód namiesto QR (dva počítače bez kamery) je **odložený**.

### 5.3 Ďalšie zariadenie toho istého účtu

QR kód ukáže staré alebo nové zariadenie; druhé sníma.

| # | Krok | Útočník na serveri |
| --- | --- | --- |
| 1 | Nové zariadenie pošle predstavenie `{ som: "nove", zar_podpis_pk, zar_kx_pk, nazov, platforma }`; staré `{ som: "stare", meno účtu }`. | §5.2 |
| 2 | Nové zariadenie ukáže prvých 6 číslic a „Pripájate sa k účtu *meno*“. | – |
| 3 | Na starom zariadení používateľ vidí názov nového zariadenia a varovanie a **opíše ich**. Staré potom ukáže druhých 6 číslic a používateľ ich **opíše na novom**. | vydávať sa za ktorúkoľvek stranu nestačí, číslice nesedia (§5.2) |
| 4 | Staré zariadenie pošle `zapecat(zar_kx_pk nového, koren | osvedčenie nového zariadenia | aktuálne kľúče, semienka a hlava reťaze rodiny, aad = "pn1-koren" | schranka | zar_podpis_pk)`. | nevidí nič; zahodenie = párovanie zlyhá |
| 5 | Nové zariadenie overí, že osvedčenie podpísala identita z prijatého `koren` a že obsahuje jeho kľúče. Uloží do úschovy, pripojí sa a dočíta rady od 0. | môže dáta nedoručiť alebo doručiť staršie; nemôže podvrhnúť obsah |
| 6 | Zapíše seba do `ucet.zariadenia`; server pošle ostatným `nove_zariadenie`. | môže oznam zatajiť; zariadenie bez `koren` vzniknúť nemôže |

**Zariadenie, na ktorom už účet je (O2).** Prvé spustenie vytvára účet bez otázok, takže „nové“ zariadenie často už nejaký účet má. Pred krokom 4:

- ak je doterajší účet v rodine, párovanie sa odmietne s výzvou najprv z rodiny odísť;
- predvolené zošity a predvolený nákupný zoznam majú v každom účte rovnaké, resp. odvodené Id, takže po spojení nie sú dvakrát (0001 §5, R3);
- inak rozhranie povie „Poznámky z tohto zariadenia sa pridajú k účtu *meno*“; pri opisovaní druhých 6 číslic (§5.2 bod 3) môže namiesto toho zvoliť „Nepridávať, začať tu odznova“. Bez správnych číslic sa nekopíruje nič a zariadenie sa nikam nepripojí.
- Po prijatí nového `koren` jadro prenesie dáta doterajšieho súkromného priestoru do nového: dokumenty s náhodným Id ako nové dokumenty, **záznamy dokumentov s odvodeným Id vloží do dokumentov rovnakého druhu v cieli**, dokument `ucet` neprenáša (0001 §3 zásada 5, P6). Starý `koren` uloží do úschovy pod menom `stary_ucet` na 30 dní a ohlási udalosť `ucet_zmeneny`.
- **Kopíruje to zariadenie, ktoré sa pripája, a vie len to, čo pozná jeho verzia.** Keď účty spojí zariadenie s verziou 0.1.x, rozpočet, dôležité dni, nápady a recepty pripájaného účtu neskopíruje. Nezmažú sa: ostanú v pôvodnom účte a na jeho ďalších zariadeniach. Nová verzia to zastaviť nevie: staršie zariadenie beží podľa vlastného kódu, pri párovaní svoju verziu nepošle a v zozname zariadení verzia nie je. Kontrola pri pripájaní z novej verzie by zastavila len prípad, keď sa skopíruje všetko. Preto to patrí do poznámok k vydaniu: pred spojením účtov aktualizovať všetky zariadenia.

### 5.4 Založenie rodiny

Zakladateľ vygeneruje Id priestoru, pre každý okruh kľúč epochy 0 a semienko, záznam 0 reťaze a pošle `zaloz { druh: rodina, karta, zaznam 0 }`. Zapíše sa do kľúčenky a do dokumentu `clenovia` (meno, farba). Server môže odmietnuť; kľúče nevidí.

### 5.5 Vstup člena do rodiny (aj spoločného zariadenia)

QR kód ukazuje hlavný účet na obrazovke „Pridať člena rodiny“; nový člen sníma na obrazovke „Čie je toto zariadenie?“ (Z2).

| # | Krok | Útočník na serveri |
| --- | --- | --- |
| 1 | Nový člen pošle predstavenie `{ karta, meno, som: dospely / dieta / zariadenie }`; hlavný účet `{ nazov rodiny, karta zakladateľa }`. | §5.2 |
| 2 | Zariadenie nového člena ukáže prvých 6 číslic a „Pripájate sa k rodine *názov*“. | – |
| 3 | Hlavný účet vidí meno a navrhovanú rolu, môže ju zmeniť, a **opíše číslice** z telefónu nového člena. Potom ukáže druhých 6 a nový člen ich **opíše na svojom telefóne**. | vydávať sa za ktorúkoľvek stranu nestačí, číslice nesedia (§5.2) |
| 4 | Hlavný účet pošle serveru `clenstvo { n, pridaj … }`. | ak záznam neprijme, vstup sa nedokončí a nič neunikne |
| 5 | Hlavný účet pošle `zapecat(ucet_kx_pk z karty, priestor | hlava reťaze | pre každý okruh podľa roly: semienko a kľúče **všetkých epoch**, aad = "pn1-vstup" | schranka | identita_pk)`. | nevidí kľúče |
| 6 | Nový člen si pripne kartu zakladateľa, stiahne a overí reťaz po hlavu, zapíše kľúče do kľúčenky (spoločné zariadenie do úschovy) a dočíta rady od 0. | môže zdržať |
| 7 | Ostatní členovia uvidia nový záznam reťaze; aplikácia oznámi „Pridaný člen: *meno*“. | nemôže záznam podvrhnúť |

### 5.6 Vstup odkazom

Odložené (Z18). Vyhradené: `ucel = 3`, druh priestoru `zoznam`.

## 6. Záchranný kód (O15)

- Tvar na obrazovke: 32 znakov Crockford Base32 v skupinách po štyroch; 30 znakov nesie 150 bitov, posledné 2 sú kontrolné: prvých 10 bitov `SHA-256("pn1-zachrana-kontrola" | 19 bajtov kódu)`.
- **Vstup sa pred použitím normalizuje:** veľké písmená; vypustiť medzery a pomlčky; `O` → `0`; `I` a `L` → `1`. Potom sa 30 znakov **dekóduje na 19 bajtov** (150 bitov, posledné 2 bity nulové). Všetky odvodenia berú týchto 19 bajtov, nikdy text.
- `zachrana_id` = prvých 16 bajtov `HKDF(kod, "pn1-zachrana-id")`; `zachrana_kluc = HKDF(kod, "pn1-zachrana-kluc")`.
- Záloha = `nonce | XChaCha20-Poly1305(zachrana_kluc, nonce, koren, aad = "pn1-zachrana" | zachrana_id)` v objekte `Schranka` s menom `z:<zachrana_id>`. Prvý zápis zaregistruje `identita_pk`; každý zápis, aj prvý, vyžaduje podpis `pn1-zachrana-prepis` a vyšší čas než predošlý. Zrušenie je zápis prázdnej zálohy; čítanie potom vráti `410` (na rozdiel od `404`, keď záloha nikdy nebola), takže zariadenie vie, že kód zrušil sám účet.
- Kód je v úschove, aby ho aplikácia vedela kedykoľvek ukázať. Ostatné zariadenia účtu ho získajú z dokumentu `ucet`, kde je zapečatený kľúčom odvodeným z `koren` (`HKDF(koren, "pn1-zachrana-obal")`); kto má `koren`, kód už nepotrebuje, takže to nič nové neprezrádza.
- Zariadenie raz za týždeň overí, že záloha na serveri je, a ak **chýba** (`404`, strata servera), nahrá ju znova. **Zrušenú** zálohu (`410`) nikdy neoživí: minútu počká, či z iného zariadenia nepríde nový kód, a ak nepríde (výmena sa nedokončila), vydá nový kód samo; `kodJeOdlozeny` je potom `false` a aplikácia požiada o jeho odloženie.
- Zrušenie starej zálohy po výmene kódu si zariadenie pamätá a opakuje, kým ho server nepotvrdí; výpadok siete tak nenechá starý kód platiť.
- Pri zmazaní účtu sa záloha ruší **až po** zmazaní priestoru. Keby zmazanie priestoru zlyhalo, záchranný kód ďalej platí.

Obnova na čistom zariadení:

| # | Krok | Útočník na serveri |
| --- | --- | --- |
| 1 | Používateľ zadá kód; aplikácia ho normalizuje a overí kontrolné znaky. | – |
| 2 | Stiahne zálohu a dešifruje `koren`. | nevráti nič alebo vráti inú → chyba; neprečíta ju |
| 3 | Zariadenie si vygeneruje kľúče, podpíše si osvedčenie, pripojí sa k súkromnému priestoru a dočíta rady od 0; z kľúčenky získa rodinu. | môže doručiť starší stav (N5) |
| 4 | Server pošle ostatným zariadeniam `nove_zariadenie`; tie ukážu „Účet bol obnovený záchranným kódom na zariadení *názov*.“ | môže zatajiť |

## 7. Odobratie, výmena kľúčov, blokovanie, mazanie

### 7.1 Odobratie člena alebo zníženie roly na dieťa

| # | Krok | Útočník na serveri |
| --- | --- | --- |
| 1 | Hlavný účet pošle `clenstvo { n, odober / zmen_rolu }`. | ak ho neprijme, nič sa nezmenilo |
| 2 | Vygeneruje nové kľúče dotknutých okruhov (pri odobratí oba, pri znížení na dieťa len `dospeli`). Pre každého člena, ktorý má podľa reťaze v stave `n` na okruh právo, zapečatí kľúč pre jeho `ucet_kx_pk`. Zapečatený obsah je `kľúč | semienko` (64 bajtov, `aad` = podpísaný text balíka). Každý balík podpíše nad `"pn1-epocha" | priestor | okruh | epocha | n | SHA-256(záznam n) | vznik | SHA-256(kľúč | semienko) | príjemca`; podpis tak kryje aj semienko. `n` je hlava reťaze v čase **balenia**, `vznik` číslo záznamu, ktorý bol hlavou, keď **vznikol kľúč** (`vznik ≤ n`); pri novom kľúči sú rovnaké, pri neskoršom odovzdaní staršieho kľúča nie. | nevidí kľúče, nemôže pridať príjemcu |
| 3 | `epocha { okruh, nova, n, baliky }`; server prijme len `nova = aktuálna + 1` a `n` = hlava reťaze. | môže odmietnuť → staré kľúče platia ďalej a hlavný účet to vidí |
| 4 | Ostatní pri `vitaj` vidia novú epochu, vyžiadajú `daj_kluce`, overia: podpis; podpisujúci je `hlavny` v stave `n`; `n` nie je nižšie než posledné odobratie alebo zníženie roly v ich reťazi, alebo balík podpísal účet, ktorý je hlavný aj teraz. Semienko sa musí zhodovať s tým, ktoré už majú, a **epocha musí byť možná**: nová vznikne len po odobratí alebo znížení, preto jej číslo nesmie byť vyššie než počet takých záznamov po `vznik`. Dobrý balík prevezmú vždy aspoň na čítanie, aj keď jeho epocha medzitým prestala platiť: kto bol offline počas viacerých výmen, by inak nevidel, čo vzniklo medzi nimi. **Šifrovať** sa smie len kľúčom, ktorého `vznik` nie je nižší než posledné odobratie alebo zníženie v okruhu. | môže zadržať → člen vidí „Čaká sa na kľúč“; prijaté obálky čakajú v `odlozene` |

- **Ktorým kľúčom sa šifruje (P1):** klient používa vždy najvyššiu epochu okruhu, ku ktorej má **overený** balík (kroky 2 a 4) s kľúčom, ktorý vznikol po poslednom odobratí alebo znížení, a nikdy sa nevráti k nižšej, ani keď ju hlási server. Rozhoduje o tom jediné miesto v kóde, `StavRodiny.klucNaSifrovanie`.
- **Keď taký kľúč nemá**, do okruhu nič nepošle, ukáže „Čaká sa na kľúč“ a pýta `daj_kluce`. Čo človek medzitým napíše, je uložené v zariadení ako vždy a odíde, len čo kľúč príde. Hlavný účet na nikoho nečaká, kľúč vymení sám. Dôsledok, s ktorým treba rátať: keď niekto z rodiny odíde a zariadenie hlavného účtu je vypnuté, spoločné zmeny ostatných čakajú, kým sa zapne. Preto sa oplatí mať v rodine dva hlavné účty. Ak hlavný účet zmizol natrvalo, platí postup z §4 (nová rodina s kópiou).
- **Podstrčený kľúč vyššej epochy:** hlavný účet mohol pred svojím odobratím dať členovi vlastný kľúč epochy, ktorá ešte nevznikla. Väčšinu takých odmietne pravidlo o možnej epoche; ak ním prejde (po viacerých odobratiach stačila jedna výmena), platí ďalšie: každá epocha vznikla neskôr než predošlá. Keď teda člen má kľúč, ktorý vznikol po poslednom odobratí, každý starší s vyššou epochou **vyhodí**, z úložiska aj z dokumentu účtu, a nepoužije ho ani na čítanie. Pravidlo je raz v kóde (`jePodstrceny` v `sifrovanie/balik.ts`).
  - Začiatok epochy v rade (0002 §4.3) je zviazaný s kľúčom, ktorým sa zistil. Keď sa ten kľúč vyhodí alebo nahradí, začiatok sa zabudne a obálky, ktoré sa preto odložili ako poškodené, sa skúsia znova. Bez toho by jediná obálka „epochy 99“ člena natrvalo odrezala od všetkého, čo rodina napíše potom (našlo to overenie opráv 23. 12. 2026).
  - Na kľúč epochy, ktorá podľa reťaze vzniknúť nemohla, sa nečaká: obálka sa odloží, čítanie ide ďalej a príde udalosť `podozrivy_server`.
  - Kto bol dlho bez siete, má reťaz dočítanú skôr než kľúče, preto pravidlá prejde aj po viacerých výmenách naraz; platí to aj pri dvoch hlavných účtoch a serveri vrátenom v čase (test R25).
  - **Čo ostáva:** kým člen o odobratí nevie (server mu ho tají) alebo ešte nemá nový kľúč, obsah od bývalého hlavného účtu prijme; ten istý obsah by vtedy prešiel aj starým, pravým kľúčom. A kľúč už **uzavretej** epochy, ktorý dal členovi hlavný účet ešte v čase, keď ním bol, sa nahradí, len ak je pravý kľúč mladší; inak členovi ostane neprečítané, čo v tej jednej epoche napísali ostatní. Pomôže ho odobrať a pridať znova. Kto je hlavným účtom, vie aj tak spoločné veci zmazať.
- **Zmena kľúčov sa vždy dokončí:** značky na odoslanie a na čítanie sa uložia pred kľúčom a obálky čakajúce na kľúč sa skúsia aj po štarte. Ak zápis zlyhá a aplikácia beží ďalej, dokončí to po najbližšom prihlásení.
- **Iný kľúč tej istej epochy:** ak môj vznikol pred posledným odobratím a overený balík prináša neskorší, nahradí ho; môj mi mohol podstrčiť účet, ktorý bol vtedy hlavný a už nie je. Čo som starým kľúčom poslal, ostatní neotvoria, preto sa celý okruh pošle znova novým a obálky, ktoré sa starým kľúčom neotvorili, sa skúsia ešte raz. Kľúč, ktorý vznikol po poslednom odobratí, sa neprepíše nikdy.
- Obálku s epochou nižšou, než už v rade videl, klient nepoužije (0002 §4.3).
- **Člen bez kľúča (P7):** server vo `vitaj` pošle hlavnému účtu zoznam dvojíc (člen, okruh), ktorým chýba balík niektorej epochy. Ako chýbajúci ráta aj balík, ktorý by člen podľa kroku 4 odmietol (podpísal ho účet, ktorý medzitým prestal byť hlavným); pravidlo je raz v kóde (`balikPlati` v `packages/protokol/src/retaz.ts`). Zariadenie hlavného účtu každú dvojicu **overí podľa reťaze** (člen má na okruh právo v stave hlavy) a doplní kľúče všetkých epoch cez `odovzdaj_okruh`. To isté spraví hneď po každom vlastnom zázname `pridaj`. Pokrýva to pád medzi zápisom člena a odovzdaním kľúčov aj súbeh pridania s výmenou kľúča.
- **Opakovaná žiadosť:** kým členovi chýba kľúč najvyššej epochy alebo má odložené obálky, ktoré nevie otvoriť, pýta `daj_kluce` znova po 1, 2, 5, 15 a potom každých 60 minút. Keď kľúč na server príde, ten to ohlási a člen sa opýta hneď.
- **Vlastný nový kľúč hlavný účet nepoužíva podľa ohlásenia `nova_epocha`.** Ohlásenie je rovnaké pre toho, koho epochu server prijal, aj pre druhého hlavného účtu, ktorý menil kľúč v tej istej chvíli a prehral. Každý, aj odosielateľ, si preto vyžiada balík cez `daj_kluce` a platí kľúč, ktorý je naozaj uložený na serveri. (Bez toho skončili dva hlavné účty pri rôznych kľúčoch tej istej epochy; našiel to test R8.)
- **Dokončenie po páde (O5):** zariadenie hlavného účtu pri každom spojení porovná `n` posledného odobratia alebo zníženia roly v reťazi s `n` aktuálnej epochy každého dotknutého okruhu. Ak je záznam novší, výmenu dokončí. To isté po odchode člena (§7.2).
- **Zvýšenie roly (dieťa → dospelý) kľúč nemení** (B10): hlavný účet pošle `odovzdaj_okruh` so semienkom a kľúčmi **všetkých epoch** okruhu `dospeli`; člen začne jeho rad čítať od 0.
- Staré obálky sa neprešifrúvajú; odobratý člen si ponechá, čo videl.
- Server obálky starej epochy odmieta hneď; žiadne prechodné okno.

### 7.2 Odchod člena

Člen pošle `clenstvo { odober seba }` a zmaže si kľúče rodiny (dáta podľa voľby skopíruje). Hlavný účet výmenu kľúčov dokončí podľa §7.1.

**Odobratý člen** (rozhodol hlavný účet): po overenom zázname `odober` jadro prestane synchronizovať, ale to, čo zariadenie už má, ostane **len na čítanie**, kým používateľ nezvolí odchod s kópiou alebo bez nej (`opusti({ kopia })`). Až potom sa kľúče aj dáta rodiny zo zariadenia zmažú.

### 7.3 Zablokovanie zariadenia

Iné zariadenie účtu vytvorí výrok `"pn1-zablokuj" | identita_pk | Id zariadenia | čas` podpísaný identitou a pošle `zablokuj { vyrok }` do každého priestoru účtu. Server zariadenie odmieta kódom `zablokovane` **s týmto výrokom**. Zablokované zariadenie overí podpis vlastnou identitou a svoje Id; až potom zmaže miestne dáta a úschovu. Výrok bez platného podpisu alebo pre iné zariadenie nič nezmaže.

**Vedomé obmedzenia vlny 1:**

- Stratené zariadenie pozná `koren`. Kto z neho kľúče vytiahne, vie si vyrobiť nové osvedčenie a číta aj budúce kľúče rodiny, lebo `ucet_kx` je odvodený z `koren` (N1). Úplné riešenie je výmena identity v januári; dovtedy pomáha len nový účet. Text aplikácie (O15): „Zariadenie sme odpojili. Ak nemalo zámok obrazovky, nálezca sa k účtu môže stále dostať. V takom prípade si založte nový účet a nechajte sa znova pridať do rodiny.“ Aplikácia **neradí** vymeniť záchranný kód; nič by to nezmenilo.
- Kto má odomknuté zariadenie účtu, môže zablokovať ostatné zariadenia majiteľa a tie si zmažú dáta (N4). Odklad miestneho zmazania o 24 hodín s možnosťou odmietnuť príde v januári; je to len správanie klienta.

### 7.4 Reset účtu

Neexistuje (Z16).

### 7.5 Zmazanie priestoru a účtu (O3)

- Výrok `"pn1-zmaz-priestor" | priestor | čas` podpísaný identitou vlastníka. Server zmaže rady, kľúče a prílohy a **výrok si ponechá natrvalo**; záchrannú zálohu maže klient samostatným podpísaným zápisom (§6), lebo server nevie, ktorá záloha patrí ku ktorému účtu, a nemá to vedieť; každému ďalšiemu spojeniu vráti `zmazany_priestor` s výrokom.
- Zariadenie výrok overí: pri súkromnom priestore ho podpísala vlastná identita; pri rodine **hlavný účet, ktorý je podľa hlavy reťaze jej jediným členom**. Potom prestane synchronizovať, **nič nenahráva späť** a spýta sa používateľa, či zmazať aj miestne dáta.
- **Rodinu možno zmazať, len keď v nej ostal jediný člen.** Inak hlavný účet najprv odoberie ostatných alebo odídu sami. (Kontrola navrhla sedemdňovú lehotu so zrušením druhým hlavným účtom; toto je jednoduchšie a nedá sa zneužiť jedným členom proti ostatným.)
- `zmazUcet()`: odchod z rodiny (posledný hlavný účet musí najprv odovzdať rolu alebo rodinu vyprázdniť), `zmaz_priestor` súkromného priestoru, zmazanie záchrannej zálohy, zmazanie miestnych dát.

## 8. Úschova kľúčov v zariadení

Rozhranie `Uschova { uloz, nacitaj, zmaz }`. Obsah: `koren`, súkromné kľúče zariadenia, záchranný kód; spoločné zariadenie aj kľúče a semienko rodiny. `koren`, kľúče zariadenia a osvedčenie sú **jeden záznam** `zariadenie`, aby pád medzi dvoma zápismi nenechal zariadenie s polovicou účtu. Ak úschova pri čítaní zlyhá, jadro skončí chybou; nikdy ju nepovažuje za prázdne zariadenie.

| Platforma | Kde | Pred čím chráni | Pred čím nie |
| --- | --- | --- | --- |
| Windows (Tauri) | súbor v `%LOCALAPPDATA%` zašifrovaný cez DPAPI | iný používateľ počítača, kópia disku | program pod tým istým účtom, správca domény |
| Android (Tauri) | 28. 12.: úložisko aplikácie. Do 31. 12.: zabalené kľúčom z Android Keystore. | iné aplikácie, vypnutý telefón | odomknutý telefón, root |
| Web a iPhone | IndexedDB, zabalené neexportovateľným kľúčom AES-GCM | náhodné prečítanie úložiska | kód dodaný serverom webovej aplikácie; vymazanie úložiska systémom |

**Android nesmie kľúče ani dáta zálohovať** (O11): `android:allowBackup="false"` a `dataExtractionRules`, ktoré vylúčia všetko z `cloud-backup` aj `device-transfer`. Inak by `koren` odišiel do zálohy Google a po prenose na nový telefón by vznikli dve zariadenia s rovnakým Id. Pre istotu server posiela `nove` všetkým ostatným **spojeniam**, nie „ostatným zariadeniam“.

Miestne dokumenty nie sú šifrované vlastným kľúčom; chráni ich zariadenie.

## 9. Čo vidí server

| Vidí | Nevidí |
| --- | --- |
| Id priestorov, dokumentov, zariadení; karty a osvedčenia | obsah, názvy, druhy dokumentov |
| celú reťaz členstva: kto koho kedy pridal, roly | mená a farby členov |
| okruh, epochu, dokument a druh každej obálky (zmena, náhrobok) | čo ktorý dokument je |
| kto kedy píše, koľko bajtov; adresy IP, verziu aplikácie | záchranný kód, `koren`, kľúče a semienka |
| Id a veľkosti príloh; zoznam príloh v náhrobku | obsah príloh |
| po zapnutí upozornení (0009): adresu odberu každého zariadenia, časy a počet upozornení, lístky VAPID a ich verejný kľúč | text upozornení, kľúče odberu `p256dh` a `auth`, tajný kľúč lístkov |
| zvončeky rodiny (0019, 0022): ktorý člen a kedy pridal do nákupu alebo komu pridelil pripomienku a kto a kedy sa na to pozrel | čo pribudlo a čo sa pripomína |

## 10. Miesto pre neskoršie veci – bez implementácie

- **Rodinná obnova (Z19):** vyhradená kolekcia `strazcovia` v dokumente `ucet` a mená schránok s predponou `o:`. Obnovuje `koren`.
- **Výmena identity (N1):** je to „nový účet + skopírovanie dát + nové pridanie do rodiny“; operácia kopírovania už existuje (§5.3, O2).
- **Overovanie podpisu obálok klientmi (N2):** podpis už nesie účel a priestor.

## 11. Odpovede kontroly na otázky z prvej verzie

1. Kľúč z `T` nestačil → tajomstvá sú zapečatené pre kľúč príjemcu, kontrolný kód má záväzok a po ňom šifruje kanál kľúč, ktorý číslice overili (§5.2).
2. Reťaz podpisov rolí nestačila → číslovaná reťaz členstva (§4).
3. Obmedzenie §7.3 je do januára prijateľné s opraveným textom.
4. Odvodenie identity a `ucet_kx` z jedného `koren` je v poriadku.
5. Okno pre starú epochu je zrušené.
