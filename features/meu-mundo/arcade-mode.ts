// features/meu-mundo/arcade-mode.ts — ARCADE (18/12/2026): "estou no Arcade" para quem roda dentro dos minijogos.
// No Arcade nada pode ler nem tocar o RPG (a história, por exemplo, passa por withLife no servidor): quem
// consultaria o RPG de dentro de um minijogo confere isto antes (ui/quest/god-voice.tsx).
//
// 19/12 — CONVIDADO: quem entrou pelo código não escolhe nada. O view do minijogo recebe `auto` (o que o
// anfitrião escolheu), entra sozinho na sala e, ao sair, devolve a pessoa à espera.

import { useEffect, useRef, type MutableRefObject } from "react"

let on: false | "host" | "guest" = false
export const setArcadeMode = (v: false | "host" | "guest") => {
  on = v
}
export const isArcadeMode = () => on !== false
/** Convidado: os botões de jogar de novo somem (quem abre a próxima é o anfitrião). */
export const isArcadeGuest = () => on === "guest"

/** O que o anfitrião escolheu na partida (o servidor guarda e repassa). */
export interface ArcadeAuto {
  phase?: string
  mode?: string
  map?: string
  ride?: string
  ship?: string
  track?: string
}

/**
 * Entra sozinho na partida ao montar. Ao desmontar na espera (o anfitrião cancelou), `waiting` é abortado e a
 * vaga na sala é devolvida. O setTimeout deixa o montar/desmontar duplo do StrictMode passar sem pedir duas vagas.
 */
export function useAutoPlay(auto: ArcadeAuto | undefined, run: (a: ArcadeAuto) => void, waiting: MutableRefObject<AbortController | null>) {
  const runRef = useRef(run)
  useEffect(() => {
    runRef.current = run
  })
  const first = useRef(auto)
  useEffect(() => {
    const a = first.current
    if (!a) return
    const id = setTimeout(() => runRef.current(a), 0)
    return () => {
      clearTimeout(id)
      // a espera de AGORA (o controle nasce depois deste efeito)
      // eslint-disable-next-line react-hooks/exhaustive-deps
      waiting.current?.abort()
    }
  }, [waiting])
}
