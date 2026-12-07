// features/meu-mundo/laminas/combat-av/special/echo.ts — a MATÉRIA de cada personagem em todas as habilidades (08/12/2026).
//
// Pedido do Alex (07/12): "poderes distintos para todos … e mais as habilidades e escudos especiais". O escudo
// próprio (recipes.ts) já é a identidade de cada um; aqui as mesmas peças aparecem pequenas e rápidas:
//  - Corte: no acerto, as peças brotam em volta do alvo (colunas de basalto, lanças de sol caindo, espadas
//    cravando, raízes fechando, penas de luz, pistões…);
//  - Investida: um eco na saída e outro na chegada.
// Só peças do chão em volta (anel, fitas, parede, raios, marca, grãos); o que é das costas (disco do sol, roda)
// e a cúpula ficam só no Escudo. A regra não muda.

import { Vector3 } from "@babylonjs/core/Maths/math.vector"
import type { Signature } from "../../abilities/signatures"
import type { AvContext, AvMark, MarkArgs, SkillFx } from "../combat-av"
import type { FamilyLook } from "../family/looks"
import { specialShield, type ShieldRecipe } from "./shields"

/** As camadas que fazem sentido longe de quem lança. */
const echoOf = (r: ShieldRecipe): ShieldRecipe => ({ name: r.name, layers: r.layers.filter((l) => l.k !== "disc" && l.k !== "dome") })

interface EchoOpts {
  /** Marcas que acendem um eco (cada uma no seu lugar). */
  on: AvMark[]
  /** Tamanho do eco (alturas do corpo de 1,9 m: 0,6 = um pouco menor que o escudo). */
  mult: number
  /** Quanto tempo fica de pé antes de desmoronar (s). */
  life: number
}

export function withEcho(base: (ctx: AvContext) => SkillFx, look: FamilyLook, sig: Signature, recipe: ShieldRecipe, o: EchoOpts) {
  const rec = echoOf(recipe)
  return (ctx: AvContext): SkillFx => {
    const b = base(ctx)
    // um eco por marca: a Investida acende saída e chegada ao mesmo tempo
    const echoes = o.on.map(() => ({ fx: specialShield(look, sig, rec, o.mult)(ctx), left: -1 }))
    const used = new Set<AvMark>()
    return {
      mark(m: AvMark, a: MarkArgs) {
        b.mark(m, a)
        if (m === "cast") used.clear()
        // impacto e fim são o mesmo lugar (acertou ou acabou): os dois contam como "end" e só o primeiro acende
        const key: AvMark = m === "impact" ? "end" : m
        const i = o.on.indexOf(key)
        if (i < 0 || used.has(key)) return
        used.add(key)
        const e = echoes[i]
        e.fx.mark("cast", { at: new Vector3(a.at.x, 0, a.at.z), facing: a.facing })
        e.left = o.life
      },
      track(id: number, at: Vector3) {
        // o eco fica onde nasceu; só o golpe segue
        b.track?.(id, at)
      },
      clock(t: number) {
        b.clock?.(t)
      },
      step(dt: number) {
        let alive = b.step(dt)
        for (const e of echoes) {
          if (e.left >= 0) {
            e.left -= dt
            if (e.left < 0) e.fx.mark("end", { at: Vector3.Zero(), facing: 0 })
          }
          alive = e.fx.step(dt) || alive
        }
        return alive
      },
      stop() {
        b.stop()
        for (const e of echoes) {
          e.left = -1
          e.fx.stop()
        }
      },
      dispose() {
        b.dispose()
        for (const e of echoes) e.fx.dispose()
      },
    }
  }
}
