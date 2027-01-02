# SPDX-License-Identifier: MPL-2.0
"""Zloží balík pre ChatGPT: maľované obrázky ku krokom Praktických rád (hárky 121 až 129).

Uzly, skladanie papiera a látky, značky na visačkách a adresa ostávajú kreslené kódom: tam musí sedieť každý ohyb.
Použitie: python3 docs/obrazky/balik/balik_rady.py <priečinok s ukážkami štýlu> <kam.zip>
"""
import pathlib
import sys
import zipfile

MUZ = "the same man of about 35, light skin, short brown hair, friendly calm face, seen STRICTLY from the front and perfectly symmetrical, from the top of the head to the waist, arms hanging down at his sides, plain"
HARKY = {
    121: ("osoby-a-kosela", 3, [
        ("osoba-golier-hore", f"{MUZ} white buttoned shirt with the collar turned UP all around the neck, no tie, nothing around the neck.", "Golier hore"),
        ("osoba-golier", f"{MUZ} white buttoned shirt with the collar folded neatly DOWN, no tie, nothing around the neck. Same size and same position as the first picture.", "Golier dole"),
        ("osoba-kabat", f"{MUZ} warm violet winter coat closed at the front, with a small round neck opening, no scarf, neck free. Same size and position as the first picture.", "V kabáte bez šatky"),
        ("kosela-predok", "a plain white shirt lying flat, seen exactly from above, front side up, buttoned, collar at the top, both sleeves spread out to the sides and slightly down, cuffs visible.", "Košeľa spredu"),
        ("kosela-chrbat", "the same white shirt lying flat, seen exactly from above, BACK side up, collar at the top, both sleeves spread in the same way.", "Košeľa zozadu"),
        ("kosela-vesiak", "the same white shirt, ironed and smooth, hanging on a wooden hanger, front side to us.", "Košeľa na vešiaku"),
    ]),
    122: ("veci", 4, [
        ("nastroj-clanok", "a weaver's wooden shuttle: a smooth boat-shaped piece of wood with a bobbin of red yarn in its middle opening, a red thread comes out of it.", "Tkáčsky člnok"),
        ("nastroj-dymak", "a beekeeper's smoker: a round tin can with a cone-shaped spout, leather bellows at its back, a little grey smoke at the spout.", "Dymák na včely"),
        ("nastroj-lopata", "a baker's wooden peel: a flat wide oval blade with a long handle, lying diagonally, a round loaf of bread on the blade.", "Lopata na chlieb"),
        ("stol-tanier", "an empty round white dinner plate seen exactly from above.", "Tanier zhora"),
        ("stol-vidlicka", "a silver fork seen exactly from above, standing exactly vertical, prongs at the top.", "Vidlička zhora"),
        ("stol-noz", "a silver table knife seen exactly from above, standing exactly vertical, blade at the top, the sharp edge on the LEFT.", "Nôž zhora"),
        ("stol-lyzica", "a silver soup spoon seen exactly from above, standing exactly vertical, bowl of the spoon at the top.", "Lyžica zhora"),
        ("stol-pohar", "a clear drinking glass with water seen exactly from above: two circles and light reflections.", "Pohár zhora"),
        ("stol-obrusok", "a plain red cloth napkin folded into a tall narrow rectangle, seen exactly from above, standing exactly vertical.", "Obrúsok zhora"),
        ("zehlicka", "a modern blue steam iron lying on its sole, seen from above at an angle, its tip points to the LEFT.", "Žehlička"),
        ("darcek-hotovy", "a present wrapped in red paper with small white dots, with a yellow ribbon and a bow on top.", "Hotový darček"),
        ("ciste-zakaz", "two plain plastic cleaning bottles side by side, one white and one yellow, both with a plain coloured cap, no labels.", "Dva čistiace prostriedky"),
    ]),
    123: ("skvrny", 3, [
        ("skvrna-krv", "a folded white cloth with a small dark red spot; beside it a glass bowl of cold clear water and a bar of soap.", "Krv"),
        ("skvrna-mastnota", "a folded white cloth with a yellowish greasy spot; beside it a green bottle of washing-up liquid with one drop falling on the spot.", "Mastnota"),
        ("skvrna-kava", "a folded white cloth with a brown coffee spot; beside it a tipped coffee cup and a jug of clear water.", "Káva a čaj"),
        ("skvrna-vino", "a folded white cloth with a purple-red wine spot; a clean paper towel is just being pressed on it, a glass with a little red juice stands beside it.", "Červené víno a džús"),
        ("skvrna-trava", "a pair of folded white trousers with a green grass stain on the knee; beside it a soft brush and a green bottle of washing-up liquid.", "Tráva"),
        ("skvrna-zuvacka", "a folded blue cloth with a piece of pink chewing gum stuck on it and two ice cubes lying on the gum.", "Žuvačka"),
    ]),
    124: ("topanky", 3, [
        ("topanky-snurky", "ONE brown leather lace-up ankle boot, dirty with dry mud, standing on a sheet of old newspaper whose print is only grey lines; its lace is pulled out and lies beside it. In all six pictures it is the same boot, in the same size, seen from the side, tip to the LEFT.", "Vytiahne šnúrky"),
        ("topanky-kefa", "the same muddy boot without the lace on the newspaper; a stiff wooden brush sweeps dry mud off it, crumbs fall down.", "Zmetie blato"),
        ("topanky-handra", "the same boot, now clean but dull, without the lace; a damp light blue cloth wipes it, a few drops of water.", "Utrie vlhkou handričkou"),
        ("topanky-krem", "the same boot without the lace; a small white cloth spreads brown shoe polish on it, an open round tin of brown polish stands beside it.", "Natrie krémom"),
        ("topanky-lesk", "the same boot without the lace, half of it already shining; a soft wooden brush with light bristles polishes it.", "Vyleští kefou"),
        ("topanky-hotove", "the same boot, clean and beautifully shining, the lace threaded and tied, crumpled newspaper sticks out of the top.", "Hotová topánka"),
    ]),
    125: ("kanvica-a-okno", 3, [
        ("kanvica-kamen", "a glass electric kettle with a black handle on the RIGHT, empty, a thick white layer of limescale on its bottom; its plug lies unplugged beside it. In all four kettle pictures it is the same kettle in the same size.", "Vodný kameň"),
        ("kanvica-kyselina", "the same kettle half full of water with limescale on its bottom, lid open; a spoon with white powder above it, half a lemon beside it.", "Kyselina citrónová"),
        ("kanvica-vrie", "the same kettle half full of bubbling hot water, lid closed, steam rises from the spout.", "Voda vrie"),
        ("kanvica-vylej", "the same kettle, now perfectly clean, tilted to the LEFT, water flows out of its spout in a clear stream, a little steam.", "Vyleje vodu"),
        ("okno-ram", "a small white window in its frame with a dusty pane, blue sky and a green hill behind the glass; a yellow cloth wipes the window sill.", "Utrie rám"),
        ("okno-vedro", "a blue bucket of water with very little foam, a yellow sponge on its edge, one drop falls into it from a green bottle of washing-up liquid.", "Vedro s vodou"),
    ]),
    126: ("okno-a-kufor", 3, [
        ("okno-spongia", "a small white window in its frame, the pane wet and covered with soap foam, a yellow sponge wipes it. Blue sky and a green hill behind the glass.", "Umyje hubkou"),
        ("okno-stierka", "the same window; a window squeegee with a black rubber blade is being pulled straight DOWN along the left edge, above it a clean clear strip, the rest of the pane still foamy.", "Stierka zhora dole"),
        ("okno-ciste", "the same window, sparkling clean, a dry white cloth lies on the sill.", "Čisté okno"),
        ("kufor-topanky", "an open orange suitcase with wheels standing upright, seen from the front, its wheels at the BOTTOM; inside only a pair of blue trainers and a wash bag lie at the bottom by the wheels, the rest is empty. In all three suitcase pictures it is the same suitcase in the same size.", "Ťažké veci dole"),
        ("kufor-zvitky", "the same open suitcase with the trainers at the bottom; above them neat rows of rolled T-shirts and trousers in blue, green, yellow and pink, small rolled socks in the gaps.", "Zrolované oblečenie"),
        ("kufor-kosela", "the same open suitcase filled with the rolled clothes; on top of them lies a neatly folded white shirt.", "Košeľa navrch"),
    ]),
    127: ("odpad", 3, [
        ("odpad-modry", "a BLUE waste bin with a lid and two wheels; in front of it a pile of old newspapers, a notebook and a flattened cardboard box. In all six pictures it is the same type of bin in the same size and position, only its colour changes. No letters and no signs on any bin.", "Papier"),
        ("odpad-zlty", "the same bin in YELLOW; in front of it an empty clear plastic bottle, a plastic cup and crumpled clear film.", "Plasty"),
        ("odpad-zeleny", "the same bin in GREEN; in front of it a green glass bottle and two clear glass jars without lids.", "Sklo"),
        ("odpad-cerveny", "the same bin in RED; in front of it an empty open food tin, a metal jar lid and a small empty aluminium tray.", "Kovy"),
        ("odpad-oranzovy", "the same bin in ORANGE; in front of it an empty white milk carton and a small juice carton with a straw, no letters.", "Kartóny od nápojov"),
        ("odpad-hnedy", "the same bin in BROWN; in front of it an apple core, a banana peel, a few leaves and a tuft of grass.", "Bioodpad"),
    ]),
    128: ("balenie-a-cesta", 3, [
        ("odpad-stlac", "a squashed plastic bottle, a flattened milk carton and two flattened cardboard boxes stacked neatly on each other.", "Stlačené obaly"),
        ("kufor-kozmetika", "a transparent zip bag, well closed, with a small shampoo bottle, a toothbrush and a tube of toothpaste inside, no letters.", "Kozmetika vo vrecku"),
        ("kufor-poruke", "a small blue backpack; in front of it a plain dark red passport without letters, a white phone charger and a small plain box of pills.", "Veci poruke"),
        ("darcek-stred", "a sheet of wrapping paper lying with its plain cream back side up, seen from above at an angle; a closed brown cardboard box lies exactly in its middle.", "Krabica v strede papiera"),
        ("darcek-prelep", "the same box now wrapped around with red paper with small white dots: both long sides meet in the middle of the top and are joined with a strip of clear tape; both short ends are still open like a tube.", "Prelepené dlhé strany"),
        ("darcek-konce", "the same wrapped box seen from its short end: the paper there is folded in from the left and right, and the upper and lower triangle are folded over each other and taped.", "Zložené konce"),
    ]),
    129: ("pohovor", 3, [
        ("pohovor-termin", "a wall calendar with a red binding and plain empty squares, one square marked with a red circle; beside it a round clock with plain marks without numbers.", "Termín"),
        ("pohovor-firma", "an open laptop with a simple picture of an office building on its screen and a magnifying glass in front of it, no letters.", "Čo firma robí"),
        ("pohovor-priklady", "three small cards standing side by side, each with one simple painted picture and no letters: an open school book, a basketball, a wrench.", "Tri príklady"),
        ("pohovor-otazky", "a spiral notebook with two rows of grey lines instead of writing, a green pen lies on it.", "Dve otázky"),
        ("pohovor-priprava", "a clean light blue shirt on a hanger, beside it a dark blue folder with a sheet of paper sticking out (grey lines instead of writing) and a pen.", "Oblečenie a životopis"),
        ("pohovor-ruka", "a young man in a light blue shirt and a woman of about 45 in a violet jacket, from the waist up, stand facing each other, smile and shake hands.", "Predstaví sa"),
    ]),
}
RIADKY = {2: ("Top row", "Bottom row"), 3: ("Top row", "Middle row", "Bottom row")}


def prompt(c: int, nazov: str, st: int, obr) -> str:
    r = len(obr) // st
    kde = [f"{RIADKY[r][i // st]}, {('1st', '2nd', '3rd', '4th')[i % st]}" for i in range(len(obr))]
    return f"""IMAGE {c}
File name of the image: {c}-rady-{nazov}.png
Layout template: rozlozenie/{st}x{r}.png
Style reference: ukazky/styl-ikony.png and ukazky/styl-kresby.png

TASK
Create ONE landscape image, 3:2 (1536 x 1024 or larger), PNG with a truly transparent background: a sheet of {len(obr)} separate small paintings for the practical tips in a family app. They show people step by step how to do something, so every object must be correct and easy to recognise.

LAYOUT
- Exactly {st} columns and {r} rows, evenly spaced. Every picture sits in the middle of its own cell and fills about 75% of it.
- Wide empty transparent space between the pictures. Nothing touches, overlaps or leaves its cell. The beige cells of the template only mark the place and must not appear.

ART DIRECTION (identical in every picture of the whole set)
- Medium: hand-painted gouache on smooth paper, as in a high-quality illustrated family book, but SCULPTURAL: every object is modelled with strong light and shade so that it looks solid, round and three-dimensional. Opaque layers, soft visible brush marks. Not a photo, not a computer 3D render, not flat vector, not cartoon, not clip art, no black outlines.
- Colour: fresh, joyful and clearly saturated, but natural. Shadows are a deeper version of the same hue, never grey or black.
- Light: soft daylight from the upper left with a bright highlight on the upper left edge.
- Where the same object appears in more pictures, it is exactly the same object in the same size and position.
- A written viewing direction ("seen exactly from above", "strictly from the front") is more important than any other rule.
- No scenery, no ground, no background shape, no white outline or glow. Hands only where the line says so; a brush, a cloth or a sponge can work without a visible hand.
- The pictures stand on pastel tiles, on white and on nearly black. Never use pure white or pure black along the outer contour.

No text, letters, numbers, arrows, signs, labels, logos, brands, watermarks or frames anywhere in the image. I add arrows and signs later in the app.

THE {len(obr)} PICTURES
""" + "\n".join(f"{kde[i]}: {o[1]}" for i, o in enumerate(obr)) + "\n\n(Slovak names of the pictures, for information only, never write them into the image:\n" + "\n".join(f"{i + 1}. {o[2]}" for i, o in enumerate(obr)) + ")\n"


START = f"""START HERE
==========

You are the illustrator of a Slovak family app. This package comes AFTER the first aid package (images 105 to 120). It has {len(HARKY)} images with {sum(len(o) for _, _, o in HARKY.values())} pictures for practical tips: tying a tie, ironing a shirt, cleaning shoes, sorting waste, packing a suitcase. I cut the sheets into single pictures afterwards, so the layout must be exact.

Talk to me in Slovak, briefly.

HOW TO WORK
1. Read this file and all files in "prompty".
2. Use your IMAGE GENERATION tool for every image. Never draw with Python, SVG, HTML or any other code, and never make placeholders.
3. For each image use the full text of its prompt file as the image prompt, without shortening it, and give the image tool the layout template and the style pictures named in the file as references. One prompt file = one generated image.
4. Start with 121 and continue in order, without asking anything in between. If you can make only one image in a reply, make it, write just "Hotovo 121" with the right number, and go on when I write "ďalej". If you reach a usage limit, tell me which number is next.

CHECK EVERY IMAGE BEFORE YOU SHOW IT
- the right number of pictures in the right grid, wide empty space between them, nothing touching;
- the written viewing direction, the left and right side and the colours are exactly as in the line;
- the same object looks the same in all pictures of its row;
- no text, numbers, arrows or logos;
- a really transparent background, not white and not a painted checkerboard.
If something is wrong, make the image again at once instead of explaining it.

FILES
Name the images exactly as in the list below. When all are finished, put the original full-size PNG files into one ZIP called obrazky13-hotove.zip and give me the download. If you cannot do that, tell me and I will download them one by one.

IF I ASK YOU TO REPAIR ONE PICTURE
Generate that single picture alone as a square 1024 x 1024 in the same style on a transparent background and name it after the sheet and position, for example "124-5.png".

LIST OF IMAGES
""" + "\n".join(f"{c}  prompty/{c}-rady-{n}.txt  ->  {c}-rady-{n}.png  ({len(o)} pictures)" for c, (n, _, o) in HARKY.items()) + "\n"


def main() -> None:
    from playwright.sync_api import sync_playwright

    ukazky, kam = pathlib.Path(sys.argv[1]), pathlib.Path(sys.argv[2])
    with sync_playwright() as p, zipfile.ZipFile(kam, "w", zipfile.ZIP_DEFLATED) as z:
        z.writestr("START.txt", START)
        for c, (n, st, obr) in HARKY.items():
            assert len(obr) == (6 if st == 3 else 12), c
            z.writestr(f"prompty/{c}-rady-{n}.txt", prompt(c, n, st, obr))
        b = p.chromium.launch()
        g = b.new_page(viewport={"width": 1536, "height": 1024})
        for st, r in ((3, 2), (4, 3)):
            g.set_content(f"<style>body{{margin:0;background:#fff;display:grid;grid-template-columns:repeat({st},1fr);grid-template-rows:repeat({r},1fr);height:1024px}}div{{margin:13%;background:#f1e9dc;border-radius:18px}}</style>" + "<div></div>" * st * r)
            z.writestr(f"rozlozenie/{st}x{r}.png", g.screenshot())
        b.close()
        for u in ("styl-ikony.png", "styl-kresby.png"):
            z.write(ukazky / u, f"ukazky/{u}")
    print(len(HARKY), "hárkov,", sum(len(o) for _, _, o in HARKY.values()), "obrázkov,", kam.stat().st_size // 1024, "kB")


if __name__ == "__main__":
    main()
