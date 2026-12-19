// features/meu-mundo/engine/guide-corridor.ts — o CORREDOR da lição travada (G3, 18/12, pedido do Alex).
//
// "O personagem só pode andar no caminho que brilha." Enquanto um passo `walk` da lição está
// ativo, quem joga só anda até CORRIDOR_W da linha do caminho da seta (o A* de guide-path.ts,
// que publica aqui o caminho que está desenhando). Saiu da faixa = desliza de volta.
//
// Por que mexe na INTENÇÃO e não na posição: o movimento é do servidor (a sala roda a mesma
// regra de motion.ts / interior-motion.ts com a intenção que o aparelho manda). Prender a
// posição só no aparelho brigaria com a sala (o boneco voltaria aos trancos). Tirando da
// intenção a parte que sai da faixa (e puxando para dentro quem já saiu), aparelho e sala
// andam igual — e a regra espelhada não muda. É aplicado logo depois de ler o joystick /
// teclado, antes do passo da física: vale para os dois controles.

import type { Intent } from "./motion"

export interface XZ {
  x: number
  z: number
}

/** Meia-largura da faixa (m): até aqui da linha do caminho. */
export const CORRIDOR_W = 1.5
/** Começa a frear o "para fora" este tanto antes da borda (fica macio, sem bater). */
const EDGE = 0.4
/** Fora da faixa: puxa de volta com força cheia a partir deste tanto além da borda. */
const PULL = 0.6

let locked = false
let path: XZ[] | null = null
let pathOk = true
const listeners = new Set<() => void>()

/** A lição liga/desliga a trava (o failsafe também desliga). */
export function setCorridorLock(on: boolean) {
  if (locked === on) return
  locked = on
  for (const l of listeners) l()
}
export const corridorLocked = () => locked

export function onCorridor(l: () => void): () => void {
  listeners.add(l)
  return () => listeners.delete(l)
}

/**
 * A seta publica o caminho que desenha (`ok` = o A* achou; false = só a reta de queda).
 * null = a cena não tem destino (seta escondida, cena saindo).
 */
export function publishGuidePath(p: readonly XZ[] | null, ok = true) {
  path = p && p.length >= 2 ? p.map((q) => ({ x: q.x, z: q.z })) : null
  pathOk = ok
}

/** O caminho atual da seta (cópia) e se o A* achou. */
export function currentGuidePath(): { path: XZ[]; ok: boolean } | null {
  return path ? { path: path.map((q) => ({ ...q })), ok: pathOk } : null
}

/** Ponto do caminho mais perto de `me` e a distância. */
export function nearestOnPath(p: readonly XZ[], me: XZ) {
  let best = { x: p[0].x, z: p[0].z, d: Math.hypot(me.x - p[0].x, me.z - p[0].z) }
  for (let i = 1; i < p.length; i++) {
    const a = p[i - 1]
    const b = p[i]
    const vx = b.x - a.x
    const vz = b.z - a.z
    const l2 = vx * vx + vz * vz || 1
    const t = Math.max(0, Math.min(1, ((me.x - a.x) * vx + (me.z - a.z) * vz) / l2))
    const x = a.x + vx * t
    const z = a.z + vz * t
    const d = Math.hypot(me.x - x, me.z - z)
    if (d < best.d) best = { x, z, d }
  }
  return best
}

/**
 * A regra pura (testável): a intenção limitada à faixa de meia-largura `w` em volta de `p`.
 * Dentro da faixa, nada muda; perto da borda, some a parte que aponta para fora (o que
 * sobra desliza ao longo da borda); fora, ganha um puxão para dentro.
 */
export function clampIntent(p: readonly XZ[], me: XZ, it: Intent, w = CORRIDOR_W): Intent {
  if (p.length < 2) return it
  const pr = nearestOnPath(p, me)
  const soft = w - EDGE
  if (pr.d <= soft || pr.d < 1e-4) return it
  const nx = (me.x - pr.x) / pr.d
  const nz = (me.z - pr.z) / pr.d
  let x = it.x
  let z = it.z
  const out = x * nx + z * nz
  if (out > 0) {
    const k = Math.min(1, (pr.d - soft) / EDGE)
    x -= out * nx * k
    z -= out * nz * k
  }
  if (pr.d > w) {
    const pull = Math.min(1, (pr.d - w) / PULL)
    x -= nx * pull
    z -= nz * pull
  }
  const m = Math.hypot(x, z)
  if (m > 1) {
    x /= m
    z /= m
  }
  return { x, z, run: it.run }
}

/** O que a cena chama a cada quadro: sem trava (ou sem caminho achado), a intenção passa igual. */
export function corridorIntent(me: XZ, it: Intent): Intent {
  seen = { me: { x: me.x, z: me.z }, raw: { x: it.x, z: it.z } }
  if (!locked || !path || !pathOk) return it
  return clampIntent(path, me, it)
}

// Conferência (harness, só em desenvolvimento): onde estou, a intenção crua e o caminho da seta.
let seen: { me: XZ; raw: XZ } | null = null
if (typeof window !== "undefined" && process.env.NODE_ENV !== "production")
  (window as unknown as Record<string, unknown>).__mmGuide = () => ({ ...seen, path, ok: pathOk, locked })
