# Zapnutie novej ochrany

Nová ochrana (rozhodnutie [0026](../rozhodnutia/0026-hybridne-sifrovanie.md)) je vo verzii 0.6.0 pripravená a **vypnutá**. Zapína ju každý účet sám, tlačidlom v Nastaveniach. Prvý účet ju má od 1. 1. 2027, preto sa **server už nesmie vrátiť pred verziu 0.6.0**. Časy sú odhad.

## Čo sa dá vrátiť a čo nie

| | Dá sa vrátiť? |
|---|---|
| Vydanie 0.6.0, kým ochranu nikto nezapol | áno, server aj web sa vrátia na predošlú verziu |
| Zapnutá ochrana účtu | nie, účet ju už má natrvalo |
| Ochrana rodiny (zapne sa sama, keď ju majú všetci) | nie |
| Server po prvom zapnutí | späť na staršiu verziu nie, chyba sa opraví ďalším vydaním; aplikácie dovtedy pracujú bez internetu |
| Poznámky, zoznamy, záchranný kód | nemenia sa, nič sa neprepisuje |

**Zariadenie, ktoré sa neaktualizuje:** všetko v ňom ostane a píše sa v ňom ďalej, len sa nepripojí a povie, že treba novú verziu. Po aktualizácii pošle aj to, čo v ňom medzitým vzniklo.

## 1. Vydanie, asi 30 minút (GitHub môže mať rad)

1. Zlúčte žiadosť s verziou 0.6.0 a potvrďte beh **Nasadenie** ako zvyčajne ([vydanie.md](vydanie.md)).
2. Počkajte, kým je beh zelený a úloha **Nasadenie po schválení** naozaj prebehla.

## 2. Aktualizácia zariadení, asi 5 minút

1. Na počítači: **Nastavenia** → **Skontrolovať novú verziu** → **Použiť**. Dole v Nastaveniach má byť **Verzia 0.6.0**.
2. To isté v telefóne a na každom ďalšom zariadení.
3. Na počítači napíšte poznámku „skúška“. Má prísť do telefónu. Dopíšte do nej niečo v telefóne, má sa to ukázať na počítači.

## 3. Záloha, asi 5 minút

1. **Nastavenia** → **Záchranný kód**: overte, že ho máte odložený.
2. **Nastavenia** → **Stiahnuť všetky poznámky**: súbor si uložte na bezpečné miesto, nie je zašifrovaný. Späť sa dá nahrať cez **Vrátiť poznámky zo súboru**.

## 4. Skúška na skúšobnom účte, asi 15 minút

Váš účet sa jej netýka. Treba **iný prehliadač**, než v ktorom Poznámkovník používate. Súkromné okno nestačí a Firefox na počítači to nevie.

| | Poznámkovník máte v | na skúšku použite |
|---|---|---|
| počítač | Chrome | Edge (vo Windows už je) |
| počítač | Edge | Chrome |
| telefón s Androidom | Chrome | Samsung Internet, Edge alebo Firefox |
| iPhone | Safari | Chrome |

1. **Telefón.** V druhom prehliadači otvorte `app.poznamkovnik.app`, pridajte ho na plochu podľa krokov na obrazovke a otvorte ikonou. Zvoľte **Začať písať** a napíšte poznámku „skúšobný účet“.
2. **Počítač.** V druhom prehliadači urobte to isté, ale zvoľte **Už Poznámkovník používam** → **Moje** → **Nasnímať kód** alebo **Ukázať kód**. V telefóne otvorte **Rodina** → **Pridať moje zariadenie**. Poznámka „skúšobný účet“ sa má ukázať na počítači.
3. **Telefón: Nastavenia** → **Nová ochrana** → **Zapnúť novú ochranu.** Má to trvať najviac pár sekúnd a ukáže sa **Tvoj účet ju má**.
4. Napíšte niečo v telefóne aj na počítači. Oboje sa má ukázať na druhej strane.
5. Skúšobný Poznámkovník v telefóne úplne zavrite a otvorte. Poznámky tam majú byť a hore nesmie byť chyba.
6. Skúšobný účet zmažte: **Nastavenia** → **Zmazať účet**. Potom skúšobnú ikonu odstráňte z plochy.

**Keď čokoľvek nesedí, skončite tu.** Ochrana vášho účtu ostáva vypnutá, všetko funguje ako doteraz a nikam sa neponáhľa.

## 5. Váš účet, asi 5 minút

1. Na počítači: **Nastavenia** → **Nová ochrana**. Ak okno píše **Najprv aktualizuj aplikáciu aj tu**, najprv to urobte.
2. **Zapnúť novú ochranu.** Ukáže sa **Tvoj účet ju má**.
3. Zopakujte skúšku s poznámkou z kroku 2.3, v telefóne aj na počítači.
4. Ak ste v rodine: to isté urobí každý člen na jednom zo svojich zariadení. Rodina sa prepne sama, keď ju má posledný.
