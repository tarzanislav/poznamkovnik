// SPDX-License-Identifier: MPL-2.0
package app.poznamkovnik

import android.app.Activity
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.PackageInfo
import android.content.pm.PackageInstaller
import android.content.pm.PackageManager
import android.net.ConnectivityManager
import android.net.Uri
import android.os.Build
import android.provider.Settings
import androidx.core.content.ContextCompat
import androidx.core.content.IntentCompat
import androidx.core.content.pm.PackageInfoCompat
import java.io.ByteArrayOutputStream
import java.io.File
import java.io.IOException
import java.io.InputStream
import java.io.OutputStream
import java.net.HttpURLConnection
import java.net.URL
import java.security.MessageDigest
import org.json.JSONException
import org.json.JSONObject

/**
 * Aktualizácia mimo Google Play. Adresa je pevná (docs/nemenne-hodnoty.md), z `verzia.json` sa berie
 * len číslo verzie, veľkosť a kontrolný súčet. Podpis porovnáme sami a po nás ešte raz Android.
 * Inštaláciu vždy potvrdzuje človek v okne systému.
 */
internal class Aktualizacia(private val aktivita: Activity) {
  class Chyba(val kod: String) : Exception(kod)

  class Ponuka(val verzia: String, val cislo: Long, val velkost: Long, val sha256: String)

  private val balik = aktivita.packageName
  private val spravca = aktivita.packageManager
  private val priecinok = File(aktivita.cacheDir, "aktualizacia")

  /**
   * Len ladiaca zostava: vydanie sa číta z priečinka, ktorý pripraví skúška v emulátore.
   * V zostave pre ľudí je `BuildConfig.DEBUG` konštanta `false` a táto cesta v nej nie je.
   */
  private val skusobneVydanie: File? =
    if (BuildConfig.DEBUG) File(aktivita.filesDir, "skusobne-vydanie").takeIf { it.isDirectory } else null

  /** `null` = nič nové. Skúšobná zostava sa sama neaktualizuje. */
  fun zisti(): Ponuka? {
    if (balik != "app.poznamkovnik" && skusobneVydanie == null) return null
    val text = otvor("verzia.json") { vstup ->
      ByteArrayOutputStream().also { kopiruj(vstup, it, 64 * 1024) {} }.toString("UTF-8")
    }
    val ponuka = precitaj(text) ?: return null
    if (ponuka.cislo <= PackageInfoCompat.getLongVersionCode(spravca.getPackageInfo(balik, 0))) {
      priecinok.deleteRecursively()
      return null
    }
    return ponuka
  }

  private fun precitaj(text: String): Ponuka? = try {
    // Chýbajúca časť „android“ alebo príliš starý telefón nie je chyba, len nie je čo ponúknuť.
    JSONObject(text).optJSONObject("android")
      ?.takeIf { it.optInt("minSdk", 0) <= Build.VERSION.SDK_INT }
      ?.let { Ponuka(it.getString("verzia"), it.getLong("cislo"), it.getLong("velkost"), it.getString("sha256").lowercase()) }
      ?.also {
        if (!SHA256.matches(it.sha256) || !VERZIA.matches(it.verzia) || it.velkost !in 1..NAJVIAC) {
          throw Chyba("neplatna_verzia")
        }
      }
  } catch (e: JSONException) {
    throw Chyba("neplatna_verzia")
  }

  fun jeStiahnuta(ponuka: Ponuka): Boolean = subor(ponuka).let { it.isFile && it.length() == ponuka.velkost }

  /** Mobilné dáta alebo iné pripojenie, za ktoré sa môže platiť podľa objemu. Keď sa to nevie, tiež áno. */
  fun meranePripojenie(): Boolean =
    aktivita.getSystemService(ConnectivityManager::class.java)?.isActiveNetworkMetered ?: true

  /** Stiahne a overí. Hotový súbor z minula použije znova. */
  fun stiahni(ponuka: Ponuka, postup: (Long) -> Unit) {
    val ciel = subor(ponuka)
    if (ciel.isFile && odtlacok(ciel) == ponuka.sha256) return
    priecinok.deleteRecursively()
    if (!priecinok.mkdirs()) throw Chyba("malo_miesta")
    val docasny = File(priecinok, "stahuje-sa")
    try {
      val sucet = MessageDigest.getInstance("SHA-256")
      val prislo = otvor("Poznamkovnik-Android.apk") { vstup ->
        docasny.outputStream().use { von ->
          kopiruj(vstup, von, ponuka.velkost) { (bajty, pocet, spolu) ->
            sucet.update(bajty, 0, pocet)
            postup(spolu)
          }.also { von.fd.sync() }
        }
      }
      if (prislo != ponuka.velkost || sucet.digest().hex() != ponuka.sha256) throw Chyba("nesedi_sucet")
      over(docasny, ponuka)
      if (!docasny.renameTo(ciel)) throw Chyba("malo_miesta")
    } catch (e: Exception) {
      docasny.delete()
      throw e
    }
  }

  /** Rovnaký balík, sľúbené číslo verzie a rovnaký podpis ako nainštalovaná aplikácia. */
  private fun over(apk: File, ponuka: Ponuka) {
    val nova = spravca.getPackageArchiveInfo(apk.path, PODPISY) ?: throw Chyba("neplatna_apk")
    if (nova.packageName != balik) throw Chyba("neplatna_apk")
    if (PackageInfoCompat.getLongVersionCode(nova) != ponuka.cislo) throw Chyba("neplatna_apk")
    val nase = podpisy(spravca.getPackageInfo(balik, PODPISY))
    if (nase.isEmpty() || podpisy(nova) != nase) throw Chyba("iny_podpis")
  }

  @Suppress("DEPRECATION")
  private fun podpisy(info: PackageInfo): Set<String> {
    val zoznam = (if (Build.VERSION.SDK_INT >= 28) info.signingInfo?.apkContentsSigners else null)
      ?: info.signatures
      ?: emptyArray()
    return zoznam.map { MessageDigest.getInstance("SHA-256").digest(it.toByteArray()).hex() }.toSet()
  }

  fun maPovolenie(): Boolean = spravca.canRequestPackageInstalls()

  /** Otvorí nastavenie „Inštalovať neznáme aplikácie“ len pre Poznámkovník. */
  fun ukazPovolenie() {
    aktivita.startActivity(Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:$balik")))
  }

  /** Odovzdá APK systému. `hotovo(null)` pri úspechu zvyčajne nepríde, systém aplikáciu ukončí. */
  fun nainstaluj(ponuka: Ponuka, hotovo: (String?) -> Unit) {
    if (!maPovolenie()) throw Chyba("treba_povolenie")
    val apk = subor(ponuka)
    if (!apk.isFile || odtlacok(apk) != ponuka.sha256) throw Chyba("nesedi_sucet")
    over(apk, ponuka)

    val instalator = spravca.packageInstaller
    // Zvyšky po zrušených pokusoch by zaberali miesto.
    instalator.mySessions.forEach { runCatching { instalator.abandonSession(it.sessionId) } }
    val nastavenie = PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL).apply {
      setAppPackageName(balik)
      setSize(apk.length())
      if (Build.VERSION.SDK_INT >= 31) {
        setRequireUserAction(PackageInstaller.SessionParams.USER_ACTION_REQUIRED)
      }
    }
    val cislo = instalator.createSession(nastavenie)
    val prijimac = object : BroadcastReceiver() {
      override fun onReceive(kontext: Context, sprava: Intent) {
        val stav = sprava.getIntExtra(PackageInstaller.EXTRA_STATUS, PackageInstaller.STATUS_FAILURE)
        if (stav == PackageInstaller.STATUS_PENDING_USER_ACTION) {
          val okno = IntentCompat.getParcelableExtra(sprava, Intent.EXTRA_INTENT, Intent::class.java)
          if (okno != null) {
            aktivita.startActivity(okno)
            return
          }
        }
        runCatching { aktivita.unregisterReceiver(this) }
        hotovo(
          when (stav) {
            PackageInstaller.STATUS_SUCCESS -> null
            PackageInstaller.STATUS_FAILURE_ABORTED -> "zrusene"
            PackageInstaller.STATUS_FAILURE_STORAGE -> "malo_miesta"
            PackageInstaller.STATUS_FAILURE_BLOCKED -> "zablokovane"
            PackageInstaller.STATUS_FAILURE_CONFLICT -> "iny_podpis"
            else -> "instalacia_zlyhala"
          }
        )
      }
    }
    val akcia = "$balik.AKTUALIZACIA.$cislo"
    ContextCompat.registerReceiver(aktivita, prijimac, IntentFilter(akcia), ContextCompat.RECEIVER_NOT_EXPORTED)
    try {
      instalator.openSession(cislo).use { relacia ->
        apk.inputStream().use { vstup ->
          relacia.openWrite("poznamkovnik.apk", 0, apk.length()).use { von ->
            vstup.copyTo(von)
            relacia.fsync(von)
          }
        }
        // Stav dopĺňa systém, preto musí byť zámer meniteľný; mieri len do tejto aplikácie.
        val priznaky = PendingIntent.FLAG_UPDATE_CURRENT or
          (if (Build.VERSION.SDK_INT >= 31) PendingIntent.FLAG_MUTABLE else 0)
        relacia.commit(
          PendingIntent.getBroadcast(aktivita, cislo, Intent(akcia).setPackage(balik), priznaky).intentSender
        )
      }
    } catch (e: Exception) {
      runCatching { aktivita.unregisterReceiver(prijimac) }
      runCatching { instalator.abandonSession(cislo) }
      throw e
    }
  }

  private fun subor(ponuka: Ponuka) = File(priecinok, "poznamkovnik-${ponuka.cislo}.apk")

  private fun <T> otvor(nazov: String, citaj: (InputStream) -> T): T {
    if (skusobneVydanie != null) {
      val subor = File(skusobneVydanie, nazov)
      return subor.inputStream().use { citaj(it) }
    }
    var adresa = URL(VYDANIE + nazov)
    repeat(5) {
      if (adresa.protocol != "https" || !HOSTITELIA.matches(adresa.host)) throw Chyba("neplatna_adresa")
      val spojenie = adresa.openConnection() as HttpURLConnection
      try {
        spojenie.instanceFollowRedirects = false
        spojenie.connectTimeout = 15_000
        spojenie.readTimeout = 30_000
        spojenie.useCaches = false
        spojenie.setRequestProperty("User-Agent", "Poznamkovnik")
        when (val stav = spojenie.responseCode) {
          200 -> return spojenie.inputStream.use { citaj(it) }
          301, 302, 303, 307, 308 ->
            adresa = URL(adresa, spojenie.getHeaderField("Location") ?: throw Chyba("offline"))
          // Vydanie pre Android ešte nie je.
          404 -> throw Chyba("nenajdene")
          else -> throw IOException("stav $stav")
        }
      } finally {
        spojenie.disconnect()
      }
    }
    throw Chyba("neplatna_adresa")
  }

  private fun kopiruj(
    vstup: InputStream,
    von: OutputStream,
    najviac: Long,
    kus: (Triple<ByteArray, Int, Long>) -> Unit
  ): Long {
    val bajty = ByteArray(64 * 1024)
    var spolu = 0L
    while (true) {
      val pocet = vstup.read(bajty)
      if (pocet < 0) return spolu
      spolu += pocet
      if (spolu > najviac) throw Chyba("nesedi_sucet")
      von.write(bajty, 0, pocet)
      kus(Triple(bajty, pocet, spolu))
    }
  }

  private fun odtlacok(subor: File): String {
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

  private fun ByteArray.hex() = joinToString("") { "%02x".format(it) }

  private companion object {
    /** Nemenná hodnota: docs/nemenne-hodnoty.md, názvy súborov 0004. */
    const val VYDANIE = "https://github.com/tarzanislav/poznamkovnik/releases/latest/download/"
    const val NAJVIAC = 200L * 1024 * 1024
    val HOSTITELIA = Regex("github\\.com|[a-z0-9-]+\\.githubusercontent\\.com")
    val SHA256 = Regex("[0-9a-f]{64}")
    val VERZIA = Regex("[0-9]{1,4}\\.[0-9]{1,4}\\.[0-9]{1,4}")

    /** Starý príznak navyše: Android 9 bez neho pri súbore podpisy nevyplní. */
    @Suppress("DEPRECATION")
    val PODPISY = PackageManager.GET_SIGNATURES or
      (if (Build.VERSION.SDK_INT >= 28) PackageManager.GET_SIGNING_CERTIFICATES else 0)
  }
}
