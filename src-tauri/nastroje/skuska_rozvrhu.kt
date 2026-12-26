// SPDX-License-Identifier: MPL-2.0
// Skúška plánu upozornení pre Android bez telefónu.
//   kotlinc …/app/poznamkovnik/Rozvrh.kt src-tauri/nastroje/skuska_rozvrhu.kt -include-runtime -d r.jar && java -jar r.jar
package app.poznamkovnik

import java.io.FileDescriptor
import java.io.FileOutputStream
import java.io.PrintStream
import kotlin.random.Random
import kotlin.system.exitProcess

private var chyby = 0

private fun over(podmienka: Boolean, text: String) {
  println("${if (podmienka) "v poriadku " else "CHYBA      "} $text")
  if (!podmienka) chyby++
}

private const val MIN = 60_000L
private const val HOD = 60 * MIN
/** Celá minúta, nech sa dobre počíta. */
private const val T = 1_800_000_000_000L
private val SLOVA = Slova("Pripomienky", "Odložiť o hodinu", "Zmeškané", "Zmeškané pripomienky", "")

private fun b(id: String, kedy: Long, krok: String = "0", rusi: List<String> = emptyList(), vyskyt: String = "d") =
  "$id|$vyskyt|$krok".let { Budik(it, kedy, "Názov $id", "dnes", id, listOf(it), rusi, true) }

private fun plan(vararg budiky: Budik, ticho: List<Okno> = emptyList(), slova: Slova = SLOVA) = Rozvrh(slova, budiky.toList(), ticho)
private fun novy(vararg budiky: Budik, ticho: List<Okno> = emptyList(), slova: Slova = SLOVA) =
  Rozvrh(slova).nahrad(plan(*budiky, ticho = ticho, slova = slova), 0, emptySet())

fun main() {
  System.setOut(PrintStream(FileOutputStream(FileDescriptor.out), true, "UTF-8"))

  // ── zvonenie ──
  val tri = novy(b("c", T + 2 * HOD), b("a", T), b("b", T))
  over(tri.dalsi(T - MIN) == T, "najbližší budík je prvý v pláne")
  over(tri.zazvon(T - 1).let { it.first == tri && it.second.isEmpty() }, "pred časom sa nič neukáže")
  val (po, ukaz) = tri.zazvon(T + 5)
  over(ukaz.map { it.zaznam } == listOf("a", "b") && po.dalsi(T + 5) == T + 2 * HOD, "v rovnakom čase zaznejú obe naraz a naplánuje sa ďalší")
  over(po.udalosti.single().kluce == listOf("a|d|0", "b|d|0") && po.ukazane.size == 2, "jadro sa dozvie, čo zaznelo")
  over(po.zazvon(T + 6).second.isEmpty(), "druhý raz už nezaznie")
  over(po.dalsiBuduci(T) == T + 2 * HOD && tri.dalsiBuduci(T) == T + 2 * HOD, "v otvorenej aplikácii sa plánuje len to, čo ešte bude")
  over(novy().dalsi(T) == null, "prázdny plán nemá budík")

  // ── zmeškané ──
  val dlho = novy(b("a", T - 26 * HOD, vyskyt = "1"), b("a", T - 2 * HOD, vyskyt = "2"), b("b", T - HOD), b("c", T - MIN), b("d", T + HOD))
  val (poDlhom, naraz) = dlho.zazvon(T)
  over(naraz.map { it.nadpis } == listOf("Názov c", "Zmeškané pripomienky"), "po zapnutí telefónu príde čerstvé zvlášť a zmeškané v jednom súhrne")
  over(naraz[1].text == "Názov a, Názov b" && naraz[1].zaznam == "" && !naraz[1].odlozit, "opakovaná vec je v súhrne raz")
  over(poDlhom.budiky.map { it.zaznam } == listOf("d") && poDlhom.udalosti.single().kluce.size == 4, "zo zmeškaných nič neostane a jadro vie o všetkých")
  val jedna = novy(b("a", T - HOD)).zazvon(T).second.single()
  over(jedna.nadpis == "Zmeškané: Názov a" && jedna.zaznam == "a", "jediná zmeškaná príde sama a otvorí sa")
  val tichy = novy(b("a", T - HOD).copy(ticho = true)).zazvon(T).second.single()
  over(tichy.nadpis == "Názov a" && tichy.ticho, "pamätný deň príde aj neskôr ticho a bez slova zmeškané")
  val skryte = novy(b("a", T - HOD), b("b", T - HOD), slova = SLOVA.copy(zmeskaneText = "Otvor Poznámkovník.")).zazvon(T).second.single()
  over(skryte.text == "Otvor Poznámkovník.", "pri skrytom texte súhrn názvy nevypíše")
  val noc = novy(b("a", T - HOD), b("b", T + 5 * HOD), ticho = listOf(Okno(T - MIN, T + 3 * HOD)))
  over(noc.zazvon(T).second.isEmpty() && noc.dalsi(T) == T + 3 * HOD, "zmeškané v tichých hodinách počká na ich koniec")
  over(noc.zazvon(T + 3 * HOD).second.single().zaznam == "a", "a potom príde")
  val vyzva = Budik("vyzva", T, "Otvor Poznámkovník", "", "", listOf("vyzva"), emptyList(), false)
  over(novy(vyzva).zazvon(T + 9 * HOD).second.single().nadpis == "Otvor Poznámkovník", "zmeškaná výzva príde bez slova zmeškané")
  over(novy(b("a", T - HOD), vyzva).zazvon(T + 9 * HOD).second.single().nadpis == "Zmeškané: Názov a", "vedľa zmeškanej pripomienky výzva netreba")

  // ── odozva ──
  val stupne = novy(b("a", T, rusi = listOf("a|d|-15", "a|d|-60")), b("a", T + 15 * MIN, "-15"), b("a", T + 60 * MIN, "-60"), b("a", T + 24 * HOD, vyskyt = "e")).zazvon(T).first
  over(stupne.budiky.size == 3 && stupne.dalsi(T) == T + 15 * MIN, "bez odozvy sa pripomienka ozve znova")
  val zareagoval = stupne.reaguj("a|d|0", T + MIN)
  over(zareagoval.budiky.map { it.kluc } == listOf("a|e|0") && zareagoval.ukazane.isEmpty(), "po odozve sa opakovanie zruší, ďalší výskyt ostane")
  over(zareagoval.udalosti.last().let { it.druh == "odozva" && it.kluce == listOf("a|d|0") }, "jadro sa o odozve dozvie")
  over(zareagoval.reaguj("a|d|0", T + 2 * MIN) == zareagoval, "druhá odozva na to isté nič nemení")

  // ── odloženie ──
  val odlozene = stupne.odloz("a|d|0", T + MIN + 1)
  val kedy = T + 62 * MIN
  over(odlozene.budiky.map { it.kluc } == listOf("a|d|o$kedy", "a|e|0"), "odložená príde o hodinu na celú minútu a opakovania sa zrušia")
  over(odlozene.budiky[0].let { it.text == "" && it.nadpis == "Názov a" }, "odložená nehovorí „dnes“")
  over(odlozene.udalosti.last().let { it.druh == "odlozene" && it.dokedy == kedy && it.zaznam == "a" }, "jadro sa dozvie, dokedy je odložená")
  over(odlozene.zazvon(kedy).second.single().kluc == "a|d|o$kedy", "a naozaj zaznie")
  val vNoci = novy(b("a", T), ticho = listOf(Okno(T + 30 * MIN, T + 8 * HOD))).zazvon(T)
  over(!vNoci.first.daSaOdlozit(vNoci.second[0], T) && tri.daSaOdlozit(ukaz[0], T), "pred tichými hodinami sa odloženie o hodinu neponúkne")
  over(vNoci.first.odloz("a|d|0", T).budiky.single().kedy == T + 8 * HOD, "ťuknuté neskoro sa posunie za ne")
  over(novy(vyzva).zazvon(T).first.let { it.odloz("vyzva", T) == it }, "čo sa odložiť nedá, neodloží sa")

  // ── nový plán ──
  over(po.nahrad(plan(b("a", T), b("e", T + HOD)), 1, emptySet()).budiky.size == 2, "čo jadro potvrdilo, rozhoduje jeho plán")
  over(po.nahrad(plan(b("a", T), b("e", T + HOD)), 0, emptySet()).budiky.map { it.zaznam } == listOf("e"), "čo zaznelo, kým sa plán chystal, nezaznie znova")
  over(po.nahrad(plan(), 1, setOf("a|d|0")).let { it.ukazane.map(Budik::zaznam) == listOf("b") && it.udalosti.isEmpty() && it.budiky.isEmpty() }, "vybavené zhasne, potvrdené sa zabudne, starý plán zmizne celý")
  val pocas = odlozene.nahrad(plan(b("a", T, rusi = listOf("a|d|-15", "a|d|-60")), b("a", T + 15 * MIN, "-15"), b("a", T + 24 * HOD, vyskyt = "e")), 1, emptySet())
  over(pocas.budiky.map { it.kluc } == listOf("a|d|o$kedy", "a|e|0"), "odloženie, o ktorom jadro ešte nevie, nový plán nezmaže")
  over(odlozene.nahrad(plan(b("a", kedy, "o$kedy")), 1, emptySet()).budiky.size == 1, "a keď o ňom už vie, neostane dva razy")

  // ── náhodné príbehy ── nič nezaznie dva razy a nič sa nestratí
  val zle = (1..3000).count { !pribeh(Random(it)) }
  over(zle == 0, "3000 náhodných príbehov: každé upozornenie zaznelo práve raz ($zle zlých)")

  println(if (chyby > 0) "\n$chyby chýb" else "\nVšetko prešlo")
  exitProcess(if (chyby > 0) 1 else 0)
}

/** Telefón sa vypína, aplikácia sa otvára a odovzdáva plán v náhodných chvíľach; plán jadra sa rovná tomu, čo ešte nezaznelo. */
private fun pribeh(r: Random): Boolean {
  val vsetky = (0 until 20).map { b("v$it", T + r.nextLong(0, 48) * 30 * MIN) }
  val ticho = listOf(Okno(T + 10 * HOD, T + 17 * HOD))
  var jadroVie = emptySet<String>()
  val zaznelo = mutableListOf<String>()
  var rozvrh = Rozvrh(SLOVA).nahrad(Rozvrh(SLOVA, vsetky, ticho), 0, emptySet())
  var cas = T - MIN
  while (cas < T + 30 * HOD) {
    cas += r.nextLong(1, 200) * MIN
    if (r.nextInt(3) == 0) {
      val potvrdene = rozvrh.udalosti.lastOrNull()?.cislo ?: 0
      jadroVie = jadroVie + rozvrh.udalosti.flatMap { it.kluce }
      // Budík môže zazvoniť aj medzi čítaním a odovzdaním plánu.
      if (r.nextBoolean()) rozvrh.zazvon(cas).let { (po, _) -> zaznelo += po.udalosti.drop(rozvrh.udalosti.size).flatMap { it.kluce }; rozvrh = po }
      rozvrh = rozvrh.nahrad(Rozvrh(SLOVA, vsetky.filter { it.kluc !in jadroVie }, ticho), potvrdene, emptySet())
    }
    val (po, ukaz) = rozvrh.zazvon(cas)
    if (ukaz.size > 1 && ukaz.count { cas - it.kedy > Rozvrh.MESKA } > 1) return false
    if (ukaz.isNotEmpty()) zaznelo += po.udalosti.last().kluce
    rozvrh = po
  }
  return zaznelo.size == vsetky.size && zaznelo.toSet().size == vsetky.size
}
