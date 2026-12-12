// Chamadas do Simulador 3D. Vão direto no Railway, como o resto da Política
// (o limitador `politics` do backend precisa do IP de quem navega).
//
// Fixture (`?fixture=pequena|industrial`) só existe fora de produção: em
// produção o parâmetro é ignorado e nada daqui é importado no bundle de dados.

import { getPublicBackendUrl } from "@/lib/backend-public"
import { getToken } from "@/lib/auth"
import type { MeCity } from "./types"

export const FIXTURES = ["pequena", "industrial"] as const
export type FixtureKey = (typeof FIXTURES)[number]

export const fixturesAllowed = process.env.NODE_ENV !== "production"

/** Lê `?fixture=` do endereço; null em produção ou quando não há. */
export function fixtureFromUrl(): FixtureKey | null {
  if (!fixturesAllowed || typeof window === "undefined") return null
  const f = new URLSearchParams(window.location.search).get("fixture")
  return (FIXTURES as readonly string[]).includes(f ?? "") ? (f as FixtureKey) : null
}

async function loadFixture(key: FixtureKey): Promise<MeCity> {
  const mod = key === "industrial" ? await import("./fixtures/industrial.json") : await import("./fixtures/pequena.json")
  return structuredClone(mod.default) as MeCity
}

async function call<T>(path: string): Promise<T> {
  const token = getToken()
  const r = await fetch(`${getPublicBackendUrl()}/politics/simulator${path}`, {
    headers: { Accept: "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    cache: "no-store",
  })
  const data = await r.json().catch(() => ({}))
  if (!r.ok) {
    const err = new Error((data as { error?: string })?.error || `HTTP ${r.status}`) as Error & { status?: number }
    err.status = r.status
    throw err
  }
  return data as T
}

/**
 * Estado da cidade para o 3D. Sem rota ainda no back (fatia A3) ou sem sessão,
 * devolve a cidade vazia: o cenário aparece igual, só sem números.
 */
export async function getMeCity(fixture: FixtureKey | null): Promise<MeCity> {
  // em produção nunca carrega fixture, mesmo que alguém chame com uma
  if (process.env.NODE_ENV !== "production" && fixture) return loadFixture(fixture)
  try {
    return await call<MeCity>("/me/city")
  } catch {
    return { session: null, hud: null, buildings: [] }
  }
}
