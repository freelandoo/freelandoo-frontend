// features/meu-mundo/laminas/combat-av/registry.ts — a ficha de cada corpo no motor Combat AV.
//
// Piloto (07/12): Zephyra e Golem com ficha à mão. Elenco (07/12, Alex: "fazer de todos os
// personagens, refazer todas as habilidades … usando o Kimodo"): todo o resto pela receita da
// família + arquétipo (family/kit.ts). Ringue do Boxe fica fora (lá todo mundo é boxeador).

import type { AvKit } from "./combat-av"
import type { AvArch } from "./archetypes"
import { familyKit } from "./family/kit"
import { ZEPHYRA_KIT } from "./kits/zephyra"
import { GOLEM_KIT } from "./kits/golem"
import { VAMPIRO_SHOW_BODIES, vampiroAdultoKit } from "./kits/vampiro-adulto"
import { BRASA_SHOW_BODIES, brasaKit } from "./kits/brasa"
import { ROCHEDO_SHOW_BODIES, rochedoKit } from "./kits/rochedo"
import { RAPOSA_SHOW_BODIES, raposaKit } from "./kits/raposa"
import { MANOPLA_SHOW_BODIES, manoplaKit } from "./kits/manopla"
import { BRUXA_SHOW_BODIES, bruxaKit } from "./kits/bruxa"
import { MORKHAN_SHOW_BODIES, morkhanKit } from "./kits/morkhan"
import { AURION_SHOW_BODIES, aurionKit } from "./kits/aurion"
import { KRAGOR_SHOW_BODIES, kragorKit } from "./kits/kragor"
import { MARU_SHOW_BODIES, maruKit } from "./kits/maru"
import { IRIS_SHOW_BODIES, irisKit } from "./kits/iris"
import { NOCTIS_SHOW_BODIES, noctisKit } from "./kits/noctis"
import { AERYN_SHOW_BODIES, aerynKit } from "./kits/aeryn"
import { VARKOS_SHOW_BODIES, varkosKit } from "./kits/varkos"

const HAND: AvKit[] = [ZEPHYRA_KIT, GOLEM_KIT]

export function avKitOf(body: string | null | undefined, arch: AvArch | null): AvKit | null {
  if (!arch) return null
  const b = String(body ?? "").replace(/_jovem$/, "")
  if (arch === "zp" || arch === "gl") return HAND.find((k) => k.bodies.includes(b)) ?? null
  // Show na luta (17/12, aprovado pelo Alex): peças sólidas do Tripo — o vampiro da classe base, jovem e adulto
  if (VAMPIRO_SHOW_BODIES.includes(b)) return vampiroAdultoKit(b, arch)
  // 17/12 (ordem do Alex: Brasa → Rochedo → raposas): a linha Brasa com as peças dela
  if (BRASA_SHOW_BODIES.includes(b)) return brasaKit(b, arch)
  // 17/12 ("Começa o Rochedo"): a linha Rochedo com as peças dela
  if (ROCHEDO_SHOW_BODIES.includes(b)) return rochedoKit(b, arch)
  // 17/12 ("sim vamos la"): a raposa da classe base com as peças dela
  if (RAPOSA_SHOW_BODIES.includes(b)) return raposaKit(b, arch)
  // 17/12 (ordem do Alex: raposa base → Manopla → Bruxa): a raposa da linha Manopla com as peças dela
  if (MANOPLA_SHOW_BODIES.includes(b)) return manoplaKit(b, arch)
  // 17/12 (ordem do Alex: Manopla → Bruxa → deuses): a raposa da linha Bruxa com as peças dela
  if (BRUXA_SHOW_BODIES.includes(b)) return bruxaKit(b, arch)
  // 17/12 (ordem do Alex: depois das raposas, os deuses sem pedir OK — 1º Morkhan): o deus Morkhan com as peças dele
  if (MORKHAN_SHOW_BODIES.includes(b)) return morkhanKit(b, arch)
  // 17/12 (ordem do Alex: deuses sem pedir OK — Morkhan → Aurion): o deus Aurion com as peças dele
  if (AURION_SHOW_BODIES.includes(b)) return aurionKit(b, arch)
  // 17/12 (ordem do Alex: deuses sem pedir OK — Aurion → Kragor): o deus Kragor com as peças dele
  if (KRAGOR_SHOW_BODIES.includes(b)) return kragorKit(b, arch)
  // 18/12 (ordem do Alex: deuses sem pedir OK — Kragor → Maru; a Zephyra tem ficha à mão e fica para o fim): a deusa Maru com as peças dela
  if (MARU_SHOW_BODIES.includes(b)) return maruKit(b, arch)
  // 18/12 (ordem do Alex: deuses sem pedir OK — Maru → Iris): a deusa Iris com as peças dela
  if (IRIS_SHOW_BODIES.includes(b)) return irisKit(b, arch)
  // 18/12 (ordem do Alex: deuses sem pedir OK — Iris → Noctis): o deus Noctis com as peças dele
  if (NOCTIS_SHOW_BODIES.includes(b)) return noctisKit(b, arch)
  // 18/12 (ordem do Alex: deuses sem pedir OK — Noctis → Aeryn): o deus Aeryn com as peças dele
  if (AERYN_SHOW_BODIES.includes(b)) return aerynKit(b, arch)
  // 18/12 (ordem do Alex: deuses sem pedir OK — Aeryn → Varkos, o último): o deus Varkos com as peças dele
  if (VARKOS_SHOW_BODIES.includes(b)) return varkosKit(b, arch)
  return familyKit(b, arch)
}

export const AV_KITS = HAND
