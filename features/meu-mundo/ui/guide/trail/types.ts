// features/meu-mundo/ui/guide/trail/types.ts — os passos da lição travada (G3, 18/12).
//
// Uma lição = lista de passos, um por vez, sem pular:
//   card    — card grande do item ou do lugar; só "Continuar"
//   walk    — seta + caminho; o personagem só anda dentro do CORREDOR (engine/guide-corridor.ts);
//             termina ao chegar (ou quando `until()` vira true)
//   tap     — holofote num `[data-tour=…]`; só o buraco responde (sem Pular/Esc); termina no toque
//             (ou quando `done()` vira true)
//   do      — o personagem pede a ação; espera `waitFor` resolver (G5 liga aos avisos do servidor
//             com waitTrailSignal)
//   learned — card "Agora você sabe…"; só "Entendi"

import type { GuideSpec } from "../../../engine/guide-target"
import type { Emotion } from "../../portraits"

export type T = (k: string, f: string) => string

interface Base {
  /** Único na lição (chave do React e das fotos). */
  id: string
  /** A fala do guia (já traduzida: a lição recebe `t` no build). */
  text: string
  emotion?: Emotion
}

export type TrailStep =
  | (Base & {
      kind: "card"
      /** Nome do item/lugar (título do card). */
      title: string
      /** Foto do item/lugar (miniatura do catálogo). */
      img?: string
      /** Linha miúda ("serve para…"). */
      sub?: string
    })
  | (Base & {
      kind: "walk"
      to: GuideSpec
      /** Chegou de outro jeito (ex.: entrou em casa). Sem ele, chegar no farol. */
      until?: () => boolean
    })
  | (Base & {
      kind: "tap"
      /** Seletor do elemento, ex. '[data-tour="menu"]'. */
      target: string
      /** Termina quando vira true (padrão: o toque dentro do elemento). */
      done?: () => boolean
    })
  | (Base & {
      kind: "do"
      /** Resolve quando a ação aconteceu de verdade (o servidor confirmou). */
      waitFor: (signal: AbortSignal) => Promise<unknown>
    })
  | (Base & {
      kind: "learned"
      title?: string
    })

export interface TrailLesson {
  id: string
  /** Os passos com o texto na língua de quem joga. */
  build: (t: T) => TrailStep[]
  /** Terminou (G2/G5: marcar no servidor). */
  onDone?: () => void
}
