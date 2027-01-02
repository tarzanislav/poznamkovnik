# SPDX-License-Identifier: MPL-2.0
"""Skutočný prechod na novú verziu (časti j12, j13 a j16), návrat servera (j14) a zapnutie novej ochrany (j15). Stará aplikácia aj starý server sa zostavia z kódu vydania, ktoré majú ľudia,
nie z tohto stromu; všetko sa v nich vyrobí cez obrazovku a po prechode sa porovná telo každej poznámky a každá vec."""

from __future__ import annotations

import json
import re
import subprocess
import time
from pathlib import Path

from aktualizacia import nasad, otvor_vo_verzii, stiahni_novu
from zariadenie import (
    KOREN, SYNC, Zariadenie, cakaj, obnov, ovladaj, precitaj_kod, pridaj_clena, pripoj_zariadenie, zaloz_rodinu,
)

# Posledné vydanie, z ktorého ľudia prejdú: commit v `main`, nie značka, aby sa skúška nemenila sama. Po ďalšom vydaní sa prepíše
# (docs/prevadzka/vydanie.md); ten istý commit má aj skúška v emulátore (.github/workflows/android.yml).
STARA, COMMIT = "0.6.0", "dc4e673f674709070ce79945a511edececc24edf"
# Posledné vydanie, ktoré novú ochranu (0026) ešte nepozná. Zostáva: zariadenie s ním môže niekto zapnúť aj po mesiacoch.
PRED_OCHRANOU = "0.5.0"
VYDANIA = {STARA: COMMIT, PRED_OCHRANOU: "f09cb18d1513cd7d6d5fa0d0844a022040113743"}
NOVA = json.loads((KOREN / "package.json").read_text())["version"]


def stary_strom(s, verzia: str = STARA) -> Path:
    """Zdrojový kód vydanej verzie so závislosťami podľa jej vlastného zámku; v jednom behu raz."""
    strom, commit = s.priecinok / f"strom-{verzia}", VYDANIA[verzia]
    if strom.exists():
        return strom
    t = time.monotonic()
    git = ["git", "-C", str(KOREN)]
    if subprocess.run([*git, "cat-file", "-e", f"{commit}^{{commit}}"], stderr=subprocess.DEVNULL).returncode:
        # Na GitHube je stiahnutý len posledný commit; repozitár je verejný, netreba na to žiadne právo.
        subprocess.run([*git, "fetch", "--quiet", "--depth", "1", "origin", commit], check=True)
    docasny = strom.with_suffix(".tmp")
    docasny.mkdir()
    archiv = subprocess.run([*git, "archive", commit], check=True, stdout=subprocess.PIPE).stdout
    subprocess.run(["tar", "-x", "-C", str(docasny)], input=archiv, check=True)
    subprocess.run(["pnpm", "install", "--frozen-lockfile", "--prefer-offline"], cwd=docasny, check=True, stdout=subprocess.DEVNULL)
    docasny.rename(strom)
    s.zmeraj(f"kód a závislosti verzie {verzia}", time.monotonic() - t)
    return strom


def zostava(s, verzia: str) -> Path:
    kam = s.priecinok / f"prechod-{verzia}"
    if not kam.exists():
        t = time.monotonic()
        koren = stary_strom(s, verzia) if verzia in VYDANIA else KOREN
        subprocess.run(["node", str(koren / "skusky/zostav.mjs"), str(kam), SYNC, verzia], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        s.zmeraj(f"zostavenie verzie {verzia}", time.monotonic() - t)
    return kam


def server(s, verzia: str, **nastavenia: str) -> None:
    """Starý alebo nový server nad tými istými uloženými údajmi, ako po nasadení."""
    vstup = {"vstup": str(stary_strom(s, verzia) / "server/test/worker-skusobny.ts")} if verzia in VYDANIA else {}
    ovladaj("novy", kam=str(s.priecinok / f"server-{s.meno}"), nastavenia=nastavenia, **vstup)


def zacni_v_starej(s, verzia: str = STARA) -> None:
    server(s, verzia)
    nasad(zostava(s, verzia))


# ───────── Čo má človek na obrazovke ─────────

# Telo tak, ako je v editore: poradie riadkov, odrážky, zaškrtnutia, tučné písmo. Len bez pomôcok editora okolo kurzora.
TELO = """() => {
  const t = document.querySelector('.telo-poznamky')?.cloneNode(true)
  if (!t) return null
  t.querySelectorAll('.ProseMirror-trailingBreak, .ProseMirror-separator, .ProseMirror-gapcursor').forEach((x) => x.remove())
  return t.innerHTML
}"""
VECI = """() => [...document.querySelectorAll('.vec')].map((v) => {
  const h = v.querySelector('[role=checkbox]')
  // Štítok „nové“ zmizne, keď sa človek na vec pozrie, nie prechodom.
  return [h.getAttribute('aria-label').replaceAll('\\u00a0', ' ').replace(', nové', ''), h.getAttribute('aria-checked')]
})"""


def telo(z: Zariadenie) -> str:
    """Počká, kým sa text ustáli, a vráti ho aj s úpravou."""
    z.editor().wait_for()
    predtym = [None]

    def ustalene():
        teraz = z.s.evaluate(TELO)
        rovnake, predtym[0] = teraz == predtym[0], teraz
        return rovnake and teraz

    return cakaj(ustalene, f"{z.meno}: telo poznámky", 20, 0.1)


def poznamka(z: Zariadenie, nazov: str) -> dict:
    """Otvorí poznámku a prečíta všetko, čo na nej vidno."""
    # Názov môže byť začiatkom iného; človek ťukne na presne ten svoj.
    z.cely_zoznam(".poznamky section.zoznam")
    z.s.locator(".poznamky section.zoznam .harok li .nazov").filter(has_text=re.compile(f"^\\s*{re.escape(nazov)}\\s*$")).first.click()
    v = {
        "telo": telo(z),
        "nazov": z.s.get_by_label("Názov", exact=True).input_value(),
        "zaradenie": z.s.locator(".detail .zaradenie").inner_text().replace("\u00a0", " "),
        "pripnuta": z.tl("Odopnúť").count() == 1,
        "fotky": z.s.locator(".detail .fotky img").count(),
    }
    komu = z.s.locator("button.komu")
    v["komu"] = komu.inner_text().strip().replace("\u00a0", " ") if komu.count() else ""
    z.zavri_poznamku()
    return v


def vsetko(z: Zariadenie) -> dict:
    """Všetko, čo človek v zariadení má: každá poznámka otvorená, každý zoznam vec po veci, kôš, zošity."""
    z.chod("poznamky")
    nazvy = z.poznamky()
    assert len(set(nazvy)) == len(nazvy), f"{z.meno}: poznámka je v zozname dvakrát: {nazvy}"
    v = {"poznamky": {n: poznamka(z, n) for n in nazvy}, "poradie": nazvy}
    v["zosity"] = [x.replace("\u00a0", " ") for x in z.s.locator(".zosit .text").all_inner_texts()]
    z.menu("Kôš")
    z.s.get_by_role("heading", name="Kôš").wait_for()
    v["kos"] = z.s.locator(".kos li .nazov").all_inner_texts()
    z.spat()
    z.chod("nakupy")
    zoznamy = z.s.locator(".zoznamy button:not(.novy)")
    zoznamy.first.wait_for()
    v["nakupy"] = {}
    for i in range(zoznamy.count()):
        zoznamy.nth(i).click()
        cakaj(lambda: zoznamy.nth(i).get_attribute("aria-pressed") == "true", "vybraný zoznam", 10)  # noqa: B023
        z.s.wait_for_timeout(300)
        z.cely_zoznam("#obsah")
        v["nakupy"][re.sub(r"\s*\d+$", "", zoznamy.nth(i).inner_text().strip())] = z.s.evaluate(VECI)
    # Aplikácia si pamätá naposledy otvorený zoznam; nech je to zase ten spoločný.
    zoznamy.first.click()
    z.chod("poznamky")
    return v


def rozdiel(pred, po, kde: str = "") -> list[str]:
    """Čo sa líši, slovami; prázdny zoznam znamená, že nič."""
    if isinstance(pred, dict) and isinstance(po, dict):
        return [r for k in [*pred, *(k for k in po if k not in pred)] for r in ([f"{kde}/{k}: {'pribudlo' if k not in pred else 'chýba'}"] if (k in pred) != (k in po) else rozdiel(pred[k], po[k], f"{kde}/{k}"))]
    return [] if pred == po else [f"{kde}: bolo {str(pred)[:300]!r}, je {str(po)[:300]!r}"]


def rovnake(s, pred: dict, z: Zariadenie, co: str) -> None:
    # Zoznam sa po otvorení číta z úschovy; na zaťaženom stroji je chvíľu prázdny.
    z.chod("poznamky")
    cakaj(lambda: z.poznamky() or not pred["poradie"], f"{z.meno}: načítané poznámky", 30)
    po = vsetko(z)
    zle = rozdiel(pred, po)
    s.over(not zle, co if not zle else f"{co}: {'; '.join(zle[:6])}")


def dopis(z: Zariadenie, nazov: str, text: str) -> None:
    z.ma_poznamku(nazov)
    z.otvor_poznamku(nazov)
    z.editor().click()
    z.s.keyboard.press("Control+End")
    z.s.keyboard.type(text)
    cakaj(lambda: z.telo().endswith(text), f"{z.meno}: dopísané v „{nazov}“", 10)
    z.zavri_poznamku()


def uprav_vec(z: Zariadenie, vec: str, **polia: str) -> None:
    z.tl(f"Upraviť: {vec}").click()
    okno = z.s.get_by_role("dialog")
    for pole, hodnota in polia.items():
        if pole == "jednotka":
            okno.get_by_label("Jednotka").select_option(hodnota)
        else:
            okno.get_by_label({"mnozstvo": "Množstvo", "poznamka": "Poznámka", "nazov": "Názov"}[pole]).fill(hodnota)
    if okno.get_by_role("switch", name="Beriem to ja").count():
        okno.get_by_role("switch", name="Beriem to ja").click()
    okno.get_by_role("button", name="Uložiť").click()
    okno.wait_for(state="detached")


def novy_zoznam(z: Zariadenie, nazov: str, len_ja: bool = False) -> None:
    z.tl("Nový zoznam").click()
    okno = z.s.get_by_role("dialog")
    okno.get_by_label("Názov", exact=True).fill(nazov)
    if len_ja:
        okno.get_by_role("radio", name="Len ja").check(force=True)
    okno.get_by_role("button", name="Uložiť").click()
    okno.wait_for(state="detached")
    cakaj(lambda: z.s.locator(".zoznamy button[aria-pressed=true]").inner_text().startswith(nazov), f"zoznam {nazov}", 10)


def pouzi(z: Zariadenie, verzia: str) -> None:
    """Človek ťukne na ponuku novej verzie a pokračuje tam, kde bol."""
    z.s.evaluate("window.__stare = 1")
    z.s.get_by_text("Je tu nová verzia").first.wait_for(timeout=30_000)
    z.tl("Použiť").click()
    cakaj(lambda: z.s.evaluate("window.__stare") is None, f"{z.meno}: obnovená stránka", 30)
    cakaj(lambda: z.s.evaluate("navigator.serviceWorker.getRegistration().then((r) => !r.waiting)"), f"{z.meno}: nič nečaká", 30)


KAPITOLY = "\n".join(f"{i}. odsek: ľúbezné ťavy žuvajú ďatelinu — „{'ä' * (i % 7)}“, 3 × 4 = 12, 🐫 {i * i}." for i in range(1, 181))


def naplnena_rodina(s) -> tuple[Zariadenie, Zariadenie, dict]:
    """Mama a otec vo vydanej verzii so všetkým, čo sa v nej dá cez obrazovku vyrobiť."""
    from PIL import Image

    mama = s.nove("mama").otvor()
    mama.zacni()
    mama.rychly_zapis(f"Kronika\n# Prvá kapitola\n{KAPITOLY}\n## Zoznam\n- jablká\n- hrušky\n1. najprv\n2. potom\n**Tučné** a *šikmé* na konci.")
    mama.rychly_zapis("Len jeden riadok bez názvu")
    mama.rychly_zapis("Čo zbaliť\nna tri dni")
    mama.otvor_poznamku("Čo zbaliť")
    mama.editor().click()
    mama.s.keyboard.press("Control+End")
    mama.s.keyboard.press("Enter")
    mama.s.keyboard.type("[] stan")
    for vec in ("spacáky", "baterka"):
        mama.s.keyboard.press("Enter")
        mama.s.keyboard.type(vec)
    cakaj(lambda: mama.editor().locator(".uloha").count() == 3, "tri úlohy", 10)
    mama.editor().locator(".uloha input, .uloha [role=checkbox], .uloha button").nth(1).click()
    mama.tl("Pripnúť navrch").click()
    mama.tl("Odopnúť").wait_for()
    fotka = s.priecinok / "prechod-fotka.png"
    Image.new("RGB", (640, 480), (200, 120, 40)).save(fotka)
    mama.s.locator("input[type=file]").first.set_input_files(str(fotka))
    mama.s.locator(".fotky img").wait_for()
    mama.zavri_poznamku()

    mama.tl("Nový zošit").click()
    mama.s.get_by_label("Názov", exact=True).fill("Záhrada")
    mama.tl("Uložiť").click()
    mama.s.get_by_role("button", name=re.compile("^Záhrada")).wait_for()
    mama.rychly_zapis("Kedy sadiť\nrajčiny v máji\ncesnak v októbri")
    mama.otvor_poznamku("Kedy sadiť")
    mama.s.locator(".detail .zaradenie").click()
    mama.s.get_by_label("Nový štítok").fill("jar")
    mama.s.get_by_role("dialog").get_by_role("button", name="Pridať").click()
    mama.s.get_by_role("dialog").get_by_label("jar").wait_for()
    mama.zavri_okno()
    mama.zavri_poznamku()
    # Druhé ťuknutie na zošit ukáže zase všetky poznámky.
    mama.s.get_by_role("button", name=re.compile("^Záhrada")).click()

    for nazov in ("Zmazaná a vrátená", "Do koša"):
        mama.rychly_zapis(f"{nazov}\ntext {nazov}")
        mama.otvor_poznamku(nazov)
        mama.menu("Zmazať")
        oznam = mama.s.locator(".toast").filter(has_text="Poznámka je v koši")
        oznam.last.wait_for()
        if nazov != "Do koša":
            oznam.get_by_role("button", name="Vrátiť").click()
            mama.ma_poznamku(nazov)
            oznam.wait_for(state="detached")

    zaloz_rodinu(mama, "Mama", "Doma")
    otec = s.nove("otec").otvor()
    pridaj_clena(mama, otec, "Otec")
    for nazov, telo_, komu, vidi in (("Rozvrh", "pondelok: plávanie\nutorok: klavír", "Ukázať rodine", "Vidí rodina"), ("Darčeky", "Dcéra: kolobežka", "Ukázať len dospelým", "Vidia dospelí")):
        mama.rychly_zapis(f"{nazov}\n{telo_}")
        mama.otvor_poznamku(nazov)
        mama.menu(komu)
        mama.vidi(vidi)
        mama.zavri_poznamku()

    mama.chod("nakupy")
    mama.pridaj_vec("mlieko 2 l", "chlieb", "6 vajec", "banány 1,5 kg", "zubná pasta", "mrazený hrášok")
    cakaj(lambda: len(mama.veci()) == 6, "šesť vecí", 10)
    uprav_vec(mama, "Chlieb", mnozstvo="3", poznamka="krájaný, nie tmavý")
    for vec in ("Vajcia", "Mlieko"):
        mama.odskrtni(vec)
    novy_zoznam(mama, "Lekáreň", len_ja=True)
    mama.pridaj_vec("vitamín C", "náplasti")
    cakaj(lambda: len(mama.veci()) == 2, "dve veci", 10)
    mama.odskrtni("Náplasti")
    novy_zoznam(mama, "Zrušený zoznam")
    mama.pridaj_vec("nič")
    cakaj(lambda: len(mama.veci()) == 1, "jedna vec", 10)
    mama.menu("Zmazať zoznam")
    mama.s.get_by_text("Zoznam je v koši").wait_for()
    otec.chod("nakupy")
    cakaj(lambda: len(otec.veci()) == 6 and otec.veci()["Vajcia"], "spoločný zoznam u otca", 40)
    otec.pridaj_vec("pivo")
    otec.ma_poznamku("Darčeky")
    dopis(otec, "Rozvrh", "\nstreda: otec varí")
    otec.rychly_zapis("Otcova vlastná\nheslo k ničomu tu nie je")

    mama.chod("nastavenia")
    mama.s.get_by_role("radio", name="Noc", exact=True).check(force=True)
    mama.s.get_by_role("radio", name="Väčšie", exact=True).check(force=True)
    mama.chod("rodina")
    mama.tl("Ukázať kód").click()
    kod = precitaj_kod(mama)
    mama.tl("Mám ho odložený").click()
    mama.s.get_by_text("Kód máš odložený.").wait_for()
    mama.vsetko_odoslane()
    otec.vsetko_odoslane()
    cakaj(lambda: "Pivo" in mama.veci() if "#/nakupy" in mama.s.url else mama.chod("nakupy"), "pivo od otca", 40)
    return mama, otec, {"kod": kod, "vzhlad": vzhlad(mama)}


def vzhlad(z: Zariadenie) -> dict:
    return z.s.evaluate("({ rezim: document.documentElement.dataset.rezim, pismo: document.documentElement.dataset.pismo, farba: document.documentElement.dataset.farba, jazyk: document.documentElement.lang })")


def skuska_j12(s) -> None:
    """Skutočné vydanie 0.1.2 so všetkým, čo sa v ňom dá vyrobiť, prejde na túto verziu: každé telo, každá vec, neodoslané aj rozpísané."""
    zacni_v_starej(s)
    mama, otec, uz = naplnena_rodina(s)

    # Server nedostupný, web áno: zmeny ostanú neodoslané aj cez prechod.
    mama.siet("odpojena")
    mama.rychly_zapis("Neodoslaná\nprvý riadok\ndruhý riadok")
    dopis(mama, "Rozvrh", "\nštvrtok: zubár")
    mama.chod("nakupy")
    mama.s.locator(".zoznamy button").first.click()
    mama.pridaj_vec("kvasnice")
    mama.odskrtni("Banány")
    cakaj(lambda: mama.veci().get("Banány") and "Kvasnice" in mama.veci(), "zmeny bez servera", 10)
    mama.s.wait_for_timeout(1_000)
    pred = vsetko(mama)
    # Kto poznámku ukáže rodine, má jej pôvodný súkromný odpis v koši.
    s.over(len(pred["poznamky"]) == 8 and pred["kos"] == ["Zrušený zoznam", "Darčeky", "Rozvrh", "Do koša"] and sorted(len(v) for v in pred["nakupy"].values()) == [0, 2, 8], f"v {STARA} je pripravené: {len(pred['poznamky'])} poznámok, {sum(map(len, pred['nakupy'].values()))} vecí v troch zoznamoch, štyri veci v koši")

    # Najprv sa nasadí server, potom web, ako naozaj.
    server(s, NOVA)
    otec.ma_poznamku("Rozvrh")
    otec.rychly_zapis("Zo starej aplikácie na nový server\ntelo")
    otec.vsetko_odoslane()
    s.ok(f"aplikácia {STARA} pracuje ďalej s novým serverom")
    otec_pred = vsetko(otec)

    # Mama píše, keď príde nová verzia; ťukne na „Použiť“.
    mama.otvor_poznamku("Kedy sadiť")
    mama.editor().click()
    mama.s.keyboard.press("Control+End")
    mama.s.keyboard.type(", mrkva")
    nasad(zostava(s, NOVA))
    stiahni_novu(mama)
    mama.s.keyboard.type(" v marci")
    mama.s.get_by_label("Názov", exact=True).fill("Kedy čo sadiť")
    pouzi(mama, NOVA)
    pred["poznamky"]["Kedy čo sadiť"] = {**pred["poznamky"].pop("Kedy sadiť"), "nazov": "Kedy čo sadiť"}
    pred["poznamky"]["Kedy čo sadiť"]["telo"] = pred["poznamky"]["Kedy čo sadiť"]["telo"].replace("cesnak v októbri", "cesnak v októbri, mrkva v marci")
    pred["poradie"] = ["Čo zbaliť", "Kedy čo sadiť", *[n for n in pred["poradie"] if n not in ("Čo zbaliť", "Kedy sadiť")]]
    s.over(telo(mama) == pred["poznamky"]["Kedy čo sadiť"]["telo"] and mama.s.get_by_label("Názov", exact=True).input_value() == "Kedy čo sadiť", "po ťuknutí na „Použiť“ je otvorená tá istá poznámka so všetkým, čo človek práve písal")
    mama.fot(str(s.priecinok / "j12-rozpisana.png"))
    mama.zavri_poznamku()
    rovnake(s, pred, mama, "po prechode je na svojom mieste telo každej poznámky, každá vec, zošity aj kôš, ešte bez servera")
    s.over(vzhlad(mama) == uz["vzhlad"], "nočný režim a väčšie písmo ostali")
    mama.chod("nastavenia")
    cakaj(lambda: f"Verzia {NOVA}" in mama.text(), f"beží {NOVA}", 10)
    s.ok(f"beží {NOVA}")

    # Otec má otvorený rýchly zápis, aplikáciu zavrie a otvorí až novú.
    otec.chod("poznamky")
    otec.tl("Zapísať").first.click()
    otec.s.get_by_label("Čo si chceš zapísať?").fill("Rozpísané pred prechodom\na nedokončené")
    otec.s.wait_for_timeout(1_500)
    stiahni_novu(otec)
    otvor_vo_verzii(otec, NOVA)
    rovnake(s, otec_pred, otec, "aj kto novú verziu dostane až pri otvorení, má všetko")
    # Najprv úložisko: keby sa text stratil, chýbal by už tu. Do poľa sa číta až po otvorení okna, preto sa naň počká.
    rozpisane = "Rozpísané pred prechodom\na nedokončené"
    s.over(any(x["hodnota"] == json.dumps(rozpisane, ensure_ascii=False) for x in otec.databaza("miestne")), "rozpísaný rýchly zápis je po prechode v zariadení")
    otec.tl("Zapísať").first.click()
    cakaj(lambda: otec.s.get_by_label("Čo si chceš zapísať?").input_value() == rozpisane, "rozpísaný text v poli", 10)
    s.ok("čo bolo rozpísané v rýchlom zápise, tam aj je")
    otec.uloz_zapis()

    # Neodoslané odíde až z novej verzie.
    otec.nema_poznamku("Neodoslaná")
    mama.siet("ide")
    mama.vsetko_odoslane()
    otec.chod("nakupy")
    cakaj(lambda: otec.veci().get("Banány") and "Kvasnice" in otec.veci(), "mamine neodoslané veci u otca", 60)
    otec.chod("poznamky")
    otec.otvor_poznamku("Rozvrh")
    cakaj(lambda: otec.telo() == "pondelok: plávanie\nutorok: klavír\nstreda: otec varí\nštvrtok: zubár", "mamin neodoslaný riadok u otca", 40)
    otec.zavri_poznamku()
    s.ok("čo ostalo neodoslané v starej verzii, odoslala nová")

    # Zavretá a otvorená bez internetu.
    pred = vsetko(mama)
    nasad(Path("/neexistuje"))
    mama.bez_siete()
    mama.zatvor()
    mama.otvor("/")
    mama.s.locator("nav").first.wait_for()
    # Offline režim prehliadača patrí oknu, po novom otvorení ho treba zapnúť znova.
    mama.bez_siete()
    # Aplikácia sa otvorí tam, kde bola, a to sú teraz Poznámky; zoznam sa najprv načíta zo zariadenia.
    mama.ma_poznamku("Rozvrh")
    mama.fot(str(s.priecinok / "j12-prehlad.png"))
    rovnake(s, pred, mama, "bez internetu sa po prechode otvorí to isté, telo po tele")
    mama.chod("poznamky")
    dopis(mama, "Kronika", " Dopísané bez internetu.")
    mama.chod("pripomienky")
    mama.pripomen("zajtra 7:00 zobrať kostým")
    cakaj(lambda: mama.uloha("Zobrať kostým").count() == 1, "pripomienka bez internetu", 10)
    nasad(zostava(s, NOVA))
    mama.so_sietou()
    mama.vsetko_odoslane()

    # Záchranný kód zo starej verzie na čistom zariadení.
    novy = s.nove("novy", telefon=False).otvor()
    obnov(novy, uz["kod"])
    novy.ma_poznamku("Kronika", 60)
    novy.chod("pripomienky")
    cakaj(lambda: novy.uloha("Zobrať kostým").count() == 1, "pripomienka po obnove", 60)
    pred = vsetko(mama)
    cakaj(lambda: len(novy.poznamky()) == len(pred["poznamky"]), "všetky poznámky po obnove", 60)
    # Od 0.2.0 ide na moje zariadenia aj fotka, len príde až po textoch (0017).
    cakaj(lambda: poznamka(novy, "Čo zbaliť")["fotky"] == pred["poznamky"]["Čo zbaliť"]["fotky"], "fotka po obnove", 60, 1)
    rovnake(s, pred, novy, "záchranný kód odpísaný v starej verzii vráti v novej všetko")
    s.over(telo(novy_otvor(novy, "Kronika")).count("<p") > 150 and "Dopísané bez internetu." in novy.telo(), "dlhá poznámka je celá aj s dopísaným")
    # Čo išlo do koša v starej verzii, vráti sa v novej aj s textom.
    mama.menu("Kôš")
    mama.tl("Obnoviť: Do koša").click()
    mama.spat()
    s.over(poznamka(mama, "Do koša")["telo"] == "<p>text Do koša</p>", "poznámka zmazaná v starej verzii sa z koša vráti celá")
    s.bez_chyb()


def novy_otvor(z: Zariadenie, nazov: str) -> Zariadenie:
    z.otvor_poznamku(nazov)
    return z


def nove_moduly(z: Zariadenie) -> dict:
    """Čo človek vidí v častiach, ktoré stará verzia nepozná."""
    v = {}
    z.chod("pripomienky")
    z.s.locator(".uloha").first.wait_for(timeout=60_000)
    v["pripomienky"] = z.ulohy()
    z.chod("recepty")
    z.s.locator(".karty:not(.zo-zbierky) .karta").filter(has_text="Palacinky").click()
    z.s.get_by_role("heading", name="Palacinky", level=1).wait_for()
    v["suroviny"], v["postup"] = z.suroviny(), "Peč na panvici z oboch strán." in z.text()
    z.s.evaluate("location.hash = '#/recepty/jedalnicek'")
    z.s.get_by_role("heading", name="Jedálniček", level=1).wait_for()
    v["jedalnicek"] = cakaj(z.jedla, f"{z.meno}: jedálniček", 20)
    z.chod("rozpocet")
    z.s.get_by_role("radio", name="Dospelí").check(force=True)
    z.s.locator("[data-zapis]").first.wait_for(timeout=60_000)
    v["rozpocet"] = [x.replace("\u00a0", " ").replace("\u202f", " ") for x in z.s.locator("[data-zapis]").all_inner_texts()]
    v["minute"] = z.s.locator("section.mesiac [data-suma=minute]").inner_text()
    return v


def spolocne(v: dict) -> dict:
    """Z toho, čo má človek, len veci celej rodiny."""
    return {"poznamky": {n: {k: x for k, x in p.items() if k not in ("fotky", "zaradenie")} for n, p in v["poznamky"].items() if p["komu"] != "Len ja"}, "nakup": [[re.sub(r", (Od|Berie|Beriem).*", "", x), kupene] for x, kupene in v["nakupy"]["Nákup"]]}


def odkazy_poznamky(z, nazov: str) -> list[str]:
    """Odkazy pri poznámke (0024); stará verzia ich neukáže."""
    z.chod("poznamky")
    z.otvor_poznamku(nazov)
    z.s.wait_for_timeout(500)
    v = z.s.evaluate("[...document.querySelectorAll('.dlazdica a')].map((a) => `${a.innerText.trim().split('\\n')[0]} ${a.href}`)")
    z.zavri_poznamku()
    return v


def skuska_j13(s) -> None:
    """Rodina s dvoma verziami: jeden v poslednej vydanej, druhý už v tejto. Upravujú naraz to isté a nové časti pri tom nikto nepokazí."""
    zacni_v_starej(s)
    mama = s.nove("mama").otvor()
    mama.zacni()
    zaloz_rodinu(mama, "Mama", "Doma")
    otec = s.nove("otec").otvor()
    pridaj_clena(mama, otec, "Otec")
    for nazov in ("Rozvrh", "Na zmazanie", "Na úpravu"):
        mama.rychly_zapis(f"{nazov}\nprvý riadok\nposledný riadok")
        mama.otvor_poznamku(nazov)
        mama.menu("Ukázať rodine")
        mama.vidi("Vidí rodina")
        mama.zavri_poznamku()
    mama.chod("nakupy")
    mama.pridaj_vec("mlieko 1 l", "chlieb", "maslo")
    for nazov in ("Rozvrh", "Na zmazanie", "Na úpravu"):
        otec.ma_poznamku(nazov, 60)
    otec.s.evaluate("navigator.serviceWorker.ready.then(() => 1)")
    cakaj(lambda: otec.s.evaluate("caches.keys().then((k) => k.length)") >= 2, "aplikácia je uložená u otca")

    # Nový server; mama prejde na novú verziu, otec o nej ešte nevie.
    server(s, NOVA)
    nasad(zostava(s, NOVA))
    stiahni_novu(mama)
    otvor_vo_verzii(mama, NOVA)
    nasad(Path("/neexistuje"))

    # Mama hneď vyskúša všetko nové.
    mama.chod("pripomienky")
    mama.pripomen("zajtra 7:30 kúpiť chlieb")
    mama.uloha("Kúpiť chlieb").locator(".otvor").click()
    okno = mama.s.get_by_role("dialog")
    okno.locator("label").filter(has_text="Otec").click()
    okno.get_by_role("button", name="Uložiť").click()
    okno.wait_for(state="detached")
    mama.pripomen("pozajtra 8:00 moja tajná vec")
    mama.recept("Palacinky", "250 g múky\n500 ml mlieka\n2 vajcia\nštipka soli", "Vymiešaj hladké cesto.\nPeč na panvici z oboch strán.")
    mama.tl("Suroviny do nákupu").click()
    okno.get_by_role("button", name=re.compile("^Pridať na zoznam")).click()
    okno.wait_for(state="detached")
    mama.s.evaluate("location.hash = '#/recepty/jedalnicek'")
    mama.s.locator(".dni .dnes").get_by_role("button", name=re.compile("^Pridať jedlo")).click()
    okno.get_by_label("Jedlo alebo recept").fill("pala")
    okno.get_by_role("button", name="Palacinky").click()
    okno.get_by_role("radio", name="Otec").check(force=True)
    okno.get_by_role("button", name="Uložiť").click()
    okno.wait_for(state="detached")
    # Pripnutý jedálniček je od 0.6.0: stará verzia taký druh kartičky nepozná a nesmie ho stratiť.
    mama.menu("Pripnúť na nástenku")
    mama.s.locator(".toast").filter(has_text="Pripnuté na nástenku").wait_for()
    mama.chod("rozpocet")
    mama.s.get_by_role("radio", name="Dospelí").check(force=True)
    mama.zapis_peniaze("spoločná polička 120,50")
    mama.chod("dni")
    mama.zapis_den("Oľga, teta, 1. 2. 1950")
    mama.chod("poznamky")
    mama.otvor_poznamku("Na úpravu")
    mama.menu("Pridať odkaz")
    okno.get_by_label("Adresa").fill("https://mapy.example/chata")
    okno.get_by_label("Názov").fill("Chata")
    okno.get_by_role("button", name="Hotovo").click()
    okno.wait_for(state="detached")
    mama.zavri_poznamku()
    mama.chod("nastenka")
    mama.s.get_by_role("radio", name="Spoločná").check(force=True)
    mama.tl("Pridať na nástenku").click()
    okno.locator("textarea").fill("https://skola.example/jedalen")
    okno.get_by_label("Názov").fill("Jedálny lístok")
    okno.get_by_role("button", name="Uložiť").click()
    okno.wait_for(state="detached")
    mama.vsetko_odoslane()

    # Otec v starej verzii: suroviny z receptu vidí ako bežné veci a o ostatnom nevie nič.
    otec.chod("nakupy")
    cakaj(lambda: {"Múka", "Vajcia", "Mlieko", "Chlieb"} <= set(otec.veci()), f"suroviny u otca: {otec.veci()}", 60)
    s.over(len(otec.vsetky_veci()) == len(otec.veci()), "suroviny z receptu sú v starej verzii bežné veci na zozname, každá raz")
    otec.fot(str(s.priecinok / "j13-stara.png"))
    # Nástenku už má, len jeden druh kartičky nepozná: ostatné ukáže a vlastnú pridá.
    otec.chod("nastenka")
    otec.s.get_by_role("radio", name="Spoločná").check(force=True)
    otec.s.locator(".karticka a[href='https://skola.example/jedalen']").wait_for(timeout=60_000)
    otec.fot(str(s.priecinok / "j13-stara-nastenka.png"))
    otec.tl("Pridať na nástenku").click()
    o = otec.s.get_by_role("dialog")
    o.locator("textarea").fill("Otcov oznam zo starej verzie")
    o.get_by_role("button", name="Uložiť").click()
    o.wait_for(state="detached")
    otec.vsetko_odoslane()
    otec.chod("nakupy")
    pred = nove_moduly(mama)

    # Obaja naraz, bez spojenia medzi sebou, tie isté poznámky a veci.
    mama.siet("odpojena")
    otec.siet("odpojena")
    dopis(mama, "Rozvrh", "\nod mamy z novej")
    dopis(otec, "Rozvrh", "\nod otca zo starej")
    mama.otvor_poznamku("Na úpravu")
    mama.s.get_by_label("Názov", exact=True).fill("Upravený názov")
    mama.zavri_poznamku()
    dopis(otec, "Na úpravu", " + otcov dodatok")
    otec.otvor_poznamku("Na zmazanie")
    otec.menu("Zmazať")
    otec.rychly_zapis("Otcova nová\nnapísaná v starej verzii")
    otec.otvor_poznamku("Otcova nová")
    otec.menu("Ukázať rodine")
    otec.vidi("Vidí rodina")
    otec.zavri_poznamku()
    mama.rychly_zapis("Mamina nová\nnapísaná v novej verzii")
    mama.otvor_poznamku("Mamina nová")
    mama.menu("Ukázať rodine")
    mama.vidi("Vidí rodina")
    mama.zavri_poznamku()
    for z in (mama, otec):
        z.chod("nakupy")
    otec.odskrtni("Múka")
    uprav_vec(otec, "Vajcia", mnozstvo="10", poznamka="domáce")
    # Liter z ruky a pol litra z receptu; stará verzia prepíše množstvo aj jednotku a o recepte nevie.
    uprav_vec(otec, "Mlieko", mnozstvo="1500", jednotka="ml")
    otec.pridaj_vec("pivo")
    mama.odskrtni("Maslo")
    mama.pridaj_vec("kvasnice")
    cakaj(lambda: "Pivo" in otec.veci() and "Kvasnice" in mama.veci(), "veci na oboch stranách", 10)
    otec.s.wait_for_timeout(1_000)

    # Otec aplikáciu zavrie a otvorí, stále bez servera; stará verzia nad dokumentmi, ktoré nepozná.
    otec.zatvor()
    otec.otvor()
    otec.ma_poznamku("Otcova nová")
    s.ok("stará verzia sa po reštarte otvorí aj s neznámymi časťami v zariadení")
    for z in (mama, otec):
        z.siet("ide")
        z.s.evaluate("dispatchEvent(new Event('online'))")
    for z in (mama, otec):
        z.vsetko_odoslane()
    otec.chod("nakupy")
    mama.chod("nakupy")
    ocakavane = {"Mlieko": False, "Chlieb": False, "Maslo": True, "Múka": True, "Vajcia": False, "Soľ": False, "Pivo": False, "Kvasnice": False}
    cakaj(lambda: mama.veci() == ocakavane and otec.veci() == ocakavane, f"rovnaký zoznam: {mama.veci()} / {otec.veci()}", 60)
    for z in (mama, otec):
        z.ma_poznamku("Upravený názov", 60)
        z.ma_poznamku("Mamina nová")
        z.ma_poznamku("Otcova nová")
        z.nema_poznamku("Na zmazanie")
        rozvrh = lambda z=z: poznamka(z, "Rozvrh")["telo"]  # noqa: E731
        cakaj(lambda: all(x in rozvrh() for x in ("prvý riadok", "posledný riadok", "od mamy z novej", "od otca zo starej")), f"{z.meno}: obe úpravy v jednej poznámke", 40)  # noqa: B023
        s.over("posledný riadok + otcov dodatok" in poznamka(z, "Upravený názov")["telo"], f"{z.meno}: názov z novej verzie aj text zo starej")
    u_mamy, u_otca = spolocne(vsetko(mama)), spolocne(vsetko(otec))
    zle = rozdiel(u_mamy, u_otca)
    s.over(not zle and len(u_mamy["poznamky"]) == 4, "po súbežných úpravách majú obe verzie tie isté spoločné poznámky aj nákup" + "; ".join(zle[:4]))
    s.over(odkazy_poznamky(mama, "Upravený názov") == ["Chata https://mapy.example/chata"], "odkaz pri poznámke, ktorú medzitým písala stará verzia, ostal")
    zle = rozdiel(pred, nove_moduly(mama))
    s.over(not zle, "stará verzia nič z nových častí nezmazala ani nezmenila" + "; ".join(zle[:4]))
    mama.chod("dni")
    cakaj(lambda: "Oľga" in mama.text(), "dôležitý deň", 10)

    # Suroviny druhý raz: vec, ktorú medzitým upravila stará verzia, sa nezdvojí.
    mama.chod("recepty")
    mama.s.locator(".karty:not(.zo-zbierky) .karta").filter(has_text="Palacinky").click()
    mama.tl("Suroviny do nákupu").click()
    okno.wait_for()
    tlacidlo = okno.get_by_role("button", name=re.compile("^Pridať na zoznam"))
    tlacidlo.click() if tlacidlo.count() and tlacidlo.is_enabled() else mama.zavri_okno()
    mama.chod("nakupy")
    mama.s.wait_for_timeout(1_000)
    vajcia, mlieko = ([x for x, _ in mama.s.evaluate(VECI) if x.startswith(co)] for co in ("Vajcia", "Mlieko"))
    s.over(len(vajcia) == 1 and "domáce" in vajcia[0], f"vec upravená v starej verzii sa po druhom odoslaní surovín nezdvojí: {vajcia}")
    s.over(len(mlieko) == 1 and "1500 ml" in re.sub(r"(?<=\d)\s(?=\d)", "", mlieko[0]), f"zmena jednotky v starej verzii súčet nepokazí: {mlieko}")

    # Otec dostane druhé zariadenie ešte v starej verzii a až potom prejde.
    nasad(zostava(s, STARA))
    tablet = s.nove("tablet", telefon=False).otvor()
    pripoj_zariadenie(otec, tablet)
    tablet.ma_poznamku("Rozvrh", 60)
    otec.zavri_okno() if otec.s.get_by_role("dialog").count() else None
    for z in (otec, tablet):
        z.vsetko_odoslane()
        z.s.evaluate("navigator.serviceWorker.ready.then(() => 1)")
    otec_pred = {z.meno: vsetko(z) for z in (otec, tablet)}
    nasad(zostava(s, NOVA))
    for z in (otec, tablet):
        z.siet("odpojena")
        stiahni_novu(z)
        otvor_vo_verzii(z, NOVA)
        rovnake(s, otec_pred[z.meno], z, f"{z.meno}: po prechode má presne to, čo pred ním, ešte bez servera")
    # Bez servera: všetko nové už v zariadení je, stará verzia to len nevedela ukázať.
    otcove = nove_moduly(otec)
    ocakavam = {**nove_moduly(mama), "pripomienky": {"Zajtra": ["Kúpiť chlieb"]}}
    zle = rozdiel(ocakavam, otcove)
    s.over(not zle, "druhý člen po prechode vidí pridelenú pripomienku, recept, jedálniček aj spoločný rozpočet, aj bez servera" + "; ".join(zle[:4]))
    s.over(odkazy_poznamky(otec, "Upravený názov") == ["Chata https://mapy.example/chata"], "a po prechode ho vidí aj druhý člen")
    for z in (mama, otec):
        z.chod("nastenka")
        z.s.get_by_role("radio", name="Spoločná").check(force=True)
        z.s.locator(".karticka a[href='https://skola.example/jedalen']").filter(has_text="Jedálny lístok").wait_for()
        z.s.locator(".karticka").filter(has_text="Palacinky").wait_for()
        z.s.locator(".karticka").filter(has_text="Otcov oznam").wait_for()
    s.ok("spoločnú nástenku stará verzia nepokazila, ani keď do nej pridala svoje, a po prechode ju vidí celá rodina, aj bez servera")
    otec.fot(str(s.priecinok / "j13-po-prechode.png"))
    otec.chod("pripomienky")
    s.over("Od: Mama" in otec.uloha("Kúpiť chlieb").inner_text().replace("\u00a0", " ") and "tajná" not in otec.text(), "pri pripomienke je, kto ju poslal, a mamina súkromná ostala jej")
    for z in (otec, tablet):
        z.siet("ide")
        z.s.evaluate("dispatchEvent(new Event('online'))")
    otec.uloha("Kúpiť chlieb").get_by_role("checkbox").click()
    mama.chod("pripomienky")
    cakaj(lambda: mama.ulohy().get("Vybavené") == ["Kúpiť chlieb"], "vybavené u mamy", 60)
    zle = rozdiel(ocakavam["rozpocet"], nove_moduly(tablet)["rozpocet"])
    s.over(not zle, "vybavenie z čerstvo aktualizovaného telefónu mama vidí a otcov tablet má to isté")
    s.bez_chyb()


def skuska_j14(s) -> None:
    """Vydanie sa pokazilo: server sa vráti na poslednú vydanú verziu a potom zasa na túto. Nič sa nestratí a odpojenému telefónu nezazvoní."""
    zapnute = {"UPOZORNENIA": "zapnute"}
    nasad(zostava(s, NOVA))
    server(s, NOVA, **zapnute)
    mama = s.nove("mama", push=True).otvor()
    mama.zacni()
    mama.chod("pripomienky")
    mama.menu("Tiché hodiny")
    mama.s.get_by_role("switch", name="Neruší ma v noci").click()
    mama.s.get_by_role("dialog").get_by_role("button", name="Uložiť").click()
    zaloz_rodinu(mama, "Mama", "Doma")
    otec = s.nove("otec").otvor()
    pridaj_clena(mama, otec, "Otec")
    otec.s.get_by_role("navigation").get_by_role("link").first.wait_for()
    tablet = s.nove("tablet", push=True).otvor()
    pripoj_zariadenie(mama, tablet)
    tablet.s.get_by_role("navigation").get_by_role("link").first.wait_for()
    for z in (mama, tablet):
        z.zavri_okno() if z.s.get_by_role("dialog").count() else None
        z.chod("nastavenia")
        z.s.get_by_role("switch", name="Upozorniť, aj keď je aplikácia zavretá").click()
    r = mama.priestory()["rodina"]
    sql = lambda prikaz: ovladaj("server", co="sql", udaje=[r, prikaz])  # noqa: E731
    adresy = lambda: sorted(json.loads(x["h"])["adresa"] for x in sql("SELECT CAST(v AS TEXT) h FROM meta WHERE k LIKE 'zvoncek:%'"))  # noqa: E731
    obe = sorted([mama.odber["adresa"], tablet.odber["adresa"]])
    cakaj(lambda: adresy() == obe, "zvončeky oboch maminých zariadení", 60, 1)
    pridelene = lambda: sorted(json.loads(x["h"])["adresa"] for x in sql("SELECT CAST(v AS TEXT) h FROM meta WHERE k LIKE 'zvoncek-pripomienky:%'"))  # noqa: E731
    cakaj(lambda: pridelene() == obe, "druhé zvončeky na pridelené pripomienky", 60, 1)
    zvonilo = lambda z: len(ovladaj("prijate", adresa=z.odber["adresa"]))  # noqa: E731

    def zazvon(minut: int, zaznelo, popis: str) -> None:
        """Server čaká so zvonením minútu a druhé pustí po desiatich; hodiny sa posunú."""
        cakaj(lambda: "kedy" in sql("SELECT CAST(v AS TEXT) h FROM meta WHERE k = 'zvonenia'")[0]["h"], "zvonenie čaká", 40, 0.5)
        # Čakať mohlo ešte to predošlé; nové, ktoré prišlo až po posune hodín, je na rade o ďalšiu minútu.
        for este in (0, 6, 12):
            ovladaj("server", co="posunHodiny", udaje=[(minut + este) * 60_000])
            ovladaj("server", co="budik", udaje=[r])
            try:
                cakaj(zaznelo, popis, 8)
                return
            except AssertionError:
                if este == 12:
                    raise

    otec.rychly_zapis("Na zmazanie\ntext, ktorý má zo servera zmiznúť")
    otec.otvor_poznamku("Na zmazanie")
    otec.menu("Ukázať rodine")
    otec.vidi("Vidí rodina")
    otec.zavri_poznamku()
    otec.chod("nakupy")
    otec.pridaj_vec("mlieko")
    mama.odloz()
    tablet.odloz()
    otec.pridaj_vec("chlieb")
    zazvon(2, lambda: (zvonilo(mama), zvonilo(tablet)) == (1, 1), "zvonenie pred návratom")

    server(s, STARA, **zapnute)
    mama.vytiahni()
    tablet.vytiahni()
    mama.ma_poznamku("Na zmazanie", 60)
    s.ok(f"nová aplikácia pracuje ďalej so serverom {STARA}")
    otec.chod("poznamky")
    otec.otvor_poznamku("Na zmazanie")
    otec.menu("Zmazať")
    mama.chod("rodina")
    mama.s.locator("[aria-labelledby=moje-zariadenia] button.riadok").filter(has=mama.s.locator(".nazov")).filter(has_not_text="toto zariadenie").first.click()
    mama.s.get_by_role("dialog").get_by_role("button", name="Odpojiť zariadenie").click()
    tablet.s.get_by_role("heading", name="Toto zariadenie bolo odpojené od účtu").wait_for(timeout=30_000)
    otec.chod("nakupy")
    otec.pridaj_vec("maslo")
    mama.chod("nakupy")
    cakaj(lambda: "Maslo" in mama.veci(), "vec poslaná cez starší server", 40)
    s.ok("nákup, mazanie aj odpojenie zariadenia idú")
    otec.vsetko_odoslane()
    s.over(adresy() == pridelene() == [mama.odber["adresa"]], "odpojenému zariadeniu zrušil oba zvončeky")
    s.bez_chyb()

    server(s, NOVA, **zapnute)
    mama.odloz()
    otec.pridaj_vec("vajcia")
    otec.vsetko_odoslane()
    zazvon(30, lambda: zvonilo(mama) == 2, "zvonenie po návrate novej verzie")
    s.over(zvonilo(tablet) == 1 and adresy() == [mama.odber["adresa"]], "odpojenému zariadeniu sa už neozve a jeho adresu server zabudol")
    otec.chod("pripomienky")
    otec.pridel("zajtra 7:00 zobrať kostým", "Zobrať kostým", "Mama")
    otec.vsetko_odoslane()
    zazvon(50, lambda: zvonilo(mama) == 3, "zvonenie na pridelenú pripomienku po návrate")
    s.over(zvonilo(tablet) == 1 and pridelene() == [mama.odber["adresa"]], "to isté platí pre pridelené pripomienky")
    s.over(sql("SELECT count(*) n FROM nahrobky WHERE hotovo = 0")[0]["n"] == 1, "zmazaná poznámka čaká na serveri 30 dní")
    otec.odloz()
    ovladaj("server", co="posunHodiny", udaje=[32 * 24 * 60 * 60_000])
    for _ in range(3):
        ovladaj("server", co="budik", udaje=[r])
    s.over(sql("SELECT count(*) n FROM nahrobky WHERE hotovo = 0")[0]["n"] == 0, "a potom sa jej obsah zmaže, aj keď ju zmazali pri staršej verzii servera")
    s.over(adresy() == [] and pridelene() == [], "adresu zariadenia, ktoré sa 30 dní neozvalo, server zabudol")
    ovladaj("server", co="posunHodiny", udaje=[0])


def okno_ochrany(z: Zariadenie):
    z.chod("nastavenia")
    z.s.locator("button.riadok").filter(has_text="Nová ochrana").click()
    okno = z.s.get_by_role("dialog", name="Nová ochrana")
    okno.wait_for()
    return okno


def skuska_j15(s) -> None:
    """Nová ochrana (0026) v rodine, kde jedno zariadenie ešte ochranu nepozná: nič sa nestratí, staré len čaká na aktualizáciu a rodina prejde, až keď môžu všetci."""
    zacni_v_starej(s, PRED_OCHRANOU)
    mama = s.nove("mama").otvor()
    mama.zacni()
    zaloz_rodinu(mama, "Mama", "Doma")
    otec = s.nove("otec").otvor()
    pridaj_clena(mama, otec, "Otec")
    tablet = s.nove("tablet", telefon=False).otvor()
    pripoj_zariadenie(mama, tablet)
    mama.zavri_okno() if mama.s.get_by_role("dialog").count() else None
    mama.rychly_zapis("Spoločná spred prechodu\ntelo")
    mama.otvor_poznamku("Spoločná spred prechodu")
    mama.menu("Ukázať rodine")
    mama.vidi("Vidí rodina")
    mama.zavri_poznamku()
    mama.rychly_zapis("Mamina\nsúkromná")
    for z in (otec, tablet):
        z.ma_poznamku("Spoločná spred prechodu", 60)
    tablet.ma_poznamku("Mamina", 60)
    for z in (otec, tablet):
        z.s.evaluate("navigator.serviceWorker.ready.then(() => 1)")
        cakaj(lambda: z.s.evaluate("caches.keys().then((k) => k.length)") >= 2, "aplikácia je uložená")  # noqa: B023

    server(s, NOVA)
    nasad(zostava(s, NOVA))
    for z in (mama, otec):
        stiahni_novu(z)
        otvor_vo_verzii(z, NOVA)
    nasad(Path("/neexistuje"))
    tablet.siet("odpojena")
    tablet.rychly_zapis("Z tabletu\nnapísané v starej verzii bez internetu")

    okno = okno_ochrany(mama)
    text = okno.inner_text()
    s.over("Najprv aktualizuj aplikáciu aj tu:" in text and okno.get_by_role("listitem").count() == 3, "okno povie, ktoré zariadenie má ešte starú verziu")
    mama.fot(str(s.priecinok / "j15-pred.png"))
    okno.get_by_role("button", name="Zapnúť novú ochranu").click()
    cakaj(lambda: "Rodina sa pridá sama, keď ju zapnú aj:" in okno.inner_text() and "Otec" in okno.inner_text(), "účet má novú ochranu, čaká sa na otca", 40)
    mama.fot(str(s.priecinok / "j15-caka.png"))
    mama.zavri_okno()
    s.ok("mamin účet prešiel jedným ťuknutím a povie, na koho čaká rodina")
    mama.rychly_zapis("Po prechode\nnová")
    mama.vsetko_odoslane()

    # Tablet so starou verziou: všetko v ňom ostalo, len sa nepripojí a povie prečo.
    tablet.siet("ide")
    tablet.s.evaluate("dispatchEvent(new Event('online'))")
    cakaj(lambda: tablet.s.locator("[class*=stav]").filter(has_text="Stará verzia").count() > 0 or "Aktualizuj aplikáciu" in tablet.text() or "Stará verzia" in tablet.text(), "tablet hlási starú verziu", 40)
    for nazov in ("Mamina", "Spoločná spred prechodu", "Z tabletu"):
        tablet.ma_poznamku(nazov)
    tablet.nema_poznamku("Po prechode")
    tablet.fot(str(s.priecinok / "j15-tablet.png"))
    s.ok("stará verzia si všetko nechala, aj neodoslanú poznámku, a pýta si aktualizáciu")

    okno = okno_ochrany(otec)
    okno.get_by_role("button", name="Zapnúť novú ochranu").click()
    cakaj(lambda: "celá rodina" in okno.inner_text(), "rodina prešla sama", 60)
    otec.fot(str(s.priecinok / "j15-rodina.png"))
    otec.zavri_okno()
    s.ok("keď ju zapol posledný, rodina prešla sama")

    nasad(zostava(s, NOVA))
    stiahni_novu(tablet)
    otvor_vo_verzii(tablet, NOVA)
    tablet.ma_poznamku("Po prechode", 60)
    mama.ma_poznamku("Z tabletu", 60)
    for z in (mama, otec, tablet):
        z.vsetko_odoslane()
    otec.chod("poznamky")
    dopis(otec, "Spoločná spred prechodu", " od otca po prechode")
    cakaj(lambda: "od otca po prechode" in poznamka(tablet, "Spoločná spred prechodu")["telo"], "úprava po prechode", 60)
    s.ok("po aktualizácii sa tablet pripojí, neodoslaná poznámka príde a rodina píše ďalej")

    # Nový človek aj nové zariadenie už rovno po novom.
    babka = s.nove("babka").otvor()
    pridaj_clena(mama, babka, "Babka")
    babka.ma_poznamku("Spoločná spred prechodu", 60)
    okno = okno_ochrany(babka)
    cakaj(lambda: "celá rodina" in okno.inner_text(), "nová členka má ochranu bez ťuknutia", 60)
    s.ok("kto vstúpi do rodiny s novou ochranou, dostane ju sám")
    s.bez_chyb()


def skuska_j16(s) -> None:
    """Účet aj rodina, ktoré majú ochranu zapnutú už vo vydanej verzii, prejdú na túto: nič sa nestratí, ochrana ostane a píše sa ďalej aj popri staršej verzii."""
    zacni_v_starej(s)
    mama = s.nove("mama").otvor()
    mama.zacni()
    mama.rychly_zapis("Spred ochrany\nprvé telo")
    okno = okno_ochrany(mama)
    okno.get_by_role("button", name="Zapnúť novú ochranu").click()
    cakaj(lambda: "Tvoj účet ju má" in okno.inner_text(), "ochrana zapnutá vo vydanej verzii", 40)
    mama.zavri_okno()
    zaloz_rodinu(mama, "Mama", "Doma")
    otec = s.nove("otec").otvor()
    pridaj_clena(mama, otec, "Otec")
    tablet = s.nove("tablet", telefon=False).otvor()
    pripoj_zariadenie(mama, tablet)
    mama.zavri_okno() if mama.s.get_by_role("dialog").count() else None
    mama.rychly_zapis("Spoločná\ntelo")
    mama.otvor_poznamku("Spoločná")
    mama.menu("Ukázať rodine")
    mama.vidi("Vidí rodina")
    mama.zavri_poznamku()
    mama.chod("nakupy")
    mama.pridaj_vec("mlieko")
    for z in (otec, tablet):
        z.ma_poznamku("Spoločná", 60)
    tablet.ma_poznamku("Spred ochrany", 60)
    for z in (mama, otec, tablet):
        z.vsetko_odoslane()
        z.s.evaluate("navigator.serviceWorker.ready.then(() => 1)")
        cakaj(lambda: z.s.evaluate("caches.keys().then((k) => k.length)") >= 2, "aplikácia je uložená")  # noqa: B023
    # Čo v starej verzii ešte neodišlo.
    mama.siet("odpojena")
    mama.chod("poznamky")
    mama.rychly_zapis("Neodoslaná\nzo starej verzie")

    server(s, NOVA)
    nasad(zostava(s, NOVA))
    otec.chod("poznamky")
    dopis(otec, "Spoločná", " od otca zo staršej aplikácie")
    otec.vsetko_odoslane()
    s.ok(f"aplikácia {STARA} so zapnutou ochranou pracuje ďalej s novým serverom")
    mama.siet("ide")
    for z in (mama, tablet):
        stiahni_novu(z)
        otvor_vo_verzii(z, NOVA)
    for z in (mama, tablet):
        for nazov in ("Spred ochrany", "Spoločná", "Neodoslaná"):
            z.ma_poznamku(nazov, 60)
        cakaj(lambda: "od otca zo staršej aplikácie" in poznamka(z, "Spoločná")["telo"], "otcova úprava v novej verzii", 60)  # noqa: B023
    mama.chod("nakupy")
    s.over("Mlieko" in mama.veci(), "nákup ostal")
    okno = okno_ochrany(mama)
    cakaj(lambda: "celá rodina" in okno.inner_text(), "ochrana účtu aj rodiny ostala zapnutá", 40)
    mama.zavri_okno()
    s.ok("po aktualizácii je všetko tam, kde bolo, aj neodoslaná poznámka, a ochrana ostala")

    mama.chod("poznamky")
    dopis(mama, "Spoločná", " a od mamy z novej")
    cakaj(lambda: "a od mamy z novej" in poznamka(otec, "Spoločná")["telo"], "úprava z novej verzie v staršej", 60)
    stiahni_novu(otec)
    otvor_vo_verzii(otec, NOVA)
    babka = s.nove("babka").otvor()
    pridaj_clena(mama, babka, "Babka")
    babka.ma_poznamku("Spoločná", 60)
    for z in (mama, otec, tablet, babka):
        z.vsetko_odoslane()
    s.ok("staršia a nová verzia si rozumejú a do rodiny sa dá vstúpiť")
    s.bez_chyb()


CASTI = [skuska_j12, skuska_j13, skuska_j14, skuska_j15, skuska_j16]
