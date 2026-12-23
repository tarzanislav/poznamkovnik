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
import app.poznamkovnik.Stahovanie.Chyba
import app.poznamkovnik.Stahovanie.Companion.hex
import app.poznamkovnik.Stahovanie.Companion.odtlacok
import java.io.File
import java.io.FilterInputStream
import java.io.InputStream
import java.security.MessageDigest
import org.json.JSONException
import org.json.JSONObject

/**
 * Aktualizácia mimo Google Play. Adresa je pevná (docs/nemenne-hodnoty.md), z `verzia.json` sa berie
 * len číslo verzie, veľkosť a kontrolný súčet. Podpis porovnáme sami a po nás ešte raz Android.
 * Inštaláciu vždy potvrdzuje človek v okne systému.
 */
internal class Aktualizacia(private val aktivita: Activity) {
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
  private val stahovanie = skusobneVydanie?.let(::ZPriecinka)
    ?: Stahovanie(VYDANIE) { it.protocol == "https" && HOSTITELIA.matches(it.host) }

  /** `null` = nič nové. Skúšobná zostava sa sama neaktualizuje. */
  fun zisti(): Ponuka? {
    if (balik != "app.poznamkovnik" && skusobneVydanie == null) return null
    val ponuka = precitaj(stahovanie.text("verzia.json")) ?: return null
    if (ponuka.cislo <= PackageInfoCompat.getLongVersionCode(spravca.getPackageInfo(balik, 0))) {
      if (!stahovanie.bezi) priecinok.deleteRecursively()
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

  /** Koľko z novej verzie už v telefóne je, aj z prerušeného sťahovania. */
  fun mame(ponuka: Ponuka): Long = if (jeStiahnuta(ponuka)) ponuka.velkost else minOf(ciastka(ponuka).length(), ponuka.velkost)

  /** Mobilné dáta alebo iné pripojenie, za ktoré sa môže platiť podľa objemu. Keď sa to nevie, tiež áno. */
  fun meranePripojenie(): Boolean =
    aktivita.getSystemService(ConnectivityManager::class.java)?.isActiveNetworkMetered ?: true

  /** Hodnota pre `stiahni`: čo sa zruší po nej, sa už nezačne. */
  val zruseni: Int get() = stahovanie.zruseni

  fun zrus() = stahovanie.zrus()

  fun prerus() = stahovanie.prerus()

  /** Stiahne a overí. Hotový súbor z minula použije znova, v prerušenom pokračuje. */
  fun stiahni(ponuka: Ponuka, pred: Int, postup: (Long) -> Unit) {
    val ciel = subor(ponuka)
    if (ciel.isFile && odtlacok(ciel) == ponuka.sha256) return
    val ciastka = ciastka(ponuka)
    // Zvyšky iných verzií by len zaberali miesto.
    priecinok.listFiles()?.forEach { if (it != ciastka) it.deleteRecursively() }
    if (!priecinok.isDirectory && !priecinok.mkdirs()) throw Chyba("malo_miesta")
    stahovanie.stiahni("Poznamkovnik-Android.apk", ciastka, ponuka.velkost, ponuka.sha256, pred, postup)
    try {
      over(ciastka, ponuka)
    } catch (e: Chyba) {
      ciastka.delete()
      throw e
    }
    if (!ciastka.renameTo(ciel)) throw Chyba("malo_miesta")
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

  private var prijimac: BroadcastReceiver? = null

  /**
   * Odovzdá APK systému. `otvorene` príde, keď systém ukázal svoje okno; ďalej rozhoduje človek. `hotovo` povie, ako to
   * dopadlo: `null` pri úspechu zvyčajne nepríde, lebo systém aplikáciu ukončí, a keď človek z okna odíde, nepríde nič.
   */
  fun nainstaluj(ponuka: Ponuka, otvorene: () -> Unit, hotovo: (String?) -> Unit) {
    if (!maPovolenie()) throw Chyba("treba_povolenie")
    val apk = subor(ponuka)
    if (!apk.isFile || odtlacok(apk) != ponuka.sha256) throw Chyba("nesedi_sucet")
    over(apk, ponuka)

    val instalator = spravca.packageInstaller
    // Zvyšky po zrušených pokusoch by zaberali miesto.
    prijimac?.let { runCatching { aktivita.unregisterReceiver(it) } }
    instalator.mySessions.forEach { runCatching { instalator.abandonSession(it.sessionId) } }
    val nastavenie = PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL).apply {
      setAppPackageName(balik)
      setSize(apk.length())
      if (Build.VERSION.SDK_INT >= 31) {
        setRequireUserAction(PackageInstaller.SessionParams.USER_ACTION_REQUIRED)
      }
    }
    val cislo = instalator.createSession(nastavenie)
    val moj = object : BroadcastReceiver() {
      override fun onReceive(kontext: Context, sprava: Intent) {
        val stav = sprava.getIntExtra(PackageInstaller.EXTRA_STATUS, PackageInstaller.STATUS_FAILURE)
        if (stav == PackageInstaller.STATUS_PENDING_USER_ACTION) {
          val okno = IntentCompat.getParcelableExtra(sprava, Intent.EXTRA_INTENT, Intent::class.java)
          if (okno != null && runCatching { aktivita.startActivity(okno) }.isSuccess) return otvorene()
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
    prijimac = moj
    val akcia = "$balik.AKTUALIZACIA.$cislo"
    ContextCompat.registerReceiver(aktivita, moj, IntentFilter(akcia), ContextCompat.RECEIVER_NOT_EXPORTED)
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
      runCatching { aktivita.unregisterReceiver(moj) }
      runCatching { instalator.abandonSession(cislo) }
      throw e
    }
  }

  private fun subor(ponuka: Ponuka) = File(priecinok, "poznamkovnik-${ponuka.cislo}.apk")

  private fun ciastka(ponuka: Ponuka) = File(priecinok, "stahuje-sa-${ponuka.cislo}-${ponuka.sha256.take(16)}")

  /** Len ladiaca zostava, viď `skusobneVydanie`. Súbor „pomaly“ povie, koľko ms má trvať jeden kúsok. */
  private class ZPriecinka(private val kde: File) : Stahovanie("", { false }) {
    override fun <T> otvor(nazov: String, od: Long, sledovat: Boolean, citaj: (InputStream, Long) -> T): T {
      val pomaly = if (sledovat) File(kde, "pomaly").takeIf { it.isFile }?.readText()?.trim()?.toLongOrNull() ?: 0 else 0
      val subor = File(kde, nazov).inputStream().also { it.channel.position(od) }
      return object : FilterInputStream(subor) {
        override fun read(b: ByteArray, off: Int, len: Int): Int {
          if (pomaly > 0) Thread.sleep(pomaly)
          return super.read(b, off, len)
        }
      }.use { citaj(it, od) }
    }
  }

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
