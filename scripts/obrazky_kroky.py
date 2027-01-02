# SPDX-License-Identifier: MPL-2.0
"""Rozstrihá hárky 105 až 129 (kroky prvej pomoci a praktických rád) na obrázky pre aplikáciu.

    python3 scripts/obrazky_kroky.py <priečinok s hárkami> [--len-nahlad <kam>]

Mená políčok sú v docs/obrazky/balik/balik_pomoc.py a balik_rady.py. V jednom políčku býva viac vecí vedľa seba, preto sa
hárok delí medzerou, ktorá je najbližšie k okraju políčka, a nie každou medzerou. Každý obrázok sa vloží do plochy 3 : 2, aby
značky z aplikácie (počet, šípka, čas) sadli na svoje miesto. Obrázok s telom odrezaným dole sa položí na spodný okraj a jeho
meno ide do app/src/moduly/hry/kroky/dole.json, aby ho tam položila aj obrazovka. „107-2.png“ nahradí druhé políčko hárku 107.
Potrebuje Python s balíkmi pillow a numpy."""

from __future__ import annotations

import importlib.util
import json
import re
import sys
from pathlib import Path

import numpy as np
from PIL import Image

KOREN = Path(__file__).resolve().parent.parent
#: predpona mena, šírka plochy, najviac bajtov
POMOC = ("hra-pomoc", 720, 46_000)
RADY = ("hra-krok", 600, 34_000)
OKRAJ = 0.03
#: Nakreslené, ale žiadny krok ich zatiaľ nepoužíva.
NEPOUZITE = {"kpr-striedanie"}
#: Postava, na ktorú kód kreslí kravatu a šatku; ostáva v plnej veľkosti a bez plochy okolo (akonato/kravata.ts má jej miesto).
POSTAVY = {"osoba-golier-hore", "osoba-golier", "osoba-kabat"}


def modul(meno: str):
    opis = importlib.util.spec_from_file_location(meno, KOREN / "docs/obrazky/balik" / f"{meno}.py")
    assert opis and opis.loader
    m = importlib.util.module_from_spec(opis)
    opis.loader.exec_module(m)
    return m


def zoznam() -> dict[int, tuple[int, list[str], tuple[str, int, int]]]:
    """hárok: (stĺpcov, mená políčok, kam)"""
    von = {c: (2, [o[0] for o in obr], POMOC) for c, (_, obr) in modul("balik_pomoc").HARKY.items()}
    return von | {c: (st, [o[0] for o in obr], RADY) for c, (_, st, obr) in modul("balik_rady").HARKY.items()}


def sev(prazdne: np.ndarray, kde: float, tolerancia: float) -> int:
    """Stred najširšej prázdnej medzery v okolí miesta, kde má byť hranica políčka."""
    od, do = int(kde - tolerancia), int(kde + tolerancia)
    hrany = np.flatnonzero(np.diff(np.concatenate(([0], prazdne[od:do].astype(np.int8), [0]))))
    useky = list(zip(hrany[::2], hrany[1::2]))
    if not useky:
        raise SystemExit(f"Medzi políčkami nie je medzera (okolo {int(kde)}), hárok treba prekresliť.")
    a, b = max(useky, key=lambda u: u[1] - u[0])
    return od + int(a + b) // 2


def policka(obrazok: Image.Image, stlpcov: int, riadkov: int) -> list[Image.Image]:
    plne = np.asarray(obrazok.getchannel("A")) > 24
    v, s = plne.shape
    y = [0, *(sev(~plne.any(axis=1), v * i / riadkov, v / riadkov * 0.3) for i in range(1, riadkov)), v]
    von = []
    for r in range(riadkov):
        pas = plne[y[r] : y[r + 1]]
        x = [0, *(sev(~pas.any(axis=0), s * i / stlpcov, s / stlpcov * 0.3) for i in range(1, stlpcov)), s]
        von += [obrazok.crop((x[i], y[r], x[i + 1], y[r + 1])) for i in range(stlpcov)]
    return von


def odrezane_dole(obrazok: Image.Image) -> bool:
    """Spodný riadok je dlhá rovná hrana: postava tam nekončí, je len odrezaná."""
    return float((np.asarray(obrazok.getchannel("A"))[-5:-1] > 200).mean()) > 0.3


def na_plochu(obrazok: Image.Image, sirka: int, smie_dole: bool) -> tuple[Image.Image, bool]:
    """Len to, čo je nakreslené, v strede plochy 3 : 2 alebo na jej spodnom okraji."""
    bbox = obrazok.getchannel("A").point(lambda a: 255 if a > 24 else 0).getbbox()
    if not bbox:
        raise SystemExit("Políčko je prázdne.")
    obrazok = obrazok.crop(bbox)
    vyska = sirka * 2 // 3
    dole = smie_dole and odrezane_dole(obrazok)
    k = min(sirka * (1 - 2 * OKRAJ) / obrazok.width, vyska * (1 - (1 if dole else 2) * OKRAJ) / obrazok.height)
    # Zmenšuje sa s vynásobenou priehľadnosťou, inak by okolo kresby ostal svetlý lem.
    obrazok = obrazok.convert("RGBa").resize((round(obrazok.width * k), round(obrazok.height * k)), Image.Resampling.LANCZOS).convert("RGBA")
    plocha = Image.new("RGBA", (sirka, vyska), (0, 0, 0, 0))
    plocha.paste(obrazok, ((sirka - obrazok.width) // 2, (vyska - obrazok.height) // (1 if dole else 2)))
    return plocha, dole


def main() -> None:
    if len(sys.argv) not in (2, 4):
        raise SystemExit(__doc__)
    sys.path.insert(0, str(KOREN / "scripts"))
    from obrazky import webp  # noqa: PLC0415

    odkial = Path(sys.argv[1])
    kam = Path(sys.argv[3]) if len(sys.argv) == 4 else KOREN / "app/src/obrazky"
    kam.mkdir(parents=True, exist_ok=True)
    subory = sorted(odkial.rglob("*.png"))
    nahrady = {(int(m[1]), int(m[2])): s for s in subory if (m := re.fullmatch(r"(\d{3})-(\d\d?)\.png", s.name))}
    zapis = KOREN / "app/src/moduly/hry/kroky/dole.json"
    dole: set[str] = set(json.loads(zapis.read_text("utf-8"))) if zapis.exists() else set()
    for c, (stlpcov, mena, (predpona, sirka, najviac)) in zoznam().items():
        zdroj = next((s for s in subory if s.name.startswith(f"{c}-") and s not in nahrady.values()), None)
        if zdroj is None:
            print(f"{c}: hárok chýba")
            continue
        casti = policka(Image.open(zdroj).convert("RGBA"), stlpcov, len(mena) // stlpcov)
        velkost = 0
        for i, (meno, cast) in enumerate(zip(mena, casti, strict=True), 1):
            if meno in NEPOUZITE:
                continue
            if n := nahrady.get((c, i)):
                cast = Image.open(n).convert("RGBA")
            if meno in POSTAVY:
                (kam / f"{predpona}-{meno}.webp").write_bytes(webp(cast.crop(cast.getchannel("A").point(lambda a: 255 if a > 24 else 0).getbbox()), 40_000))
                continue
            plocha, na_spodku = na_plochu(cast, sirka, predpona == POMOC[0])
            dole = (dole - {meno}) | ({meno} if na_spodku else set())
            bajty = webp(plocha, najviac)
            velkost += len(bajty)
            (kam / f"{predpona}-{meno}.webp").write_bytes(bajty)
        print(f"{c}: {len(mena)} obrázkov, {velkost // 1000} kB" + "".join(f", {i}. nahradený" for d, i in nahrady if d == c))
    if len(sys.argv) == 2:
        zapis.write_text(json.dumps(sorted(dole), indent=1) + "\n", "utf-8")


if __name__ == "__main__":
    main()
