// SPDX-License-Identifier: MPL-2.0
package app.poznamkovnik

import java.io.ByteArrayOutputStream
import java.io.File
import java.io.FileOutputStream
import java.io.IOException
import java.io.InputStream
import java.io.OutputStream
import java.net.HttpURLConnection
import java.net.URL
import java.security.MessageDigest

/**
 * Stiahnutie súboru vydania. Po prerušení pokračuje tam, kde skončilo, a dá sa zrušiť z iného vlákna.
 * Zámerne bez Androidu, aby sa dalo vyskúšať aj mimo telefónu (src-tauri/nastroje/skuska_stahovania.kt).
 */
internal open class Stahovanie(private val zaklad: String, private val povolena: (URL) -> Boolean) {
  class Chyba(val kod: String) : Exception(kod)

  /** Zvýši sa pri každom zrušení. Podľa toho sa zastaví aj sťahovanie, ktoré ešte len čaká v rade. */
  @Volatile var zruseni = 0
    private set
  @Volatile var bezi = false
    private set
  @Volatile private var spojenie: HttpURLConnection? = null

  fun zrus() {
    zruseni++
  }

  /**
   * Skúsi prerušiť aj čakanie na sieť. Keď to spojenie nedovolí, sťahovanie sa zastaví pri ďalšom kúsku,
   * najneskôr po `readTimeout`. Nesmie bežať na hlavnom vlákne.
   */
  fun prerus() {
    spojenie?.disconnect()
  }

  fun text(nazov: String): String = otvor(nazov, 0, false) { vstup, _ ->
    ByteArrayOutputStream().also { kopiruj(vstup, it, 0, 64 * 1024) {} }.toString("UTF-8")
  }

  /**
   * Doplní `subor` na sľúbenú veľkosť a overí jeho odtlačok. Prerušený ostane na ďalší pokus, zlý sa zmaže.
   * `pred` je hodnota `zruseni` vo chvíli, keď si človek sťahovanie vyžiadal.
   */
  fun stiahni(nazov: String, subor: File, velkost: Long, sha256: String, pred: Int = zruseni, postup: (Long) -> Unit) {
    bezi = true
    try {
      if (zruseni != pred) throw Chyba("zrusene")
      if (subor.length() > velkost) subor.delete()
      val mame = subor.length()
      var odZaciatku = false
      if (mame < velkost) {
        // Druhý raz to isté miesto potrebuje systém: pri inštalácii si urobí vlastnú kópiu.
        if ((subor.absoluteFile.parentFile?.usableSpace ?: 0) < 2 * velkost - mame) throw Chyba("malo_miesta")
        otvor(nazov, mame, true) { vstup, od ->
          odZaciatku = od == 0L
          FileOutputStream(subor, od > 0).use { von ->
            kopiruj(vstup, von, od, velkost) { spolu ->
              if (zruseni != pred) throw Chyba("zrusene")
              postup(spolu)
            }
            von.fd.sync()
          }
        }
        if (subor.length() != velkost) throw IOException("súbor nie je celý")
      }
      // Zlý môže byť len kúsok z minula; až keď nesedí súbor stiahnutý naraz, je zlé samotné vydanie.
      if (odtlacok(subor) != sha256) throw Chyba(if (odZaciatku) "nesedi_sucet" else ODZNOVA)
    } catch (e: Exception) {
      // Prerušené spojenie sa hlási ako chyba siete.
      if (zruseni != pred) throw Chyba("zrusene")
      if (e is Chyba && e.kod in NANIC) subor.delete()
      if (e is Chyba && e.kod == ODZNOVA) throw IOException("treba začať odznova")
      throw e
    } finally {
      bezi = false
    }
  }

  /** `citaj` dostane údaje a miesto, od ktorého sú; server smie pokračovanie odmietnuť a poslať všetko od začiatku. */
  protected open fun <T> otvor(nazov: String, od: Long, sledovat: Boolean, citaj: (InputStream, Long) -> T): T {
    var adresa = URL(zaklad + nazov)
    repeat(5) {
      if (!povolena(adresa)) throw Chyba("neplatna_adresa")
      val s = adresa.openConnection() as HttpURLConnection
      if (sledovat) spojenie = s
      try {
        s.instanceFollowRedirects = false
        s.connectTimeout = 15_000
        s.readTimeout = 30_000
        s.useCaches = false
        s.setRequestProperty("User-Agent", "Poznamkovnik")
        s.setRequestProperty("Accept-Encoding", "identity")
        if (od > 0) s.setRequestProperty("Range", "bytes=$od-")
        when (val stav = s.responseCode) {
          200 -> return s.inputStream.use { citaj(it, 0) }
          206 -> {
            if (s.getHeaderField("Content-Range")?.startsWith("bytes $od-") != true) throw Chyba(ODZNOVA)
            return s.inputStream.use { citaj(it, od) }
          }
          301, 302, 303, 307, 308 ->
            adresa = URL(adresa, s.getHeaderField("Location") ?: throw IOException("presmerovanie bez adresy"))
          // Vydanie pre Android ešte nie je.
          404 -> throw Chyba("nenajdene")
          416 -> throw Chyba(ODZNOVA)
          else -> throw IOException("stav $stav")
        }
      } finally {
        if (sledovat) spojenie = null
        s.disconnect()
      }
    }
    throw Chyba("neplatna_adresa")
  }

  private fun kopiruj(vstup: InputStream, von: OutputStream, od: Long, najviac: Long, kus: (Long) -> Unit) {
    val bajty = ByteArray(64 * 1024)
    var spolu = od
    while (true) {
      val pocet = vstup.read(bajty)
      if (pocet < 0) return
      spolu += pocet
      if (spolu > najviac) throw Chyba("nesedi_sucet")
      try {
        von.write(bajty, 0, pocet)
      } catch (e: IOException) {
        throw Chyba("malo_miesta")
      }
      kus(spolu)
    }
  }

  companion object {
    private const val ODZNOVA = "odznova"
    /** Po týchto chybách čiastočný súbor nemá cenu: je zlý alebo zaberá miesto, ktoré chýba. */
    private val NANIC = setOf("nesedi_sucet", "malo_miesta", ODZNOVA)

    fun odtlacok(subor: File): String {
      val sucet = MessageDigest.getInstance("SHA-256")
      subor.inputStream().use { vstup ->
        val bajty = ByteArray(64 * 1024)
        while (true) {
          val pocet = vstup.read(bajty)
          if (pocet < 0) break
          sucet.update(bajty, 0, pocet)
        }
      }
      return sucet.digest().hex()
    }

    fun ByteArray.hex() = joinToString("") { "%02x".format(it) }
  }
}
