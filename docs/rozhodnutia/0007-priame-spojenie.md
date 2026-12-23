# 0007 – Priame spojenie zariadení doma (bez čakania na server)

- Stav: NÁVRH, čaká na nezávislú kontrolu. Pokyn vlastníka 23. 12. 2026 o 01:05: „okamžitá synchronizácia v rámci vlastnej siete alebo Wi-Fi, Bluetooth alebo akoukoľvek formou sa to dá; na server sa môže odoslať neskôr, resp. nemusí byť odoslaná. Je možné, aby nemusela ísť všetka komunikácia cez Cloudflare, ak sa zariadenia zosynchronizujú inak?“
- Stavia na 0006 (triedy odosielania). Robí sa až po ňom.

## Čo zariadenia naozaj dovoľujú (overené 23. 12. 2026)

| Cesta | Prehliadač a iPhone | APK Android | Záver |
| --- | --- | --- | --- |
| **WebRTC v tej istej Wi-Fi** | áno, aj Safari na iPhone (miestne adresy skryté za mDNS). Chrome zavádza povolenie „prístup k zariadeniam v miestnej sieti“, treba počítať s otázkou alebo odmietnutím. | áno, WebView | **hlavná cesta** |
| Bluetooth | iPhone nie a WebKit ho odmieta; ostatné prehliadače vedia byť len „centrála“, nie druhá strana | dalo by sa natívne, len Android s Androidom | neskôr, malý úžitok |
| Vlastný server v domácej sieti (WebSocket na 192.168.…) | zabezpečená stránka sa naň nesmie pripojiť bez povolení, iPhone nie | áno | nie |
| **QR kód z obrazovky** | áno, bez akejkoľvek siete | áno | **záloha pre obchod bez signálu**: jeden zoznam ako QR kód |

Podmienka pre WebRTC: obe zariadenia majú aplikáciu otvorenú a sú v tej istej sieti. Zatvorený telefón vo vrecku sa priamo nedá osloviť.

## Rozhodnutie

1. Priame spojenie je **rýchla cesta navyše**, nie náhrada servera. Doma je zmena na druhom zariadení hneď, aj keď server spomalí, je preťažený alebo vypadne internet.
2. Server ostáva pravdou o poradí a **zálohou**: vďaka nemu dostane zoznam telefón, ktorý bol zatvorený, nové zariadenie a človek so záchranným kódom. Úplne ho vynechať by znamenalo, že strata telefónu je strata poznámok.
3. Čo priamo prevzali **všetky** zariadenia, pre ktoré je zmena určená, prestáva byť naliehavé: presunie sa do triedy „pokojne“ a odíde neskôr vo väčšej dávke. Ak čo i len jedno zariadenie potvrdenie nedalo (je zatvorené), platí pôvodná trieda. Nákupný zoznam teda na server mešká len vtedy, keď ho už majú všetci.

## Ako

- **Dohoda o spojení** (ponuka, odpoveď, adresy) ide cez už otvorené spojenie so serverom ako zapečatená správa: server vidí len „zariadenie A niečo posiela B“, nie adresy v domácej sieti. Šifrované a podpísané kľúčmi rodiny alebo účtu, vrátane odtlačku DTLS, takže server sa nevie vložiť doprostred. Bez STUN a TURN, žiadna tretia strana. Mimo spoločnej siete sa priame spojenie nenadviaže a nič sa nedeje.
- **Čo sa prenáša:** tie isté zapečatené obálky ako na server (rovnaké šifrovanie, podpis zariadenia, epocha, okruh). Prijímateľ overí členstvo a rolu odosielateľa presne ako pri obálke zo servera. Spoločné zariadenie a dieťa nedostanú obálku okruhu dospelých ani týmto spôsobom.
- **Kurzor radu sa nehýbe.** Priamo prijatá zmena sa zapíše do dokumentu, ale poradie určuje len server; keď tá istá zmena príde neskôr zo servera, druhý raz sa nič nestane (CRDT). Trvalé mazanie, členstvo a kľúče priamo NEJDÚ, len cez server.
- **Potvrdenie** príde až po zápise do úložiska prijímateľa.
- **Kedy sa spája:** server oznámi prítomných (0006). Spája sa len keď sú v tom istom priestore aspoň dve zariadenia, najviac so štyrmi naraz, po 5 minútach ticha sa spojenie pustí. Neúspech sa na tej istej sieti skúša najviac raz za hodinu, aby nebral batériu.
- **Povolenie v Chrome:** nepýtať sa pri prvom spustení. V Nastaveniach je „Rýchle spojenie doma“ s vysvetlením; kým ho človek nezapne tam, kde ho prehliadač vyžaduje, všetko ide cez server ako dnes.
- **QR zoznam:** v menu zoznamu „Ukázať ako kód“. Druhý ho nasníma v aplikácii a zlúči do toho istého zoznamu (ak je člen) alebo uloží ako nový. Do jedného kódu sa zmestí asi 60 položiek; dlhší sa rozdelí.

## Otázky pre kontrolu

1. Je rozdelenie „rýchla cesta + server ako záloha“ správne, alebo sa dá bezpečne ísť ďalej (napr. jedna dávka denne, keď majú všetci všetko)? Čo by sa stratilo pri krádeži alebo rozbití telefónu?
2. Vie priama cesta obísť niečo, čo dnes stráži server alebo poradie v rade (odobratý člen, staré epochy, náhrobky, okruh dospelých, kvóty)?
3. Oplatí sa to? Koľko zápisov naozaj ušetrí oproti samotnému 0006, a koľko to pridá zložitosti a rizika?
4. Je QR zoznam bezpečný a užitočný, alebo zbytočný?
