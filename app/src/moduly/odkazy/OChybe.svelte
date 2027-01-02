<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- „Napísať o tom“ na chybovej obrazovke. Musí fungovať, aj keď sa jadro neotvorilo. -->
<script lang="ts">
  import { type Jadro, type NovyOdkaz, odkazyBezJadra } from '@poznamkovnik/jadro'
  import { txt } from '../../lib/vzhlad.svelte'
  import { oznam } from '../../lib/toasty.svelte'
  import Okno from '../../prvky/Okno.svelte'
  import Formular from './Formular.svelte'
  import { KLUC_AUTORA } from './kluc'
  import { mojeUdaje } from './moje-udaje'

  let { jadro, zavri }: { jadro?: Jadro | undefined; zavri: () => void } = $props()

  const udaje = mojeUdaje()
  let zle = $state(false)

  async function posli(odkaz: NovyOdkaz): Promise<boolean> {
    zle = false
    const bez = jadro ? undefined : await odkazyBezJadra({ server: __SYNC__, autor: KLUC_AUTORA }).catch(() => undefined)
    try {
      const v = await (jadro?.odkazy ?? bez)?.posli(odkaz)
      if (v === undefined || (v === 'caka' && bez?.ulozi === false)) throw new Error('neodoslané')
      oznam(v === 'odoslane' ? txt().odkazy.odoslane : txt().odkazy.caka, { ms: 6000 })
      zavri()
      return true
    } catch {
      zle = true
      return false
    } finally {
      // Databázu treba pustiť, aby sa aplikácia dala skúsiť otvoriť znova.
      bez?.zatvor()
    }
  }
</script>

<Okno nadpis={txt().odkazy.napisatOTom} {zavri}>
  <Formular druh="chyba" {udaje} {posli} />
  {#if zle}<p role="alert">{txt().odkazy.neodoslane}</p>{/if}
</Okno>

<style>
  p {
    margin-top: var(--m-3);
    color: var(--chyba);
    font-weight: 550;
  }
</style>
