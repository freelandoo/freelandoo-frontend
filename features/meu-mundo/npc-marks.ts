// features/meu-mundo/npc-marks.ts — o "!" amarelo em cima do NPC (02/12, pedido do Alex):
// aparece quando é preciso falar com ele — a primeira conversa (a maior, de lore) ainda não
// saiu, ou o passo da missão de agora é `talk:<npc>`. Regra pura, sem React nem Babylon:
// a conversa (ui/talk/npc-talk.tsx) marca quem já foi apresentado, a missão (quest-ui) diz
// com quem o passo manda falar e as cenas (game.ts, place-game.ts) acendem o "!".

import { NPCS, type NpcId } from "./npcs"

// 17/11: quem já foi apresentado (a 1ª conversa, maior, sai uma vez por aparelho)
const MET_KEY = "mm-npc-met"
// 02/12: com quem já conversou alguma vez (o "!" de "nunca falei com ele")
const TALKED_KEY = "mm-npc-talked"
let met: Set<string> | null = null
let talked: Set<string> | null = null
let target: string | null = null
const listeners = new Set<() => void>()

function metSet(): Set<string> {
  if (met) return met
  try {
    met = new Set(JSON.parse(localStorage.getItem(MET_KEY) || "[]") as string[])
  } catch {
    met = new Set()
  }
  return met
}

function talkedSet(): Set<string> {
  if (talked) return talked
  try {
    talked = new Set(JSON.parse(localStorage.getItem(TALKED_KEY) || "[]") as string[])
  } catch {
    talked = new Set()
  }
  for (const n of metSet()) talked.add(n)
  return talked
}

/** Abriu uma conversa com ele (qualquer uma): o "!" de "nunca falei" apaga. */
export function markNpcTalked(npc: string) {
  const s = talkedSet()
  if (s.has(npc)) return
  s.add(npc)
  try {
    localStorage.setItem(TALKED_KEY, JSON.stringify([...s]))
  } catch {
    /* sem armazenamento: vale nesta sessão */
  }
  emit()
}

const emit = () => {
  for (const l of listeners) l()
}

/** Já ouviu a primeira conversa deste NPC. */
export function hasMetNpc(npc: string): boolean {
  return metSet().has(npc)
}

/** A primeira conversa saiu: o NPC entra na lista dos conhecidos (e o "!" apaga). */
export function markNpcMet(npc: string) {
  const s = metSet()
  if (s.has(npc)) return
  s.add(npc)
  try {
    localStorage.setItem(MET_KEY, JSON.stringify([...s]))
  } catch {
    /* sem armazenamento: a 1ª fala volta na próxima vez */
  }
  emit()
}

/** Com quem o passo da missão manda falar agora (null = ninguém). */
export function setTalkTarget(npc: string | null) {
  if (npc === target) return
  target = npc
  emit()
}

const hasFirst = (npc: string) => !!NPCS[npc as NpcId]?.conversations.some((c) => c.first)

/**
 * O NPC precisa do "!": o passo manda falar com ele, a primeira conversa (de lore) ainda não
 * saiu, ou nunca se falou com ele (menos quem é só ambiente e não tem primeira conversa).
 */
export function needsTalk(npc: string | null | undefined): boolean {
  const def = npc ? NPCS[npc as NpcId] : undefined
  if (!npc || !def) return false
  if (target === npc) return true
  if (hasFirst(npc)) return !metSet().has(npc)
  return !def.ambient && !talkedSet().has(npc)
}

export function onNpcMarks(l: () => void) {
  listeners.add(l)
  return () => {
    listeners.delete(l)
  }
}
