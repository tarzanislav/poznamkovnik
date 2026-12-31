// SPDX-License-Identifier: MPL-2.0
package app.poznamkovnik

/** Jedno upozornenie z plánu. Kľúče patria jadru, telefón ich len vracia. */
internal data class Budik(
  val kluc: String,
  val kedy: Long,
  val nadpis: String,
  val text: String,
  /** Čo otvorí ťuknutie; rozumie mu len aplikácia, prázdne otvorí zoznam pripomienok. */
  val zaznam: String,
  /** Čo sa ukázaním ohlási jadru. */
  val kluce: List<String>,
  /** Neskoršie opakovania, ktoré po odozve na toto upozornenie netreba. */
  val rusi: List<String>,
  val odlozit: Boolean,
  /** Pamätný deň: bez zvuku a bez slova „Zmeškané“. */
  val ticho: Boolean = false
)

/** Tiché hodiny `[od, do)`. */
internal data class Okno(val od: Long, val koniec: Long)

/** Slová upozornení v jazyku aplikácie; telefón si žiadne vlastné nepíše. */
internal data class Slova(
  val kanal: String,
  val odlozit: String,
  /** Pred nadpis jedného zmeškaného. */
  val zmeskane: String,
  val zmeskaneNadpis: String,
  /** Len pri skrytom texte; inak súhrn vypíše názvy. */
  val zmeskaneText: String
)

/** Čo sa stalo, kým jadro nebežalo. */
internal data class Udalost(
  val cislo: Long,
  val druh: String,
  val kedy: Long,
  val kluce: List<String>,
  val rusi: List<String> = emptyList(),
  val zaznam: String = "",
  /** Len pri odložení: dokedy a kľúč upozornenia, ktoré vtedy príde. */
  val dokedy: Long = 0,
  val novy: String = ""
)

/**
 * Plán upozornení a čo z neho už zaznelo (0009 B3). Nič nemení na mieste, každá zmena vráti nový rozvrh.
 * Zámerne bez Androidu, aby sa dal vyskúšať aj mimo telefónu (src-tauri/nastroje/skuska_rozvrhu.kt).
 */
internal data class Rozvrh(
  val slova: Slova,
  val budiky: List<Budik> = emptyList(),
  val ticho: List<Okno> = emptyList(),
  /** Čo v telefóne visí a človek na to ešte nereagoval. */
  val ukazane: List<Budik> = emptyList(),
  /** Čo jadro ešte nepotvrdilo. */
  val udalosti: List<Udalost> = emptyList(),
  val poradie: Long = 0,
  /** Chce človek pripomienky v tomto telefóne? Plán zo staršej verzie to nehovorí, vtedy platí áno. */
  val zapnute: Boolean = true
) {
  /**
   * Nový plán nahradí starý celý. Čo sa stalo po udalosti `potvrdene`, jadro ešte nevedelo, preto to platí aj preň:
   * nič nezaznie druhý raz a odloženie sa nestratí. `zhasni` sú ukázané upozornenia, ktoré už neplatia.
   */
  fun nahrad(plan: Rozvrh, potvrdene: Long, zhasni: Set<String>): Rozvrh {
    val ostatne = udalosti.filter { it.cislo > potvrdene }
    val odlozene = budiky.filter { b -> ostatne.any { it.novy == b.kluc } }
    return copy(
      slova = plan.slova,
      budiky = (ostatne.fold(plan.budiky) { zoznam, u -> zoznam.po(u) } + odlozene).distinctBy { it.kluc }.sortedBy { it.kedy },
      ticho = plan.ticho,
      ukazane = ukazane.filter { it.kluc !in zhasni },
      udalosti = ostatne,
      zapnute = plan.zapnute
    )
  }

  /** Kedy má telefón zazvoniť najbližšie. Minulosť znamená „hneď“; zmeškané čaká na koniec tichých hodín. */
  fun dalsi(teraz: Long): Long? = budiky.minOfOrNull { if (jeNeskoro(it, teraz)) tichoDo(teraz) ?: it.kedy else it.kedy }

  /** Najbližší, ktorý ešte len bude; kým je aplikácia otvorená, čo už nastalo, ukáže ona. */
  fun dalsiBuduci(teraz: Long): Long? = budiky.filter { it.kedy > teraz }.minOfOrNull { it.kedy }

  /** Upozornenia, ktoré majú teraz zaznieť; čo sa zmeškalo, kým bol telefón vypnutý, je jedno. */
  fun zazvon(teraz: Long): Pair<Rozvrh, List<Budik>> {
    val (neskoro, vcas) = budiky.filter { it.kedy <= teraz }.partition { jeNeskoro(it, teraz) }
    val zmeskane = if (tichoDo(teraz) == null) neskoro else emptyList()
    val ukaz = vcas + listOfNotNull(suhrn(zmeskane))
    if (ukaz.isEmpty()) return this to ukaz
    val u = Udalost(poradie + 1, ZAZNELO, teraz, (vcas + zmeskane).flatMap { it.kluce })
    val nove = ukaz.map { it.kluc }
    return copy(
      budiky = budiky.po(u),
      ukazane = (ukazane.filter { it.kluc !in nove } + ukaz).takeLast(NAJVIAC_UKAZANYCH),
      udalosti = udalosti + u,
      poradie = u.cislo
    ) to ukaz
  }

  private fun suhrn(zmeskane: List<Budik>): Budik? {
    // Z opakovanej veci stačí posledná. Výzva otvoriť aplikáciu má zmysel, len keď nie je čo iné ukázať.
    val veci = zmeskane.groupBy { it.zaznam.ifEmpty { it.kluc } }.values.map { it.last() }.sortedBy { it.kedy }
    val ine = veci.filter { it.kluc != VYZVA }
    if (ine.isEmpty()) return veci.firstOrNull()
    val kluce = zmeskane.flatMap { it.kluce }
    val rusi = zmeskane.flatMap { it.rusi }
    val posledna = ine.last()
    if (ine.size == 1) {
      val nadpis = if (posledna.ticho) posledna.nadpis else "${slova.zmeskane}: ${posledna.nadpis}"
      return posledna.copy(nadpis = nadpis, kluce = kluce, rusi = rusi, odlozit = false)
    }
    val text = slova.zmeskaneText.ifEmpty { ine.joinToString(", ") { it.nadpis } }
    return Budik(ZMESKANE, posledna.kedy, slova.zmeskaneNadpis, text, "", kluce, rusi, false)
  }

  /** Človek upozornenie otvoril alebo zavrel. */
  fun reaguj(kluc: String, teraz: Long): Rozvrh {
    val b = ukazane.find { it.kluc == kluc } ?: return this
    return zapis(b, Udalost(poradie + 1, ODOZVA, teraz, b.kluce, b.rusi))
  }

  /** O hodinu znova, v tichých hodinách až po nich. Text by mohol hovoriť „dnes“, čo vtedy nemusí platiť. */
  fun odloz(kluc: String, teraz: Long): Rozvrh {
    val b = ukazane.find { it.kluc == kluc }?.takeIf { it.odlozit } ?: return this
    val dokedy = zaHodinu(teraz).let { tichoDo(it) ?: it }
    val novy = b.kluce.last().substringBeforeLast('|') + "|o$dokedy"
    val po = zapis(b, Udalost(poradie + 1, ODLOZENE, teraz, b.kluce, b.rusi, b.zaznam, dokedy, novy))
    val znova = b.copy(kluc = novy, kedy = dokedy, text = "", kluce = listOf(novy), rusi = emptyList())
    return po.copy(budiky = (po.budiky + znova).sortedBy { it.kedy })
  }

  /** Smie mať upozornenie tlačidlo „Odložiť o hodinu“? Do tichých hodín nie, prišlo by až ráno. */
  fun daSaOdlozit(b: Budik, teraz: Long): Boolean = b.odlozit && tichoDo(zaHodinu(teraz)) == null

  private fun zapis(b: Budik, u: Udalost) =
    copy(budiky = budiky.po(u), ukazane = ukazane - b, udalosti = udalosti + u, poradie = u.cislo)

  private fun jeNeskoro(b: Budik, teraz: Long) = teraz - b.kedy > MESKA

  private fun tichoDo(cas: Long): Long? = ticho.find { cas >= it.od && cas < it.koniec }?.koniec

  /** Plán po udalosti: bez toho, čo zaznelo alebo netreba, a pri odložení aj bez skorších upozornení na tú istú vec. */
  private fun List<Budik>.po(u: Udalost): List<Budik> = filter { b ->
    !(u.kluce + u.rusi).containsAll(b.kluce) && !(u.zaznam.isNotEmpty() && b.zaznam == u.zaznam && b.kedy <= u.dokedy)
  }

  companion object {
    const val ZAZNELO = "zaznelo"
    const val ODOZVA = "odozva"
    const val ODLOZENE = "odlozene"
    /** Kľúč výzvy „Otvor Poznámkovník“ v pláne jadra. */
    const val VYZVA = "vyzva"
    const val ZMESKANE = "zmeskane"
    /** Rovnako ako v jadre (pripomienky/plan.ts): až potom je upozornenie zmeškané. */
    const val MESKA = 10 * 60_000L
    private const val HODINA = 60 * 60_000L
    private const val NAJVIAC_UKAZANYCH = 50

    private fun zaHodinu(teraz: Long) = (teraz + HODINA + 59_999) / 60_000 * 60_000
  }
}
