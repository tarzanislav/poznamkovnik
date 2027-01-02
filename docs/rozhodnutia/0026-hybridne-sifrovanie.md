# 0026 – Prechod na hybridné šifrovanie (ochrana 2)

- Stav: **návrh** z 31. 12. 2026 na pokyn vlastníka, v ten istý deň nezávisle skontrolovaný a upravený podľa nálezov. Programuje sa vypnuté; zapne sa až po súhlase vlastníka a po nezávislej kontrole kódu.
- Mení 0003 (kľúče, podpisy, párovanie) a časť 0002 (prihlásenie). Obsah poznámok, zálohy a záchranný kód sa nemenia.
- **Hybridné** znamená: doterajší spôsob (krivka) a nový, odolný aj proti kvantovým počítačom (ML-KEM, ML-DSA), **naraz**. Kto by prelomil len jeden, nemá nič.

## 1. Čo sa mení a čo nie

| Vec | Dnes | Po prechode |
| --- | --- | --- |
| obsah poznámok, súkromný priestor, zálohy, záchranný kód | XChaCha20-Poly1305 a HKDF z tajomstva `koren` | **bez zmeny**; verejný kľúč v tom nie je |
| zapečatenie kľúčov rodiny pre člena | X25519 | X25519 + ML-KEM-768 |
| účet a kľúče odovzdané pri párovaní | X25519 + tajomstvo z QR kódu | to isté a navyše zapečatené X25519 + ML-KEM-768 |
| podpisy účtu: karta, osvedčenie, reťaz, balík kľúča, zablokovanie, zmazanie priestoru, prepis zálohy | Ed25519 | Ed25519 + ML-DSA-65, platia len obidva |
| prihlásenie zariadenia a založenie priestoru | Ed25519 | Ed25519 + ML-DSA-65 |
| podpis každej obálky | Ed25519 | **bez zmeny** (§5) |
| upozornenia Web Push | P-256 podľa normy + tajomstvo `auth` | bez zmeny (§7) |
| podpis APK a aktualizácie Windows | RSA-4096, kľúč ešte nevznikol | §8 |

**Id sa nemenia.** Id člena, zariadenia ani súkromného priestoru sa nepočítajú nanovo: sú to mená, na ktoré ukazujú údaje. Kto pod menom vystupuje, dokazujú oba podpisy a kľúč pripnutý pri prechode alebo pri párovaní. Vďaka tomu sa **žiadna poznámka neprepisuje, neposiela znova ani nesťahuje** a prechod nemá čo stratiť.

## 2. Primitíva

| Účel | Primitívum | Poznámka |
| --- | --- | --- |
| dohoda na kľúči | X25519 + ML-KEM-768 (FIPS 203) | verejná časť 1 184 B, šifrotext 1 088 B |
| podpis | Ed25519 + ML-DSA-65 (FIPS 204) | verejná časť 1 952 B, podpis 3 309 B |

Jedna sada pre všetko; ML-DSA-44 by ušetrila asi 1,5 kB na prihlásenie a pridala druhú sadu testov.

**Knižnica `@noble/post-quantum`** od autora terajších troch knižníc, čistý JavaScript, licencia MIT. Nezávislý audit nemá; preto nikdy nie je jediná ochrana a testy K1 dostanú vektory NIST. Verzia aspoň sedem dní stará, pripnutá. Prehliadače tieto algoritmy vo WebCrypto ešte spoločne nemajú, na Workers sú za príznakom; keď budú hotové, vymenia sa na jednom mieste (`primitiva.ts`, `overenie.ts`).

**Namerané** (Node, tento stroj; v zátvorke dnešné krivky v tej istej knižnici): podpis 0,5 ms (0,5), overenie 0,35 ms (0,9), ML-KEM 0,2 až 0,3 ms (X25519 0,7). Nové algoritmy teda nie sú pomalšie než dnešné. Aplikácia narastie o 13 kB po kompresii.

**Zapečatenie 2:** jednorazový pár X25519 `(e, E)`, `(ct, s1) = ML-KEM.Encaps(kem_pk)`, `s2 = X25519(e, pk)`,
`k = HKDF(s1 | s2, soľ = SHA-256("pn2-pecat" | E | ct | pk | kem_pk), "pn2-pecat")`; výstup `E | ct | nonce | XChaCha20-Poly1305(k, nonce, text, aad)`.

**Podpis 2:** `Ed25519(text) | ML-DSA-65(text)`, 3 373 bajtov. Oba podpisujú ten istý text, ktorý sa začína novým účelom `pn2-…`; podpis jedného formátu sa tak nedá použiť v druhom. Overuje sa vždy celé, výsledok je jediné áno alebo nie.

## 3. Kľúče

```
koren (nemení sa)
  ├─ identita      Ed25519   ako dnes            identita_pq  ML-DSA-65  zo semienka HKDF(koren, "pn2-identita")
  └─ ucet_kx       X25519    ako dnes            ucet_kem     ML-KEM-768 zo semienka HKDF(koren, "pn2-kem", 64 B)
zariadenie
  └─ zar_podpis    Ed25519   ako dnes            zar_podpis_pq ML-DSA-65 zo semienka HKDF(tajný kľúč zar_podpis, "pn2-zariadenie")
```

- **Odtlačok identity** = `SHA-256("pn2-identita-pk" | identita_pk | identita_pq_pk)`. Všade, kde podpis dnes uvádza, kto podpísal, je po novom odtlačok; celý kľúč je raz v karte.
- **Karta 2** (`pn2-karta`): verzia, identita_pk, identita_pq_pk, ucet_kx_pk, ucet_kem_pk, vydaná, podpis 2. Asi 6,6 kB.
- **Osvedčenie 2** (`pn2-osvedcenie`): verzia, zar_podpis_pk, zar_podpis_pq_pk, zar_kx_pk, identita_pk, odtlačok identity, platforma, vydané, podpis 2. Asi 5,5 kB.
- Kľúče z `koren` si vypočíta každé zariadenie účtu samo, preto prechod nechce nové párovanie ani nový záchranný kód. Počítajú sa, až keď treba, nie pri štarte. V úschove nepribudne nič; staršia verzia by neznáme pole pri prepise zahodila.
- Zariadenie nemá trvalý kľúč ML-KEM: pečatí sa preň len pri párovaní a tam je čerstvý.
- Nové kľúče potvrdí doterajšia identita: podpis karty 2 má v sebe aj jej podpis. Preto sa prechádza skoro, kým má aplikáciu málo ľudí.
- Dve zariadenia vyrobia kartu 2 s tými istými kľúčmi, nie bajt po bajte rovnakú (čas, náhoda v podpise). Porovnáva sa odtlačok identity, nie bajty.

## 4. Prechod

**Účet** a **rodina** majú každý svoju ochranu, 1 alebo 2. Rastie len raz a nikdy sa nevracia. Pamätá si ju server aj každé zariadenie a bezpečnosť stojí na zariadení: kto si pamätá 2, neprijme žiadny dôkaz podpísaný po starom, nech server tvrdí čokoľvek.

### 4.1 Účet (súkromný priestor)

1. Zariadenie si do dokumentu `ucet` zapisuje verziu aplikácie (`zariadenia[id].aplikacia`); staršie verzie to nerobia. Okno „Nová ochrana“ v Nastaveniach podľa toho povie, ktoré treba najprv aktualizovať; zapnúť sa dá aj bez nich.
2. Zariadenie pošle `povys` s kartou 2. Server overí oba podpisy, porovná krivku s Id priestoru, uloží kartu a zavrie všetky spojenia priestoru. Odvtedy prihlási len protokolom 2 a len proti tejto karte.
3. Že účet prešiel, zapíše sa aj do dokumentu `ucet` s odtlačkom identity (mapa `ochrana`). Zariadenie to prijme, len ak odtlačok sedí s tým, ktorý si samo vypočíta z `koren`; server teda vie prechod nanajvýš zatajiť, nie podvrhnúť.
4. Zariadenie so starou verziou sa dozvie `stary_protokol`: pracuje ďalej bez internetu, nič nezmaže a ponúkne aktualizáciu. Po nej dočíta, čo zmeškalo, a pošle, čo má.
5. Záchrannú zálohu to isté zariadenie prepíše podpisom 2; server pri nej odvtedy podpis 1 odmieta.

**Výroky `zablokuj`, `zmaz_priestor` súkromného priestoru a prepis zálohy sa riadia ochranou účtu, nie priestoru, v ktorom prišli.** Účet s ochranou 2 ich podpisuje len po novom a jeho zariadenie iný neprijme ani z rodiny, ktorá ešte neprešla. Rodina s ochranou 1 nový výrok uloží, hoci z neho vie overiť len prvú polovicu; mazať podľa neho smie iba zariadenie a to overuje celý.

Zariadenie odpojené **pred** prechodom dostane svoj starý výrok aj po ňom: server ohlasuje `protokol_min = 1`, takže stará aplikácia sa predstaví, a namiesto `stary_protokol` jej pošle výrok. To isté platí o členovi odobratom pred prechodom.

Zariadenie so starou verziou odpojené **po** prechode by nový výrok neprečítalo. Server mu preto povie `stary_protokol` a vymaže sa až po aktualizácii; okno „Nová ochrana“ na to pred zapnutím upozorní.

**Odkiaľ zariadenie ochranu vie:** z vlastného prechodu, z dokumentu `ucet`, z prihlásenia protokolom 2 a pri párovaní z odovzdaného účtu, teda skôr, než sa prvý raz spojí. Po obnove záchranným kódom sa to dozvie až od servera: záloha nesie len koreň. Že účet prešiel, vie teda zariadeniu tvrdiť aj server; nezíska tým nič, len urýchli, čo by prišlo tak či tak.

### 4.2 Rodina

1. Člen, ktorého účet už má ochranu 2, uloží svoju kartu 2 do dokumentu `clenovia` (mapa `karty`, staršie verzie ju nechajú tak). **Spoločné zariadenie** súkromný priestor nemá, preto ju uloží hneď, ako má novú verziu; ochranu si pamätá v úschove. Kartu overí každý podľa krivky, ktorú člena pozná z reťaze.
2. Keď kartu 2 majú **všetci členovia podľa hlavy reťaze**, zariadenie hlavného účtu pridá do reťaze záznam `povys` (formát 2): karty všetkých členov vzostupne podľa Id. Podpíše ho podpisom 2, ktorého prvá časť je jeho doterajšia identita. Každý člen skontroluje, že karta s jeho Id nesie jeho vlastné kľúče.
3. Hneď potom vymení kľúče **oboch okruhov** (nová epocha, balíky vo formáte 2) tým istým postupom ako po odobratí člena (0003 §7.1). Záznam `povys` sa preto ráta ako záznam, po ktorom treba kľúč vymeniť. Pád medzi krokmi dokončí existujúce „Dokončenie po páde“.
4. Hlavný účet pošle po novom zapečatené aj kľúče starších epoch (0003 P7). Každý starý balík na serveri zmizne, až keď ho nový nahradí; nikomu sa už nepošle.
5. Po `povys` server aj aplikácia odmietnu záznam, balík aj kartu formátu 1.

Žiadna `kotva` netreba: kľúčenka už dnes drží číslo a SHA-256 hlavy a reťaz, ktorá k nej nevedie, aplikácia odmietne. Po výmene kľúčov hlava ukazuje za `povys`.

**Kto neaktualizuje, zdrží celú rodinu.** Časť Rodina povie, na koho sa čaká a odkedy, a hlavnému účtu ponúkne odobrať ho a pridať znova.

**Neprešifruje sa nič:** spoločný obsah spred prechodu ostáva pod kľúčmi svojich epoch, nový ide od prvej chvíle pod novými. Rodiny, ktoré vzniknú po prechode, majú novú ochranu od začiatku.

### 4.3 Párovanie

QR kód, priebeh, obrazovky aj 12 číslic ostávajú, ako sú. Pribudnú len polia v predstavení, ktoré je v prvých správach, a teda pod číslicami (0003 §5.2):

- nové zariadenie: čerstvý kľúč ML-KEM (`zar_kem_pk`); kľúč ML-DSA posielať netreba, osvedčenie 2 si po prijatí účtu vyrobí samo;
- nový člen a spoločné zariadenie: popri `karta` aj `karta2`; obe musia mať tú istú krivku;
- kto odovzdáva: `pecat: 2`, teda „viem zapečatiť po novom“; hlavný účet kartu zakladateľa vo formáte, s ktorým rodina vznikla.
- Tajomstvo (`koren`, kľúče rodiny) sa zapečatí po novom, keď prijímajúci poslal kľúč a odovzdávajúci `pecat`; obe strany tak podľa úvodu vedia, aký formát čakať. Samotný kanál ostáva: jeho kľúč závisí aj od tajomstva z QR kódu, ktoré sieťou nejde.
- Stará aplikácia neznáme polia preskočí. Ak ich nepošle ona a účet alebo rodina už má ochranu 2, nová povie „Najprv aktualizuj aplikáciu na druhom zariadení“ a nič neodovzdá.
- Kto vstupuje do rodiny s ochranou 2, prejde hneď potom sám, bez tlačidla. Rodina, ktorú založí účet s ochranou 2, ju má od záznamu 0.

### 4.4 Zmiešané stavy

| Účet | Rodina | Server o priestore tvrdí | Čo sa deje |
| --- | --- | --- | --- |
| 1 | 1 | 1 | ako dnes |
| 2 | 1 | 1 | v rodine sa prihlasuje po starom, kľúče rodiny sú ešte po starom; výroky o vlastných zariadeniach len po novom |
| 1 | 2 | – | nemôže nastať: `povys` rodiny chce kartu 2 od každého |
| 2 | – | 1 s novou generáciou | server o dáta prišiel a priestor založilo staré zariadenie: nové sa prihlási po starom len na to, aby poslalo `povys`, a zapíše sa znova |
| 2 | 2 | rodina bez `povys`, nová generácia | to isté; pošle chýbajúce záznamy reťaze |
| 2 | 2 | 1 s generáciou, ktorú poznám | `podozrivy_server`, neprihlási sa |
| 2 | 2 | priestor nie je | `zaloz` vo formáte 2, vznikne rovno s ochranou 2 |

Server ochranu ohlasuje **len** cez `protokol_max` vo výzve. Nové pole ani nový kód v správach, ktoré dostane stará aplikácia, nesmie pribudnúť: číta ich prísne a celú správu by zahodila.

### 4.5 Zapínanie

1. **Prvé vydanie** nezapína nič: server aj aplikácia ochranu 2 vedia, prechod spustí len tlačidlo. Prvý prejde vlastník.
2. **Ďalšie vydanie:** nové účty a rodiny vznikajú rovno s ochranou 2.
3. **Potom** sa zdvihne `APLIKACIA_MIN`, takže pripojiť sa vie len nová verzia. Doterajšie účty prejdú samy pri prvom prihlásení, rodiny hneď po nich, a server prestane zakladať priestory protokolom 1.

## 5. Prečo ostáva podpis obálky

Podpisom obálky server overuje, že ju poslalo zariadenie, ktoré je v tom spojení prihlásené. O tom, kto prihlásený je a čo smie, rozhoduje prihlásenie, a to bude hybridné. Obsah chráni kľúč okruhu; klienti podľa podpisu obálky nerozhodujú o ničom (0003 N2). ML-DSA by ku každej malej zmene pridala 3,3 kB, čo je niekoľkonásobok samotnej zmeny, a neochránila by nič navyše. Formát obálok, dokumentov ani radov sa preto nemení.

## 6. Veľkosti a limity

- Prihlásenie: asi 9 kB namiesto 0,4 kB. Pri 30 pripojeniach denne 0,27 MB.
- Záznam `povys` pre 12 členov asi 85 kB, `pridaj` 10 kB, balík kľúča 4,7 kB. Limity formátu 2 sú zvlášť; dĺžky formátu 1 stráži jeho čítanie.
- Server overí `povys` pre 12 členov (13 podpisov) asi za 5 ms. Cloudflare má ML-DSA vo WebCrypto za voliteľným príznakom; keď bude bežný, vymení sa jediná funkcia v `overenie.ts`. Oboje drží tie isté úradné vektory vrátane neplatných podpisov.
- Pripojenie WebSocketu si na serveri pamätá len Id a odtlačky (príloha spojenia smie mať 2 kB).
- Správa `zaloz` smie mať 1,1 MB, teda asi 100 záznamov `pridaj` formátu 2. Rodina s dlhšou reťazou sa po strate servera obnoví až po zvýšení limitu; pri 12 členoch je to nedosiahnuteľné.
- Počet zapísaných riadkov ani požiadaviek na serveri sa nemení, jeden `povys` je jeden riadok.

## 7. Upozornenia

Kľúč obsahu upozornenia sa podľa normy počíta z dohody na P-256 **aj zo 16-bajtového tajomstva `auth`**. To vzniká v prehliadači, pozná ho len zariadenie a šifrovaný dokument účtu; server ani služba Googlu, Apple, Mozilly či Microsoftu ho nedostane (0009 U5). Text upozornenia preto nestojí na samotnej krivke. Netreba meniť nič.

## 8. Programy pre Windows a Android

- APK podpisuje systémom predpísaný podpis; ostáva RSA-4096.
- Aktualizácia pre Windows dostane popri RSA-4096 druhý podpis SLH-DSA-SHA2-128s; platiť budú len obidva. Kľúče ešte nevznikli, preto nie je čo prevádzať. **Dovtedy sa podpisový kľúč nevytvára.** Overenie pribudne ako samostatný krok pred prvým ostrým vydaním.

## 9. Odkazy autorovi

Od verzie 0.7.1 majú len formát 2 (0005): zapečatenie X25519 s ML-KEM-768 a podpis autora Ed25519 s ML-DSA-65. Formát 1 sa nikdy nepoužil, lebo autor ešte nemal v `odkazy.json` kľúč, preto sa nič neprevádza a kód preň už nie je. Odpoveď chráni jednorazový 32-bajtový kľúč, ktorý je vnútri zapečateného odkazu.

## 10. Návrat a poruchy

| Čo sa stane | Dôsledok |
| --- | --- |
| nové vydanie treba stiahnuť, nikto ešte neprešiel | ako vždy; údaje aj formát sú rovnaké |
| niekto už prešiel | server sa vrátiť nesmie, opravuje sa ďalším vydaním; aplikácie dovtedy pracujú bez internetu. Preto prvé vydanie nezapína nič samo. |
| `povys` prerušený | server ho zapíše celý alebo vôbec; zariadenie ho zopakuje, karta s tými istými kľúčmi je v poriadku |
| dve zariadenia naraz | karty 2 z toho istého `koren` majú rovnaké kľúče; druhé dostane „hotovo“ |
| dva hlavné účty naraz | prvý záznam vyhrá, druhý reťaz dočíta (0003 §4) |
| zariadenie dlho vypnuté | prihlási sa protokolom 2, ak je nové, inak ponúkne aktualizáciu; neodoslané zmeny ostanú v ňom a potom odídu |

## 11. Stav prác

Stav k 31. 12. 2026. Nič z toho nie je vydané a nič sa nezapína samo.

- **Hotové:** formáty 2 a úradné vektory; server (protokol 2, `povys` účtu aj rodiny, záloha); aplikácia (prihlásenie, prechod účtu a rodiny, výroky, nové balíky, párovanie, obnova po strate servera, okno v Nastaveniach).
- **Odskúšané:** `packages/jadro/test/ochrana2.test.ts`, `server/test/ochrana2.test.ts`, celé jadro so skutočným serverom (`skutocny-server.test.ts`, časť „ochrana 2“; párovanie medzi verziami, pády a súbeh `ochrana2-prechod.test.ts`) a v prehliadači rodina, v ktorej má jedno zariadenie vydanú verziu 0.5.0 (`j15`), aj návrat servera pred prechodom (`j12` až `j14`).
- **Skontrolované:** návrh aj kód nezávislou kontrolou; nálezy sú opravené alebo opísané vyššie. Pevné hodnoty sú v `nemenne-hodnoty.md`.
- **Rýchlosť** (Node 22 na serveri s dvoma jadrami, stred z 20 meraní): ML-DSA-65 kľúče 0,6 ms, podpis 1,1 ms, overenie 0,5 ms; ML-KEM-768 každý úkon do 0,3 ms; prvé volanie do 15 ms. Aj na dvadsaťkrát pomalšom telefóne je prihlásenie dlhšie o zlomok sekundy; na skutočnom telefóne to ešte treba overiť.
- **Pevná vzorka** formátu 2 je `packages/jadro/test/vektory/sifrovanie-v2.json` (1. 1. 2027), stráži ju `ochrana2-vzorka.test.ts`.
- **Pred zapnutím u vlastníka:** celý prechod na skúšobnom účte na skutočnom telefóne a počítači, potom jeho vlastný účet. Ostáva slabý telefón, druhý podpis aktualizácie Windows na skutočnom Windows (§8).
- **Odkazy autorovi (§9):** hotové 2. 1. 2027, skôr než sa začali používať.
- **Neskôr, samostatne:** kroky 2 a 3 zapínania (§4.5).
