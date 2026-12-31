<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Čítanie QR kódu fotoaparátom. Číta sa v zariadení, obraz sa nikam neposiela ani neukladá. -->
<script lang="ts">
  import { txt } from '../../lib/vzhlad.svelte'
  import { platforma } from '../../platforma'

  let { nacitane, prijmi = (text) => text.startsWith('PN1:'), ciarove = false }: { nacitane: (text: string, format: string) => void; /** Ktorý kód sa hľadá; iný sa len ohlási. */ prijmi?: (text: string) => boolean; /** Aj čiarové kódy, kde ich zariadenie vie čítať samo. */ ciarove?: boolean } = $props()

  /** Čítanie čiarových kódov má Chrome v Androide v sebe; inde sa číta len QR. */
  interface Citac {
    detect(zdroj: HTMLVideoElement): Promise<readonly { readonly rawValue: string; readonly format: string }[]>
  }
  const Vstavany = (globalThis as { BarcodeDetector?: new (o: { formats: readonly string[] }) => Citac }).BarcodeDetector

  let video: HTMLVideoElement
  let stav = $state<'zapina' | 'bezi' | 'zakazany' | 'chyba'>('zapina')
  let inyKod = $state(false)

  $effect(() => {
    let koniec = false
    let vypni: (() => void) | undefined
    let casovac: ReturnType<typeof setTimeout> | undefined

    async function spusti() {
      const { decodeQR } = await import('qr/decode.js')
      try {
        vypni = await platforma.otvorFotoaparat(video)
      } catch (chyba) {
        if (!koniec) stav = (chyba as Error)?.name === 'NotAllowedError' ? 'zakazany' : 'chyba'
        return
      }
      if (koniec) return vypni()
      stav = 'bezi'
      const platno = document.createElement('canvas')
      const kresli = platno.getContext('2d', { willReadFrequently: true })
      let citac: Citac | undefined
      try {
        if (ciarove && Vstavany) citac = new Vstavany({ formats: ['ean_13', 'ean_8', 'code_128'] })
      } catch {
        // Zariadenie tieto kódy čítať nevie.
      }
      const hotovo = (text: string, format: string) => {
        koniec = true
        vypni?.()
        nacitane(text, format)
      }
      const krok = async () => {
        if (koniec || !kresli) return
        const strana = Math.min(video.videoWidth, video.videoHeight)
        if (strana > 0) {
          // Stredný štvorec zmenšený na 720 bodov: dosť na prečítanie a rýchle aj na staršom telefóne.
          const velkost = Math.min(720, strana)
          platno.width = platno.height = velkost
          kresli.drawImage(video, (video.videoWidth - strana) / 2, (video.videoHeight - strana) / 2, strana, strana, 0, 0, velkost, velkost)
          try {
            const text = decodeQR(kresli.getImageData(0, 0, velkost, velkost), { timeLimit: 120 })
            if (prijmi(text)) return hotovo(text, 'qr_code')
            inyKod = true
          } catch {
            // V tomto zábere kód nie je.
          }
          const najdeny = (await citac?.detect(video).catch(() => []))?.[0]
          if (koniec) return
          if (najdeny && prijmi(najdeny.rawValue)) return hotovo(najdeny.rawValue, najdeny.format)
        }
        casovac = setTimeout(() => void krok(), 120)
      }
      void krok()
    }
    void spusti()
    return () => {
      koniec = true
      clearTimeout(casovac)
      vypni?.()
    }
  })
</script>

<div class="skener" class:skryte={stav === 'zakazany' || stav === 'chyba'}>
  <!-- svelte-ignore a11y_media_has_caption -->
  <video bind:this={video} playsinline muted></video>
  <div class="ram"></div>
</div>
<p class="stav" aria-live="polite" class:chyba={stav === 'zakazany' || stav === 'chyba'}>
  {stav === 'zapina' ? txt().skener.zapina : stav === 'zakazany' ? txt().skener.zakazany : stav === 'chyba' ? txt().skener.chyba : inyKod ? txt().skener.inyKod : txt().skener.zamier}
</p>

<style>
  .skener {
    position: relative;
    width: min(320px, 100%);
    aspect-ratio: 1;
    margin: 0 auto;
    overflow: hidden;
    border-radius: 14px;
    background: #0b1020;
  }
  .skryte {
    display: none;
  }
  video {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
  .ram {
    position: absolute;
    inset: 15%;
    border: 4px solid oklch(87% 0.14 95);
    border-radius: 18px;
    box-shadow: 0 0 0 200px oklch(15% 0.03 262 / 0.4);
  }
  .stav {
    margin-top: var(--m-3);
    font-weight: 550;
    text-align: center;
  }
  .chyba {
    font-weight: 500;
    text-align: left;
  }
</style>
