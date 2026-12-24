// SPDX-License-Identifier: MPL-2.0
package app.poznamkovnik

import android.content.Context
import android.speech.tts.TextToSpeech
import android.speech.tts.UtteranceProgressListener
import android.speech.tts.Voice
import java.util.Locale
import java.util.concurrent.CompletableFuture
import java.util.concurrent.Executors
import java.util.concurrent.TimeUnit

/**
 * Čítanie nahlas hlasom telefónu (docs/rozhodnutia/0012). Text nesmie odísť na internet, preto sa použije len hlas,
 * o ktorom systém hovorí, že sieť nepotrebuje a v telefóne naozaj je. Text ani jeho kus sa do záznamov nedostanú.
 *
 * Systémová služba sa spustí až pri prvom čítaní a beží vo vlastnom vlákne, lebo jej štart trvá aj sekundy.
 */
internal class Hlas(private val kontext: Context, private val docitane: (cislo: Int) -> Unit) {
  /** V telefóne nie je hlas, ktorý by tento jazyk prečítal bez internetu. */
  class Chyba : Exception()

  private val vlakno = Executors.newSingleThreadExecutor()
  private var sluzba: TextToSpeech? = null

  /** Čítanie, ktoré platí; staršie sa už nezačne a jeho koniec sa neohlási. */
  @Volatile private var platne = 0

  /** Nahradí, čo sa číta teraz. `hotovo` dostane meno hlasu, alebo chybu. */
  fun citaj(cislo: Int, text: String, jazyk: String, hotovo: (Result<String>) -> Unit) {
    platne = cislo
    vlakno.execute { hotovo(runCatching { zacni(cislo, text, jazyk) }) }
  }

  fun zastav() {
    platne = 0
    vlakno.execute { sluzba?.stop() }
  }

  /** Pustí službu hlasu. Ďalšie čítanie ju spustí znova, preto si po ceste do nastavení všimne nový hlas aj inú službu. */
  fun uvolni() {
    platne = 0
    vlakno.execute(::zavriSluzbu)
  }

  private fun zacni(cislo: Int, text: String, jazyk: String): String {
    repeat(2) {
      val s = sluzba ?: spusti()
      // Služba, ktorú systém medzitým ukončil, neodpovie nič; vtedy sa raz skúsi nová.
      val hlasy: Set<Voice>? = s.voices
      if (hlasy != null) {
        val hlas = vyber(hlasy, runCatching { s.defaultVoice?.name }.getOrNull(), jazyk)
        if (hlas == null) {
          zavriSluzbu()
          throw Chyba()
        }
        if (cislo != platne) return hlas.name
        if (s.setVoice(hlas) == TextToSpeech.SUCCESS && povedz(s, cislo, text)) return hlas.name
      }
      zavriSluzbu()
    }
    throw IllegalStateException()
  }

  private fun spusti(): TextToSpeech {
    val stav = CompletableFuture<Int>()
    val nova = TextToSpeech(kontext) { stav.complete(it) }
    val vysledok = runCatching { stav.get(CAKAJ, TimeUnit.SECONDS) }
    if (vysledok.getOrNull() != TextToSpeech.SUCCESS) {
      nova.shutdown()
      // Telefón, ktorý žiadnu službu hlasu nemá, odpovie hneď chybou; kto neodpovie vôbec, len nestihol.
      throw if (vysledok.isSuccess) Chyba() else IllegalStateException()
    }
    nova.setOnUtteranceProgressListener(object : UtteranceProgressListener() {
      override fun onStart(id: String) = Unit
      override fun onDone(id: String) = skoncilo(id)
      override fun onStop(id: String, prerusene: Boolean) = skoncilo(id)
      override fun onError(id: String, kod: Int) = skoncilo(id)
      @Deprecated("Volá ju len Android pred verziou 5.")
      override fun onError(id: String) = skoncilo(id)
    })
    sluzba = nova
    return nova
  }

  private fun skoncilo(id: String) {
    val cislo = id.toIntOrNull() ?: return
    if (cislo == platne) docitane(cislo)
  }

  private fun vyber(hlasy: Set<Voice>, predvoleny: String?, jazyk: String): Voice? {
    val hladany = kod(Locale.forLanguageTag(jazyk))
    val krajina = Locale.getDefault().country
    return hlasy
      .filter { !it.isNetworkConnectionRequired && TextToSpeech.Engine.KEY_FEATURE_NOT_INSTALLED !in it.features.orEmpty() && kod(it.locale) == hladany }
      .maxWithOrNull(compareBy<Voice>({ it.name == predvoleny }, { it.locale.country == krajina }, { it.quality }))
  }

  /** Služby píšu jazyk raz ako „sk“, inokedy ako „slk“. */
  private fun kod(jazyk: Locale): String = runCatching { jazyk.isO3Language }.getOrDefault(jazyk.language)

  /** Službe sa smie dať naraz len obmedzene dlhý text; koniec ohlási až posledný kus. */
  private fun povedz(s: TextToSpeech, cislo: Int, text: String): Boolean {
    val kusy = kusy(text, TextToSpeech.getMaxSpeechInputLength() - 1)
    return kusy.withIndex().all { (i, kus) ->
      val rad = if (i == 0) TextToSpeech.QUEUE_FLUSH else TextToSpeech.QUEUE_ADD
      s.speak(kus, rad, null, if (i == kusy.lastIndex) "$cislo" else "$cislo/$i") == TextToSpeech.SUCCESS
    }
  }

  private fun kusy(text: String, najviac: Int): List<String> {
    val v = mutableListOf<String>()
    var zvysok = text
    while (zvysok.length > najviac) {
      val kde = zvysok.lastIndexOf(' ', najviac).takeIf { it > 0 } ?: najviac
      v += zvysok.substring(0, kde)
      zvysok = zvysok.substring(kde)
    }
    return v + zvysok
  }

  private fun zavriSluzbu() {
    sluzba?.shutdown()
    sluzba = null
  }

  private companion object {
    /** Sekúnd na štart služby hlasu; na pomalom telefóne trvá aj niekoľko. */
    const val CAKAJ = 10L
  }
}
