// SPDX-License-Identifier: MPL-2.0
// Skúška sťahovania novej verzie pre Android bez telefónu, proti skutočnému HTTP serveru v tom istom procese.
//   kotlinc …/app/poznamkovnik/Stahovanie.kt src-tauri/nastroje/skuska_stahovania.kt -include-runtime -d s.jar && java -jar s.jar
package app.poznamkovnik

import com.sun.net.httpserver.HttpExchange
import com.sun.net.httpserver.HttpServer
import java.io.File
import java.io.FileDescriptor
import java.io.FileOutputStream
import java.io.IOException
import java.io.PrintStream
import java.net.InetSocketAddress
import java.util.concurrent.Executors
import kotlin.concurrent.thread
import kotlin.random.Random
import kotlin.system.exitProcess

private val OBSAH = Random(7).nextBytes(3_000_000)
private val priecinok = File(System.getProperty("java.io.tmpdir"), "stahovanie-${System.nanoTime()}").also { it.mkdirs() }
private val subor = File(priecinok, "ciastka")
private val SUCET = File(priecinok, "vzor").also { it.writeBytes(OBSAH) }.let(Stahovanie::odtlacok)
private var chyby = 0

private fun over(podmienka: Boolean, text: String) {
  println("${if (podmienka) "v poriadku " else "CHYBA      "} $text")
  if (!podmienka) chyby++
}

/** Správanie servera pre ďalšiu požiadavku na súbor. */
private var server: (HttpExchange, Long?) -> Unit = ::posli
private val rozsahy = mutableListOf<String?>()

/** Slušný server: na žiadosť pokračuje od daného miesta. `kolko` = po koľkých bajtoch spojenie spadne. */
private fun posli(x: HttpExchange, od: Long?) = posli(x, od, null)
private fun posli(x: HttpExchange, od: Long?, kolko: Int?) {
  val telo = OBSAH.copyOfRange((od ?: 0).toInt(), OBSAH.size)
  if (od != null) x.responseHeaders.add("Content-Range", "bytes $od-${OBSAH.size - 1}/${OBSAH.size}")
  x.sendResponseHeaders(if (od != null) 206 else 200, telo.size.toLong())
  x.responseBody.write(telo, 0, minOf(kolko ?: telo.size, telo.size))
  x.responseBody.flush()
  // Zatvorenie pred koncom sľúbenej dĺžky je pre klienta spadnuté spojenie.
  runCatching { x.close() }
}

private fun kod(praca: () -> Unit): String = try {
  praca()
  "ok"
} catch (e: Stahovanie.Chyba) {
  e.kod
} catch (e: IOException) {
  "io"
}

fun main() {
  System.setOut(PrintStream(FileOutputStream(FileDescriptor.out), true, "UTF-8"))
  val http = HttpServer.create(InetSocketAddress("127.0.0.1", 0), 0)
  http.executor = Executors.newCachedThreadPool { Thread(it).apply { isDaemon = true } }
  // Ako GitHub: verejná adresa presmeruje na sklad súborov.
  http.createContext("/vydanie/") { x ->
    x.responseHeaders.add("Location", "/sklad/${x.requestURI.path.substringAfterLast('/')}")
    x.sendResponseHeaders(302, -1)
    x.close()
  }
  http.createContext("/sklad/subor") { x ->
    val rozsah = x.requestHeaders.getFirst("Range")
    synchronized(rozsahy) { rozsahy += rozsah }
    server(x, rozsah?.removePrefix("bytes=")?.removeSuffix("-")?.toLong())
  }
  http.start()
  val zaklad = "http://127.0.0.1:${http.address.port}/vydanie/"
  val s = Stahovanie(zaklad) { it.host == "127.0.0.1" }
  val postup = mutableListOf<Long>()
  fun stiahni(velkost: Long = OBSAH.size.toLong(), sucet: String = SUCET) =
    kod { s.stiahni("subor", subor, velkost, sucet) { synchronized(postup) { postup += it } } }
  fun odznova() { subor.delete(); rozsahy.clear(); postup.clear(); server = ::posli }
  val cely = { subor.isFile && subor.readBytes().contentEquals(OBSAH) }

  over(stiahni() == "ok" && cely() && postup.last() == OBSAH.size.toLong(), "súbor sa stiahne cez presmerovanie a sedí")
  rozsahy.clear()
  over(stiahni() == "ok" && rozsahy.isEmpty(), "hotový sa nesťahuje znova, len overí")

  odznova()
  server = { x, od -> posli(x, od, 1_000_000) }
  over(stiahni() == "io" && subor.length() in 1..1_000_000, "po výpadku ostane stiahnutá časť (${subor.length()})")
  val mame = subor.length()
  postup.clear()
  server = ::posli
  over(stiahni() == "ok" && cely() && rozsahy.last() == "bytes=$mame-", "ďalší pokus pokračuje od ${mame} a výsledok sedí")
  over(postup.first() > mame, "priebeh pokračuje tam, kde skončil")

  odznova()
  server = { x, od -> posli(x, od, 400_000) }
  var pokusov = 0
  while (pokusov++ < 20 && stiahni() != "ok") Unit
  over(cely() && pokusov in 8..9, "aj na veľmi zlej sieti sa nakoniec dokončí ($pokusov pokusov)")

  odznova()
  subor.writeBytes(OBSAH.copyOf(500_000))
  server = { x, _ -> posli(x, null) }
  over(stiahni() == "ok" && cely(), "server, ktorý pokračovať nevie, pošle všetko a výsledok sedí")

  odznova()
  subor.writeBytes(ByteArray(500_000))
  over(stiahni() == "io" && !subor.exists(), "poškodená časť z minula sa odhalí a zmaže")
  over(stiahni() == "ok" && cely() && rozsahy.last() == null, "a ďalší pokus začne odznova")
  over(stiahni(sucet = "0".repeat(64)) == "io" && stiahni(sucet = "0".repeat(64)) == "nesedi_sucet" && !subor.exists(), "súbor, ktorý nesedí ani celý, je zlý")

  odznova()
  subor.writeBytes(OBSAH.copyOf(500_000))
  server = { x, _ -> x.responseHeaders.add("Content-Range", "bytes 0-9/10"); x.sendResponseHeaders(206, 10); x.responseBody.write(ByteArray(10)); x.close() }
  over(stiahni() == "io" && !subor.exists(), "časť od iného miesta sa nepripojí, začne sa odznova")
  subor.writeBytes(OBSAH.copyOf(500_000))
  server = { x, _ -> x.sendResponseHeaders(416, -1); x.close() }
  over(stiahni() == "io" && !subor.exists(), "keď server také miesto nemá, začne sa odznova")

  odznova()
  over(stiahni(velkost = 1_000_000) == "nesedi_sucet" && !subor.exists(), "dlhší súbor, než je sľúbený, sa odmietne")
  odznova()
  over(stiahni(velkost = Long.MAX_VALUE / 4) == "malo_miesta" && rozsahy.isEmpty(), "pri plnom mieste sa ani nezačne")
  over(kod { Stahovanie(zaklad) { !it.path.startsWith("/sklad") }.stiahni("subor", subor, 1, "") {} } == "neplatna_adresa", "presmerovanie na nepovolenú adresu sa odmietne")

  // Pomalá sieť: 60 kB každých 100 ms.
  odznova()
  server = { x, _ ->
    x.sendResponseHeaders(200, OBSAH.size.toLong())
    runCatching { for (i in 0 until 50) { x.responseBody.write(OBSAH, i * 60_000, 60_000); x.responseBody.flush(); Thread.sleep(100) } }
    runCatching { x.close() }
  }
  var vysledok = ""
  val praca = thread { vysledok = stiahni() }
  while (synchronized(postup) { postup.size } < 5) Thread.sleep(20)
  s.zrus()
  s.prerus()
  praca.join(2_000)
  over(vysledok == "zrusene", "zrušenie zastaví sťahovanie do dvoch sekúnd ($vysledok)")
  val zrusene = subor.length()
  over(zrusene in 100_000L..1_500_000L && !s.bezi, "zrušené ostáva na pokračovanie ($zrusene)")
  server = ::posli
  over(stiahni() == "ok" && cely() && rozsahy.last() == "bytes=$zrusene-", "po zrušení sa dá pokračovať")

  // Sťahovanie, ktoré v čase zrušenia ešte len čakalo v rade.
  odznova()
  val pred = s.zruseni
  s.zrus()
  over(kod { s.stiahni("subor", subor, OBSAH.size.toLong(), SUCET, pred) {} } == "zrusene" && rozsahy.isEmpty(), "zrušené pred začiatkom sa nezačne")

  priecinok.deleteRecursively()
  println(if (chyby > 0) "\n$chyby chýb" else "\nVšetko prešlo")
  exitProcess(if (chyby > 0) 1 else 0)
}
