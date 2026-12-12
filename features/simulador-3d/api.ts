// Chamadas do Simulador 3D. Vão direto no Railway, como o resto da Política
// (o limitador `politics` do backend precisa do IP de quem navega).
//
// Fixture (`?fixture=pequena|industrial`) só existe fora de produção: em
// produção o parâmetro é ignorado e nada daqui é importado no bundle de dados.

import { getPublicBackendUrl } from "@/lib/backend-public"
import { getToken } from "@/lib/auth"
import type { MeCity, PreviewChanges, PreviewResult, SectorView } from "./types"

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

export type ApiError = Error & { status?: number; code?: string }

async function call<T>(path: string, init?: { method: "POST"; body: unknown; signal?: AbortSignal }): Promise<T> {
  const token = getToken()
  const r = await fetch(`${getPublicBackendUrl()}/politics/simulator${path}`, {
    method: init?.method ?? "GET",
    headers: {
      Accept: "application/json",
      ...(init ? { "Content-Type": "application/json" } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: init ? JSON.stringify(init.body) : undefined,
    signal: init?.signal,
    cache: "no-store",
  })
  const data = await r.json().catch(() => ({}))
  if (!r.ok) {
    const err = new Error((data as { error?: string })?.error || `HTTP ${r.status}`) as ApiError
    err.status = r.status
    err.code = (data as { code?: string })?.code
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

/** Painel de um setor (A3: só `saude`). 404 `setor_em_breve` = setor fechado. */
export async function getSector(sector: string, fixture: FixtureKey | null): Promise<SectorView> {
  if (process.env.NODE_ENV !== "production" && fixture) {
    if (sector !== "saude") {
      const err = new Error("setor_em_breve") as ApiError
      err.status = 404
      err.code = "setor_em_breve"
      throw err
    }
    const mod = fixture === "industrial" ? await import("./fixtures/industrial-saude.json") : await import("./fixtures/pequena-saude.json")
    return structuredClone(mod.default) as SectorView
  }
  return call<SectorView>(`/me/sector/${encodeURIComponent(sector)}`)
}

/** Projeção sem gravar nada (não sorteia imprevisto nem ruído). */
export async function postPreview(
  changes: PreviewChanges,
  months: number,
  fixture: FixtureKey | null,
  signal?: AbortSignal,
): Promise<PreviewResult> {
  if (process.env.NODE_ENV !== "production" && fixture) {
    const mod = await import("./fixtures/preview.json")
    return structuredClone(mod.default) as PreviewResult
  }
  return call<PreviewResult>("/me/preview", { method: "POST", body: { changes, months }, signal })
}
