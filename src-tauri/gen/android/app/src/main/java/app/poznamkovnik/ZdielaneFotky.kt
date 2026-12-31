// SPDX-License-Identifier: MPL-2.0
package app.poznamkovnik

import android.content.ContentResolver
import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.ImageDecoder
import android.net.Uri
import android.os.Build
import androidx.core.content.IntentCompat
import java.io.ByteArrayOutputStream
import java.io.IOException
import kotlin.math.max
import kotlin.math.roundToInt

/**
 * Fotky poslané z inej aplikácie (Galéria, WhatsApp). Povolenie na fotky v telefóne netreba: čítať práve túto fotku dovolí
 * aplikácia, ktorá ju posiela. Do poznámky ich pridá až webová časť, tak ako fotku z fotoaparátu.
 */
internal object ZdielaneFotky {
  class Fotka(val typ: String, val bajty: ByteArray)

  /** O jednu viac, než sa dá pridať naraz (`NARAZ` v poznamky/fotky.ts), aby sa človek dozvedel, že zvyšok sa nepridal. */
  private const val NAJVIAC = 6
  /** Dlhšia strana verzie, ktorá ostáva v zariadení (`KROKY_VELKEJ`). */
  private const val STRANA = 2048
  private const val NAJVIAC_BAJTOV = 20_000_000

  fun zo(zamer: Intent, kontext: Context): List<Uri> {
    if (zamer.type?.startsWith("image/") != true) return emptyList()
    val adresy = when (zamer.action) {
      Intent.ACTION_SEND -> listOfNotNull(IntentCompat.getParcelableExtra(zamer, Intent.EXTRA_STREAM, Uri::class.java))
      Intent.ACTION_SEND_MULTIPLE ->
        IntentCompat.getParcelableArrayListExtra(zamer, Intent.EXTRA_STREAM, Uri::class.java).orEmpty()
      else -> emptyList()
    }
    return adresy.filter { smie(it, kontext) }.take(NAJVIAC)
  }

  /** Obrázok, ktorý človek skopíroval v inej aplikácii. */
  fun zoSchranky(adresa: Uri?, kontext: Context): List<Uri> =
    listOfNotNull(adresa?.takeIf { smie(it, kontext) && kontext.contentResolver.getType(it)?.startsWith("image/") == true })

  /** Len súbory, ktoré cudzia aplikácia ozaj ponúka: cesta v pamäti ani naše vlastné súbory sa takto podstrčiť nedajú. */
  private fun smie(adresa: Uri, kontext: Context): Boolean =
    adresa.scheme == ContentResolver.SCHEME_CONTENT && adresa.host?.startsWith(kontext.packageName) != true

  /**
   * Zmenšená fotka otočená tak, ako ju človek vidí v galérii. Systém prečíta aj HEIC, ktorý WebView nepozná, a do webovej
   * časti nejdú desiatky MB. Android 8 taký prevod nemá, tam ide súbor tak, ako je.
   */
  fun precitaj(kontext: Context, adresa: Uri): Fotka {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.P) return povodna(kontext, adresa)
    val obraz = ImageDecoder.decodeBitmap(ImageDecoder.createSource(kontext.contentResolver, adresa)) { dekoder, udaje, _ ->
      dekoder.allocator = ImageDecoder.ALLOCATOR_SOFTWARE
      val pomer = STRANA.toDouble() / max(udaje.size.width, udaje.size.height)
      if (pomer < 1) {
        dekoder.setTargetSize(max(1, (udaje.size.width * pomer).roundToInt()), max(1, (udaje.size.height * pomer).roundToInt()))
      }
    }
    try {
      // Snímka obrazovky býva PNG s priehľadnosťou; v JPEG by bola čierna.
      val png = obraz.hasAlpha()
      val von = ByteArrayOutputStream()
      if (!obraz.compress(if (png) Bitmap.CompressFormat.PNG else Bitmap.CompressFormat.JPEG, 95, von)) throw IOException()
      return Fotka(if (png) "image/png" else "image/jpeg", von.toByteArray())
    } finally {
      obraz.recycle()
    }
  }

  private fun povodna(kontext: Context, adresa: Uri): Fotka {
    val bajty = kontext.contentResolver.openInputStream(adresa)?.use { vstup ->
      val von = ByteArrayOutputStream()
      val kus = ByteArray(64 * 1024)
      while (true) {
        val n = vstup.read(kus)
        if (n < 0) break
        if (von.size() + n > NAJVIAC_BAJTOV) throw IOException()
        von.write(kus, 0, n)
      }
      von.toByteArray()
    } ?: throw IOException()
    return Fotka(kontext.contentResolver.getType(adresa)?.takeIf { it.startsWith("image/") } ?: "image/jpeg", bajty)
  }
}
