# SPDX-License-Identifier: MPL-2.0
"""Skúšky aktualizácie (časti j2 až j11): nikdy nezmazať dáta, nikdy neprerušiť činnosť
(docs/prevadzka/vydanie.md). Beží v skutočnom Chrome nad skutočným serverom, spúšťa ich skusky.py."""

from __future__ import annotations

import re
import subprocess
import time
from pathlib import Path

from zariadenie import KOREN, SYNC, WEB, Zariadenie, cakaj, ovladaj

MINUTA = 60_000


def zostava(s, verzia: str, druh: str = "", kluc: str = "") -> Path:
    """Zostava inej verzie; v jednom behu sa každá stavia len raz."""
    kam = s.priecinok / f"zostava-{verzia}{druh}{'-odkazy' if kluc else ''}"
    if not kam.exists():
        subprocess.run(["node", str(KOREN / "skusky/zostav.mjs"), str(kam), SYNC, verzia, kluc, *([druh] if druh else [])], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    return kam


def nasad(kam: Path) -> None:
    ovladaj("web", kam=str(kam))


def pripravene(s, meno: str = "telefon", **volby) -> Zariadenie:
    """Účet a pomocný skript, ktorý už stránku riadi (druhé otvorenie)."""
    z = s.nove(meno, **volby).otvor()
    z.zacni()
    z.s.evaluate("navigator.serviceWorker.ready.then(() => 1)")
    cakaj(lambda: z.s.evaluate("caches.keys().then((k) => k.length)") >= 2, "aplikácia je uložená v zariadení")
    z.s.reload()
    z.s.get_by_role("heading", name="Poznámky", exact=True).wait_for()
    return z


def stiahni_novu(z: Zariadenie, strana=None) -> None:
    """Prehliadač zistí a stiahne novú verziu; tá potom čaká."""
    (strana or z.s).evaluate("""navigator.serviceWorker.getRegistration().then(async (r) => {
      await r.update()
      for (let i = 0; i < 300 && !r.waiting; i++) await new Promise((h) => setTimeout(h, 100))
      if (!r.waiting) throw new Error('nová verzia sa nestiahla')
    })""")


# Človek aplikáciu na `ms` odložil a vrátil sa. Posunú sa len hodiny stránky a ohlási sa zmena viditeľnosti.
ODLOZ = """(ms) => {
  if (!window.__cas) {
    const d = Date.now.bind(Date)
    window.__cas = { posun: 0, skryta: false }
    Date.now = () => d() + window.__cas.posun
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (window.__cas.skryta ? 'hidden' : 'visible') })
  }
  const zmen = (skryta) => { window.__cas.skryta = skryta; document.dispatchEvent(new Event('visibilitychange')) }
  zmen(true)
  window.__cas.posun += ms
  zmen(false)
}"""


def odloz(z: Zariadenie, minut: float = 20, strana=None) -> None:
    (strana or z.s).evaluate(ODLOZ, minut * MINUTA)


# Prevzatie sa len zaznamená a nevykoná. Tak sa v jednom okne dá skúsiť veľa stavov za sebou.
ZAZNAMENAJ = """() => {
  window.__prevzatia = 0
  const posli = ServiceWorker.prototype.postMessage
  ServiceWorker.prototype.postMessage = function (co, ...a) {
    if (co === 'prevezmi') return void window.__prevzatia++
    return posli.call(this, co, ...a)
  }
}"""


def pokus(z: Zariadenie, strana=None) -> int:
    """Dlhý odchod a návrat; koľkokrát sa aplikácia chcela sama obnoviť."""
    strana = strana or z.s
    strana.evaluate("() => { window.__prevzatia = 0; sessionStorage.removeItem('poznamkovnik-aktualizacia') }")
    odloz(z, strana=strana)
    strana.wait_for_timeout(1_800)
    return strana.evaluate("window.__prevzatia")


def neprerusi(s, z: Zariadenie, co: str, strana=None) -> None:
    s.over(pokus(z, strana) == 0, f"neprerušila sa činnosť: {co}")


def v_pokoji(z: Zariadenie, co: str) -> None:
    """Protiskúška: po skončení činnosti by sa aplikácia obnovila. Bez nej by „neprerušila“ nič nedokazovalo."""
    cakaj(lambda: pokus(z) == 1, f"po skončení ({co}) sa nová verzia použije sama", 25)
    # Zmarený pokus po piatich sekundách vzdá a aplikácia sa dá ďalej ovládať.
    cakaj(lambda: not z.s.evaluate("document.getElementById('app').inert"), "obrazovka sa dá ovládať", 10)


DRZ = """(meno) => {
  const [trieda, funkcia] = meno.split('.')
  const ciel = trieda === 'window' ? window : window[trieda].prototype
  const povodna = ciel[funkcia]
  let pusti
  const brana = new Promise((h) => (pusti = h))
  ciel[funkcia] = async function (...a) { await brana; return povodna.apply(this, a) }
  window.__pusti = () => { ciel[funkcia] = povodna; pusti() }
}"""


def skuska_j2(s) -> None:
    """Každá činnosť má vlastnú skúšku: počas nej sa aplikácia sama neobnoví, po nej áno."""
    z = pripravene(s)
    z.rychly_zapis("Prvá\nText poznámky.")
    z.rychly_zapis("Druhá\nIný text.")
    nasad(zostava(s, "0.1.1"))
    stiahni_novu(z)
    z.s.evaluate(ZAZNAMENAJ)
    v_pokoji(z, "zoznam poznámok")

    # 1. písanie a kurzor
    z.otvor_poznamku("Prvá")
    v_pokoji(z, "čítanie otvorenej poznámky")
    z.editor().click()
    z.s.keyboard.type("Píšem ")
    neprerusi(s, z, "písanie v poznámke")
    neprerusi(s, z, "kurzor v poznámke, aj keď človek chvíľu nepíše")
    z.s.evaluate("document.activeElement.blur()")
    v_pokoji(z, "písanie")
    z.zavri_poznamku()
    hladanie = z.s.locator("#hladat-poznamky")
    hladanie.click()
    neprerusi(s, z, "kurzor v poli na hľadanie")
    hladanie.fill("druha")
    z.s.evaluate("document.activeElement.blur()")
    neprerusi(s, z, "vyplnené hľadanie bez kurzora")
    z.tl("Vymazať hľadanie").click()
    z.s.evaluate("document.activeElement?.blur()")
    v_pokoji(z, "hľadanie")

    # 2. okná, ponuky a otázky
    z.tl("Zapísať").first.click()
    z.s.get_by_label("Čo si chceš zapísať?").wait_for()
    neprerusi(s, z, "rýchly zápis")
    z.zavri_okno()
    z.tl("Nový zošit").click()
    neprerusi(s, z, "otvorené okno")
    z.zavri_okno()
    z.tl("Ďalšie možnosti").last.click()
    neprerusi(s, z, "otvorená ponuka")
    z.s.keyboard.press("Escape")
    z.s.evaluate("document.activeElement?.blur()")
    z.chod("nastavenia")
    z.tl("Zmazať účet").click()
    neprerusi(s, z, "rozpísaná otázka (zmazanie účtu)")
    z.zavri_okno()
    v_pokoji(z, "okná")

    # 3. nákup
    z.chod("nakupy")
    z.pridaj_vec("mlieko", "chlieb")
    z.s.evaluate("document.activeElement?.blur()")
    v_pokoji(z, "nákupný zoznam")
    pole = z.s.get_by_role("textbox", name="Pridať na zoznam").locator("visible=true").first
    pole.fill("masl")
    z.s.evaluate("document.activeElement?.blur()")
    neprerusi(s, z, "rozpísaná vec na nákup bez kurzora")
    pole.fill("")
    z.s.evaluate("document.activeElement?.blur()")
    z.tl("Ísť nakupovať").click()
    cakaj(lambda: z.s.url.endswith("/obchod"), "režim v obchode")
    neprerusi(s, z, "nákup v obchode")
    s.over(z.s.get_by_text("Je tu nová verzia").count() == 0 or z.s.evaluate("window.__prevzatia") == 0, "v obchode sa ani po návrate nič neobnoví")
    z.s.go_back()
    v_pokoji(z, "obchod")

    # 4. párovanie, fotoaparát a záchranný kód
    z.ukaz_kod("zariadenie")
    neprerusi(s, z, "párovanie zariadenia (ukázaný kód)")
    z.zavri_okno()
    z.tl("Pridať moje zariadenie").click()
    z.tl("Nasnímať kód").click()
    z.s.locator("video").wait_for()
    neprerusi(s, z, "snímanie QR kódu")
    z.zavri_okno()
    z.chod("nastavenia")
    z.tl(re.compile("^Záchranný kód"), presne=False).click()
    z.s.get_by_role("dialog").wait_for()
    neprerusi(s, z, "pohľad na záchranný kód")
    z.zavri_okno()
    v_pokoji(z, "záchranný kód")

    # 5. tlač, export, dovoz, fotka
    z.s.evaluate("dispatchEvent(new Event('beforeprint'))")
    neprerusi(s, z, "tlač")
    z.s.evaluate("dispatchEvent(new Event('afterprint'))")
    with z.s.expect_download() as stiahnute:
        z.tl(re.compile("^Stiahnuť všetky poznámky"), presne=False).click()
    subor = s.priecinok / "vyvoz.zip"
    stiahnute.value.save_as(subor)
    with z.s.expect_file_chooser() as vyber:
        z.tl("Vrátiť poznámky zo súboru").click()
    neprerusi(s, z, "výber súboru")
    z.s.evaluate(DRZ, "Blob.arrayBuffer")
    vyber.value.set_files(str(subor))
    neprerusi(s, z, "dovoz zo súboru")
    z.s.evaluate("window.__pusti()")
    v_pokoji(z, "dovoz")

    from PIL import Image

    fotka = s.priecinok / "fotka.png"
    Image.new("RGB", (800, 600), (90, 140, 110)).save(fotka)
    z.chod("poznamky")
    z.otvor_poznamku("Prvá")
    z.s.evaluate(DRZ, "window.createImageBitmap")
    z.s.locator("input[type=file]").first.set_input_files(str(fotka))
    neprerusi(s, z, "pridávanie fotky")
    z.s.evaluate("window.__pusti()")
    z.s.locator(".fotky img").wait_for()
    v_pokoji(z, "fotka")
    z.zavri_poznamku()
    z.chod("nastavenia")
    z.s.evaluate(DRZ, "Blob.arrayBuffer")
    with z.s.expect_download() as stiahnute:
        z.tl(re.compile("^Stiahnuť všetky poznámky"), presne=False).click()
        neprerusi(s, z, "export do súboru")
        z.s.evaluate("window.__pusti()")
    v_pokoji(z, "export")

    # 6. odosielanie
    z.vsetko_odoslane() if z.s.get_by_label(re.compile("odoslané")).count() else None
    z.siet("hlucha")
    z.rychly_zapis("Odchádza")
    cakaj(lambda: z.s.get_by_label(re.compile(r"Odosiela sa|Synchronizuje|1\szmena")).count() > 0, "práve sa odosiela")
    neprerusi(s, z, "odosielanie zmien")
    z.siet("ide")
    z.vsetko_odoslane()
    v_pokoji(z, "odosielanie")

    # 7. iné okno toho istého prehliadača
    z.chod("poznamky")
    z.otvor_poznamku("Prvá")
    z.editor().click()
    druhe = z.ctx.new_page()
    druhe.goto(f"{WEB}/")
    druhe.get_by_role("button", name="Otvoriť tu").wait_for()
    druhe.evaluate(ZAZNAMENAJ)
    neprerusi(s, z, "kurzor v poznámke v inom okne", druhe)
    z.s.evaluate("document.activeElement.blur()")
    s.over(pokus(z, druhe) == 1, "keď je pokoj vo všetkých oknách, nová verzia sa smie použiť")
    druhe.close()
    s.bez_chyb()


def skuska_j3(s) -> None:
    """Samočinné použitie: tá istá obrazovka, to isté miesto, žiadna slučka; pri štarte bez otázky."""
    z = pripravene(s)
    z.tl("Nový zošit").click()
    z.s.get_by_label("Názov", exact=True).fill("Záhrada")
    z.tl("Uložiť").click()
    for i in range(25):
        z.rychly_zapis(f"Poznámka {i:02d}\nText číslo {i}.")
    zosit = z.s.get_by_role("button", name=re.compile("^Záhrada"))
    s.over(zosit.count() > 0, "vybraný je nový zošit s dlhým zoznamom")
    posun = "(() => { const p = [...document.querySelectorAll('#app *')].find((e) => e.scrollTop > 0); return p ? Math.round(p.scrollTop) : 0 })()"
    z.s.locator(".poznamky section.zoznam .harok li").nth(20).scroll_into_view_if_needed()
    z.s.wait_for_timeout(300)
    kde, pocet, adresa = z.s.evaluate(posun), len(z.poznamky()), z.s.url
    s.over(kde > 200, f"zoznam je posunutý o {kde} bodov")
    nasad(zostava(s, "0.1.1"))
    stiahni_novu(z)
    z.s.get_by_text("Je tu nová verzia").wait_for(timeout=20_000)
    s.ok("počas používania sa nová verzia len ponúkne")
    odloz(z, 5)
    z.s.wait_for_timeout(1_500)
    s.over(z.s.evaluate("!!window.__cas"), "krátky odchod stránku neobnoví")
    z.s.evaluate("document.querySelector('.poznamky .posun').scrollTop = 1e6")
    z.s.wait_for_timeout(300)
    kde = z.s.evaluate(posun)
    nacitani = []
    z.s.on("load", lambda _: nacitani.append(1))
    odloz(z, 20)
    cakaj(lambda: z.s.evaluate("!window.__cas"), "stránka sa sama obnovila", 15)
    cakaj(lambda: len(z.poznamky()) == pocet, "zoznam po obnovení")
    # Oznam o novej verzii pridáva zoznamu dole miesto. Po obnovení nesvieti, takže kto bol celkom dole, je zase dole, nie na začiatku.
    najviac = "(() => { const p = document.querySelector('.poznamky .posun'); return Math.round(p.scrollHeight - p.clientHeight) })()"
    cakaj(lambda: abs(z.s.evaluate(posun) - min(kde, z.s.evaluate(najviac))) <= 2, f"zoznam je na tom istom mieste ({kde})")
    s.over(z.s.url == adresa and zosit.get_attribute("aria-pressed") == "true", "po dlhšom čase na pozadí sa použila sama; tá istá obrazovka, zošit aj miesto")
    z.s.wait_for_timeout(3_000)
    odloz(z, 20)
    z.s.wait_for_timeout(2_000)
    s.over(len(nacitani) == 1, "stránka sa obnovila práve raz, žiadna slučka")
    z.chod("nastavenia")
    cakaj(lambda: "Verzia 0.1.1" in z.text(), "beží nová verzia")
    s.ok("beží nová verzia")
    z.tl("Skontrolovať novú verziu").click()
    z.s.get_by_text("Máš najnovšiu verziu.").wait_for()
    s.ok("„Skontrolovať novú verziu“ povie, že je najnovšia")

    # Pri štarte: verzia stiahnutá minule sa použije bez otázky a skôr, než človek niečo uvidí.
    nasad(zostava(s, "0.1.2"))
    z.tl("Skontrolovať novú verziu").click()
    z.s.get_by_text("Nová verzia je stiahnutá.").wait_for(timeout=40_000)
    s.over(z.tl("Použiť").first.is_visible(), "„Skontrolovať novú verziu“ stiahne novú a ponúkne „Použiť“")
    z.zatvor()
    z.otvor("/#/nastavenia")
    cakaj(lambda: "Verzia 0.1.2" in z.text(), "po otvorení beží 0.1.2", 20)
    s.over(z.s.get_by_text("Je tu nová verzia").count() == 0, "pri štarte sa stiahnutá verzia použila sama")
    z.tl("Čo je nové").click() if z.tl("Čo je nové").count() else None

    # Bez internetu odpovie pravdivo a všetko funguje.
    nasad(Path("/neexistuje"))
    z.s.reload()
    cakaj(lambda: "Verzia 0.1.2" in z.text(), "nastavenia bez internetu")
    z.tl("Skontrolovať novú verziu").click()
    z.s.get_by_text("Nie je internet.").wait_for(timeout=20_000)
    s.ok("bez internetu to povie a ďalej funguje")
    s.bez_chyb()


def skuska_j4(s) -> None:
    """Pri štarte v druhom okne sa nová verzia neprevezme, kým je človek v prvom uprostred práce."""
    z = pripravene(s)
    z.rychly_zapis("Rozpísaná\nÚvod.")
    nasad(zostava(s, "0.1.1"))
    stiahni_novu(z)
    z.otvor_poznamku("Rozpísaná")
    z.editor().click()
    z.s.keyboard.press("Control+End")
    z.s.keyboard.type(" Píšem ďalej")
    druhe = z.ctx.new_page()
    druhe.goto(f"{WEB}/")
    druhe.get_by_role("button", name="Otvoriť tu").wait_for()
    druhe.wait_for_timeout(2_000)
    caka = "navigator.serviceWorker.getRegistration().then((r) => !!r.waiting)"
    s.over(z.s.evaluate(caka), "kým človek v prvom okne píše, druhé novú verziu neprevzalo")
    z.s.keyboard.type(" a ešte")
    s.over(z.telo().endswith("Píšem ďalej a ešte"), "písanie v prvom okne ide ďalej")
    druhe.close()

    # Prvé okno je v pokoji: druhé pri otvorení prevezme novú verziu a prvé beží ďalej aj so svojimi súbormi.
    z.zavri_poznamku()
    z.s.evaluate("window.__stare = 1")
    # Ešte minútu po poslednom písmene sa berie, že človek píše.
    odloz(z, 3)
    z.s.wait_for_timeout(500)
    druhe = z.ctx.new_page()
    druhe.goto(f"{WEB}/")
    druhe.get_by_role("button", name="Otvoriť tu").wait_for()
    cakaj(lambda: not z.s.evaluate(caka), "druhé okno prevzalo novú verziu", 20)
    s.over(z.s.evaluate("window.__stare") == 1, "prvé okno sa samo neobnovilo")
    z.s.get_by_text("Je tu nová verzia").first.wait_for(timeout=20_000)
    z.rychly_zapis("Zo staršej verzie")
    z.otvor_poznamku("Zo staršej verzie")
    s.ok("staré okno po prevzatí novej verzie ďalej zapisuje a otvorí aj časti, ktoré si načíta až teraz")
    druhe.close()
    z.zavri_poznamku()
    z.tl("Použiť").click()
    cakaj(lambda: z.s.evaluate("window.__stare") is None, "prvé okno prešlo na novú verziu", 20)
    z.ma_poznamku("Zo staršej verzie")
    z.ma_poznamku("Rozpísaná")
    s.ok("po prechode sú v zozname obe poznámky")
    s.bez_chyb()


def skuska_j5(s) -> None:
    """Nová verzia, ktorá sa po prevzatí nespustí: človek sa dostane k poznámkam a ďalšia oprava príde sama."""
    z = pripravene(s)
    z.rychly_zapis("Pred pokazenou\nDôležitý text.")
    z.vsetko_odoslane() if z.s.get_by_label(re.compile("odoslané")).count() else None
    nasad(zostava(s, "0.1.1", "pokazena"))
    stiahni_novu(z)
    z.zatvor()
    z.otvor()
    z.s.get_by_role("heading", name="Poznámkovník sa nespustil").wait_for(timeout=40_000)
    s.over("nič sa nezmazalo" in z.text() and "Neodinštaluj" in z.text(), "namiesto prázdnej stránky je vysvetlenie, čo robiť a čo nie")
    z.fot(str(s.priecinok / "zachrana.png"))
    z.tl("Použiť predošlú verziu").click()
    z.s.get_by_role("heading", name="Poznámky", exact=True).wait_for(timeout=30_000)
    z.ma_poznamku("Pred pokazenou")
    z.rychly_zapis("Po záchrane")
    s.ok("„Použiť predošlú verziu“ otvorí poznámky a dá sa písať")
    nasad(Path("/neexistuje"))
    z.zatvor()
    z.otvor()
    z.ma_poznamku("Po záchrane")
    s.ok("predošlá verzia sa otvorí aj po reštarte a bez internetu")
    nasad(zostava(s, "0.1.2"))
    stiahni_novu(z)
    z.zatvor()
    z.otvor("/#/nastavenia")
    cakaj(lambda: "Verzia 0.1.2" in z.text(), "oprava sa použije sama pri štarte", 25)
    z.chod("poznamky")
    z.ma_poznamku("Pred pokazenou")
    z.ma_poznamku("Po záchrane")
    s.ok("opravená verzia príde sama a obe poznámky sú na mieste")

    # Človek ostal na pokazenej: „Skúsiť znova“ nájde opravu aj bez predošlej verzie.
    nasad(zostava(s, "0.1.3", "pokazena"))
    stiahni_novu(z)
    z.zatvor()
    z.otvor()
    z.s.get_by_role("heading", name="Poznámkovník sa nespustil").wait_for(timeout=40_000)
    nasad(zostava(s, "0.1.4"))
    z.tl("Skúsiť znova").click()
    z.s.get_by_role("heading", name="Poznámky", exact=True).wait_for(timeout=60_000)
    z.ma_poznamku("Po záchrane")
    s.ok("„Skúsiť znova“ z pokazenej verzie prejde rovno na opravu")

    # Android: pokazená aplikácia si opravu vypýta priamo od obalu, bez zvyšku kódu. Obal tu zastupuje náhrada.
    nasad(zostava(s, "0.1.3", "pokazena"))
    a = s.nove("android")
    a.otvor("/licencie.txt")
    a.ctx.add_init_script("""window.volania = []; let oprava = false
      window.vydajOpravu = () => (oprava = true)
      window.__TAURI_INTERNALS__ = { invoke: async (co) => { window.volania.push(co.split('aktualizacia_')[1]); return co.endsWith('zisti') ? (oprava ? { verzia: '9.0.0' } : {}) : { povolenie: true } } }""")
    a.s.goto(f"{WEB}/")
    a.s.get_by_role("heading", name="Poznámkovník sa nespustil").wait_for(timeout=30_000)
    s.over(a.tl("Použiť predošlú verziu").count() == 0, "v telefóne sa neponúka predošlá verzia, tú Android nedovolí")
    a.tl("Skontrolovať novú verziu").click()
    a.s.get_by_text("Novšiu verziu sa nepodarilo nájsť.").wait_for()
    a.s.evaluate("window.vydajOpravu()")
    a.tl("Skontrolovať novú verziu").click()
    cakaj(lambda: a.s.evaluate("window.volania") == ["zisti", "zisti", "stiahni", "nainstaluj"], "oprava sa stiahla a odovzdala systému")
    s.ok("aj pokazená aplikácia v telefóne si vie stiahnuť opravu")


def skuska_j6(s) -> None:
    """Poškodené alebo nedokončené stiahnutie novej verzie bežiacu verziu nepokazí."""
    import shutil

    z = pripravene(s)
    z.rychly_zapis("Pôvodná")
    dobra = zostava(s, "0.1.1")
    zla = s.priecinok / "zostava-poskodena"
    shutil.copytree(dobra, zla)
    kod = next((zla / "assets").glob("index-*.js"))
    kod.write_bytes(kod.read_bytes()[:-1000])
    nasad(zla)
    z.chod("nastavenia")
    z.tl("Skontrolovať novú verziu").click()
    z.s.get_by_text("Teraz sa to nedá zistiť.").wait_for(timeout=40_000)
    s.over(z.s.get_by_text("Je tu nová verzia").count() == 0, "poškodenú verziu neponúkne a povie, že sa to nedá zistiť")
    kod.unlink()
    z.tl("Skontrolovať novú verziu").click()
    z.s.get_by_text("Teraz sa to nedá zistiť.").wait_for(timeout=40_000)
    nasad(Path("/neexistuje"))
    z.zatvor()
    z.otvor("/#/nastavenia")
    cakaj(lambda: "Verzia 0.1.0" in z.text(), "stará verzia sa otvorí aj bez internetu", 25)
    z.chod("poznamky")
    z.ma_poznamku("Pôvodná")
    s.ok("po poškodenom aj chýbajúcom súbore beží stará verzia ďalej, aj bez internetu")
    nasad(dobra)
    stiahni_novu(z)
    z.zatvor()
    z.otvor("/#/nastavenia")
    cakaj(lambda: "Verzia 0.1.1" in z.text(), "celá verzia sa potom použije", 25)
    s.ok("keď je nová verzia na serveri celá, použije sa")
    s.bez_chyb()


def schema(z: Zariadenie) -> tuple[int, list[str]]:
    """Číslo schémy úložiska a jeho obchody, prečítané mimo aplikácie."""
    v = z.s.evaluate("""async () => {
      const db = await new Promise((s, z) => { const r = indexedDB.open('poznamkovnik'); r.onsuccess = () => s(r.result); r.onerror = () => z(r.error) })
      const von = [db.version, [...db.objectStoreNames]]
      db.close()
      return von
    }""")
    return v[0], v[1]


def otvor_vo_verzii(z: Zariadenie, verzia: str) -> None:
    z.zatvor()
    z.otvor("/#/nastavenia")
    cakaj(lambda: f"Verzia {verzia}" in z.text(), f"{z.meno}: beží {verzia}", 30)
    z.chod("poznamky")


def pripoj(stare: Zariadenie, nove: Zariadenie) -> None:
    nove.tl("Už Poznámkovník používam").click()
    nove.tl(re.compile("^Moje"), presne=False).click()
    stare.ukaz_kod("zariadenie")
    nove.nastav_kameru(stare)
    nove.tl("Nasnímať kód").click()
    stare.opis_kod(nove.kontrolny_kod())
    nove.opis_druhy_kod(stare.druhy_kod())
    stare.pripojene()
    nove.pripojene()


def skuska_j7(s) -> None:
    """Skúška vydania: stará verzia s dátami, nová s novším úložiskom na tej istej adrese, dve verzie naraz a návrat späť."""
    telefon = pripravene(s)
    telefon.rychly_zapis("Zo starej verzie\nText zo starej.")
    telefon.chod("nakupy")
    telefon.pridaj_vec("mlieko")
    tablet = s.nove("tablet", telefon=False).otvor()
    pripoj(telefon, tablet)
    tablet.ma_poznamku("Zo starej verzie")
    tablet.s.evaluate("navigator.serviceWorker.ready.then(() => 1)")
    s.over(schema(telefon)[0] == 1, "stará verzia má prvú schému úložiska")

    # Telefón prejde na novú verziu, tablet ostáva v starej.
    nasad(zostava(s, "0.2.0", "schema"))
    telefon.chod("poznamky")
    stiahni_novu(telefon)
    otvor_vo_verzii(telefon, "0.2.0")
    cislo, obchody = schema(telefon)
    s.over(cislo == 2 and "novinka" in obchody, "nová verzia posunula úložisko")
    telefon.ma_poznamku("Zo starej verzie")
    telefon.otvor_poznamku("Zo starej verzie")
    telefon.editor().click()
    telefon.s.keyboard.press("Control+End")
    telefon.s.keyboard.type(" Doplnené v novej.")
    telefon.zavri_poznamku()
    telefon.rychly_zapis("Z novej verzie")
    tablet.ma_poznamku("Z novej verzie")
    tablet.rychly_zapis("Z tabletu v starej")
    telefon.ma_poznamku("Z tabletu v starej")
    tablet.otvor_poznamku("Zo starej verzie")
    cakaj(lambda: tablet.telo().endswith("Doplnené v novej."), "úprava z novej verzie v starej")
    tablet.zavri_poznamku()
    s.ok("dve zariadenia s rôznou verziou si vymenili poznámky oboma smermi")

    # Dve okná: staré drží aplikáciu otvorenú, nové s novším úložiskom ho nesmie prepnúť pod rukami.
    tablet.s.reload()
    tablet.s.get_by_role("heading", name="Poznámky", exact=True).wait_for()
    tablet.otvor_poznamku("Z tabletu v starej")
    tablet.editor().click()
    tablet.s.keyboard.type("Píšem v starom okne")
    stiahni_novu(tablet)
    druhe = tablet.ctx.new_page()
    druhe.goto(f"{WEB}/#/poznamky")
    druhe.get_by_role("button", name="Otvoriť tu").wait_for()
    tablet.s.keyboard.type(" a ďalej")
    cakaj(lambda: "Píšem v starom okne a ďalej" in tablet.telo(), "text v starom okne")
    s.over(schema(tablet)[0] == 1, "kým je staré okno otvorené, úložisko ostáva v starej schéme a písanie ide ďalej")
    tablet.s.evaluate("document.activeElement.blur()")
    tablet.vsetko_odoslane()
    tablet.s.close()
    tablet.s = druhe
    # Stránka sa po prevzatí obnoví ešte raz sama; ďalšie načítanie presne vtedy by v prehliadači, ktorý riadi skúška, viselo.
    druhe.reload()
    cakaj(lambda: schema(tablet)[0] == 2 and druhe.get_by_role("heading", name="Poznámky", exact=True).count() == 1, "nová verzia v druhom okne", 30)
    tablet.ma_poznamku("Z tabletu v starej")
    s.over(schema(tablet)[0] == 2, "po zatvorení starého okna nové prevezme úložisko so všetkým")

    # Bez internetu v novej verzii a návrat na predošlú verziu webu (v Cloudflare „Rollback“).
    telefon.bez_siete()
    telefon.rychly_zapis("Bez internetu v novej")
    nasad(zostava(s, "0.1.0"))
    telefon.so_sietou()
    stiahni_novu(telefon)
    otvor_vo_verzii(telefon, "0.1.0")
    s.over(schema(telefon)[0] == 2, "po návrate beží stará verzia nad novším úložiskom")
    for nazov in ("Zo starej verzie", "Z novej verzie", "Z tabletu v starej", "Bez internetu v novej"):
        telefon.ma_poznamku(nazov)
    telefon.otvor_poznamku("Zo starej verzie")
    s.over(telefon.telo().endswith("Doplnené v novej."), "stará verzia ukáže celý text")
    telefon.zavri_poznamku()
    telefon.rychly_zapis("Po návrate")
    tablet.ma_poznamku("Po návrate")
    tablet.ma_poznamku("Bez internetu v novej")
    s.over(telefon.databaza("novinka") == [{"kluc": 1, "hodnota": {"id": 1, "text": "údaj novej verzie"}}], "čo pridala novšia verzia, ostalo")

    # Opravené vydanie.
    nasad(zostava(s, "0.2.1", "schema"))
    stiahni_novu(telefon)
    otvor_vo_verzii(telefon, "0.2.1")
    for nazov in ("Zo starej verzie", "Z novej verzie", "Bez internetu v novej", "Po návrate"):
        telefon.ma_poznamku(nazov)
    telefon.chod("nakupy")
    cakaj(lambda: "mlieko" in [v.lower() for v in telefon.veci()], "nákup po opravenom vydaní")
    s.ok("po opravenom vydaní je všetko na mieste")
    s.bez_chyb()


def skuska_j8(s) -> None:
    """Úložisko, ktoré stará verzia nevie čítať, a núdzová brzda `aplikacia_min`."""
    z = pripravene(s)
    z.rychly_zapis("Dôležitá\nText.")
    z.vsetko_odoslane()
    nasad(zostava(s, "0.3.0", "citatel"))
    stiahni_novu(z)
    otvor_vo_verzii(z, "0.3.0")
    z.rychly_zapis("Z verzie 0.3")
    nasad(zostava(s, "0.1.0"))
    stiahni_novu(z)
    z.zatvor()
    z.otvor()
    z.s.get_by_role("heading", name="Treba novšiu verziu").wait_for(timeout=30_000)
    s.over("Nič sa nezmazalo" in z.text(), "stará verzia povie, že úložisko nevie čítať, a že sa nič nezmazalo")
    z.tl("Skontrolovať novú verziu").click()
    z.s.get_by_text("Máš najnovšiu verziu.").wait_for()
    z.fot(str(s.priecinok / "treba-novsiu.png"))
    s.over(schema(z)[0] == 2 and len(z.databaza("dokumenty")) > 1, "úložisko ostalo nedotknuté")
    nasad(zostava(s, "0.3.1", "citatel"))
    z.tl("Skontrolovať novú verziu").click()
    z.s.get_by_role("heading", name="Poznámky", exact=True).wait_for(timeout=40_000)
    z.ma_poznamku("Dôležitá")
    z.ma_poznamku("Z verzie 0.3")
    s.ok("tlačidlom sa prešlo na novšiu verziu a obe poznámky sú tam")

    # Núdzová brzda: server odmietne staršiu aplikáciu, tá píše ďalej do zariadenia a po aktualizácii všetko odošle.
    ovladaj("novy", nastavenia={"APLIKACIA_MIN": "0.4.0"})
    z.s.reload()
    z.s.get_by_text("Stará verzia").first.wait_for(timeout=30_000)
    z.rychly_zapis("Pod brzdou")
    z.ma_poznamku("Pod brzdou")
    s.ok("pod núdzovou brzdou sa dá písať ďalej")
    z.s.get_by_label(re.compile("Stará verzia")).first.click()
    z.s.get_by_text("Aktualizuj aplikáciu, potom sa zmeny odošlú. Zatiaľ sú v zariadení.").wait_for()
    z.fot(str(s.priecinok / "brzda.png"))
    nasad(zostava(s, "0.4.0", "citatel"))
    z.s.get_by_role("dialog").get_by_role("button", name="Skontrolovať novú verziu").click()
    cakaj(lambda: z.s.get_by_text("Stará verzia").count() == 0 and "Poznámky" in z.text(), "po aktualizácii brzda neplatí", 60)
    z.vsetko_odoslane()
    for nazov in ("Dôležitá", "Z verzie 0.3", "Pod brzdou"):
        z.ma_poznamku(nazov)
    s.ok("tlačidlom v okne sa aplikácia aktualizovala a všetko odoslala")
    s.bez_chyb()


def skuska_j9(s) -> None:
    """„Napíš nám“: rozpísaný odkaz sa neprerušuje a aktualizáciu prežije."""
    z = pripravene(s)
    z.chod("nastavenia")
    for _ in range(7):
        z.tl("Verzia 0.1.0").click()
    z.s.get_by_role("dialog").get_by_role("button", name="Skopírovať").click()
    kluc = cakaj(lambda: z.s.evaluate("navigator.clipboard.readText()"), "kľúč autora")
    z.zavri_okno()
    nasad(zostava(s, "0.1.1", kluc=kluc))
    stiahni_novu(z)
    otvor_vo_verzii(z, "0.1.1")
    z.chod("nastavenia")
    z.tl(re.compile("^Napíš nám"), presne=False).click()
    pole = z.s.get_by_label("Čo by si chcel mať inak?").or_(z.s.get_by_role("textbox")).first
    pole.wait_for()
    nasad(zostava(s, "0.1.2", kluc=kluc))
    stiahni_novu(z)
    z.s.evaluate(ZAZNAMENAJ)
    pole.fill("Bolo by dobré mať")
    neprerusi(s, z, "písanie do „Napíš nám“")
    z.s.evaluate("document.activeElement.blur()")
    neprerusi(s, z, "rozpísaný odkaz bez kurzora")
    z.s.wait_for_timeout(1_500)
    z.zatvor()
    z.otvor("/#/nastavenia/napis")
    pole = z.s.get_by_role("textbox").first
    cakaj(lambda: pole.input_value() == "Bolo by dobré mať", "rozpísaný odkaz po aktualizácii")
    z.chod("nastavenia")
    cakaj(lambda: "Verzia 0.1.2" in z.text(), "po novom otvorení beží nová verzia a rozpísaný odkaz ostal")
    s.ok("po novom otvorení beží nová verzia a rozpísaný odkaz ostal")
    s.bez_chyb()


def skuska_j10(s) -> None:
    """Tablet v kuchyni: aplikácia ostáva otvorená celé dni, nikto z nej neodchádza a predsa sa o novej verzii dozvie."""
    z = pripravene(s, "tablet", telefon=False, hodiny=True)
    z.rychly_zapis("Na tablete")
    # Pri otvorení sa aplikácia aj prehliadač pozrú, či nie je nová verzia; na pomalšom stroji až po chvíli.
    z.s.wait_for_timeout(5_000)
    nasad(zostava(s, "0.1.1"))
    z.ctx.clock.fast_forward(60 * MINUTA)
    z.s.wait_for_timeout(2_000)
    s.over(z.s.get_by_text("Je tu nová verzia").count() == 0, "po hodine sa ešte nepýta, zbytočne nesťahuje")
    for _ in range(4):
        z.ctx.clock.fast_forward(60 * MINUTA)
        z.s.wait_for_timeout(500)
    cakaj(lambda: (z.ctx.clock.run_for(6_000), z.s.get_by_text("Je tu nová verzia").count())[1] > 0, "ponuka bez odchodu z aplikácie", 60)
    z.s.evaluate("window.__stare = 1")
    for _ in range(12):
        z.ctx.clock.fast_forward(120 * MINUTA)
        z.s.wait_for_timeout(200)
    s.over(z.s.evaluate("window.__stare") == 1, "kým je na obrazovke, sama sa neobnoví ani za celý deň")
    z.tl("Použiť").click()
    cakaj(lambda: (z.ctx.clock.run_for(500), z.s.evaluate("window.__stare"))[1] is None, "ťuknutím prejde na novú verziu", 30)
    z.ctx.clock.run_for(3_000)
    z.ma_poznamku("Na tablete")
    s.ok("po ťuknutí beží nová verzia a poznámka ostala")


# Požiadavky hneď po „prevezmi“. Chrome vtedy starý skript ukončuje; keď ho niektorá znova spustí, na výmenu zabudne,
# kým starý skript nie je pol minúty bez práce (pri pripojenom ladení, teda aj tu, navždy).
VYRUSUJ = """() => {
  const posli = ServiceWorker.prototype.postMessage
  ServiceWorker.prototype.postMessage = function (co, ...a) {
    posli.call(this, co, ...a)
    if (co === 'prevezmi') for (let ms = 0; ms < 60; ms++) setTimeout(() => void fetch(`/ikona.svg?${ms}`), ms)
  }
}"""


def otvor_nanovo(z: Zariadenie, cesta: str = "/") -> None:
    """Nová karta namiesto starej; prehliadač aj pomocný skript bežia ďalej."""
    okno, z.s = z.s, z.ctx.new_page()
    t0 = time.monotonic()
    dej = []
    zap = lambda co: dej.append(f"{(time.monotonic() - t0) * 1000:7.0f} {co}")
    cdp = z.ctx.new_cdp_session(z.s)
    cdp.on("ServiceWorker.workerVersionUpdated", lambda e: [zap(f"SW {v['versionId']} {v['runningStatus']} {v['status']}") for v in e["versions"]])
    cdp.send("ServiceWorker.enable")
    z.s.on("request", lambda r: zap(f"-> {r.url[-40:]} {r.resource_type}"))
    z.s.on("requestfinished", lambda r: zap(f"ok {r.url[-40:]}"))
    z.s.on("requestfailed", lambda r: zap(f"XX {r.url[-40:]} {r.failure}"))
    z.s.on("framenavigated", lambda f: zap(f"NAV {f.url[-30:]}"))
    z.s.on("load", lambda _: zap("LOAD"))
    import os
    rezim = os.environ["REZIM"].strip()
    try:
        if rezim in ("najprv", "bezopravy"):
            z.s.goto(WEB + cesta, timeout=60_000, wait_until="commit")
            zap("zatvaram stare")
            okno.close()
            z.s.wait_for_load_state("load", timeout=60_000)
        else:
            zap("zatvaram stare")
            okno.close()
            if int(rezim):
                time.sleep(int(rezim) / 1000)
            zap("goto")
            z.s.goto(WEB + cesta, timeout=60_000)
    except Exception as e:
        zap(f"GOTO ZLYHAL {str(e)[:80]}")
    trvalo = time.monotonic() - t0
    print(f"    goto {rezim} {trvalo:.2f} s")
    if trvalo > 6 + (0 if rezim in ("najprv", "bezopravy") else int(rezim) / 1000):
        print("ZASEKNUTE\n" + "\n".join(d for d in dej if "ikona.svg?" not in d or d.endswith("svg?0") or d.endswith("svg?59")))
        raise AssertionError("ZASEKNUTE")


def skuska_j11(s) -> None:
    """Prevzatie, do ktorého v najhoršej chvíli prídu požiadavky; a prehliadač, ktorý na prevzatie zabudne: nikto neostane visieť."""
    z = pripravene(s)
    z.rychly_zapis("Pred aktualizáciou")
    z.ctx.add_init_script(f"({VYRUSUJ})()")
    for verzia in [f"0.1.{n}" for n in range(11, 23)]:
        kam = zostava(s, verzia)
        import os
        if os.environ["REZIM"].strip() == "bezopravy":
            sw = kam / "sw.js"
            text = sw.read_text()
            novy = re.sub(r"setTimeout\((\w+), ?(UTICHNUTIE|500|5e2)\)", r"setTimeout(\1,0)", text)
            if novy == text and "setTimeout(h,0)" not in text.replace(" ", ""):
                raise AssertionError("oprava sa nenašla")
            sw.write_text(novy)
        nasad(kam)
        stiahni_novu(z)
        otvor_nanovo(z, "/#/nastavenia")
        cakaj(lambda: f"Verzia {verzia}" in z.text(), f"pri otvorení sa prevezme {verzia}", 15)
        s.ok(f"verzia {verzia} sa pri otvorení prevzala, hoci jej do toho stránka stále niečo pýtala")



CASTI = [skuska_j2, skuska_j3, skuska_j4, skuska_j5, skuska_j6, skuska_j7, skuska_j8, skuska_j9, skuska_j10, skuska_j11]
