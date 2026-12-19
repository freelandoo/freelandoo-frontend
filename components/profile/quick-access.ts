"use client"

import { useCallback, useEffect, useState } from "react"
import {
  Baby,
  Car,
  DollarSign,
  Dumbbell,
  Gamepad2,
  Landmark,
  MapPin,
  PawPrint,
  Star,
  Ticket,
  type LucideIcon,
} from "lucide-react"
import { useFeature } from "@/components/feature-flags/FeatureFlagsProvider"
import { useUserFeature } from "@/components/feature-flags/UserFeaturesProvider"
import { getPublicBackendUrl } from "@/lib/backend-public"
import { getToken } from "@/lib/auth"

/**
 * O ACESSO RÁPIDO DO PERFIL (mig 260) — fonte ÚNICA da cor de cada espaço.
 *
 * Pedido do Alex (2026-09-24): no menu da foto, "cada um da cor da sua página",
 * e "uma maneira de gerenciar pills, e você pode escolher quais ficam no acesso
 * rápido do perfil". A mesma entrada serve os DOIS lugares — a linha do menu e
 * o pill atrás da foto — porque a cor é da PÁGINA de destino: escrita duas
 * vezes, o pill do carro e a linha do carro sairiam em vermelhos diferentes na
 * primeira troca de paleta. Mexeu na cor de uma página? Mexe aqui.
 *
 * ⚠️ As CHAVES são espelho de `utils/quickPills.js` no backend: chave nova entra
 * nos dois lugares, senão ela é descartada ao gravar.
 */
export type QuickKey =
  | "business"
  | "wallet"
  | "fitness"
  | "games"
  | "pet"
  | "car"
  // Minha cidade (2026-11-24): UM pill para bairro e condomínio. As chaves
  // antigas `condo`/`neighborhood` gravadas antes viram `city` ao ler
  // (`LEGACY_ALIAS`, espelho do backend) — nunca dois pills para o mesmo lugar.
  | "city"
  | "children"
  // Política (mig 474): a plataforma nacional; da pessoa, só a porta.
  | "politica"
  // Eventos (fatia E4): a plataforma de eventos, cinema e experiências.
  | "eventos"

export type QuickEntry = {
  key: QuickKey
  icon: LucideIcon
  /** Chave do namespace `Spaces`. */
  labelKey: string
  fallback: string
  bg: string
  bgHover: string
  /** Tinta sobre `bg` — preta nas cores claras, creme nas escuras. */
  fg: string
}

const CREAM = "#F1EDE2"
const INK = "#0B0B0D"

export const QUICK_ENTRIES: Record<QuickKey, QuickEntry> = {
  business: { key: "business", icon: Star, labelKey: "qpBusiness", fallback: "Business", bg: "#BE185D", bgHover: "#9F1239", fg: CREAM },
  wallet: { key: "wallet", icon: DollarSign, labelKey: "qpWallet", fallback: "Carteira", bg: "#15803D", bgHover: "#166F36", fg: CREAM },
  // Laranja vivo e claro (Alex, 2026-09-30) — mais intenso que o `EMBER` do
  // ambiente, para não sumir ao lado do vinho da pilha.
  fitness: { key: "fitness", icon: Dumbbell, labelKey: "qpFitness", fallback: "Fitness", bg: "#F97316", bgHover: "#EA580C", fg: CREAM },
  games: { key: "games", icon: Gamepad2, labelKey: "qpGames", fallback: "Games", bg: "#6D28D9", bgHover: "#5B21B6", fg: CREAM },
  // Bege claro com tinta marrom — a MESMA cor da linha "Meu pet" no menu da
  // foto (Alex, 2026-09-27: pill e linha do menu na mesma cor). Um lugar só.
  pet: { key: "pet", icon: PawPrint, labelKey: "myPet", fallback: "Meu pet", bg: "#EAD7B7", bgHover: "#DDC49C", fg: "#4A3320" },
  // O vermelho da pele `.fl-car`.
  car: { key: "car", icon: Car, labelKey: "myCar", fallback: "Meu carro", bg: "#B91C1C", bgHover: "#991B1B", fg: CREAM },
  // Minha cidade: o azul do bairro (`.fl-hood`), que era a linha "Meu bairro"
  // — o cinza do condomínio sumia no creme do menu.
  city: { key: "city", icon: MapPin, labelKey: "myCity", fallback: "Minha cidade", bg: "#2982CC", bgHover: "#1F6DB0", fg: CREAM },
  // O verde-petróleo do painel parental.
  children: { key: "children", icon: Baby, labelKey: "myChildren", fallback: "Meus filhos", bg: "#0E6B72", bgHover: "#0B5359", fg: CREAM },
  // Azul-aço do Brasil de Todos (`politica-ui.ts`): cor de nenhum partido.
  politica: { key: "politica", icon: Landmark, labelKey: "qpPolitica", fallback: "Brasil de Todos", bg: "#1E3A5F", bgHover: "#16304F", fg: CREAM },
  // Rosa-vinho de ingresso: não colide com o rosa do Business nem com o vermelho do carro.
  eventos: { key: "eventos", icon: Ticket, labelKey: "qpEventos", fallback: "Eventos", bg: "#7E22CE", bgHover: "#6B21A8", fg: CREAM },
}

/** Ordem de exibição no gerenciador. */
export const QUICK_ORDER: QuickKey[] = [
  "business", "wallet", "fitness", "games", "pet", "car", "city", "children", "politica", "eventos",
]

/** Chaves gravadas antes de Minha cidade que hoje abrem outro pill. */
const LEGACY_ALIAS: Record<string, QuickKey> = { condo: "city", neighborhood: "city" }

/**
 * A pilha de quem NUNCA escolheu — a que existia antes do gerenciador. Sem ela,
 * o deploy desta mudança sumiria com os pills de todo mundo.
 */
export const DEFAULT_QUICK_PILLS: QuickKey[] = ["business", "wallet", "fitness", "games"]

/**
 * Teto por GEOMETRIA: 4 × 36px + 3 × 6px = 162px, e a foto tem 192px. Um quinto
 * escaparia por cima e por baixo. Espelho de `QUICK_PILL_MAX` no backend.
 */
export const QUICK_PILL_MAX = 4

/**
 * O OLHO (mig 270): quais pills o VISITANTE vê atrás da sua foto. Espelho de
 * `PUBLIC_PILL_KEYS` no backend — quem aplica é a porta anônima
 * `/public/users/:handle/spaces`, que nem devolve o espaço escondido. Carteira,
 * condomínio, bairro e filhos não entram: são só do dono.
 */
export const PUBLIC_PILL_KEYS: QuickKey[] = ["business", "games", "pet", "car", "fitness"]

/** Quem nunca mexeu no olho: só o negócio aparece para o público. */
export const DEFAULT_PUBLIC_PILLS: QuickKey[] = ["business"]

/** Quais chaves a conta PODE usar agora (flags do admin e posse). */
export function useQuickAvailability(): Record<QuickKey, boolean> {
  // Hooks em consts separadas: `&&` inline deixaria a segunda chamada
  // condicional (rules-of-hooks).
  const communitiesOn = useUserFeature("communities")
  const walletOn = useUserFeature("wallet")
  const academyFlag = useFeature("fitness_academias")
  const fitnessPref = useUserFeature("fitness_academias")
  const gamesFlag = useFeature("games")
  const petFlag = useFeature("pet")
  const carFlag = useFeature("carro")
  const condoFlag = useFeature("condominio")
  const hoodFlag = useFeature("bairro")
  const politicaFlag = useFeature("politica")
  const eventosFlag = useFeature("eventos")
  return {
    business: communitiesOn,
    wallet: walletOn,
    fitness: academyFlag && fitnessPref,
    games: gamesFlag,
    pet: petFlag,
    car: carFlag,
    city: condoFlag || hoodFlag,
    children: true,
    politica: politicaFlag,
    eventos: eventosFlag,
  }
}

// ── A escolha da pessoa ──────────────────────────────────────────────────────
// Cache de módulo + localStorage (só conveniência: pinta a pilha certa no
// primeiro quadro em vez de piscar a padrão). A verdade é o backend.
const LS_KEY = "fl_quick_pills"
const EVENT = "fl:quick-pills"
let memo: QuickKey[] | null | undefined
// O olho não precisa de cache local: ele só é lido pelo gerenciador, que
// busca ao abrir.
let publicMemo: QuickKey[] | undefined

function readLocal(): QuickKey[] | null | undefined {
  try {
    const raw = localStorage.getItem(LS_KEY)
    if (raw === null) return undefined
    return JSON.parse(raw) as QuickKey[] | null
  } catch {
    return undefined
  }
}

function writeLocal(v: QuickKey[] | null) {
  try {
    localStorage.setItem(LS_KEY, JSON.stringify(v))
  } catch {
    /* sem storage, segue só com o backend */
  }
}

function sanitizePublic(v: unknown): QuickKey[] {
  if (!Array.isArray(v)) return [...DEFAULT_PUBLIC_PILLS]
  return PUBLIC_PILL_KEYS.filter((k) => v.includes(k))
}

function sanitize(v: unknown): QuickKey[] | null {
  if (!Array.isArray(v)) return null
  const out: QuickKey[] = []
  for (const raw of v) {
    const k = (LEGACY_ALIAS[String(raw)] ?? raw) as QuickKey
    if (QUICK_ORDER.includes(k) && !out.includes(k)) out.push(k)
    if (out.length >= QUICK_PILL_MAX) break
  }
  return out
}

/**
 * Os pills que a pessoa escolheu — `null` enquanto ela nunca escolheu (vale a
 * pilha padrão). Vai DIRETO no Railway: nenhuma rota de proxy para uma leitura
 * de uma linha.
 */
export function useQuickPills(): {
  pills: QuickKey[] | null
  /** O olho (mig 270), já resolvido: sem escolha = só business. */
  publicPills: QuickKey[]
  save: (next: QuickKey[], nextPublic?: QuickKey[]) => Promise<boolean>
} {
  const [pills, setPills] = useState<QuickKey[] | null>(() => (memo === undefined ? null : memo))
  const [publicPills, setPublicPills] = useState<QuickKey[]>(() => publicMemo ?? DEFAULT_PUBLIC_PILLS)

  useEffect(() => {
    if (memo === undefined) {
      const local = readLocal()
      if (local !== undefined) {
        memo = local
        setPills(local)
      }
    }
    const token = getToken()
    if (token) {
      fetch(`${getPublicBackendUrl()}/users/me/quick-pills`, { headers: { Authorization: `Bearer ${token}` } })
        .then((r) => (r.ok ? r.json() : null))
        .then((j) => {
          if (!j) return
          const v = j.pills === null ? null : sanitize(j.pills)
          memo = v
          writeLocal(v)
          setPills(v)
          publicMemo = sanitizePublic(j.public_pills)
          setPublicPills(publicMemo)
        })
        .catch(() => {})
    }
    const onChange = () => {
      setPills(memo === undefined ? null : memo)
      if (publicMemo) setPublicPills(publicMemo)
    }
    window.addEventListener(EVENT, onChange)
    return () => window.removeEventListener(EVENT, onChange)
  }, [])

  const save = useCallback(async (next: QuickKey[], nextPublic?: QuickKey[]) => {
    const token = getToken()
    if (!token) return false
    try {
      const r = await fetch(`${getPublicBackendUrl()}/users/me/quick-pills`, {
        method: "PUT",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify(nextPublic ? { pills: next, public_pills: nextPublic } : { pills: next }),
      })
      if (!r.ok) return false
      const j = await r.json()
      memo = sanitize(j.pills) ?? []
      writeLocal(memo)
      if (j.public_pills !== undefined) publicMemo = sanitizePublic(j.public_pills)
      window.dispatchEvent(new Event(EVENT))
      return true
    } catch {
      return false
    }
  }, [])

  return { pills, publicPills, save }
}
