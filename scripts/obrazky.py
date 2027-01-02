# SPDX-License-Identifier: MPL-2.0
"""Rozstrihá hárky z ChatGPT na hotové obrázky (docs/obrazky/README.md).

    python3 scripts/obrazky.py <priečinok s hárkami> <kam všetko> [--do-aplikacie]

Hárok spozná podľa čísla na začiatku mena („07-….png“). Políčka si nájde sám podľa medzier, lebo rozmery nebývajú
presné; keď ich nenájde toľko, koľko má mať, skončí chybou. Obrázok „05-3.png“ nahradí tretie políčko hárku 5.
S `--do-aplikacie` ich zapíše aj do app/src/obrazky a farby pozadia jedál do app/src/moduly/recepty/jedla.json.
Potrebuje Python s balíkmi pillow a numpy (do projektu nepatria, rovnako ako pri skúškach)."""

from __future__ import annotations

import io
import json
import re
import sys
from pathlib import Path

import numpy as np
from PIL import Image

KOREN = Path(__file__).resolve().parent.parent
#          strana, najviac bajtov
VELKE = (440, 25_000)
MALE = (160, 6_000)
IKONA = (128, 9_000)
SCENA = (480, 32_000)
#: Pozadie obrazovky je pokojné, preto sa zmestí aj veľké; dlhšia strana.
POZADIE = (1440, 60_000)
STLPCE = {"jedlo": 3, "ikona": 4, "scena": 3, "symbol": 4, "symbol-biely": 4, "menu": 4, "bunka": 4}
#: Kde sú hárky v priečinku s výsledkami.
PRIECINKY = {"jedlo": "jedla", "ikona": "ikony/{:02d}", "scena": "prazdne-obrazovky", "symbol": "symboly", "symbol-biely": "symboly-na-zafarbenie", "menu": "menu/{:02d}", "bunka": "hry/{:02d}", "pozadie": "pozadia"}
#: Kresby v aplikácii majú meno `kresba-<skupina>-<id>.webp`; to isté id je vo viacerých skupinách.
#: Hárky 41 a 42 majú skupinu už v mene (pozdrav-rano, zaciatok-kod).
SKUPINY = {19: "nakup", 20: "nakup", 21: "prazdne", 22: "prazdne", 23: "rozpocet", 24: "rozpocet", 25: "den", 26: "termin", 40: "nastroj", 45: "cast", 82: "nastroj"}
#: Z hárku 82 nejdú všetky medzi nástroje; agenda je malý znak pri nadpise.
DOPLNKY = {"ine": "termin-ine", "kupene": "nakup-kupene"}
#: Nakreslené, ale žiadna obrazovka ich zatiaľ nepoužíva.
BEZ_OBRAZOVKY = {"nakup-kosik-prazdny", "nakup-kosik-plny", "prazdne-fotky", "prazdne-ucitel", "den-dieta", "nastroj-zapisat", "nastroj-ochrana", "nastroj-fotka", "zaciatok-ochrana", "nastroj-bez-internetu", "nastroj-hry", "nastroj-agenda"}
#: Hárok s ikonami hlavného menu ide do aplikácie ako `menu-<id>.webp`, malý a orezaný až po obrázok: v dlaždici má 28 bodov
#: a je v základnej inštalácii. „Viac“ sa zloží zo štyroch častí, ktoré sú pod ním na začiatku.
MENU = 39
ZNAK = (96, 5_000)
VIAC = ("nastenka", "recepty", "dni", "rozpocet")
#: Pokojnú krajinu bez ročného obdobia nahradilo osem období (hárky 49 až 56). Náhľad je vo výbere farby v Nastaveniach.
BEZ_OBDOBIA = {"pozadie-den", "pozadie-noc"}
NAHLAD = (240, 3_000)
#: Do aplikácie idú scény menšie než do zásoby; na výšku majú najviac 150 bodov.
SCENA_V_APLIKACII = (360, 26_000)
#: Hárky, ktorých obrázky majú v aplikácii vlastné meno `<skupina>-<id>.webp`. Odpočty a hry pribudnú, keď ich niečo ukáže.
SAMOSTATNE = {46: "clen", 48: "pochvala", 61: "vyzva", 62: "hra", 63: "hra", 64: "hra", 65: "hra", 66: "hra", 78: "clen"}
#: Oddych (hárky 71 až 100): predpona mena v aplikácii, strana a najviac bajtov. Políčka z hárkov majú asi 250 bodov, viac z nich nebude.
ODDYCH = {
    71: ("hra-titul", 300, 24_000), 72: ("hra-vec", 192, 12_000), 77: ("hra-stroj", 224, 16_000), 83: ("hra-titul", 300, 24_000),
    85: ("hra-titul", 300, 24_000), 86: ("hra-titul", 300, 24_000), 87: ("hra-rada", 300, 26_000), 88: ("hra-rada", 300, 26_000),
    89: ("hra-tvor", 300, 22_000), 90: ("hra-remeslo", 280, 26_000), 91: ("hra-vtak", 300, 18_000), 95: ("hra", 224, 16_000),
    96: ("hra", 224, 16_000), 97: ("hra", 224, 18_000), 98: ("hra", 240, 22_000), 99: ("hra", 256, 22_000), 100: ("hra", 256, 18_000),
    101: ("hra-titul", 300, 24_000), 102: ("hra", 320, 20_000), 103: ("hra", 320, 20_000), 104: ("hra", 256, 16_000),
}  # fmt: skip
#: Id aktivity sa od mena v hárku niekde líši.
TITULY = {"krtko": "krtko", "slova": "slovo", "styri-v-rade": "styri", "volne-polia": "volne", "robot-cesta": "robot", "ako-na-to": "akonato"}
#: Po narezaní ručne poskladané alebo prefarbené pre pohyb a presnú polohu; skript ich neprepisuje.
RUCNE = {f"hydro-{x}" for x in ("auto", "bremeno", "hadica", "nadrz", "plosina", "poistny", "pumpa", "tlakomer", "valec", "ventil")} | {
    "obvod-led", "obvod-led-svieti", "obvod-odpor", "obvod-vrtula", "robot-debna", "hra-stol", "hra-karty", "hra-luka", "karta-rub"}
#: Políčka hárkov 62 až 104, ktoré aplikácia neukazuje: nahradili ich diely alebo je kresba v kóde presnejšia.
NEUKAZUJE = {"hydro-koleno", "hydro-piest", "obvod-vypinac", "obvod-vypinac-zapnuty", "nalez-noha", "nalez-rebra", "nalez-chvost",
    "oblak-dazdovy", "oblak-kopky", "oblak-riasa", "oblak-sloha", "pocasie-vlocka",
    "had-hlava", "ovocie-kosik", "hra-zahrada-den", "hra-zahrada-noc", "hra-dielna",
    "lopticka", "rampa", "pruzina", "trampolina", "koleso", "vetrak", "kocka", "kladka", "balonik", "tlacidlo", "kosik", "raketka"}
#: Pozadia Oddychu: meno v aplikácii.
POZADIA_ODDYCHU = {"objav-obloha": "hra-obloha", "objav-nalezisko": "hra-nalezisko", "objav-les": "hra-les"}
#: Rastliny a ozdoby Záhradky (0030) sú na telefóne až 200 bodov široké, preto sú väčšie než ostatné ikony.
ZAHRADA = (256, 13_000)
#: Koľko bodov sa z okraja štvorca odreže, aby v ňom neostala rozmazaná biela hrana.
OKRAJ = 4


def useky(plne: np.ndarray, najmenej: int) -> list[tuple[int, int]]:
    """Súvislé úseky, v ktorých niečo je; drobné smeti sa nerátajú."""
    hrany = np.flatnonzero(np.diff(np.concatenate(([0], plne.astype(np.int8), [0]))))
    return [(a, b) for a, b in zip(hrany[::2], hrany[1::2]) if b - a >= najmenej]


def policka(obrazok: Image.Image, druh: str, kolko: int) -> list[tuple[int, int, int, int]]:
    """Obdĺžniky políčok zľava doprava a zhora dole."""
    if druh == "jedlo":
        plne = np.asarray(obrazok.convert("RGB")).min(axis=2) < 235
        # Medzera je biela po celej dĺžke, štvorec má farbu pozadia aspoň v tretine.
        podiel, najmenej = 0.3, 200
    else:
        plne = np.asarray(obrazok.getchannel("A")) > 24
        podiel, najmenej = 0.0, 60
    najdene = []
    for y0, y1 in useky(plne.mean(axis=1) > podiel, najmenej):
        pas = plne[y0:y1]
        for x0, x1 in useky(pas.mean(axis=0) > podiel, najmenej):
            riadky = np.flatnonzero(pas[:, x0:x1].mean(axis=1) > podiel)
            najdene.append((int(x0), int(y0 + riadky[0]), int(x1), int(y0 + riadky[-1] + 1)))
    stlpcov = STLPCE[druh]
    riadkov = -(-kolko // stlpcov)
    v_riadku = [sum(1 for p in najdene if (p[1] + p[3]) / 2 // (obrazok.height / riadkov) == r) for r in range(riadkov)]
    if len(najdene) != kolko or v_riadku != [stlpcov] * (riadkov - 1) + [kolko - stlpcov * (riadkov - 1)]:
        raise SystemExit(f"Našlo sa {len(najdene)} políčok (v riadkoch {v_riadku}), má ich byť {kolko}.")
    return najdene


def webp(obrazok: Image.Image, najviac: int) -> bytes:
    """Najlepšia kvalita, ktorá sa zmestí. Údaje o pôvode sa neprenášajú: obrázok sa kreslí nanovo z bodov."""
    cisty = Image.fromarray(np.asarray(obrazok))
    for kvalita in range(86, 30, -4):
        von = io.BytesIO()
        cisty.save(von, "WEBP", quality=kvalita, method=6, alpha_quality=80)
        if von.tell() <= najviac:
            return von.getvalue()
    raise SystemExit("Obrázok sa nezmestí ani v najnižšej kvalite.")


def stvorec(obrazok: Image.Image) -> Image.Image:
    strana = min(obrazok.size)
    x, y = (obrazok.width - strana) // 2, (obrazok.height - strana) // 2
    return obrazok.convert("RGB").crop((x, y, x + strana, y + strana))


def farba_okraja(obrazok: Image.Image) -> str:
    """Pozadie jedla: stredná hodnota ľavého horného rohu, kam nesiaha jedlo ani tieň."""
    roh = np.asarray(obrazok)[: obrazok.height // 16, : obrazok.width // 16].reshape(-1, 3)
    return "#" + "".join(f"{int(v):02x}" for v in np.median(roh, axis=0))


def kresba(obrazok: Image.Image, strana: int, na_stvorec: bool) -> Image.Image:
    """Orezaná kresba na priehľadnom pozadí; ikona je vycentrovaná v štvorci."""
    if na_stvorec:
        s = max(obrazok.size)
        plocha = Image.new("RGBA", (s, s))
        plocha.paste(obrazok, ((s - obrazok.width) // 2, (s - obrazok.height) // 2))
        obrazok = plocha
    if obrazok.width > strana:
        # Zmenšuje sa s vynásobenou priehľadnosťou, inak by okolo kresby ostal svetlý lem.
        obrazok = obrazok.convert("RGBa").resize((strana, round(obrazok.height * strana / obrazok.width)), Image.Resampling.LANCZOS).convert("RGBA")
    return obrazok


def bielosiva(obrazok: Image.Image) -> Image.Image:
    """Symbol, ktorý farbí až aplikácia: bez zvyšku farby a rovnako svetlý ako ostatné, nech je sova či srdce na každom hárku."""
    body = np.asarray(obrazok).astype(float)
    svetlost = body[..., :3] @ (0.2126, 0.7152, 0.0722)
    plne = body[..., 3] > 200
    if not plne.any():
        raise SystemExit("Symbol je prázdny.")
    # Najsvetlejších pár bodov je lesk; farba sa ráta od plochy, ktorej je najviac.
    hore, dole = np.percentile(svetlost[plne], (80, 1))
    svetlost = np.clip(255 - (hore - svetlost) * (165 / max(hore - dole, 60)), 60, 255)
    return Image.fromarray(np.dstack([svetlost] * 3 + [body[..., 3]]).astype(np.uint8), "RGBA")


def orez(obrazok: Image.Image) -> Image.Image:
    """Len to, čo je nakreslené."""
    return obrazok.crop(obrazok.getchannel("A").point(lambda a: 255 if a > 24 else 0).getbbox())


def znak(obrazok: Image.Image, strana: int) -> Image.Image:
    """Obrázok bez prázdneho okraja v strede štvorca."""
    obrazok = orez(obrazok)
    dlhsia = max(obrazok.size)
    von = Image.new("RGBA", (dlhsia, dlhsia), (0, 0, 0, 0))
    von.paste(obrazok, ((dlhsia - obrazok.width) // 2, (dlhsia - obrazok.height) // 2))
    return von.resize((strana, strana), Image.Resampling.LANCZOS)


def na_podstavec(obrazok: Image.Image, strana: int = 370) -> Image.Image:
    """Figúrka alebo rastlina v spoločnej mierke: spodok (podstavec, hlina) je vždy v strede a v rovnakej výške."""
    plne = np.asarray(obrazok.getchannel("A")) > 128
    dole = int(np.flatnonzero(plne.any(axis=1))[-1])
    stlpce = np.flatnonzero(plne[max(0, dole - 22) : dole + 1].any(axis=0))
    plocha = Image.new("RGBA", (strana, strana), (0, 0, 0, 0))
    plocha.paste(obrazok, (strana // 2 - int(stlpce[0] + stlpce[-1]) // 2, strana - 8 - dole))
    return plocha


def main() -> None:
    volby = [a for a in sys.argv[1:] if not a.startswith("--")]
    if len(volby) != 2:
        raise SystemExit(__doc__)
    odkial, kam = map(Path, volby)
    do_aplikacie = "--do-aplikacie" in sys.argv
    subory = sorted(odkial.glob("*.png"))
    nahrady = {(int(m[1]), int(m[2])): s for s in subory if (m := re.fullmatch(r"(\d\d\d?)-(\d\d?)\.png", s.name))}
    farby: dict[str, str] = {}
    for h in json.loads((KOREN / "docs/obrazky/harky.json").read_text("utf-8")):
        zdroj = next((s for s in subory if s.name.startswith(f"{h['cislo']:02d}-") and s not in nahrady.values()), None)
        if zdroj is None:
            print(f"{h['cislo']:02d}: hárok chýba")
            continue
        druh = h["druh"]
        harok = Image.open(zdroj) if druh == "jedlo" else Image.open(zdroj).convert("RGBA")
        priecinok = kam / PRIECINKY[druh].format(h["cislo"])
        priecinok.mkdir(parents=True, exist_ok=True)
        if druh == "pozadie":
            cely = harok.convert("RGB")
            cely.thumbnail((POZADIE[0], POZADIE[0]), Image.Resampling.LANCZOS)
            (priecinok / f"{h['policka'][0]['id']}.webp").write_bytes(bajty := webp(cely, POZADIE[1]))
            meno = POZADIA_ODDYCHU.get(h["policka"][0]["id"], h["policka"][0]["id"])
            if do_aplikacie and meno not in BEZ_OBDOBIA | RUCNE | NEUKAZUJE:
                (KOREN / "app/src/obrazky" / f"{meno}.webp").write_bytes(bajty)
                if meno.startswith("obdobie-"):
                    nahlad = cely.copy()
                    nahlad.thumbnail((NAHLAD[0], NAHLAD[0]), Image.Resampling.LANCZOS)
                    (KOREN / "app/src/obrazky" / f"{meno}-nahlad.webp").write_bytes(webp(nahlad, NAHLAD[1]))
            print(f"{h['cislo']:02d}: pozadie {cely.width} × {cely.height}")
            continue
        cele: dict[str, Image.Image] = {}
        for i, (p, (x0, y0, x1, y1)) in enumerate(zip(h["policka"], policka(harok, druh, len(h["policka"])), strict=True), 1):
            nahrada = nahrady.get((h["cislo"], i))
            if druh == "jedlo":
                vyrez = stvorec(Image.open(nahrada) if nahrada else harok.crop((x0 + OKRAJ, y0 + OKRAJ, x1 - OKRAJ, y1 - OKRAJ)))
                farby[p["id"]] = farba_okraja(vyrez)
                hotove = {f"jedlo-{p['id']}{pripona}.webp": webp(vyrez.resize((strana, strana), Image.Resampling.LANCZOS), najviac) for pripona, (strana, najviac) in (("", VELKE), ("-male", MALE))}
            else:
                strana, najviac = SCENA if druh == "scena" else ZAHRADA if 63 <= h["cislo"] <= 66 else IKONA
                cela = Image.open(nahrada).convert("RGBA") if nahrada else harok.crop((x0, y0, x1, y1))
                if druh == "bunka":
                    cela = na_podstavec(cela)
                hotove = {f"{p['id']}.webp": webp(kresba(bielosiva(cela) if druh == "symbol-biely" else cela, strana, druh != "scena"), najviac)}
                cele[p["id"]] = cela
            for meno, bajty in hotove.items():
                (priecinok / meno).write_bytes(bajty)
                kluc = f"{SKUPINY.get(h['cislo'])}-{p['id']}"
                if h["cislo"] == 82:
                    kluc = DOPLNKY.get(p["id"], kluc)
                    if do_aplikacie and p["id"] == "agenda":
                        (KOREN / "app/src/obrazky/blok-agenda.webp").write_bytes(webp(znak(cele["agenda"], ZNAK[0]), ZNAK[1]))
                if do_aplikacie and kluc == "nastroj-kos":
                    (KOREN / "app/src/obrazky/kresba-prazdne-kos.webp").write_bytes(webp(kresba(cele[p["id"]], 240, False), 14_000))
                if SKUPINY.get(h["cislo"]) == "cast":
                    bajty = webp(znak(cele[p["id"]], ZNAK[0]), ZNAK[1])
                if do_aplikacie and h["cislo"] in ODDYCH and p["id"] not in RUCNE | NEUKAZUJE:
                    predpona, strana, najviac = ODDYCH[h["cislo"]]
                    meno = "prvapomoc" if p["id"] == "prva-pomoc" else TITULY.get(p["id"], p["id"])
                    titul = meno == "prvapomoc" or predpona == "hra-titul"
                    if titul:
                        predpona, strana, najviac = ODDYCH[71]
                    obrazok = znak(cele[p["id"]], min(strana, max(orez(cele[p["id"]]).size)))
                    (KOREN / "app/src/obrazky" / f"{predpona}-{meno}.webp").write_bytes(webp(obrazok, najviac))
                    if p["id"] == "oddych":
                        (KOREN / "app/src/obrazky/menu-hry.webp").write_bytes(webp(znak(cele["oddych"], ZNAK[0]), ZNAK[1]))
                if h["cislo"] in (41, 42, 84):
                    kluc, bajty = p["id"], webp(kresba(cele[p["id"]], SCENA_V_APLIKACII[0], False), SCENA_V_APLIKACII[1])
                if do_aplikacie and h["cislo"] in SAMOSTATNE:
                    (KOREN / "app/src/obrazky" / f"{SAMOSTATNE[h['cislo']]}-{p['id']}.webp").write_bytes(bajty)
                if do_aplikacie and (druh == "jedlo" or h["cislo"] < 27 or 40 <= h["cislo"] <= 42 or h["cislo"] in (45, 82, 84)) and kluc not in BEZ_OBRAZOVKY:
                    (KOREN / "app/src/obrazky" / (meno if druh == "jedlo" else f"kresba-{kluc}.webp")).write_bytes(bajty)
        if h["cislo"] == MENU and do_aplikacie:
            viac = Image.new("RGBA", (ZNAK[0], ZNAK[0]), (0, 0, 0, 0))
            strana = ZNAK[0] * 15 // 32
            for i, meno in enumerate(VIAC):
                viac.paste(znak(cele[meno], strana), (i % 2 * (ZNAK[0] - strana), i // 2 * (ZNAK[0] - strana)))
            for meno, obrazok in {**{m: znak(o, ZNAK[0]) for m, o in cele.items()}, "viac": viac}.items():
                (KOREN / "app/src/obrazky" / f"menu-{meno}.webp").write_bytes(webp(obrazok, ZNAK[1]))
        print(f"{h['cislo']:02d}: {len(h['policka'])} políčok" + "".join(f", {i}. je nahradené" for c, i in nahrady if c == h["cislo"]))
    if do_aplikacie and farby:
        jedla = KOREN / "app/src/moduly/recepty/jedla.json"
        # Hárky chodia po častiach; farby jedál, ktoré teraz neprišli, ostávajú.
        farby = json.loads(jedla.read_text("utf-8")) | farby
        jedla.write_text(json.dumps(dict(sorted(farby.items())), indent=1) + "\n", "utf-8")


if __name__ == "__main__":
    main()
