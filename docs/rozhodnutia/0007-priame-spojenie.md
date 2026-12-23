# 0007 – Priame spojenie zariadení doma (bez čakania na server)

- Stav: ODLOŽENÉ po nezávislej kontrole 23. 12. 2026; konečné slovo má vlastník. Jeho otázka z 01:05: „Je možné, aby nemusela ísť všetka komunikácia cez Cloudflare, ak sa zariadenia zosynchronizujú inak?“
- Stavia na 0006 (triedy odosielania).

## Odpoveď

**Čiastočne áno, úplne nie, a teraz sa to neoplatí.**

- Dve zariadenia s otvorenou aplikáciou v tej istej Wi-Fi si zmeny vedia poslať priamo. Prvú dohodu si však musia vymeniť cez server, lebo webová aplikácia druhé zariadenie sama nenájde. Zatvorený telefón sa priamo osloviť nedá vôbec.
- Bez servera by sa stratilo to hlavné: zoznam pre telefón, ktorý bol vo vrecku, záloha pri strate telefónu, nové zariadenie, obnova záchranným kódom, odobratie člena a stratené zariadenie.
- Úspora oproti samotnému 0006 je najviac 2 % denného limitu, reálne zlomok percenta (odhad z nameraných čísel). Pribudla by druhá cesta, ktorú treba zabezpečiť rovnako ako prvú.
- Rýchlosť doma už dáva 0006: zoznam je v druhom telefóne do 2 sekúnd.

**Kedy sa k tomu vrátiť:** keď sa niektorý limit servera čerpá nad polovicu, alebo keď budú ľudia chcieť synchronizáciu doma bez internetu.

## Čo by sa muselo zmeniť oproti návrhu nižšie

1. **Prijímateľ si musí odosielateľa overiť sám.** Podpis zariadenia, členstvo, zablokovanie a aktuálnosť kľúča dnes overuje len server; klient nie. Bez toho by priama cesta prijala zmenu aj od odobratého člena (zmerané).
2. **Odobratý člen:** priame spojenie sa pri každej zmene členstva zavrie a bez čerstvého potvrdenia členstva zo servera sa ním nič neposiela.
3. **Pravidlo 3 rozhodnutia vypustiť.** Priama cesta nemá mať vplyv na to, kedy zmena odíde na server; inak by zoznam meškal zariadeniu, o ktorom odosielateľ nevie.
4. **Dohodu podpisuje kľúč zariadenia,** nie spoločný kľúč rodiny, ktorý má každý člen.
5. **QR zoznam nesie len text položiek.** Po nasnímaní ukáže náhľad a pridá ich ako nové; nič nezlučuje podľa Id a nenesie žiadne kľúče.

## Čo zariadenia naozaj dovoľujú (podľa dokumentácie 23. 12. 2026, na zariadeniach neoverené)

| Cesta | Prehliadač a iPhone | APK Android | Záver |
| --- | --- | --- | --- |
| **WebRTC v tej istej Wi-Fi** | áno, aj Safari na iPhone (miestne adresy skryté za mDNS). Chrome zavádza povolenie „prístup k zariadeniam v miestnej sieti“, treba počítať s otázkou alebo odmietnutím. | áno, WebView | **hlavná cesta** |
| Bluetooth | iPhone nie a WebKit ho odmieta; ostatné prehliadače vedia byť len „centrála“, nie druhá strana | dalo by sa natívne, len Android s Androidom | neskôr, malý úžitok |
| Vlastný server v domácej sieti (WebSocket na 192.168.…) | zabezpečená stránka sa naň nesmie pripojiť bez povolení, iPhone nie | áno | nie |
| **QR kód z obrazovky** | áno, bez akejkoľvek siete | áno | **záloha pre obchod bez signálu**: jeden zoznam ako QR kód |

Podmienka pre WebRTC: obe zariadenia majú aplikáciu otvorenú a sú v tej istej sieti. Zatvorený telefón vo vrecku sa priamo nedá osloviť.

## Pôvodný návrh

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
