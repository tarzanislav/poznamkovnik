// SPDX-License-Identifier: MPL-2.0
package app.poznamkovnik

import android.content.Context
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.AtomicFile
import java.io.File
import java.io.FileNotFoundException
import java.security.GeneralSecurityException
import java.security.KeyStore
import java.security.ProviderException
import javax.crypto.AEADBadTagException
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

/**
 * Úschova malých tajomstiev (0003 §8). Každé je v samostatnom súbore, zašifrované AES-256-GCM
 * kľúčom z Android Keystore, ktorý sa z telefónu nedá vybrať. Súbory sú v `noBackupFilesDir`,
 * takže nejdú do zálohy, ani keby sa pravidlá zálohovania pokazili.
 *
 * Súbor: verzia (1 bajt) | nonce (12) | šifrotext a značka. Názov tajomstva je v AAD,
 * aby sa súbory nedali navzájom vymeniť.
 *
 * Nič z obsahu nesmie ísť do záznamov ani do textu chyby.
 */
internal class UschovaKlucov(kontext: Context, meno: String = "uschova") {
  /** `kod` uvidí webová časť. */
  class Chyba(val kod: String) : Exception(kod)

  private val priecinok = File(kontext.noBackupFilesDir, meno)
  /** Každá úschova má vlastný kľúč: chyba pri pláne upozornení sa nesmie dotknúť kľúčov účtu. */
  private val alias = "poznamkovnik-$meno"

  @Synchronized
  fun uloz(nazov: String, bajty: ByteArray) {
    if (bajty.size > NAJVIAC) throw Chyba("neplatne")
    val subor = subor(nazov)
    val obsah = skus {
      val sifra = Cipher.getInstance(SIFRA)
      sifra.init(Cipher.ENCRYPT_MODE, kluc() ?: novyKluc())
      sifra.updateAAD(aad(nazov))
      val telo = sifra.doFinal(bajty)
      if (sifra.iv.size != NONCE) throw Chyba("uschova_nedostupna")
      byteArrayOf(VERZIA) + sifra.iv + telo
    }
    // Niektoré Keystore zlyhajú až pri čítaní. Radšej to zistiť teraz, kým starý súbor ešte platí.
    val kontrola = desifruj(nazov, obsah)
    val sedi = kontrola.contentEquals(bajty)
    kontrola.fill(0)
    if (!sedi) throw Chyba("uschova_nedostupna")

    if (!priecinok.isDirectory && !priecinok.mkdirs()) throw Chyba("uschova_nedostupna")
    val von = subor.startWrite()
    try {
      von.write(obsah)
      subor.finishWrite(von)
    } catch (e: Exception) {
      subor.failWrite(von)
      throw e
    }
  }

  /** `null` znamená, že tajomstvo nikdy nebolo uložené. Nečitateľné tajomstvo je vždy chyba. */
  @Synchronized
  fun nacitaj(nazov: String): ByteArray? {
    val obsah = try {
      subor(nazov).readFully()
    } catch (e: FileNotFoundException) {
      return null
    }
    return desifruj(nazov, obsah)
  }

  /** Bez čítania obsahu; stačí na otázku, či je v zariadení účet. */
  @Synchronized
  fun je(nazov: String): Boolean = subor(nazov).let { it.baseFile.exists() || File(it.baseFile.path + ".bak").exists() }

  @Synchronized
  fun zmaz(nazov: String) = subor(nazov).delete()

  private fun desifruj(nazov: String, obsah: ByteArray): ByteArray {
    if (obsah.size < 1 + NONCE + ZNACKA || obsah[0] != VERZIA) throw Chyba("uschova_poskodena")
    return skus {
      // Bez kľúča sa uložené nedá otvoriť. Nový by chybu len zakryl a aplikácia by založila nový účet.
      val kluc = kluc() ?: throw Chyba("uschova_poskodena")
      val sifra = Cipher.getInstance(SIFRA)
      sifra.init(Cipher.DECRYPT_MODE, kluc, GCMParameterSpec(ZNACKA * 8, obsah, 1, NONCE))
      sifra.updateAAD(aad(nazov))
      sifra.doFinal(obsah, 1 + NONCE, obsah.size - 1 - NONCE)
    }
  }

  private fun subor(nazov: String): AtomicFile {
    if (!NAZOV.matches(nazov)) throw Chyba("neplatne")
    return AtomicFile(File(priecinok, "$nazov.bin"))
  }

  private fun aad(nazov: String) = "poznamkovnik-uschova-1|$nazov".toByteArray()

  private fun kluc(): SecretKey? =
    KeyStore.getInstance(ULOZISKO).apply { load(null) }.getKey(alias, null) as SecretKey?

  private fun novyKluc(): SecretKey =
    KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, ULOZISKO).run {
      init(
        KeyGenParameterSpec.Builder(alias, KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT)
          .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
          .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
          .setKeySize(256)
          .build()
      )
      generateKey()
    }

  /** Služba Keystore občas zlyhá prechodne; jeden pokus navyše. Zlá značka nie je prechodná. */
  private fun <T> skus(praca: () -> T): T {
    var pokus = 0
    while (true) {
      try {
        return praca()
      } catch (e: AEADBadTagException) {
        throw Chyba("uschova_poskodena")
      } catch (e: Exception) {
        if (e !is GeneralSecurityException && e !is ProviderException) throw e
        if (++pokus > 1) throw Chyba("uschova_nedostupna")
        Thread.sleep(150)
      }
    }
  }

  private companion object {
    const val ULOZISKO = "AndroidKeyStore"
    const val SIFRA = "AES/GCM/NoPadding"
    const val VERZIA: Byte = 1
    const val NONCE = 12
    const val ZNACKA = 16
    const val NAJVIAC = 256 * 1024
    val NAZOV = Regex("[a-z0-9_-]{1,64}")
  }
}
