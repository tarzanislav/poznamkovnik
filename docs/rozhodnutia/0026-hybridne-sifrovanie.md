# 0026 – Prechod na hybridné šifrovanie (ochrana 2)

- Stav: **návrh** z 31. 12. 2026 na pokyn vlastníka. Programovať sa začína vypnuté; zapne sa až po jeho súhlase a po nezávislej kontrole kódu.
- Mení 0003 (kľúče, podpisy, párovanie) a časť 0002 (prihlásenie). Obsah poznámok, zálohy a záchranný kód sa nemenia.
- **Hybridné** znamená: doterajší spôsob (krivka) a nový, odolný aj proti kvantovým počítačom (ML-KEM, ML-DSA), **naraz**. Kto by prelomil len jeden, nemá nič.

## 1. Čo sa mení a čo nie

| Vec | Dnes | Po prechode |
| --- | --- | --- |
| obsah poznámok, súkromný priestor, zálohy, záchranný kód | XChaCha20-Poly1305 a HKDF z tajomstva `koren` | **bez zmeny**; verejný kľúč v tom nie je |
| zapečatenie kľúčov rodiny pre člena | X25519 | X25519 + ML-KEM-768 |
| čerstvé kľúče pri párovaní | X25519 + tajomstvo z QR kódu | X25519 + ML-KEM-768 + tajomstvo z QR kódu |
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
  └─ zar_podpis    Ed25519   ako dnes            zar_podpis_pq ML-DSA-65, semienko v úschove, vznikne pri prvom spustení novej verzie
```

- **Odtlačok identity** = `SHA-256("pn2-identita-pk" | identita_pk | identita_pq_pk)`. Všade, kde podpis dnes uvádza, kto podpísal, je po novom odtlačok; celý kľúč je raz v karte.
- **Karta 2** (`pn2-karta`): verzia, identita_pk, identita_pq_pk, ucet_kx_pk, ucet_kem_pk, vydaná, podpis 2. Asi 6,6 kB.
- **Osvedčenie 2** (`pn2-osvedcenie`): verzia, zar_podpis_pk, zar_podpis_pq_pk, zar_kx_pk, identita_pk, odtlačok identity, platforma, vydané, podpis 2. Asi 5,5 kB.
- Kľúče z `koren` si vypočíta každé zariadenie účtu samo, preto prechod nechce nové párovanie ani nový záchranný kód. Počítajú sa, až keď treba, nie pri štarte.
- Zariadenie nemá trvalý kľúč ML-KEM: pečatí sa preň len pri párovaní a tam je čerstvý.

## 4. Prechod

Každý priestor má **ochranu** 1 alebo 2. Rastie len raz a nikdy sa nevracia; pamätá si ju server (`meta`) aj každé zariadenie.

### 4.1 Účet (súkromný priestor)

1. Zariadenie s novou verziou zapíše do svojho záznamu v dokumente `ucet` pole `ochrana: 2` („novú viem“).
2. Keď ho majú **všetky zariadenia účtu**, ktoré sa ozvali za posledných 60 dní, prvé z nich pošle `povys` s kartou 2. Server overí oba podpisy, porovná Ed25519 s Id priestoru, zapíše odtlačok identity a odvtedy prijíma len protokol 2 a osvedčenia tejto identity.
3. Kým niektoré chýba, aplikácia v časti Rodina povie, ktoré treba aktualizovať. Staré zariadenie sa dá aj odpojiť alebo prechod potvrdiť bez neho.
4. Zariadenie so starou verziou potom dostane `stary_protokol`: pracuje ďalej bez internetu, nič nezmaže a ponúkne aktualizáciu. Po nej dočíta, čo zmeškalo, a pošle, čo má.
5. Záchrannú zálohu to isté zariadenie prepíše podpisom 2; server pri nej odvtedy podpis 1 odmieta.

V prvom vydaní sa prechod spúšťa **tlačidlom v Nastaveniach** (najprv ho vyskúša vlastník), automaticky až v ďalšom.

### 4.2 Rodina

1. Člen, ktorého účet už má ochranu 2, uloží svoju kartu 2 do rodinného dokumentu `karty`. Kartu overí každý podľa Ed25519 identity, ktorú člena pozná z reťaze.
2. Keď kartu 2 majú **všetci členovia podľa hlavy reťaze**, zariadenie hlavného účtu pridá do reťaze záznam `povys` (formát 2): Id a karta 2 každého člena v poradí Id. Podpíše ho podpisom 2, ktorého prvá časť je jeho doterajšia identita.
3. Hneď potom vymení kľúče **oboch okruhov** (nová epocha, balíky vo formáte 2) tým istým postupom ako po odobratí člena (0003 §7.1). Záznam `povys` sa preto ráta ako záznam, po ktorom treba kľúč vymeniť. Pád medzi krokmi dokončí existujúce „Dokončenie po páde“.
4. Server po `povys` prijíma v tejto rodine len protokol 2 a staré balíky kľúčov zmaže. Kto potrebuje kľúč staršej epochy, dostane ho od hlavného účtu znova, už zapečatený po novom (0003 P7).
5. Klient po `povys` neprijme záznam, balík ani kartu formátu 1.

**Kotva.** Do kľúčenky pribudne `kotva` = číslo a SHA-256 záznamu `povys`. Zariadenie pridané alebo obnovené neskôr overí, že reťaz zo servera presne týmto záznamom prechádza; staršie záznamy tak drží odtlačok, nie len ich podpis. Nový člen dostane hlavu reťaze pri párovaní ako dnes.

**Čo sa neprešifruje:** spoločný obsah z času pred `povys` ostáva pod starým kľúčom okruhu. Kto chce mať po novom aj ten, založí novú rodinu s kópiou (`opusti({ kopia: true })`). Vlastníkovej rodiny sa to netýka, pripojí sa až po prechode.

### 4.3 Párovanie

- QR kód má predponu `PN2:`, ak ukazuje zariadenie účtu s ochranou 2, inak `PN1:`. Priebeh, obrazovky a 12 číslic sú rovnaké.
- Snímajúci dá do prvej správy okrem X25519 aj čerstvý verejný kľúč ML-KEM. Ukazujúci odpovie svojím X25519 a šifrotextom. Oboje je v prvých správach, takže ich kryjú číslice (0003 §5.2 bod 3) a netreba ďalší krok.
- Kľúč po úvode: `HKDF(s_kem | s_x25519 | T, soľ = uvod, "pn2-par-overeny-…")`.
- Tajomstvá v kanáli sú navyše zapečatené po novom: pre účet člena jeho kartou 2, pre nové zariadenie jeho `zar_kx` a druhým čerstvým kľúčom ML-KEM z predstavenia.
- Aplikácia, ktorá formát nepozná, povie „Aktualizuj aplikáciu na druhom zariadení“ a nič neodovzdá.

## 5. Prečo ostáva podpis obálky

Podpisom obálky server overuje, že ju poslalo zariadenie, ktoré je v tom spojení prihlásené. O tom, kto prihlásený je a čo smie, rozhoduje prihlásenie, a to bude hybridné. Obsah chráni kľúč okruhu; klienti podľa podpisu obálky nerozhodujú o ničom (0003 N2). ML-DSA by ku každej malej zmene pridala 3,3 kB, čo je niekoľkonásobok samotnej zmeny, a neochránila by nič navyše. Formát obálok, dokumentov ani radov sa preto nemení.

## 6. Veľkosti a limity

- Prihlásenie: asi 9 kB namiesto 0,4 kB. Pri 30 pripojeniach denne 0,27 MB.
- Záznam `povys` pre 12 členov asi 85 kB, `pridaj` 10 kB, balík kľúča 4,7 kB. Limity formátu 2 sú zvlášť, limity formátu 1 ostávajú.
- Pripojenie WebSocketu si na serveri pamätá len Id a odtlačky (príloha spojenia smie mať 2 kB).
- Počet zapísaných riadkov ani požiadaviek na serveri sa nemení, jeden `povys` je jeden riadok.

## 7. Upozornenia

Kľúč obsahu upozornenia sa podľa normy počíta z dohody na P-256 **aj zo 16-bajtového tajomstva `auth`**. To vzniká v prehliadači, pozná ho len zariadenie a šifrovaný dokument účtu; server ani služba Googlu, Apple, Mozilly či Microsoftu ho nedostane (0009 U5). Samotné prelomenie krivky preto text upozornenia neprezradí. Netreba meniť nič.

## 8. Programy pre Windows a Android

- APK podpisuje systémom predpísaný podpis; ostáva RSA-4096.
- Aktualizácia pre Windows dostane popri RSA-4096 druhý podpis SLH-DSA-SHA2-128s; platiť budú len obidva. Kľúče ešte nevznikli, preto nie je čo prevádzať. **Dovtedy sa podpisový kľúč nevytvára.** Overenie pribudne ako samostatný krok pred prvým ostrým vydaním.

## 9. Odkazy autorovi

Zapečatenie pre autora prejde na formát 2, keď vlastník v časti „Som autor aplikácie“ skopíruje nový verejný kľúč. Odkazy neobsahujú poznámky ani účet; ostatné časti na to nečakajú.

## 10. Návrat a poruchy

| Čo sa stane | Dôsledok |
| --- | --- |
| nové vydanie treba stiahnuť, nikto ešte neprešiel | ako vždy; údaje aj formát sú rovnaké |
| niekto už prešiel | server sa vrátiť nesmie, opravuje sa ďalším vydaním; aplikácie dovtedy pracujú bez internetu. Preto prvé vydanie nezapína nič samo. |
| `povys` prerušený | server ho zapíše celý alebo vôbec; zariadenie ho zopakuje, rovnaká karta je v poriadku |
| dve zariadenia naraz | karta 2 z toho istého `koren` má rovnaké kľúče; druhé dostane „hotovo“ |
| dva hlavné účty naraz | prvý záznam vyhrá, druhý reťaz dočíta (0003 §4) |
| server tvrdí, že priestor má ochranu 1 | zariadenie, ktoré si pamätá 2, sa neprihlási a ohlási `podozrivy_server` |

## 11. Poradie prác

1. Primitíva a formáty 2 v `protokol` a `jadro/sifrovanie`, vektory.
2. Server: protokol 2, `povys`, overenie oboch podpisov, záloha.
3. Klient: prihlásenie, prechod účtu, rodina, párovanie.
4. Skúšky: rodina s verziou 0.5.0, prechod, zariadenie, ktoré spalo, pád v každom kroku, návrat servera pred prechodom, slabý telefón.
5. Nezávislá kontrola kódu, vydanie s vypnutým prechodom, vlastník prejde prvý, automatické zapnutie v ďalšom vydaní.
