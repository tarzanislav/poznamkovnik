# SPDX-License-Identifier: MPL-2.0
"""Zloží balík pre ChatGPT: maľované obrázky ku krokom prvej pomoci (hárky 105 až 120, po štyroch).

Použitie: python3 docs/obrazky/balik/balik_pomoc.py <priečinok s ukážkami štýlu> <nacrty.json> <kam.zip>
nacrty.json: meno kroku → SVG náčrt polohy tela (nemusí byť pri každom obrázku).
"""
import json
import pathlib
import sys
import zipfile

LUDIA = """THE PEOPLE (always the same four, in every picture of the whole set)
- THE HELPER: a woman of about 35, medium brown skin, black hair tied in a short ponytail, plain ORANGE long-sleeved sweater with the sleeves pushed a little up, dark green trousers, dark shoes. Calm and concentrated.
- THE PATIENT: a man of about 45, light skin, short brown hair, no beard, no glasses, plain BLUE long-sleeved sweater, navy trousers, dark shoes.
- THE CHILD: about 6 years old, light skin, brown hair, plain RED long-sleeved T-shirt, blue jeans, white trainers.
- THE BABY: about 6 months old, light skin, a little brown hair, plain YELLOW one-piece baby suit that covers the arms, the legs and the feet.
Blue always means "the one who needs help", orange always means "the one who helps". Natural adult proportions: head about one seventh of the body height, real hands with five fingers. Friendly simplified faces with natural eyes, not dolls, not big-eyed cartoon characters."""

STYL = """ART DIRECTION (identical in every picture of the whole set)
- Medium: hand-painted gouache on smooth paper, as in a high-quality illustrated family book, with strong light and shade so that the bodies look solid and three-dimensional. Opaque layers, soft visible brush marks, real folds in the clothes. Not a photo, not a computer 3D render, not flat vector, not cartoon, not clip art, no black outlines.
- It is a professional first aid handbook for families: anatomically correct bodies, believable weight, correct joints, calm mood. Nothing frightening. Where a wound is mentioned, it is small and clean: a red spot, never gore.
- Colour: fresh, warm and clearly saturated, but natural. Shadows are a deeper version of the same hue, never grey or black.
- Light: soft daylight from the upper left.
- No scenery: only the people and the objects named in the line. Under people who lie, kneel or stand there is only a soft thin shadow. Where a body is cut off by the edge of a close-up, it ends in a soft clean curve inside its cell.
- The pictures stand on pastel tiles, on white and on nearly black, so the contour must be clean: no white outline, no glow, no coloured background shape."""

#: hárok: (názov súboru, [(meno kroku, ukázať náčrt, opis, slovenský názov)])
HARKY = {
    105: ("nereaguje", [
        ("nereaguje-oslov", 1, "The patient lies flat on his back on the floor, seen from the side, head on the left, feet on the right, eyes closed. The helper kneels behind him at the level of his chest, bends over him, has one hand on each of his shoulders and speaks loudly to his face.", "Osloví ho a dotkne sa pliec"),
        ("nereaguje-dych", 1, "The patient lies flat on his back, head on the left. The helper kneels beside his head. The palm of one hand lies on his forehead and tilts the head back; two fingertips of her other hand lift the bony tip of his chin, never the throat. His chin points up and his mouth is slightly open. Her ear and cheek are close above his mouth and nose, and her eyes look along his chest towards his feet.", "Záklon hlavy, počúva dych"),
        ("kpr-stlac", 1, "Chest compressions. The patient lies flat on his back on the hard floor, head on the left. The helper kneels close beside his chest. Her shoulders are exactly above her hands, both arms are perfectly straight and vertical, elbows locked, one hand on top of the other, the heel of the lower hand in the middle of his chest. She looks down at her hands.", "Stláčanie hrudníka zboku"),
        ("kpr-ruky", 0, "Close-up from above of the patient's chest, neck and chin in the blue sweater, he lies on his back. The helper's two hands lie one on top of the other, fingers interlocked and lifted, the heel of the lower hand exactly in the middle of the chest, on the breastbone. Both straight forearms in orange sleeves come side by side from the upper right corner.", "Ruky v strede hrudníka"),
    ]),
    106: ("nereaguje-druha-cast", [
        ("nereaguje-bezpecie", 0, "The patient lies flat on his back on the ground, head on the left, eyes closed. On the right the helper stands two steps away from him, has stopped, holds one open hand in front of her as if saying wait, and looks carefully around. On the ground near the patient's hand lies a torn electric cable with a bare end.", "Najprv sa poobzerá"),
        ("kpr-topenie", 1, "Rescue breath. The patient lies flat on his back, head on the left, tilted back, chin up. The helper kneels beside his head, bends down and covers his mouth completely with her mouth. The hand on his forehead pinches his nose shut with thumb and forefinger, the fingertips of the other hand lift his chin.", "Vdych dospelému"),
        ("vek-kto", 0, "Three people next to each other with clear gaps between them, all at the same scale: on the left the patient standing, in the middle the child standing and reaching to his waist, on the right the baby lying on its back on a small folded white blanket. All three look at us calmly.", "Dospelý, dieťa, dojča"),
        ("telefon", 0, "The helper's hand with a piece of orange sleeve holds a modern phone upright, its screen turned to us and slightly tilted. The screen is plain pale blue and completely empty except for one big round green button with a white handset in its lower third. Leave the upper two thirds of the screen empty.", "Telefón v ruke"),
    ]),
    107: ("ozivovanie-dietata", [
        ("kprdieta-vdychy", 1, "Rescue breath for the child. The child lies flat on the back on the floor, head on the left, tilted slightly back. The helper kneels beside the head, bends down and covers the child's mouth completely with her mouth. The hand on the forehead pinches the nose shut, the fingertips of the other hand lift the chin.", "Vdych dieťaťu"),
        ("kprdieta-ruky", 0, "Close-up from above of the child's chest, neck and chin in the red T-shirt, the child lies on the back. Only ONE hand of the helper: its heel lies on the lower half of the breastbone, in the middle of the chest, the fingers are lifted and do not press on the ribs. The straight forearm in the orange sleeve comes from the upper right corner. No second hand.", "Jedna dlaň na hrudníku dieťaťa"),
        ("kprdieta-stlac", 1, "Chest compressions for the child. The child lies flat on the back on the floor, head on the left. The helper kneels close beside the chest and pushes with ONE straight vertical arm, the heel of that hand on the lower half of the breastbone, her shoulder exactly above it. Her other hand rests on the child's forehead.", "Stláčanie hrudníka dieťaťa"),
        ("kprdojca-vdychy", 0, "Close-up from the side. The baby lies flat on its back on a firm flat surface, head on the left. Its head is straight, NOT tilted back, the face points straight up. The helper's head bends down from above and her mouth covers the baby's mouth AND nose together. One fingertip lifts the baby's chin.", "Vdych dojčaťu, ústa aj nos"),
    ]),
    108: ("dojca", [
        ("kprdojca-palce", 0, "The baby lies on its back on a firm flat surface, eyes closed, seen from above with its feet towards us. The helper's two hands hold the chest from both sides: both thumbs lie side by side on the lower half of the breastbone, just below the line between the nipples, the other fingers reach around under the back. Orange sleeves come from the left and from the right.", "Dva palce na hrudníku dojčaťa"),
        ("dojca-kasli", 0, "The helper, shown from the waist up, holds the baby upright against her arm and looks at it with concern. The baby coughs: mouth wide open, cheeks red, eyes squeezed.", "Dojča kašle"),
        ("dojca-poloha", 1, "Close-up from the side. The helper sits, only her dark green thighs, her arm and a part of her orange sweater are visible. Her forearm rests on her thigh and slopes down to the right. The baby lies face down along this forearm, its legs on both sides of her arm, its head on the right is clearly LOWER than its chest. Her hand supports the baby's head by the cheekbones and jaw; mouth and throat stay free.", "Dojča tvárou nadol na predlaktí"),
        ("dojca-chrbat", 1, "The same view and the same position as in the third picture, the baby face down along the forearm with its head lower than its chest. Now the helper's other hand strikes with the HEEL of the hand exactly between the baby's shoulder blades, its fingers are lifted.", "Úder medzi lopatky dojčaťa"),
    ]),
    109: ("dojca-a-aed", [
        ("dojca-hrudnik", 0, "The helper sits, we look from above at her dark green thighs. The baby lies on its back along her thighs, head towards her knees at the lower edge, a little lower than the chest, eyes open, mouth open. Her two hands hold the chest from both sides, both thumbs side by side press on the lower half of the breastbone, never on the belly.", "Stlačenie hrudníka dojčaťa na stehnách"),
        ("aed-aed", 0, "A defibrillator for the public (AED): a compact bright yellow case with a handle, standing open and slightly turned to us. On it a big red heart with a white lightning bolt and one round green button. In front of it two white stick-on pads with rounded corners, joined to the case by a thin cable. No letters, no display text.", "Defibrilátor"),
        ("aed-vyboj", 0, "View from above at an angle. The patient lies on his back, his blue sweater is opened and his chest is bare. One white pad sticks below his RIGHT collarbone, which is on the left side of the picture when his feet point to us, the other pad sticks on his left side under the armpit. Thin cables lead to the yellow case beside his shoulder. The helper kneels a step away, leans back and holds both open hands up in the air: nobody touches him.", "Nikto sa nedotýka"),
        ("aed-dokedy", 0, "The patient lies on his back, head on the left. The helper still pushes on his chest with straight arms. From the right an ambulance man arrives and kneels down to take over: red work clothes with plain silver reflective stripes, blue gloves, a red backpack beside him. No letters and no emblem on the clothes.", "Záchranár prichádza, ona stále stláča"),
    ]),
    110: ("stabilizovana-poloha", [
        ("stabilizovana-nohy", 1, "VIEW FOR ALL FOUR PICTURES: from above, like a photo taken from a ladder; the patient lies across the picture, head on the left, feet on the right; the helper is at the LOWER edge and only her hands and forearms in orange sleeves are visible, they reach up into the picture. All four pictures have the same size and the same place of the patient. FIRST PICTURE: the patient lies flat on his back, both arms beside his body, both legs straight and together. The helper's hands straighten his legs.", "Vystrie nohy"),
        ("stabilizovana-blizsia", 1, "The patient on his back, both legs straight. His arm that is NEARER to the helper (at the lower edge) lies on the floor at a right angle to his body, its elbow bent at a right angle too, the forearm points towards the head, the palm is turned up. The helper's hand is just letting this arm go.", "Bližšia ruka do pravého uhla"),
        ("stabilizovana-dalsia", 1, "As in the second picture, and now his FARTHER arm is laid across his chest and the back of this hand rests against his cheek that is nearer to the helper. The helper's hand holds it there, palm to palm.", "Ďalšia ruka k lícu"),
        ("stabilizovana-koleno", 1, "As in the third picture, one helper's hand still holds his hand at his cheek. Her other hand has pulled up his FARTHER leg just above the knee: this knee is bent and points up, its foot stands flat on the floor. The nearer leg stays straight.", "Pokrčí ďalšie koleno"),
    ]),
    111: ("stabilizovana-poloha-druha-cast", [
        ("stabilizovana-otoc", 0, "View from above at an angle, the patient lies across the picture, head on the left, feet on the right. He is just being rolled onto his side TOWARDS us: one helper's hand pulls his bent upper knee towards us, the other keeps the back of his hand pressed to his cheek. His body is half turned. Only the helper's hands and forearms in orange sleeves are visible, they come from the lower edge.", "Pretočí ho na bok"),
        ("stabilizovana-hlava", 1, "The finished recovery position, seen from the front at a low height: the patient lies on his side facing us, head on the left. His cheek rests on the back of his upper hand, his head is gently tilted back so that the throat is free, the mouth is slightly open and points a little to the ground. His lower arm lies on the floor in front of him. His upper leg lies in front of him with hip and knee both bent at right angles, the lower leg is straight.", "Stabilizovaná poloha"),
        ("stabilizovana-sleduj", 0, "The same patient in exactly the same recovery position. The helper kneels behind his back, one hand lightly on his shoulder, and attentively watches his chest and face.", "Sleduje dýchanie"),
        ("uraz-nehyb", 0, "The patient lies flat on his back, head on the left, a fallen wooden ladder lies beside him. The helper kneels at the top of his head and holds his head still from both sides with her two hands, elbows resting on her thighs. She does not turn or lift him.", "Po úraze drží hlavu v pokoji"),
    ]),
    112: ("dusenie", [
        ("dusenie-kasli", 0, "The patient stands and holds his throat with both hands, mouth open, frightened eyes, red face: he is choking. The helper stands facing him, leans a little to him, her hand on his arm, and asks him something.", "Dusíš sa?"),
        ("dusenie-chrbat", 0, "Seen from the side. The patient stands bent forward from the hips, his upper body almost horizontal, mouth open towards the ground. The helper stands beside and slightly behind him, supports his chest with one hand and with the HEEL of her other hand strikes exactly between his shoulder blades.", "Úder medzi lopatky"),
        ("dusenie-brucho", 0, "Seen from the side at a slight angle, so that the hands are clearly visible. The patient stands leaning a little forward. The helper stands close behind him with both arms around him. Her fist is pressed in the middle of his belly, between the navel and the lower end of the breastbone, and her other hand grips the fist.", "Stlačenie brucha zozadu"),
        ("kasle-povzbud", 0, "The patient stands, leans slightly forward and coughs strongly into his fist. The helper stands beside him at arm's length, does not touch him, and encourages him with an open hand and a calm face.", "Nech kašle, povzbudzuje ho"),
    ]),
    113: ("lekar-a-voda", [
        ("dusenie-lekar", 0, "The patient sits on a simple examination couch, calm. A doctor, a woman of about 50 with grey hair, a white coat and a light green shirt, examines his belly and has a stethoscope around her neck.", "Lekár vyšetrí dospelého"),
        ("dojca-lekar", 0, "The helper, from the waist up, holds the calm baby in her arms. The same doctor with grey hair and a white coat listens to the baby's chest with a stethoscope. The baby looks at the stethoscope with interest.", "Lekár vyšetrí dojča"),
        ("topenie-nechod", 0, "On the left the patient is in deep blue water up to his neck and grips the end of a long wooden branch with both hands. On the right the helper LIES on her belly on the grassy bank and holds out the other end of the branch to him. She stays completely out of the water. The water and the bank are one compact painted piece with soft edges.", "Podáva konár z brehu"),
        ("nos-nie", 0, "Two separate things next to each other with a gap between them: on the left a roll of white gauze with one piece twisted into a small plug; on the right the head and neck of the patient in profile with his head tilted far BACK and a thin trickle of blood under his nose.", "Čo nerobiť pri krvi z nosa"),
    ]),
    114: ("krvacanie", [
        ("krvacanie-tlac", 0, "Close-up of the patient's forearm in a pushed-up blue sleeve, it lies across the picture, hand on the right. The helper's hand in a thin blue protective glove presses a folded white cloth firmly straight on the wound in the middle of the forearm. A small red stain shows through the cloth. Her other gloved hand supports the arm from below.", "Zatlačí priamo na ranu"),
        ("krvacanie-obvaz", 0, "Close-up of the same forearm. The helper's two gloved hands wind a white pressure bandage tightly around it: a thick folded pad under the bandage sits on the wound, several turns are finished, the roll is in her hand.", "Tlakový obväz"),
        ("krvacanie-skrtidlo", 0, "Close-up of the patient's bare arm from the shoulder to the hand, it lies across the picture, shoulder on the left, hand on the right. On the lower half of the UPPER arm, above the elbow, is a wound with a red stain. A black strap tourniquet with a short turning rod is fastened around the same upper arm, about a palm's width higher than the wound, between the wound and the shoulder, not on any joint. The helper's gloved hand turns the rod.", "Škrtidlo nad ranou"),
        ("krvacanie-teplo", 0, "The patient lies on his back, head on the left, covered up to the chest with a warm golden-yellow blanket, eyes open, a bandage on his forearm that lies on the blanket. The helper kneels beside him, holds his hand and watches his face.", "Prikryje ho a je pri ňom"),
    ]),
    115: ("rany-a-popalenina", [
        ("tlacdalej-tlac", 0, "The patient half lies with his back propped against a backpack. The helper kneels beside him and presses a folded white cloth with both gloved hands, arms straight, on a wound just below his collarbone near the shoulder. A small red stain on the cloth.", "Tlačí na ranu na trupe"),
        ("hrudrana-nechaj", 0, "The patient sits half upright, leaning back against a backpack, and breathes with difficulty. On the side of his chest his sweater is torn and a small open wound is visible, nothing covers it, no cloth, no bandage. The helper kneels beside him, keeps her gloved hands away from the wound and talks on a phone that lies on the floor in front of her.", "Rana na hrudníku ostáva odkrytá"),
        ("popalenina-prec", 0, "On the right a red cooking pot with steam on a small cooker. On the left the patient holds his burnt red forearm, and the helper leads him away from the cooker, her hand on his back.", "Preč od horúceho"),
        ("popalenina-chlad", 0, "Close-up of the patient's forearm and hand with a red burnt patch, held under a gentle stream of water from a kitchen tap. The helper's hand supports his elbow. A piece of a white sink below.", "Chladí pod tečúcou vodou"),
    ]),
    116: ("popalenina", [
        ("popalenina-prstene", 0, "Close-up of the patient's hand with a red burnt patch on the back of the hand. The helper's fingers carefully pull a gold ring off his finger; a wrist watch with a brown strap already lies beside the hand.", "Dáva dole prstene a hodinky"),
        ("popalenina-nie", 0, "Three separate things next to each other with gaps between them: a pile of ice cubes, a piece of butter on its paper, and an open tube of ointment with a bit of white cream coming out. No letters on them.", "Ľad, maslo, masť"),
        ("popalenina-prikry", 0, "Close-up of the patient's forearm with a red burnt patch. The helper's two hands lay a sheet of clear shiny cling film loosely over the patch from above; it is not wrapped around the arm. The roll of film lies beside it.", "Prikryje fóliou"),
        ("nos-predklon", 0, "The patient sits on a chair and leans slightly FORWARD, head bent a little down, mouth open, a thin trickle of blood runs from his nose into a white bowl that he holds under his chin. The helper stands beside him, hand on his back.", "Sedí v miernom predklone"),
    ]),
    117: ("mozgova-prihoda", [
        ("mrtvica-tvar", 0, "Head and shoulders of the patient from the front. He tries to smile: on one side of his face the corner of the mouth goes up, on the other side the corner of the mouth, the cheek and the eyelid clearly droop.", "Ovisnutý kútik úst"),
        ("mrtvica-ruky", 0, "The patient from the front at a slight angle, from the hips up, eyes closed, both arms stretched out in front of him with the palms up. One arm is level, the other has clearly sunk lower. The helper stands beside him and watches his arms.", "Jedna ruka klesá"),
        ("mrtvica-rec", 0, "The patient and the helper from the waist up, facing each other. He tries to speak, his mouth is a little crooked and he looks confused. She listens closely, her head tilted, and does not understand him. An empty white speech bubble with one tangled blue scribble line comes from his mouth, no letters.", "Nezrozumiteľná reč"),
        ("mrtvica-ine", 0, "The patient stands unsteadily, leans one hand on a piece of wall and holds the other hand over one eye, his knees give way a little: sudden dizziness and bad sight.", "Závrat a porucha zraku"),
    ]),
    118: ("hrudnik-a-odpocinok", [
        ("infarkt-bolest", 0, "The patient from the waist up, from the front. He presses his fist and flat hand to the middle of his chest, his face is pale and sweaty and full of pain, shoulders raised.", "Bolesť na hrudníku"),
        ("infarkt-kam", 0, "The patient from the waist up, from the front, calm pose, arms at his sides, worried face, pale and sweaty. Soft glowing red areas painted ON him show where the pain spreads: the middle of the chest, his left shoulder and arm, the neck and the lower jaw.", "Kam sa bolesť šíri"),
        ("infarkt-posad", 0, "The patient sits on the floor with his back against a piece of wall, knees bent, his collar loosened, breathing calmly. The helper kneels beside him, hand on his shoulder, and watches his face.", "Sedí opretý, ona je pri ňom"),
        ("mrtvica-poloz", 0, "The patient lies comfortably on his back, head on the left on a pillow, eyes open. The helper kneels beside him and with a calm open hand shows him to stay lying.", "Leží s podloženou hlavou"),
    ]),
    119: ("odpadnutie-a-teplo", [
        ("odpadnutie-lahni", 0, "The patient is dizzy and his knees give way, he is pale. The helper stands close behind him, holds him under both arms and lets him slowly down to sit on the floor.", "Pomôže mu sadnúť si"),
        ("teplo-ako", 0, "The patient from the waist up, his face is very red and covered with drops of sweat, he looks exhausted and wipes his forehead. He wears a blue short-sleeved T-shirt. A bright sun is painted in the upper right corner of this picture.", "Prehriaty na slnku"),
        ("teplo-tien", 0, "The patient in a blue short-sleeved T-shirt sits in the shade of a big green garden parasol with a wet white cloth on his neck. The helper fans him with a straw hat.", "V tieni, ovieva ho"),
        ("teplo-voda", 0, "The patient in a blue short-sleeved T-shirt sits and drinks water from a glass in small sips. The helper sits beside him with a jug of water.", "Pije po dúškoch"),
    ]),
    120: ("upal-a-nos", [
        ("upal-chlad", 0, "The patient in a blue T-shirt lies on his back in the shade of a big green garden parasol, head on the left, eyes half closed, face very red, a wet white cloth on his forehead. The helper kneels beside him and pours water from a big jug over his chest and arms.", "Polieva ho vodou"),
        ("nos-stlac", 0, "Close-up of the patient's face in three-quarter view, head bent slightly FORWARD, mouth open. Thumb and forefinger of his own hand pinch the SOFT lower part of his nose, just below the nose bone, both nostrils closed.", "Stlačí mäkkú časť nosa"),
        ("nos-potom", 0, "The patient rests in a comfortable green armchair, calm face, hands in his lap, a folded handkerchief on the armrest.", "Potom odpočíva"),
        ("kpr-striedanie", 0, "The patient lies flat on his back, head on the left. The helper pushes on his chest with both straight arms. On the other side of him kneels a second helper, a young man in a plain green sweater, ready to take over, his hands prepared above the chest.", "Striedajú sa dvaja"),
    ]),
}
MIESTA = ("Top left", "Top right", "Bottom left", "Bottom right")


def prompt(c: int, nazov: str, obr) -> str:
    n = [MIESTA[i] for i, o in enumerate(obr) if o[1]]
    nacrt = (f"The grey figures in the cells {', '.join(n)} of the layout template are rough POSITION sketches made by an engineer. Use them only to understand where the body, the arms and the hands are. Do NOT copy their drawing style, their proportions, their faces or their grey colour. The written line is more important than the sketch.\n"
             if n else "")
    return f"""IMAGE {c}
File name of the image: {c}-pomoc-{nazov}.png
Layout template: rozlozenie/{c}.png
Style reference: ukazky/styl-kresby.png
{'' if c == 105 else 'People reference: the finished image 105. The helper, the patient, the child and the baby must be the same persons.' + chr(10)}
TASK
Create ONE landscape image, 3:2 (1536 x 1024 or larger), PNG with a truly transparent background: a sheet of FOUR separate paintings for the first aid guide in a family app. People will follow these pictures in an emergency, so the position of the bodies and above all of the HANDS must be exactly as written.

LAYOUT
- Exactly 2 columns and 2 rows. Every picture sits in the middle of its own cell and fills about 80% of the cell width or height.
- Wide empty transparent space between the pictures. Nothing touches, overlaps or leaves its cell. The beige cells only mark the place and must not appear.
{nacrt}
{LUDIA}

{STYL}

No text, letters, numbers, arrows, warning signs, crosses through things, labels, logos, emblems of real organisations, brands, watermarks or frames anywhere in the image. I add arrows, signs and numbers later in the app.

THE FOUR PICTURES
""" + "\n".join(f"{MIESTA[i]}: {o[2]}" for i, o in enumerate(obr)) + "\n\n(Slovak names of the pictures, for information only, never write them into the image:\n" + "\n".join(f"{i + 1}. {o[3]}" for i, o in enumerate(obr)) + ")\n"


START = f"""START HERE
==========

You are the illustrator of a Slovak family app. You have already painted its recipes, icons, menu, games and birds. This package is the most important one: the pictures for FIRST AID. It has {len(HARKY)} images with {len(HARKY) * 4} pictures. People will look at them when somebody is choking or not breathing, so they must be both beautiful and medically correct. I cut the sheets into single pictures afterwards, so the layout must be exact.

Talk to me in Slovak, briefly.

WHAT IS IN THE PACKAGE
- prompty/        one complete prompt for every image
- rozlozenie/     one layout template for every image. The beige cells only mark the place and size. Some cells contain a grey position sketch: use the position of the body and hands, never its style.
- ukazky/         styl-kresby.png and styl-ikony.png are finished pictures from the app. The new ones must look as if painted by the same hand.

HOW TO WORK
1. Read this file and all files in "prompty".
2. Use your IMAGE GENERATION tool for every image. Never draw with Python, SVG, HTML or any other code, and never make placeholders.
3. For each image use the full text of its prompt file as the image prompt, without shortening it, and give the image tool its layout template and the style picture as references. One prompt file = one generated image.
4. First make image 105 and show it to me. Wait for my answer. It decides how the helper in orange and the patient in blue look.
5. From then on ALSO give image 105 to the image tool as the reference for the people, every time. They must be the same persons on all sheets.
6. Continue in order, without asking anything in between. If you can make only one image in a reply, make it, write just "Hotovo 106" with the right number, and go on when I write "ďalej". If you reach a usage limit, tell me which number is next.

CHECK EVERY IMAGE BEFORE YOU SHOW IT
- four pictures in two rows, wide empty space between them, nothing touching;
- the hands: the right number of hands and fingers, each hand exactly where its line says (middle of the chest, between the shoulder blades, chin and not throat ...);
- arms really straight where the line says straight, head tilted or not tilted exactly as written, left and right as written;
- the same people, the same clothes: helper orange, patient blue, child red, baby yellow;
- no text, numbers, arrows, signs or logos;
- a really transparent background, not white and not a painted checkerboard;
- it looks like a professional illustrated handbook, not like clip art or a children's drawing.
If something is wrong, make the image again at once instead of explaining it.

FILES
Name the images exactly as in the list below. When all are finished, put the original full-size PNG files into one ZIP called obrazky12-hotove.zip and give me the download. If you cannot do that, tell me and I will download them one by one.

IF I ASK YOU TO REPAIR ONE PICTURE
Generate that single picture alone, landscape 1536 x 1024, in the same style and with the same people on a transparent background, and name it after the sheet and position, for example "107-2.png".

LIST OF IMAGES
""" + "\n".join(f"{c}  prompty/{c}-pomoc-{n}.txt  ->  {c}-pomoc-{n}.png" for c, (n, _) in HARKY.items()) + "\n"


def main() -> None:
    from playwright.sync_api import sync_playwright

    ukazky, nacrty, kam = pathlib.Path(sys.argv[1]), json.loads(pathlib.Path(sys.argv[2]).read_text()), pathlib.Path(sys.argv[3])
    with sync_playwright() as p, zipfile.ZipFile(kam, "w", zipfile.ZIP_DEFLATED) as z:
        z.writestr("START.txt", START)
        b = p.chromium.launch()
        g = b.new_page(viewport={"width": 1536, "height": 1024})
        for c, (n, obr) in HARKY.items():
            assert len(obr) == 4, c
            z.writestr(f"prompty/{c}-pomoc-{n}.txt", prompt(c, n, obr))
            bunky = "".join(f'<div>{nacrty[o[0]] if o[1] else ""}</div>' for o in obr)
            g.set_content("<style>body{margin:0;background:#fff;display:grid;grid-template-columns:1fr 1fr;grid-template-rows:1fr 1fr;height:1024px}"
                          "div{margin:44px 56px;background:#f1e9dc;border-radius:18px;overflow:hidden;display:grid;place-items:center;min-height:0}"
                          "svg{filter:grayscale(1) opacity(.55);height:424px!important}</style>" + bunky)
            z.writestr(f"rozlozenie/{c}.png", g.screenshot())
        b.close()
        for u in ("styl-ikony.png", "styl-kresby.png"):
            z.write(ukazky / u, f"ukazky/{u}")
    print(len(HARKY), "hárkov,", sum(len(o) for _, o in HARKY.values()), "obrázkov,", kam.stat().st_size // 1024, "kB")


if __name__ == "__main__":
    main()
