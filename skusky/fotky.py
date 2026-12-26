# SPDX-License-Identifier: MPL-2.0
"""Fotka v poznámke pre rodinu (časti foto a foto2, rozhodnutie 0017): vloženie viacerými cestami, čo z nej vidia ostatní, celá
obrazovka, odstránenie, plné miesto a rodina, v ktorej má jeden ešte vydanú verziu 0.1.2."""

from __future__ import annotations

import base64
import io
import re
import time
from pathlib import Path

from aktualizacia import nasad, otvor_vo_verzii, stiahni_novu
from prechod import NOVA, server, zacni_v_starej, zostava
from zariadenie import Zariadenie, cakaj, pridaj_clena, pripoj_zariadenie, zaloz_rodinu

RIADKY = ["POTRAVINY U LIPY", "Chlieb 900 g          1,89", "Mlieko 1,5 %          0,99", "Maslo 250 g           2,49", "Vajcia 10 ks          3,29", "SPOLU EUR             8,66"]


def blocek(kam: Path, nabok: bool = False, farba: str = "#f6f5f0", sirka: int = 3000, vyska: int = 4000) -> bytes:
    """Bloček ako z fotoaparátu: 12 Mpx, v skrytých údajoch poloha, čas a model. `nabok`: obraz naležato a otočenie v údajoch."""
    from PIL import Image, ImageDraw, ImageFont

    obraz = Image.new("RGB", (sirka, vyska), "#7a5c3e")
    kresli = ImageDraw.Draw(obraz)
    kresli.rectangle((sirka * 0.12, vyska * 0.05, sirka * 0.88, vyska * 0.95), fill=farba)
    pismo = ImageFont.load_default(size=round(sirka / 28))
    for i, riadok in enumerate(RIADKY):
        kresli.text((sirka * 0.18, vyska * (0.1 + i * 0.07)), riadok, font=pismo, fill="#26262c")
    exif = Image.Exif()
    exif[0x0110] = "TELEFON-KANARIK"
    exif.get_ifd(0x8825).update({1: "N", 2: (48.0, 8.0, 38.0), 3: "E", 4: (17.0, 6.0, 26.0)})
    exif.get_ifd(0x8769).update({0x9003: "2026:12:24 09:41:00"})
    if nabok:
        obraz = obraz.transpose(Image.Transpose.ROTATE_90)
        exif[0x0112] = 6
    obraz.save(kam, quality=92, exif=exif)
    data = kam.read_bytes()
    assert b"TELEFON-KANARIK" in data and b"Exif" in data, "skúšobná fotka nemá skryté údaje"
    return data


def sum_(kam: Path, i: int) -> Path:
    """Najhoršie stlačiteľná fotka; vyjde blízko hornej hranice."""
    from PIL import Image

    subor = kam / f"sum-{i}.jpg"
    if not subor.exists():
        Image.effect_noise((1000, 750), 50 + i % 10).convert("RGB").save(subor, quality=85)
    return subor


def pridaj(z: Zariadenie, *subory: Path) -> None:
    z.s.locator(".detail ~ input[type=file][multiple], input[type=file][multiple]").first.set_input_files([str(x) for x in subory])


def pocet(z: Zariadenie) -> int:
    return z.s.locator(".detail .fotky li img").count()


def maju(z: Zariadenie, kolko: int, cas: float = 40) -> None:
    cakaj(lambda: pocet(z) == kolko, f"{z.meno}: {kolko} fotiek v poznámke", cas)


# Pravidlá stránky (CSP) nedovolia obrázok prečítať cez fetch, preto si skúška zapamätá, z čoho adresa vznikla.
PAMATAJ = """() => {
  if (window.__obrazky) return
  window.__obrazky = new Map()
  const vyrob = URL.createObjectURL
  URL.createObjectURL = (b) => { const a = vyrob.call(URL, b); window.__obrazky.set(a, b); return a }
}"""


# Doplnok k náhrade obalu pre Android: najprv vydá text a počet, ďalšími volaniami fotky po jednej (ObalPlugin.kt).
ZDIELANE_FOTKY = """{
  const obal = window.__TAURI_INTERNALS__
  const povodne = obal.invoke
  let text
  let caka = []
  const vydava = []
  window.zdielajFotky = (t, fotky) => ((text = t), (caka = fotky), window.zdielaj(''))
  obal.invoke = async (co, udaje) => {
    if (!co.endsWith('|vezmi_zdielane')) return povodne(co, udaje)
    if (vydava.length > 0) {
      const fotka = vydava.shift()
      // Fotka z cloudu sa z telefónu číta aj sekundy.
      await new Promise((s) => setTimeout(s, window.brzdaFotiek ?? 0))
      return { typ: 'image/jpeg', fotka }
    }
    await povodne(co, udaje)
    if (text === undefined) return {}
    vydava.push(...caka)
    const v = { zdielane: { nazov: '', text, fotiek: caka.length } }
    text = undefined
    return v
  }
}"""


def otvor_fotku(z: Zariadenie, i: int = 0):
    z.s.evaluate(PAMATAJ)
    z.s.locator(".detail .fotky li button").nth(i).click()
    okno = z.s.locator("dialog:has(.plocha)")
    okno.locator("img").wait_for()
    cakaj(lambda: okno.locator("img").evaluate("(i) => i.complete && i.naturalWidth > 0 && i.getBoundingClientRect().width > 50"), "načítaná fotka", 20)
    return okno


def obrazok(okno) -> dict:
    """Čo je naozaj na obrazovke: bajty obrázka, jeho rozmer a otočenie."""
    return okno.locator("img").evaluate("""async (i) => {
      const b = window.__obrazky.get(i.src), u = new Uint8Array(await b.arrayBuffer())
      let t = ''
      for (let k = 0; k < u.length; k += 32768) t += String.fromCharCode(...u.subarray(k, k + 32768))
      return { typ: b.type, bajtov: b.size, sirka: i.naturalWidth, vyska: i.naturalHeight, otocenie: i.style.transform, data: btoa(t) }
    }""")


# Prehliadač sám schránku ani ťahanie súboru z plochy v skúške nevyrobí; udalosť je tá istá, akú by poslal.
VLOZ = """async ([druh, mena, texty]) => {
  const d = new DataTransfer()
  for (const [meno, typ, data] of mena) d.items.add(new File([Uint8Array.from(atob(data), (c) => c.charCodeAt(0))], meno, { type: typ }))
  if (texty) d.setData('text/plain', texty)
  const kam = document.querySelector('.telo-poznamky') ?? document.body
  if (druh === 'paste') return !kam.dispatchEvent(new ClipboardEvent('paste', { clipboardData: d, bubbles: true, cancelable: true }))
  kam.dispatchEvent(new DragEvent('dragover', { dataTransfer: d, bubbles: true, cancelable: true }))
  await new Promise(requestAnimationFrame)
  const taha = !!document.querySelector('.detail.taha')
  return !kam.dispatchEvent(new DragEvent('drop', { dataTransfer: d, bubbles: true, cancelable: true })) && taha
}"""


def vloz(z: Zariadenie, druh: str, subory: list[tuple[str, str, bytes]], text: str = "") -> bool:
    return z.s.evaluate(VLOZ, [druh, [(m, t, base64.b64encode(d).decode()) for m, t, d in subory], text])


def skuska_foto(s) -> None:
    """Mama odfotí bloček a rodina ho prečíta; viac fotiek naraz, schránka, pretiahnutie, otočenie, odstránenie a plné miesto."""
    from PIL import Image

    mama = s.nove("mama").otvor()
    mama.zacni()
    zaloz_rodinu(mama, "Mama", "Doma")
    otec = s.nove("otec").otvor()
    pridaj_clena(mama, otec, "Otec")
    a, b, c = (s.priecinok / f"blocek-{i}.jpg" for i in "abc")
    blocek(a), blocek(b, nabok=True), blocek(c, farba="#dfeaf6", sirka=4000, vyska=3000)

    mama.rychly_zapis("Bloček z potravín\nna reklamáciu")
    mama.otvor_poznamku("Bloček z potravín")
    mama.tl("Ďalšie možnosti").last.click()
    s.over(mama.s.get_by_role("menuitem", name="Odfotiť").count() == 1 and mama.s.locator("input[capture=environment]").count() == 1, "na telefóne je v ponuke Odfotiť aj Pridať fotky")
    mama.s.keyboard.press("Escape")
    zaciatok = time.monotonic()
    pridaj(mama, a, b, c)
    maju(mama, 3)
    s.zmeraj("tri fotky po 12 Mpx pridané naraz", time.monotonic() - zaciatok)
    mama.s.get_by_text("Na tvojich ďalších zariadeniach bude zmenšená fotka.").wait_for()
    mama.menu("Ukázať rodine")
    mama.vidi("Vidí rodina")
    maju(mama, 3)
    s.over(mama.s.get_by_text("Rodina uvidí zmenšenú fotku. Väčšia ostáva len v tomto zariadení.").count() == 1, "pod fotkami je raz a pravdivo napísané, kto ich uvidí a čo ostáva len tu")
    mama.fot(str(s.priecinok / "foto-mama.png"))

    otec.ma_poznamku("Bloček z potravín", 60)
    riadok = otec.s.locator("[data-poznamka]").filter(has_text="Bloček z potravín")
    cakaj(lambda: riadok.locator("img").count() == 1, "fotka v zozname", 40)
    strana = riadok.locator("img").evaluate("(i) => [i.naturalWidth, i.getBoundingClientRect().width * devicePixelRatio]")
    s.over(strana[0] <= strana[1] * 1.1, f"v zozname je malý štvorec vypočítaný v zariadení, nie celá fotka: {strana}")
    otec.fot(str(s.priecinok / "foto-zoznam.png"))
    otec.otvor_poznamku("Bloček z potravín")
    maju(otec, 3)
    otec.s.get_by_text("Toto je zmenšená fotka. Väčšia je v zariadení, kde vznikla.").wait_for()
    for i, naležato in enumerate((False, False, True)):
        okno = otvor_fotku(otec, i)
        o = obrazok(okno)
        data = base64.b64decode(o.pop("data"))
        s.over(max(o["sirka"], o["vyska"]) == 1600 and (o["sirka"] > o["vyska"]) == naležato and o["bajtov"] <= 80_000, f"otec má fotku {i + 1} čitateľnú, správne otočenú a do 80 kB: {o}")
        s.over(b"Exif" not in data and b"KANARIK" not in data and not dict(Image.open(io.BytesIO(data)).getexif()), "poloha, čas ani model telefónu v nej nie sú")
        if i == 0:
            otec.fot(str(s.priecinok / "foto-cela.png"))
        okno.get_by_role("button", name="Zavrieť", exact=True).click()
        okno.wait_for(state="detached")
    okno = otvor_fotku(mama)
    cakaj(lambda: obrazok(okno)["vyska"] == 2048, "mama má pri sebe väčšiu", 20)
    velka = base64.b64decode(obrazok(okno)["data"])
    s.over(b"Exif" not in velka and b"KANARIK" not in velka, "ani väčšia fotka v mojom zariadení nemá skryté údaje")
    mama.s.keyboard.press("Escape")
    okno.wait_for(state="detached")

    # Celá obrazovka: ďalšia, priblíženie, otočenie pre všetkých, uloženie.
    okno = otvor_fotku(otec)
    plocha = okno.locator(".plocha")
    s.over(okno.get_by_text("1 / 3").count() == 1 and okno.get_by_role("button", name="Oddialiť").is_disabled(), "pri otvorení je fotka celá a vidno, ktorá z koľkých")
    sirka = lambda: okno.locator("img").evaluate("(i) => i.getBoundingClientRect().width")  # noqa: E731
    cela = sirka()
    okno.get_by_role("button", name="Priblížiť").click()
    cakaj(lambda: abs(sirka() - 1.5 * cela) < 3, "priblíženie tlačidlom", 5)
    plocha.dblclick(position={"x": 100, "y": 200})
    cakaj(lambda: abs(sirka() - cela) < 3, "dvojité ťuknutie vráti celú fotku", 5)
    plocha.dblclick(position={"x": 100, "y": 200})
    cakaj(lambda: abs(sirka() - 3 * cela) < 5, "dvojité ťuknutie priblíži", 5)
    plocha.focus()
    otec.s.keyboard.press("0")
    otec.s.keyboard.press("ArrowRight")
    cakaj(lambda: okno.get_by_text("2 / 3").count() == 1 and okno.locator("img").count() == 1, "ďalšia fotka šípkou", 5)
    okno.get_by_role("button", name="Predošlá fotka").click()
    okno.get_by_role("button", name="Otočiť doprava").click()
    cakaj(lambda: "rotate(90deg)" in obrazok(okno)["otocenie"], "otočená fotka", 10)
    with otec.s.expect_download() as d:
        okno.get_by_role("button", name="Uložiť fotku").click()
    ulozena = s.priecinok / "ulozena.jpg"
    d.value.save_as(ulozena)
    with Image.open(ulozena) as o:
        s.over(d.value.suggested_filename.endswith(".jpg") and o.format == "JPEG" and o.size == (1600, 1200), f"uložená fotka je JPEG a už otočená: {d.value.suggested_filename} {o.size}")
    otec.s.keyboard.press("Escape")
    okno.wait_for(state="detached")
    okno = otvor_fotku(mama)
    cakaj(lambda: "rotate(90deg)" in obrazok(okno)["otocenie"], "otočenie u mamy", 40)
    s.ok("otočenie od otca vidí aj mama")
    mama.s.go_back()
    okno.wait_for(state="detached")
    s.over("#/poznamky/" in mama.s.url, "tlačidlo Späť v telefóne zavrie fotku, nie poznámku")

    # Počítač: schránka a pretiahnutie, ruší sa len to, čo je obrázok.
    pocitac = s.nove("pocitac", telefon=False).otvor()
    pripoj_zariadenie(mama, pocitac)
    pocitac.ma_poznamku("Bloček z potravín", 60)
    pocitac.otvor_poznamku("Bloček z potravín")
    maju(pocitac, 3)
    pocitac.tl("Ďalšie možnosti").last.click()
    s.over(pocitac.s.get_by_role("menuitem", name="Pridať fotky").count() == 1 and pocitac.s.get_by_role("menuitem", name="Odfotiť").count() == 0, "na počítači sa Odfotiť neponúka")
    pocitac.s.keyboard.press("Escape")
    png = io.BytesIO()
    Image.new("RGB", (900, 600), "#2a6").save(png, "PNG")
    s.over(vloz(pocitac, "paste", [("image.png", "image/png", png.getvalue())]), "Ctrl + V s obrázkom")
    # Hneď za tým, kým sa prvá ešte pridáva: ďalšie počkajú a nestratia sa.
    s.over(vloz(pocitac, "drop", [("a.png", "image/png", png.getvalue()), ("b.png", "image/png", png.getvalue())]), "pri pretiahnutí je vidno, kam súbor pustiť")
    maju(pocitac, 6)
    s.ok("fotky vložené, kým sa predošlá ešte pridávala, sa nestratili")
    vloz(pocitac, "paste", [("image.png", "image/png", png.getvalue())], "vložený text")
    cakaj(lambda: "vložený text" in pocitac.telo(), "text zo schránky", 5)
    vloz(pocitac, "drop", [("cenník.pdf", "application/pdf", b"%PDF-1.4")])
    pocitac.s.get_by_text("Sem sa dajú pridať len fotky a obrázky.").wait_for()
    s.over(pocet(pocitac) == 6, "z Wordu sa vloží text, nie jeho obrázok, a PDF sa odmietne s vysvetlením")
    pridaj(pocitac, a, a, a, a, a, a)
    pocitac.s.get_by_text("V poznámke môže byť najviac 10 fotiek.").wait_for(timeout=60_000)
    maju(pocitac, 10)
    s.ok("v poznámke je najviac 10 fotiek a zvyšok sa nestratí bez slova")
    pocitac.fot(str(s.priecinok / "foto-pocitac.png"))
    maju(otec, 10, 60)

    # Odstránenie, kôš a späť k sebe. Mama je po pripájaní počítača na obrazovke Rodina.
    mama.ma_poznamku("Bloček z potravín")
    mama.otvor_poznamku("Bloček z potravín")
    okno = otvor_fotku(otec, 9)
    okno.get_by_role("button", name="Odstrániť fotku").click()
    otec.s.get_by_text("Zmizne aj ostatným a nedá sa vrátiť.").wait_for()
    otec.s.get_by_role("dialog").last.get_by_role("button", name="Odstrániť fotku").click()
    okno.wait_for(state="detached")
    for z in (otec, mama, pocitac):
        maju(z, 9, 40)
    s.ok("odstránená fotka zmizne všetkým, ostatné ostanú")
    otec.menu("Zmazať")
    mama.zavri_poznamku()
    cakaj(lambda: not any("Bloček" in p for p in mama.poznamky()), "poznámka v koši u mamy", 40)
    mama.menu("Kôš")
    # Prvá je tá naposledy zmazaná; druhá je mamina pôvodná, z ktorej vznikla rodinná.
    mama.s.get_by_role("button", name="Obnoviť: Bloček z potravín").first.click()
    mama.spat()
    otec.ma_poznamku("Bloček z potravín", 40)
    otec.otvor_poznamku("Bloček z potravín")
    maju(otec, 9)
    s.ok("poznámka z koša sa vráti všetkým aj s fotkami, hoci ju zmazal jeden a vrátil druhý")
    otec.menu("Nechať si len pre seba")
    otec.vidi("Len ja")
    maju(otec, 9)
    otvor_fotku(otec)
    s.ok("otcovi po prevzatí k sebe ostali všetky fotky, aj keď ich pridala mama")
    otec.s.keyboard.press("Escape")

    # Plné miesto: polovica z 5 MB. Texty idú ďalej.
    pocitac.zavri_poznamku()
    davka = 0
    plno = pocitac.s.get_by_text("Miesto na fotky je plné. Fotka ostala v tomto zariadení")
    while plno.count() == 0 and davka < 12:
        if davka % 2 == 0:
            if davka:
                pocitac.zavri_poznamku()
            pocitac.rychly_zapis(f"Šum {davka}\nx")
            pocitac.otvor_poznamku(f"Šum {davka}")
        predtym = pocet(pocitac)
        pridaj(pocitac, *(sum_(s.priecinok, davka * 5 + i) for i in range(5)))
        cakaj(lambda: pocet(pocitac) == predtym + 5 and pocitac.s.get_by_role("status").filter(has_text="Pridáva").count() == 0, "dávka fotiek", 60)  # noqa: B023
        pocitac.s.wait_for_timeout(300)
        davka += 1
    plno.wait_for(timeout=5_000)
    s.over(davka < 12, f"plné miesto sa ohlásilo po {davka * 5} najhorších fotkách a fotky v poznámke ostali")
    pocitac.s.get_by_text("Táto fotka je zatiaľ len tu, miesto na fotky je plné.").wait_for()
    pocitac.fot(str(s.priecinok / "foto-plno.png"))
    pocitac.zavri_poznamku()
    pocitac.rychly_zapis("Text po fotkách\nmá prednosť")
    pocitac.chod("nakupy")
    pocitac.pridaj_vec("mlieko")
    mama.ma_poznamku("Text po fotkách", 60)
    pocitac.vsetko_odoslane()
    s.ok("aj s plným miestom na fotky text aj nákup odídu a stav odosielania nehlási poruchu")

    # Android: fotky poslané z inej aplikácie. Obal tu zastupuje náhrada, skutočný skúša src-tauri/nastroje/skuska_emulator.mjs.
    from skusky import OBAL_ANDROID, WEB

    d = s.nove("android")
    d.otvor("/licencie.txt")
    d.ctx.add_init_script(OBAL_ANDROID)
    d.ctx.add_init_script(ZDIELANE_FOTKY)
    d.s.goto(WEB + "/")
    zdielaj = lambda text, *fotky: d.s.evaluate("([t, f]) => window.zdielajFotky(t, f)", [text, [base64.b64encode(f).decode() for f in fotky]])  # noqa: E731
    zdielaj("", png.getvalue())
    # Nie `zacni`: poznámka s fotkou sa otvorí hneď a zoznam sa medzitým nemusí ani ukázať.
    d.tl("Začať písať").click()
    maju(d, 1)
    s.ok("fotka zdieľaná pred prvým spustením počká a po ňom má vlastnú poznámku")
    d.zavri_poznamku()
    zdielaj("Výlet do Tatier\npre babku", a.read_bytes(), png.getvalue(), b"toto nie je fotka")
    cakaj(lambda: d.editor().count() == 1 and "pre babku" in d.telo(), "poznámka so zdieľanými fotkami", 20)
    maju(d, 2)
    d.s.get_by_text("sa nepodarilo otvoriť").first.wait_for()
    s.ok("viac zdieľaných fotiek ide do novej poznámky aj s textom; nečitateľná sa ohlási")
    d.zavri_poznamku()
    zdielaj("", b"toto nie je fotka")
    d.s.get_by_text("sa nepodarilo otvoriť").first.wait_for()
    d.zavri_poznamku()
    cakaj(lambda: len(d.poznamky()) == 2 and any("Výlet do Tatier" in x for x in d.poznamky()), "dve poznámky v zozname", 10)
    s.ok("po fotke, ktorá sa neotvorila, neostane prázdna poznámka")
    # Kto z poznámky odíde skôr, než sa fotky prečítajú, ich nájde v zozname, nie v koši.
    d.s.evaluate("window.brzdaFotiek = 1500")
    zdielaj("", a.read_bytes(), png.getvalue())
    d.s.get_by_text("Pridáva sa").first.wait_for()
    d.zavri_poznamku()
    s.over(d.s.locator(".detail .fotky img").count() == 0, "človek odišiel, kým sa fotky ešte čítali")
    d.s.wait_for_timeout(5000)
    cakaj(lambda: len(d.poznamky()) == 3, f"tri poznámky v zozname: {d.poznamky()}", 20)
    d.s.locator("[data-poznamka]").first.click()
    maju(d, 2)
    s.ok("fotky poslané z inej aplikácie sa pridajú aj po odchode z poznámky a poznámka ostane v zozname")
    s.bez_chyb()


def skuska_foto2(s) -> None:
    """Jeden z rodiny má ešte verziu 0.1.2: na väčšej fotke nespadne, nič nepokazí a po prechode ju má hneď, aj bez servera."""
    zacni_v_starej(s)
    mama = s.nove("mama").otvor()
    mama.zacni()
    zaloz_rodinu(mama, "Mama", "Doma")
    otec = s.nove("otec").otvor()
    pridaj_clena(mama, otec, "Otec")
    foto = s.priecinok / "blocek.jpg"
    blocek(foto)
    mama.rychly_zapis("Oznam zo školy\nvýlet")
    mama.otvor_poznamku("Oznam zo školy")
    mama.s.locator("input[type=file]").first.set_input_files(str(foto))
    maju_v_starej = lambda z, n: cakaj(lambda: z.s.locator(".detail .fotky img").count() == n, f"{z.meno}: {n} fotiek", 40)  # noqa: E731
    maju_v_starej(mama, 1)
    mama.menu("Ukázať rodine")
    mama.vidi("Vidí rodina")
    mama.zavri_poznamku()
    otec.ma_poznamku("Oznam zo školy", 60)
    otec.s.evaluate("navigator.serviceWorker.ready.then(() => 1)")
    cakaj(lambda: otec.s.evaluate("caches.keys().then((k) => k.length)") >= 2, "aplikácia je uložená u otca")

    server(s, NOVA)
    nasad(zostava(s, NOVA))
    stiahni_novu(mama)
    otvor_vo_verzii(mama, NOVA)
    nasad(Path("/neexistuje"))
    mama.otvor_poznamku("Oznam zo školy")
    maju(mama, 1)
    mama.s.get_by_text("Táto fotka je len v tomto zariadení. Nikto iný ju nevidí.").wait_for()
    s.ok("fotka zo starej verzie po prechode ostala a sama sa nikam neposlala")
    pridaj(mama, foto, foto)
    maju(mama, 3)
    mama.zavri_poznamku()
    mama.vsetko_odoslane()

    # Otec v 0.1.2.
    otec.otvor_poznamku("Oznam zo školy")
    cakaj(lambda: otec.s.locator(".detail .fotky .inde").count() == 3, "tri fotky, ktoré stará verzia nevie ukázať", 60)
    otec.zavri_poznamku()
    otec.zatvor()
    otec.otvor()
    otec.otvor_poznamku("Oznam zo školy")
    otec.editor().click()
    otec.s.keyboard.press("Control+End")
    otec.s.keyboard.type(" podpísané")
    otec.fot(str(s.priecinok / "foto2-stara.png"))
    otec.zavri_poznamku()
    s.over(not [r for r in otec.konzola if r.startswith("chyba stránky")], "verzia 0.1.2 s väčšou fotkou nespadla ani po reštarte a píše ďalej")
    mama.otvor_poznamku("Oznam zo školy")
    cakaj(lambda: "podpísané" in mama.telo(), "text zo starej verzie u mamy", 60)
    maju(mama, 3)
    mama.zavri_poznamku()
    # Stará verzia presunie poznámku bez fotiek; doplní ich mamin telefón.
    otec.otvor_poznamku("Oznam zo školy")
    otec.menu("Ukázať len dospelým")
    otec.vidi("Vidia dospelí")
    otec.zavri_poznamku()
    otec.vsetko_odoslane()
    cakaj(lambda: "Vidia dospelí" in mama.s.locator("[data-poznamka]").filter(has_text="Oznam zo školy").inner_text().replace("\u00a0", " "), "presunutá poznámka u mamy", 60)
    mama.otvor_poznamku("Oznam zo školy")
    maju(mama, 3)
    cakaj(lambda: mama.s.get_by_text("Dospelí uvidia zmenšenú fotku.").count() == 1, "mamin telefón doplnil fotky k presunutej poznámke", 60)
    okno = otvor_fotku(mama)
    okno.get_by_role("button", name="Ukázať aj dospelým").click()
    okno.get_by_text("Dospelí uvidia zmenšenú fotku.").wait_for()
    s.ok("starú fotku pošle až človek tlačidlom")
    mama.s.keyboard.press("Escape")
    okno.wait_for(state="detached")
    mama.zavri_poznamku()
    mama.vsetko_odoslane()
    otec.s.wait_for_timeout(3_000)
    otec.vsetko_odoslane()

    # Otec prejde na novú verziu a nemá servera; fotky už v zariadení má.
    nasad(zostava(s, NOVA))
    otec.siet("odpojena")
    stiahni_novu(otec)
    otvor_vo_verzii(otec, NOVA)
    otec.otvor_poznamku("Oznam zo školy")
    maju(otec, 3)
    for i in range(3):
        okno = otvor_fotku(otec, i)
        o = obrazok(okno)
        assert max(o["sirka"], o["vyska"]) == 1600, o["sirka"]
        otec.s.keyboard.press("Escape")
        okno.wait_for(state="detached")
    s.over("podpísané" in otec.telo(), "po prechode z 0.1.2 má otec všetky tri fotky čitateľné hneď, bez servera, aj svoj text")
    otec.fot(str(s.priecinok / "foto2-po-prechode.png"))
    s.bez_chyb()


CASTI = [skuska_foto, skuska_foto2]
