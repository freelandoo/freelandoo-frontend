// features/meu-mundo/engine/gpu-life.ts — a vida de cada motor 3D na placa de vídeo (05/12/2026).
//
// O Alex: "entrou na luta, carrega antes, descarrega o anterior" — e o celular não pode esquentar.
// Cada ambiente (rua, centro, prédio, casa, Domínio, luta, minijogo, laboratório) cria o seu motor
// Babylon e o destrói ao sair (`ui/offstage.ts`). Três coisas aqui valem para TODOS:
//
// 1. `tuneEngine(engine)` — ritmo do desenho, sem mexer na simulação de ninguém:
//    - teto de quadros no celular (30, `frameCapMs`): desenhar a 60 numa tela de alta densidade é o que
//      mais esquenta. O teto entra no `customAnimationFrameRequester` do Babylon — o motor só "vê" os
//      quadros que passam, então `engine.getDeltaTime()` mede o intervalo real (33 ms) e quem anda pela
//      conta do motor (a rua, o centro, os Domínios) não fica em câmera lenta;
//    - atrás de menu que cobre a cena (`coverScene`): 12 quadros por segundo — o fundo segue vivo
//      atrás do vidro (~0,6 de opacidade), com um terço do trabalho. Cobrem: todo palco de personagem
//      (`CharacterStage`: ficha, equipamento, laboratório, clã, Hall da Fama) e os menus que ligam
//      `useSceneCover` (bolsa, loja);
//    - aba oculta: o navegador já para o `requestAnimationFrame`; aqui nada roda.
//    Quem já tem o teto dentro do próprio laço (luta, Jetpack, Corrida, Gincana, Rolê) passa
//    `{ ownCap: true }` e só ganha o freio do menu.
// 2. `releaseEngine(engine)` — descarregar DE VERDADE: o `engine.dispose()` apaga texturas, malhas e
//    shaders, mas o contexto WebGL (a tela de desenho com o antisserrilhado: dezenas de MB num celular
//    de tela densa) só sai quando o coletor de lixo quiser. Aqui: canvas já fora da página = perde o
//    contexto na hora (`WEBGL_lose_context`); canvas ainda na página (o StrictMode do dev, "lutar de
//    novo" no mesmo canvas) = encolhe para 1×1, que solta a tela de desenho e deixa o contexto reusável.
// 3. `cutShaderWaits` (ligado pelo tuneEngine): a cena destruída não fica presa no laço de espera de
//    shader do Babylon (ver a função).
// 4. `liveEngineCount()` — quantos motores existem agora (a ficha do `__mmScene` mostra; depois de cada
//    troca tem que dar 1).

import type { AbstractEngine } from "@babylonjs/core/Engines/abstractEngine"
import { EngineStore } from "@babylonjs/core/Engines/engineStore"
import type { Scene } from "@babylonjs/core/scene"
import { frameCapMs } from "./quality"

/** Quadros por segundo atrás de um menu que cobre a cena. */
const COVERED_FPS = 12

const covers = new Set<symbol>()
const coverListeners = new Set<() => void>()

/** Um menu cobriu (ou descobriu) a cena: o desenho cai para `COVERED_FPS`. Devolve quem solta. */
export function coverScene(): () => void {
  const id = Symbol("cover")
  covers.add(id)
  coverListeners.forEach((f) => f())
  return () => {
    if (!covers.delete(id)) return
    coverListeners.forEach((f) => f())
  }
}

export function sceneCovered() {
  return covers.size > 0
}

type Requester = { requestAnimationFrame: (fn: FrameRequestCallback) => number; cancelAnimationFrame: (id: number) => void; requestID?: number; renderFunction?: FrameRequestCallback }

/** Quadros pulados/desenhados desde o início (prova do teto no harness: `__mmFrames()`). */
const frameStats = { drawn: 0, skipped: 0 }

/**
 * Ritmo de desenho do motor: teto no celular, freio atrás de menu. Chamar logo depois do `new Engine`
 * (antes do `runRenderLoop`). `ownCap`: o laço do jogo já tem o teto dele. `menu`: o motor É o menu
 * (o palco do personagem): não freia pelos menus.
 */
export function tuneEngine(engine: AbstractEngine, o: { ownCap?: boolean; menu?: boolean } = {}) {
  if (typeof window === "undefined") return
  const cap = o.ownCap ? 0 : frameCapMs()
  const coveredMs = 1000 / COVERED_FPS
  let raf = 0
  let token = 0
  let last = 0
  const requester: Requester = {
    requestAnimationFrame(fn) {
      const tick = (t: number) => {
        const min = covers.size && !o.menu ? Math.max(cap, coveredMs) : cap
        // 3 ms de folga: o rAF de uma tela de 60 Hz chega a cada 16,7 ms com tremor
        if (min && last && t - last < min - 3) {
          frameStats.skipped++
          raf = window.requestAnimationFrame(tick)
          return
        }
        raf = 0
        last = t
        frameStats.drawn++
        fn(t)
      }
      raf = window.requestAnimationFrame(tick)
      return ++token
    },
    cancelAnimationFrame() {
      if (raf) window.cancelAnimationFrame(raf)
      raf = 0
    },
  }
  ;(engine as unknown as { customAnimationFrameRequester: Requester | null }).customAnimationFrameRequester = requester
  engine.onNewSceneAddedObservable.add(cutShaderWaits)
}

type Waiting = { _scene?: unknown; _breakShaderLoadedCheck?: boolean }

/**
 * A cena morta presa para sempre (achado do harness de troca, 05/12): o `forceCompilation` do Babylon
 * espera o shader num `setTimeout(checkReady, 16)` que só para quando o material fica pronto ou perde
 * a cena (`material._scene`). Destruída a cena antes de o shader compilar (sair da luta logo no começo,
 * golpes que pré-compilam efeitos), o laço roda 60 vezes por segundo PARA SEMPRE e segura a cena
 * inteira (malhas, texturas na RAM, o canvas): ~5 MB e um pouco de CPU a mais a cada luta.
 * Aqui: terminada a destruição da cena, todo material que passou por ela larga a cena — o laço vê e para.
 */
function cutShaderWaits(scene: Scene) {
  const mats = new Set<Waiting>()
  const added = scene.onNewMaterialAddedObservable.add((m) => mats.add(m as unknown as Waiting))
  scene.onDisposeObservable.addOnce(() => {
    scene.onNewMaterialAddedObservable.remove(added)
    for (const m of scene.materials) mats.add(m as unknown as Waiting)
    // depois do `scene.dispose()` inteiro (ele ainda usa os materiais para soltá-los)
    setTimeout(() => {
      for (const m of mats) {
        m._scene = null
        m._breakShaderLoadedCheck = true
      }
      mats.clear()
    }, 0)
  })
}

type GlLike = WebGLRenderingContext | WebGL2RenderingContext

/**
 * Destrói o motor e devolve a memória de vídeo na hora (ver o cabeçalho). Substitui `engine.dispose()`
 * no fim de cada ambiente; criar o motor com `loseContextOnDispose: false` (quem decide é aqui).
 */
export function releaseEngine(engine: AbstractEngine) {
  const canvas = engine.getRenderingCanvas()
  const gl = (engine as unknown as { _gl?: GlLike | null })._gl ?? null
  engine.dispose()
  if (!canvas || !gl) return
  try {
    if (!canvas.isConnected) {
      if (!gl.isContextLost()) gl.getExtension("WEBGL_lose_context")?.loseContext()
    } else {
      // o mesmo canvas pode receber o próximo motor: o contexto fica, a tela de desenho sai
      canvas.width = 1
      canvas.height = 1
    }
  } catch {
    /* contexto já perdido: nada a soltar */
  }
}

/** Motores Babylon vivos agora (rua guardada não conta: ela não tem motor). */
export function liveEngineCount() {
  return EngineStore.Instances.filter((e) => !e.isDisposed).length
}

/** Para o harness: quadros desenhados/pulados pelo teto. */
export function frameCounters() {
  return { ...frameStats, covered: covers.size }
}

/** Para quem precisa redesenhar quando o menu abre/fecha (nenhum hoje; o laço lê `covers` a cada quadro). */
export function onCoverChange(f: () => void) {
  coverListeners.add(f)
  return () => coverListeners.delete(f)
}
