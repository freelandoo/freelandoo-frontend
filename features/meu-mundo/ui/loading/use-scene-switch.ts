"use client"

// features/meu-mundo/ui/loading/use-scene-switch.ts — liga um view ao gerenciador de troca
// (`engine/scene-switch.ts`). Duas linhas por view: `useSceneSwitch("luta", status === "ready",
// status === "error", texto)`. Montou sem estar pronto = a tela de carregamento sobe (no layout,
// antes de pintar: sem piscar a cena velha nem preto); ficou pronto = sai; erro = sai já para o erro
// do view aparecer; voltou a carregar (a rua remontando) = sobe de novo; desmontou = solta.

import { useEffect, useLayoutEffect, useRef, useSyncExternalStore } from "react"
import type { BodyId } from "../../types"
import { coverScene } from "../../engine/gpu-life"
import { beginSceneSwitch, getServerSwitchView, getSwitchView, subscribeSwitch, type SceneKind, type SwitchTicket } from "../../engine/scene-switch"

const useIso = typeof window === "undefined" ? useEffect : useLayoutEffect

export function useSceneSwitch(to: SceneKind, ready: boolean, failed = false, label?: string, body?: BodyId | null) {
  const ticket = useRef<SwitchTicket | null>(null)
  useIso(() => {
    if (failed) {
      ticket.current?.cancel()
      ticket.current = null
      return
    }
    if (ready) {
      ticket.current?.ready()
      ticket.current = null
      return
    }
    if (!ticket.current) ticket.current = beginSceneSwitch(to, { label, body, adopt: true })
    else if (label) ticket.current.label(label)
  }, [to, ready, failed, body, label])
  useIso(
    () => () => {
      ticket.current?.cancel()
      ticket.current = null
    },
    [],
  )
  return ticket
}

export function useSwitchView() {
  return useSyncExternalStore(subscribeSwitch, getSwitchView, getServerSwitchView)
}

/**
 * Um menu cobre a cena enquanto `active`: a cena de trás desenha a 12 quadros (`engine/gpu-life.ts`).
 * Para painéis grandes (bolsa, loja); palco de personagem já cobre sozinho.
 */
export function useSceneCover(active: boolean) {
  useEffect(() => (active ? coverScene() : undefined), [active])
}
