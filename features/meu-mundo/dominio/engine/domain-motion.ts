// features/meu-mundo/dominio/engine/domain-motion.ts — andar no Domínio com RELEVO, PULO e PEDRA de
// subir (02/12, pedido do Alex: "colinas, aclives e declives… pedras que dá pra pular e subir").
//
// No Domínio o movimento é do aparelho (o servidor só decide a luta), então aqui a altura é física de
// verdade: o chão é `cena.height(x, z)` (morros do kit), a caixa marcada `pisa` é um topo onde se
// fica em pé (pedra, laje, tronco deitado), e o resto continua parede. A conta de x/z é a mesma das
// casas (`interior-motion.ts`): aceleração exponencial, sub-passos e `resolveCircle`.
//
// - Andando, sobe degrau até `JUMP.STEP` e rampa até `JUMP.MAX_SLOPE`; mais íngreme vira parede.
// - Pulando (~0,87 m), a pedra cujo topo fica abaixo do pé + degrau deixa de ser parede: passa por
//   cima e pousa nela. Saiu da beira, cai (desce rampa grudado, até `SNAP` por sub-passo).

import { resolveCircle, type Box2 } from "../../engine/collision"
import { JUMP } from "../../engine/jump"
import { MOTION, type Intent, type MoveState } from "../../engine/motion"

/** Caixa do Domínio: `pisa` = dá para ficar em cima; `y0` = onde a base dela está (o chão embaixo). */
export interface DomainBox extends Box2 {
  pisa?: boolean
  y0?: number
}

export interface DomainWorld {
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number }
  boxes: DomainBox[]
  height: (x: number, z: number) => number
}

export interface DomainBody {
  x: number
  z: number
  vx: number
  vz: number
  facing: number
  y: number
  vy: number
  ground: boolean
}

/** Descida que ainda conta como "grudado no chão" por sub-passo (m): rampa abaixo não vira queda. */
const SNAP = 0.22
/** Folga da borda do topo: o pé fica em cima mesmo com o centro um pouco para fora. */
const EDGE = 0.18

const topOf = (b: DomainBox) => (b.y0 ?? 0) + b.h

function inside(b: Box2, x: number, z: number, pad: number) {
  const dx = x - b.x, dz = z - b.z
  const c = Math.cos(b.rot), s = Math.sin(b.rot)
  const lx = dx * c - dz * s, lz = dx * s + dz * c
  return Math.abs(lx) <= b.hx + pad && Math.abs(lz) <= b.hz + pad
}

/** Chão sob (x, z) para quem está com o pé em `y`: o terreno ou o topo de pedra alcançável. */
export function supportAt(w: DomainWorld, x: number, z: number, y: number) {
  let g = w.height(x, z)
  for (const b of w.boxes) {
    if (!b.pisa) continue
    const t = topOf(b)
    if (t <= g || t > y + JUMP.STEP) continue
    if (inside(b, x, z, EDGE)) g = t
  }
  return g
}

/** As caixas que são parede para quem tem o pé em `y` (a pedra que dá para pisar sai da lista). */
function wallsAt(w: DomainWorld, y: number, out: Box2[]) {
  out.length = 0
  for (const b of w.boxes) if (!b.pisa || topOf(b) > y + JUMP.STEP) out.push(b)
  return out
}

const walls: Box2[] = []

/**
 * Um quadro de movimento. `jump` = pediu pulo neste quadro (só sai do chão). Devolve o estado do
 * clipe (0 parado, 1 andando, 2 correndo) — no ar quem chama troca pelo clipe de pulo.
 */
export function stepDomain(
  body: DomainBody,
  intent: Intent,
  jump: boolean,
  dt: number,
  w: DomainWorld,
  speeds = { walk: MOTION.WALK_SPEED, run: MOTION.RUN_SPEED },
): MoveState {
  const speedMax = intent.run ? speeds.run : speeds.walk
  const k = 1 - Math.exp(-MOTION.ACCEL * (body.ground ? 1 : JUMP.AIR_CONTROL) * dt)
  body.vx += (intent.x * speedMax - body.vx) * k
  body.vz += (intent.z * speedMax - body.vz) * k
  let speed = Math.hypot(body.vx, body.vz)
  if (speed < MOTION.STOP_EPS) {
    body.vx = 0
    body.vz = 0
    speed = 0
  }
  if (jump && body.ground) {
    body.vy = JUMP.V0
    body.ground = false
  }
  const b = w.bounds
  const steps = Math.max(1, Math.ceil(dt / MOTION.SUBSTEP))
  const h = dt / steps
  for (let i = 0; i < steps; i++) {
    // horizontal: paredes para a altura do pé de agora
    const next = resolveCircle(body.x + body.vx * h, body.z + body.vz * h, MOTION.RADIUS, wallsAt(w, body.y, walls))
    let nx = Math.max(b.minX, Math.min(b.maxX, next.x))
    let nz = Math.max(b.minZ, Math.min(b.maxZ, next.z))
    if (body.ground) {
      // rampa do terreno íngreme demais: não sobe (descer pode; o degrau de pedra vale pelo STEP)
      const g0 = w.height(body.x, body.z), g1 = w.height(nx, nz)
      const d = Math.hypot(nx - body.x, nz - body.z)
      if (d > 1e-6 && g1 - g0 > d * JUMP.MAX_SLOPE && g1 > body.y + 0.02) {
        nx = body.x
        nz = body.z
      }
    }
    body.x = nx
    body.z = nz
    // vertical
    if (body.ground) {
      const g = supportAt(w, body.x, body.z, body.y)
      if (g >= body.y - SNAP) body.y = g
      else {
        // saiu da beira: começa a cair
        body.ground = false
        body.vy = 0
      }
    }
    if (!body.ground) {
      const y0 = body.y
      body.vy -= JUMP.G * h
      body.y += body.vy * h
      if (body.vy <= 0) {
        const g = supportAt(w, body.x, body.z, Math.max(y0, body.y))
        if (body.y <= g) {
          body.y = g
          body.vy = 0
          body.ground = true
        }
      }
    }
  }
  if (speed > 0.25) body.facing = Math.atan2(body.vx, body.vz)
  if (speed < 0.25) return 0
  return intent.run && speeds.run > speeds.walk && speed > (speeds.walk + speeds.run) / 2 - 0.4 ? 2 : 1
}
