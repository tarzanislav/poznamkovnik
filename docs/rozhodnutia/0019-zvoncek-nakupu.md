# 0019 – Zvonček nákupu

- Stav: prijaté 29. 12. 2026 na pokyn vlastníka: keď niekto do spoločného zoznamu niečo pridá, má to byť vidno na ploche telefónu a má to aj pípnuť. Predvolene raz, každú polhodinu až po zapnutí.
- Stavia na 0009 B (Web Push). Rozhodnutie „odbery sa v rodine nezdieľajú“ (0009 B1.5) platí ďalej, tento spôsob ich nepotrebuje.

## Zásada

**Text aj zvonenie patrí tomu, komu sa zvoní.** Každé zariadenie si samo vyrobí jeden zašifrovaný balík s pevnou vetou „Do spoločného nákupu pribudlo niečo nové“ a uloží ho na server k rodine. Kto do zoznamu pridá, pošle serveru len „zazvoň“. Nevie tak nikomu poslať vlastný text a nepozná ani jeho odber. Čo pribudlo, človek uvidí až v aplikácii.

## Čo sa kto dozvie

| Kto | Čo |
| --- | --- |
| server | že člen rodiny pridal niečo, na čo má ostatných upozorniť, kedy, na ktoré adresy a či chce zariadenie zvoniť opakovane. Čo pribudlo, nevidí. |
| výrobca prehliadača | že z Poznámkovníka prišlo upozornenie a kedy, tak ako pri pripomienkach |
| ostatní členovia | nič navyše, zoznam vidia tak či tak |

## Ako to funguje

1. **Zvonček zariadenia.** Kto má na zariadení zapnuté upozornenia (0009) a voľba „Nové veci v nákupe“ nie je vypnutá, pošle v priestore rodiny správu `zvoncek`: adresu odberu, verejný kľúč lístkov, balík a lístky na 30 dní dopredu. Doplní ich, keď ostáva menej než 20 dní, a hneď po zmene odberu, jazyka, tichých hodín alebo voľby.
2. **Lístok platí len na svoje okno.** Služba prehliadača berie lístok najviac deň dopredu, preto má každé okno (najviac 12 hodín) vlastný. Na tiché hodiny okno nie je, server teda v noci zazvoniť nevie; ozve sa na začiatku ďalšieho.
3. **Zazvonenie.** Po pridaní veci do spoločného zoznamu a po tom, čo ju server potvrdil, pošle zariadenie `zazvon`. Server počká 45 sekúnd, aby celý nákup stál jedno zvonenie, a zazvoní zariadeniam ostatných členov, ktorí na okruh majú právo. Tomu istému zariadeniu najskôr po 10 minútach a najviac 20-krát za deň. Vlastným zariadeniam nezvoní.
4. **Videné.** Kto zoznam otvorí alebo má novú vec na očiach v otvorenej aplikácii, pošle `videne`. Server zabudne, čo sa malo odzvoniť na všetkých jeho zariadeniach.
5. **Opakovanie** každých 30 minút, najviac desaťkrát, kým nepríde `videne`. Predvolene vypnuté.
6. **V otvorenej aplikácii** sa ukáže oznam s menom a vecami a krátko pípne. Nové veci majú v zozname bodku, kým ich človek raz neuvidí, a pri Nákupoch na lište svieti ich počet. Číslo na ikone na ploche ukážu zariadenia, ktoré to vedia (iPhone, počítač); Android dá k ikone bodku sám, kým je upozornenie v lište.

## Ochrana

| Riziko | Čo s ním |
| --- | --- |
| člen, ktorý zvoní naschvál | nič viac než pevná veta; odstup 10 minút, 20 za deň, voľba sa dá vypnúť na zariadení |
| odobratý člen | server jeho zvončeky zmaže v tom istom kroku ako jeho zariadenia a `zazvon` od neho neprijme |
| odpojené zariadenie | zmizne spolu s výrokom `zablokuj` |
| server by zvonil sám | vie len zopakovať pevnú vetu, najviac 30 dní od posledného pripojenia zariadenia |
| ten istý balík viackrát | rovnaký text, rovnaký šifrotext; nič nové neprezradí |
| zabudnutá adresa | po poslednom okne (najviac 30 dní) server adresu aj balík zmaže |
| denný rozpočet | zvonček sa zapisuje asi raz za desať dní, zazvonenie stojí tri riadky bez ohľadu na počet zariadení |

## Čo nevie

- **Blikať ikonou** webová aplikácia nevie, to si riadi telefón.
- **Zvuk** je ten, ktorý má telefón pre upozornenia Poznámkovníka alebo prehliadača. Vlastný si web zvoliť nevie.
- **Aplikácia pre Android z APK** Web Push nemá. Novú vec ukáže, až keď sa otvorí; vyrieši to až 0009 B4.
- **Widget na ploche** so zoznamom vie len APK. Je to samostatná vec, zatiaľ nie je.
