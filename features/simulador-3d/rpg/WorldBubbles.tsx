"use client"
// Balões flutuantes sobre os prédios (B3, ref. 01), a partir de
// GET /me/world-events. Cada prédio mostra o acontecimento mais importante;
// perto da câmera ou com o prédio escolhido, abre em leque (até 3). Longe =
// só o ícone. Ordem de prioridade: escolhido, gravidade, mais perto; o que
// colide na tela com um balão já posto some. Posição direto no estilo, a cada
// quadro (sem render do React).
import { useEffect, useMemo, useRef } from "react"
import type { CityHandle } from "../scene/city"
import type { BuildingId, WorldEvent, WorldSeverity } from "../types"
import { GameIcon, type IconName } from "./GameIcon"
import { feedback } from "./feedback"
import s from "./rpg.module.css"

type Tr = (key: string, fallback: string) => string

const SEV_RANK: Record<WorldSeverity, number> = { grave: 3, atencao: 2, melhora: 1, info: 0 }
const SKIN: Record<WorldSeverity, { bg: string; rim: string; glow: string; icon: string }> = {
  grave: { bg: "linear-gradient(180deg,#8E2A22 0%,#5A1512 100%)", rim: "#FF8E7E", glow: "rgba(231,92,76,.55)", icon: "#FFC7BE" },
  atencao: { bg: "linear-gradient(180deg,#8A5A12 0%,#553509 100%)", rim: "#FFC867", glow: "rgba(240,169,59,.5)", icon: "#FFE2A8" },
  melhora: { bg: "linear-gradient(180deg,#2E6B1E 0%,#173F10 100%)", rim: "#A8F08A", glow: "rgba(112,217,75,.5)", icon: "#D6FFC4" },
  info: { bg: "linear-gradient(180deg,#14507A 0%,#0A2E4A 100%)", rim: "#8BD8FF", glow: "rgba(34,185,245,.45)", icon: "#CFF0FF" },
}

/** Ícone pelo tipo do acontecimento (e pelo prédio, quando ajuda). */
export function eventIcon(e: WorldEvent): IconName {
  const k = e.text_key
  if (k.includes("leitos")) return "pessoas"
  if (k.includes("atencao_basica")) return "medico"
  if (k.includes("mortalidade")) return "coracao"
  if (k.includes("indicador_vermelho")) return e.building === "escola" ? "capelo" : "grafico"
  if (k.includes("proposta") || k.includes("pauta")) return "martelo"
  if (k.includes("noticia")) return "imprensa"
  if (k.includes("popularidade")) return "megafone"
  if (k.includes("empresa")) return "maleta"
  if (k.includes("fiscalizacao")) return "fiscalizacao"
  if (k.includes("entrega") || k.includes("resolvido")) return "check"
  if (k.includes("verba") || k.includes("piso")) return "moedas"
  if (k.includes("deteriorado") || k.includes("conservacao")) return "engrenagem"
  return "alerta"
}

/** Texto do balão: chave i18n com `{param}` resolvido; sem chave, o fallback do back. */
export function eventText(e: WorldEvent, tr: Tr) {
  const raw = tr(e.text_key, e.text_fallback ?? e.params.title ?? "")
  return raw.replace(/\{(\w+)\}/g, (_, k: string) => String(e.params[k] ?? ""))
}

const NEAR = 150 // m: abre em leque
const FAR = 420 // m: só ícone
const FAN: [number, number][] = [
  [0, 0],
  [-150, 34],
  [150, 34],
]

type Group = { id: BuildingId; events: WorldEvent[]; rank: number }

export function WorldBubbles({
  city,
  events,
  selected,
  onSelect,
  tr,
}: {
  city: CityHandle | null
  events: WorldEvent[]
  selected: BuildingId | null
  onSelect: (id: BuildingId) => void
  tr: Tr
}) {
  const groups = useMemo<Group[]>(() => {
    const m = new Map<BuildingId, WorldEvent[]>()
    for (const e of events) {
      const l = m.get(e.building) ?? []
      // um balão por texto (dois alertas iguais no mesmo prédio = um só)
      if (l.length < 3 && !l.some((x) => x.text_key === e.text_key && x.text_fallback === e.text_fallback)) l.push(e)
      m.set(e.building, l)
    }
    return [...m].map(([id, l]) => ({ id, events: l, rank: Math.max(...l.map((x) => SEV_RANK[x.severity])) }))
  }, [events])

  const refs = useRef(new Map<string, HTMLButtonElement>())
  const selRef = useRef(selected)
  useEffect(() => {
    selRef.current = selected
  }, [selected])

  useEffect(() => {
    if (!city || groups.length === 0) return
    const byId = new Map(groups.map((g) => [g.id, g]))
    let raf = 0
    const loop = () => {
      raf = requestAnimationFrame(loop)
      const list = city
        .anchors()
        .filter((a) => byId.has(a.id))
        .sort((a, b) => Number(b.id === selRef.current) - Number(a.id === selRef.current) || byId.get(b.id)!.rank - byId.get(a.id)!.rank || a.dist - b.dist)
      const placed: { l: number; t: number; r: number; b: number }[] = []
      const hit = (r: { l: number; t: number; r: number; b: number }) => placed.some((p) => r.l < p.r + 6 && r.r > p.l - 6 && r.t < p.b + 4 && r.b > p.t - 4)
      for (const a of list) {
        const g = byId.get(a.id)!
        const isSel = a.id === selRef.current
        const fan = isSel || a.dist < NEAR
        const far = !isSel && a.dist > FAR
        g.events.forEach((e, i) => {
          const el = refs.current.get(e.id)
          if (!el) return
          const show = a.onScreen && (i === 0 || fan)
          if (!show) {
            el.style.visibility = "hidden"
            return
          }
          const w = el.offsetWidth || 120, h = el.offsetHeight || 40
          // leque: o 2º à esquerda e o 3º à direita do principal, encostados pela largura medida
          const w0 = refs.current.get(g.events[0].id)?.offsetWidth || 120
          const dx = !fan || i === 0 ? 0 : (i === 1 ? -1 : 1) * (w0 / 2 + w / 2 + 14)
          const dy = !fan || i === 0 ? 0 : FAN[i][1]
          const x = a.x + dx, y = a.y + dy
          const rect = { l: x - w / 2, t: y - h - 10, r: x + w / 2, b: y }
          if (hit(rect)) {
            el.style.visibility = "hidden"
            return
          }
          placed.push(rect)
          el.style.visibility = "visible"
          el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, -100%)`
          el.dataset.far = far ? "1" : "0"
          el.dataset.occluded = a.occluded && !isSel ? "1" : "0"
          const more = !fan && i === 0 && g.events.length > 1 ? `+${g.events.length - 1}` : ""
          if (el.dataset.more !== more) {
            el.dataset.more = more
            const badge = el.querySelector<HTMLElement>("[data-more-badge]")
            if (badge) {
              badge.textContent = more
              badge.style.display = more && !far ? "inline" : "none"
            }
          }
        })
      }
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [city, groups])

  return (
    <div className="pointer-events-none absolute inset-0 z-10 overflow-hidden" data-rpg-bubbles={events.length}>
      {groups.flatMap((g) =>
        g.events.map((e) => {
          const k = SKIN[e.severity]
          const text = eventText(e, tr)
          return (
            <button
              key={e.id}
              ref={(el) => {
                if (el) refs.current.set(e.id, el)
                else refs.current.delete(e.id)
              }}
              type="button"
              tabIndex={-1}
              onClick={() => {
                feedback("select")
                onSelect(e.building)
              }}
              aria-label={text}
              title={e.params.cause ? String(e.params.cause) : undefined}
              data-rpg-bubble={e.building}
              data-severity={e.severity}
              className="group pointer-events-auto absolute left-0 top-0 transition-opacity duration-200 data-[occluded='1']:opacity-50"
              style={{ visibility: "hidden" }}
            >
              <span className={`${s.pop} block`}>
                <span className={`${s.float} relative flex items-center gap-2 rounded-[14px] px-3 py-1.5 group-data-[far='1']:rounded-full group-data-[far='1']:p-1.5`} style={{ background: k.bg, boxShadow: `0 0 0 2px ${k.rim}, 0 0 16px ${k.glow}, 0 8px 18px rgba(0,0,0,.45)`, animationDelay: `${(e.id.length % 7) * 0.35}s` }}>
                  <span style={{ color: k.icon }} className="shrink-0">
                    <GameIcon name={eventIcon(e)} size={22} tone="current" />
                  </span>
                  <span className="max-w-[150px] text-left text-[15px] font-semibold leading-[1.1] text-white [text-shadow:0_1px_2px_rgba(0,0,0,.7)] group-data-[far='1']:hidden group-data-[occluded='1']:hidden">{text}</span>
                  <span className="rounded-full bg-black/40 px-1.5 text-[11px] font-bold text-white" style={{ display: "none" }} data-more-badge />
                  {/* rabicho que aponta para o prédio */}
                  <span aria-hidden className="absolute left-1/2 top-full -translate-x-1/2" style={{ width: 0, height: 0, borderLeft: "9px solid transparent", borderRight: "9px solid transparent", borderTop: `11px solid ${k.rim}` }} />
                </span>
              </span>
            </button>
          )
        }),
      )}
    </div>
  )
}
