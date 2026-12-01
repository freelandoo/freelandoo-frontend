"use client"

// features/meu-mundo/ui/guide/fight-beacon.tsx — o botão LUTAR grande e vermelho EM CIMA do
// monstro (01/12, pedido do Alex): no "vamos naquele monstro" do guia, o card do guia cobria o
// botão Lutar de baixo. Só aparece enquanto a seta do guia leva ao monstro (camada "mob") e ele
// está no alcance; a posição segue o monstro na tela a cada quadro (sem re-render do React).

import { useEffect, useRef } from "react"
import { Swords } from "lucide-react"
import { useGuideLayer } from "./guide-hooks"
import s from "./fight-beacon.module.css"

export function FightBeacon({ locate, onFight, label }: { locate: () => { x: number; y: number } | null; onFight: () => void; label: string }) {
  const { layer } = useGuideLayer()
  const ref = useRef<HTMLButtonElement | null>(null)
  const locRef = useRef(locate)
  useEffect(() => {
    locRef.current = locate
  }, [locate])
  const on = layer === "mob"
  useEffect(() => {
    if (!on) return
    let raf = 0
    const tick = () => {
      const el = ref.current
      const p = locRef.current()
      if (el) {
        if (p) {
          el.style.transform = `translate3d(${Math.round(p.x)}px, ${Math.round(p.y)}px, 0)`
          el.style.visibility = "visible"
        } else el.style.visibility = "hidden"
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [on])
  if (!on) return null
  return (
    <button
      ref={ref}
      type="button"
      className={s.beacon}
      style={{ visibility: "hidden" }}
      aria-label={label}
      onPointerDown={(e) => e.stopPropagation()}
      onClick={onFight}
    >
      <span className={s.inner}>
        <span className={s.face}>
          <Swords className="h-7 w-7" aria-hidden />
          {label}
        </span>
        <span className={s.tip} aria-hidden />
      </span>
    </button>
  )
}
