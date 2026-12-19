// features/meu-mundo/engine/guide-target.ts — o GUIA: para onde a seta aponta (01/12, pedido do Alex).
//
// A interface (missão, tour, "tem um monstro ali") diz o DESTINO em termos do jogo
// (um prédio do centro, a praça, a casa, o monstro mais perto); a cena aberta
// (rua do bairro ou centro, game.ts) resolve o ponto com o que ela já tem e
// devolve a distância. Nada vai à rede e nada roda por quadro aqui: a cena lê o
// destino quando ele muda e escreve o estado no máximo 4×/s.

import type { PlaceUse } from "../types"

/** Onde o destino mora (fora dela, a seta leva até a saída: portão do bairro ou portal do centro). */
export type GuideScene = "centro" | "bairro"

export type GuideSpec =
  /** Porta de um prédio do centro (id do lugar: academia, criolab, laminas…). */
  | { to: "place"; id: string }
  /** O mais perto de uma lista de prédios do centro (comida, estudo, minijogos). */
  | { to: "nearest"; ids: readonly string[] }
  /** Praça do centro / estátua de Morkhan / portal do centro (vai para o bairro). */
  | { to: "praca" | "monument" | "portal" }
  /** Minha casa / praça do Aurion / portão de saída do bairro (vai para o centro). */
  | { to: "home" | "aurion" | "exit" }
  /** O monstro da rua mais perto (só de noite; sem monstro, não há destino). */
  | { to: "mob" }
  /** Comer: no bairro a geladeira de casa; no centro o restaurante mais perto. */
  | { to: "eat" }
  /** A geladeira de casa (já tem comida comprada): centro → portal, bairro → casa, casa → geladeira. */
  | { to: "fridge" }
  /** 18/12: dormir — na rua a porta de casa, dentro de casa a cama mais perto. */
  | { to: "bed" }
  /** G6: a Fonte do Éter, na pracinha do bairro (é nela que as Convocações abrem). */
  | { to: "fountain" }
  /** 18/12: o portão de um Domínio no muro do centro (a cena do Domínio é outra tela). */
  | { to: "gate"; domain: string }
  /**
   * G4 (18/12): um ponto de uso DENTRO de um prédio do centro (balcão da Loja, bigorna da Forja,
   * Refinar, bancada do Laboratório, Troca…). Na rua a seta leva à porta do prédio; lá dentro, ao ponto.
   */
  | { to: "use"; place: string; use: PlaceUse }
  /** 03/12: um ponto que a pessoa tocou no mapa (ou um pino sem destino próprio), na cena dele. */
  | { to: "point"; x: number; z: number; scene: GuideScene; key: string }

export interface GuideTarget {
  spec: GuideSpec
  /** Quem pediu (a seta da missão cede para a do tour/monstro e volta depois; o mapa = a pessoa escolheu). */
  by: "quest" | "tour" | "mob" | "map" | "trail"
}

export interface GuideStatus {
  /** Metros até o destino (null = a cena não achou o destino aqui). */
  d: number | null
  /** Chegou (dentro do raio do destino). */
  arrived: boolean
  /** O destino é em outra cena: a seta leva à saída. */
  via: "direct" | "exit"
  /** Monstro mais perto na cena (m), para o "tem um monstro ali". */
  mob: number | null
  /** A rua só leva até a PORTA: o destino (geladeira, cama, balcão) fica lá dentro. */
  door?: boolean
}

const IDLE: GuideStatus = { d: null, arrived: false, via: "direct", mob: null }

// camadas: a lição travada (G3, 18/12) passa na frente de tudo e não esconde; depois o destino
// escolhido no mapa (03/12), o monstro, o tour e a missão
const layers: Record<GuideTarget["by"], GuideSpec | null> = { quest: null, tour: null, mob: null, map: null, trail: null }
const ORDER: GuideTarget["by"][] = ["trail", "map", "mob", "tour", "quest"]
let hidden = false
let status: GuideStatus = IDLE
const targetListeners = new Set<() => void>()
const statusListeners = new Set<() => void>()

/** A cena onde cada destino mora. */
export function sceneOf(spec: GuideSpec): GuideScene | null {
  if (spec.to === "point") return spec.scene
  if (spec.to === "home" || spec.to === "aurion" || spec.to === "exit" || spec.to === "fridge" || spec.to === "bed" || spec.to === "fountain") return "bairro"
  if (spec.to === "mob" || spec.to === "eat") return null
  return "centro"
}

/** Liga (ou desliga, com null) o destino de uma camada. */
export function setGuide(by: GuideTarget["by"], spec: GuideSpec | null) {
  if (JSON.stringify(layers[by]) === JSON.stringify(spec)) return
  layers[by] = spec
  for (const l of targetListeners) l()
}

/** O destino que vale agora (a camada de cima), ou null com a seta escondida. */
export function getGuide(): GuideTarget | null {
  if (layers.trail) return { spec: layers.trail, by: "trail" }
  if (hidden) return null
  for (const by of ORDER) {
    const spec = layers[by]
    if (spec) return { spec, by }
  }
  return null
}

/** O destino de uma camada (mesmo escondido). */
export const guideOf = (by: GuideTarget["by"]) => layers[by]

/** Quem está apontando agora (mesmo com a seta escondida). */
export function guideLayer(): GuideTarget["by"] | null {
  return ORDER.find((by) => layers[by]) ?? null
}

/** "Esconder a seta" (a pessoa escolhe; o destino continua guardado). */
export function setGuideHidden(on: boolean) {
  if (hidden === on) return
  hidden = on
  for (const l of targetListeners) l()
}
export const guideHidden = () => hidden

export function onGuide(l: () => void): () => void {
  targetListeners.add(l)
  return () => targetListeners.delete(l)
}

/** A cena escreve (só quando muda o bastante: metro inteiro, chegada, via, monstro). */
export function reportGuide(s: GuideStatus) {
  const round = (v: number | null) => (v == null ? null : Math.round(v))
  if (round(s.d) === round(status.d) && s.arrived === status.arrived && s.via === status.via && !!s.door === !!status.door && round(s.mob) === round(status.mob)) return
  status = { ...s, d: round(s.d), mob: round(s.mob) }
  for (const l of statusListeners) l()
}

/** A cena saiu (dispose): ninguém mede. */
export function clearGuideStatus() {
  status = IDLE
  for (const l of statusListeners) l()
}

export const guideStatus = () => status

export function onGuideStatus(l: () => void): () => void {
  statusListeners.add(l)
  return () => statusListeners.delete(l)
}
