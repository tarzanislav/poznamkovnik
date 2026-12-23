// SPDX-License-Identifier: MPL-2.0
// Záchrana: keď sa aplikácia nespustí (chyba v novej verzii, chýbajúci súbor), človek neostane pred prázdnou stránkou.
// Zámerne samostatný malý súbor bez závislostí; na zvyšku aplikácie nezávisí a na uložené poznámky nesiaha.
;(() => {
  // S pomocným skriptom sú súbory v zariadení; prvé otvorenie na pomalom pripojení môže trvať dlhšie.
  const CAKAJ = navigator.serviceWorker?.controller ? 20_000 : 60_000
  const TEXTY = {
    sk: ['Poznámkovník sa nespustil', 'Poznámky ostali uložené v zariadení, nič sa nezmazalo.', 'Skúsiť znova', 'Použiť predošlú verziu', 'Skontrolovať novú verziu', 'Novšia verzia zatiaľ nie je. Skús to neskôr.', 'Neodinštaluj aplikáciu a nemaž jej údaje, inak stratíš poznámky, ktoré sú len tu.'],
    cs: ['Poznámkovník se nespustil', 'Poznámky zůstaly uložené v zařízení, nic se nesmazalo.', 'Zkusit znovu', 'Použít předchozí verzi', 'Zkontrolovat novou verzi', 'Novější verze zatím není. Zkus to později.', 'Neodinstaluj aplikaci a nemaž její data, jinak ztratíš poznámky, které jsou jen tady.'],
    en: ['Poznámkovník did not start', 'Your notes are still saved on this device, nothing was deleted.', 'Try again', 'Use the previous version', 'Check for a new version', 'There is no newer version yet. Try again later.', 'Do not uninstall the app or clear its data, or you would lose notes that are only here.'],
    de: ['Poznámkovník ist nicht gestartet', 'Deine Notizen sind weiter auf dem Gerät gespeichert, nichts wurde gelöscht.', 'Noch einmal versuchen', 'Vorherige Version verwenden', 'Nach neuer Version suchen', 'Es gibt noch keine neuere Version. Versuch es später noch einmal.', 'Deinstalliere die App nicht und lösche ihre Daten nicht, sonst gehen Notizen verloren, die nur hier sind.'],
    ru: ['Poznámkovník не запустился', 'Заметки по-прежнему сохранены на устройстве, ничего не удалено.', 'Попробовать ещё раз', 'Использовать предыдущую версию', 'Проверить новую версию', 'Новой версии пока нет. Попробуй позже.', 'Не удаляй приложение и его данные, иначе пропадут заметки, которые есть только здесь.'],
  }
  let bezi = false
  let okno
  const casovac = setTimeout(ukaz, CAKAJ)

  // Aplikácia zavolá, keď je na obrazovke čokoľvek jej vlastné.
  window.poznamkovnikBezi = () => {
    bezi = true
    clearTimeout(casovac)
    okno?.remove()
  }
  addEventListener('error', (e) => { if (e.error || e.target?.localName === 'script') zle() }, true)
  addEventListener('unhandledrejection', zle)
  function zle() {
    // Chvíľa navyše: niektoré chyby štart nezastavia.
    if (!bezi) setTimeout(ukaz, 2_000)
  }

  const obal = window.__TAURI_INTERNALS__
  const skript = () => navigator.serviceWorker?.controller
  const sprava = (co) =>
    new Promise((h) => {
      if (!skript()) return h(undefined)
      const { port1, port2 } = new MessageChannel()
      port1.onmessage = ({ data }) => h(data)
      skript().postMessage(co, [port2])
      setTimeout(h, 2_000)
    })

  /** V prehliadači: ak medzitým vyšla oprava, použije sa hneď. */
  async function znova() {
    try {
      const r = await navigator.serviceWorker?.getRegistration()
      await Promise.race([r?.update(), new Promise((h) => setTimeout(h, 5_000))]).catch(() => {})
      const nova = r?.waiting ?? r?.installing
      if (nova) {
        await new Promise((h) => {
          const krok = () => (nova.state === 'installed' ? nova.postMessage('prevezmi') : nova.state !== 'installing' && h())
          nova.addEventListener('statechange', krok)
          krok()
          setTimeout(h, 60_000)
        })
      }
    } catch {}
    location.reload()
  }
  async function predosla() {
    await sprava('vrat')
    location.reload()
  }
  /** Android: oprava sa stiahne a potvrdí aj vtedy, keď zvyšok aplikácie nefunguje. */
  async function oprava(tlacidlo, text) {
    const volaj = (co) => obal.invoke(`plugin:obal|aktualizacia_${co}`)
    tlacidlo.disabled = true
    try {
      if (!(await volaj('zisti')).verzia) return void (text.textContent = texty()[5])
      if (!(await volaj('stiahni')).povolenie) return void (await volaj('povolenie'))
      await volaj('nainstaluj')
    } catch {
      text.textContent = texty()[5]
    } finally {
      tlacidlo.disabled = false
    }
  }

  function texty() {
    const jazyky = [document.documentElement.lang, ...(navigator.languages ?? [])]
    // „sk“ je v stránke predvolené, preto má prednosť jazyk zariadenia, kým si človek jazyk nevybral.
    let zvoleny
    try { zvoleny = JSON.parse(localStorage.getItem('poznamkovnik-vzhlad') || '{}').jazyk } catch {}
    const kod = [zvoleny, ...jazyky.slice(1), jazyky[0]].map((j) => String(j ?? '').slice(0, 2)).find((j) => TEXTY[j])
    return TEXTY[kod ?? 'sk']
  }

  async function ukaz() {
    if (bezi || okno) return
    const t = texty()
    okno = document.createElement('main')
    okno.id = 'zachrana'
    const pridaj = (co, text, akcia) => {
      const p = document.createElement(co)
      p.textContent = text
      if (akcia) p.addEventListener('click', () => akcia(p))
      okno.append(p)
      return p
    }
    pridaj('h1', t[0])
    const text = pridaj('p', t[1])
    pridaj('button', t[2], znova)
    document.body.append(okno)
    if (obal) pridaj('button', t[4], (p) => oprava(p, text))
    else if ((await sprava('stav'))?.predosla) pridaj('button', t[3], predosla)
    pridaj('p', t[6])
    // Vlastný vzhľad cez skript: štýly aplikácie sa nemuseli načítať a pravidlá bezpečnosti štýl v HTML nedovolia.
    const styl = (p, s) => Object.assign(p.style, s)
    styl(okno, { position: 'fixed', inset: '0', zIndex: '9', overflow: 'auto', padding: '15vh 24px 24px', background: '#fff', color: '#111', font: '18px/1.5 system-ui, sans-serif' })
    for (const p of okno.children) styl(p, { display: 'block', maxWidth: '30rem', margin: '0 auto 16px' })
    for (const p of okno.querySelectorAll('button')) styl(p, { width: '100%', minHeight: '52px', border: '2px solid #111', borderRadius: '12px', background: '#fff', color: '#111', font: 'inherit', fontWeight: '600' })
    if (bezi) okno.remove()
  }
})()
