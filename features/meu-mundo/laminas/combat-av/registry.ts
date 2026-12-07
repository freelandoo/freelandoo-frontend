// features/meu-mundo/laminas/combat-av/registry.ts — quem já tem ficha no motor Combat AV (piloto, 07/12).
//
// Só os dois do piloto. Os outros personagens seguem no sistema antigo até o Alex aprovar a
// expansão: NÃO adicionar corpo aqui sem essa aprovação.

import type { AvKit } from "./combat-av"
import { ZEPHYRA_KIT } from "./kits/zephyra"
import { GOLEM_KIT } from "./kits/golem"

const KITS: AvKit[] = [ZEPHYRA_KIT, GOLEM_KIT]

export function avKitOf(body: string | null | undefined): AvKit | null {
  const b = String(body ?? "").replace(/_jovem$/, "")
  return KITS.find((k) => k.bodies.includes(b)) ?? null
}

export const AV_KITS = KITS
