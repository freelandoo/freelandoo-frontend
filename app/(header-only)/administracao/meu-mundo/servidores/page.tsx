"use client"

// Admin (servidores do jogo S12): os SERVIDORES DO JOGO do Meu Mundo. Lista com
// jogadores, ocupação, CPU, eco (atraso do laço de eventos) e idade do batimento;
// alerta quando um servidor passa de 90 % ou fica sem batimento. Ações com as
// mesmas regras do vigia (o back confere): ligar, drenar (nunca o último ligado),
// desligar (só drenado e vazio — nunca com gente dentro) e mudar as vagas.
// Pele tabloide utilitária (admin interno: sem i18n). Atualiza a cada 5 s.

import { useCallback, useEffect, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { getToken } from "@/lib/auth"
import { useAuth } from "@/hooks/use-auth"
import { PageBackLink } from "@/components/tabloide/PageBackLink"

type Alerta = "lotado" | "sem_batimento"
type Server = {
  id: string
  nome: string
  url: string | null
  status: "on" | "draining" | "off"
  online: boolean
  jogadores: number
  presos: number
  vaga_publica: number
  vaga_convite: number
  ocupacao: number | null
  cpu_pct: number | null
  eco_ms: number | null
  batimento_s: number | null
  controlavel: boolean
  alertas: Alerta[]
}
type Painel = {
  servers: Server[]
  alertas: { id: string; tipo: Alerta }[]
  vigia: { modo: string; adaptador: string; max: number; sobe_pct: number; desce_pct: number }
  limites: { alerta_pct: number; batimento_max_s: number }
}

const isAdmin = (user: ReturnType<typeof useAuth>["user"]): boolean => {
  const u = user as unknown as { is_admin?: boolean; roles?: { desc_role: string }[] }
  return !!(u?.is_admin || u?.roles?.some((r) => r.desc_role === "Administrator"))
}

const STATUS: Record<Server["status"], string> = { on: "ligado", draining: "drenando", off: "desligado" }
const ALERTA: Record<Alerta, string> = { lotado: "acima de 90 %", sem_batimento: "sem batimento" }

async function api<T>(method: string, path: string, body?: unknown): Promise<{ ok: true; data: T } | { ok: false; error: string }> {
  const token = getToken()
  if (!token) return { ok: false, error: "Sem sessão." }
  try {
    const r = await fetch(`/api/admin/meu-mundo/servers${path}`, {
      method,
      headers: { Authorization: `Bearer ${token}`, ...(body ? { "Content-Type": "application/json" } : {}) },
      body: body ? JSON.stringify(body) : undefined,
      cache: "no-store",
    })
    const j = await r.json().catch(() => null)
    if (!r.ok) return { ok: false, error: (j && (j.error || j.message)) || `Erro ${r.status}` }
    return { ok: true, data: j as T }
  } catch {
    return { ok: false, error: "Falha de rede." }
  }
}

function ServerRow({ s, onDone }: { s: Server; onDone: (msg: string | null, err: string | null) => void }) {
  const [pub, setPub] = useState(String(s.vaga_publica))
  const [conv, setConv] = useState(String(s.vaga_convite))
  const [busy, setBusy] = useState<string | null>(null)
  const dirty = useRef(false)

  useEffect(() => {
    if (dirty.current) return
    setPub(String(s.vaga_publica))
    setConv(String(s.vaga_convite))
  }, [s.vaga_publica, s.vaga_convite])

  const act = async (acao: "ligar" | "drenar" | "desligar") => {
    if (busy) return
    if (acao === "desligar" && !window.confirm(`Desligar ${s.nome}? Só desliga se estiver vazio.`)) return
    setBusy(acao)
    const r = await api<{ acao: string }>("POST", `/${encodeURIComponent(s.id)}/${acao}`)
    setBusy(null)
    onDone(r.ok ? `${s.nome}: ${r.data.acao}.` : null, r.ok ? null : `${s.nome}: ${r.error}`)
  }

  const saveVagas = async () => {
    if (busy) return
    setBusy("vagas")
    const r = await api<{ vaga_publica: number; vaga_convite: number; aviso: string | null }>("PATCH", `/${encodeURIComponent(s.id)}/vagas`, {
      vaga_publica: pub.trim() === "" ? undefined : Number(pub),
      vaga_convite: conv.trim() === "" ? undefined : Number(conv),
    })
    setBusy(null)
    if (r.ok) dirty.current = false
    onDone(
      r.ok ? `${s.nome}: vagas ${r.data.vaga_publica} + ${r.data.vaga_convite}${r.data.aviso ? " (há mais gente dentro que a vaga nova; ninguém sai, só não entra)" : ""}.` : null,
      r.ok ? null : `${s.nome}: ${r.error}`,
    )
  }

  const alert = s.alertas.length > 0
  const bar = Math.max(0, Math.min(100, s.ocupacao ?? 0))
  const barColor = (s.ocupacao ?? 0) >= 90 ? "bg-red-600" : (s.ocupacao ?? 0) >= 80 ? "bg-[#F2B705]" : "bg-emerald-600"
  const btn = "border-2 border-[#0B0B0D] px-3 py-1.5 text-[11px] font-black uppercase tracking-[0.08em] disabled:opacity-50"

  return (
    <div
      className={`border-2 bg-[#F1EDE2] px-3 py-3 text-[#0B0B0D] shadow-[4px_4px_0_0_#0B0B0D] ${alert ? "border-red-600 outline outline-2 outline-red-600" : "border-[#0B0B0D]"}`}
      data-server={s.id}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div className="font-[family-name:var(--font-anton)] text-xl uppercase leading-none">
          {s.nome} <span className="text-[12px] text-[#6B6457]">({s.id})</span>
        </div>
        <div className="text-[11px] font-black uppercase tracking-[0.08em]">
          <span className={s.online ? (s.status === "draining" ? "text-[#a36d00]" : "text-emerald-700") : "text-[#6B6457]"}>
            {s.online ? STATUS[s.status] : s.status === "off" ? "desligado" : `${STATUS[s.status]} · fora do ar`}
          </span>
        </div>
      </div>

      {alert && (
        <div className="mt-2 border-2 border-red-600 bg-red-600 px-2 py-1 text-[11px] font-black uppercase tracking-[0.08em] text-white">
          ⚠ {s.alertas.map((a) => ALERTA[a]).join(" · ")}
        </div>
      )}

      <div className="mt-2 h-3 border-2 border-[#0B0B0D] bg-white">
        <div className={`h-full ${barColor}`} style={{ width: `${bar}%` }} />
      </div>
      <div className="mt-1.5 grid grid-cols-2 gap-x-4 gap-y-0.5 text-[12px] font-bold sm:grid-cols-4">
        <span>
          Jogadores: {s.jogadores} / {s.vaga_publica}
          {s.ocupacao != null ? ` (${s.ocupacao.toLocaleString("pt-BR")} %)` : ""}
        </span>
        <span>CPU: {s.cpu_pct != null ? `${s.cpu_pct.toLocaleString("pt-BR")} %` : "—"}</span>
        <span>Eco: {s.eco_ms != null ? `${s.eco_ms} ms` : "—"}</span>
        <span>Batimento: {s.batimento_s != null ? `há ${s.batimento_s} s` : "nunca"}</span>
      </div>
      {s.presos !== s.jogadores && s.online && (
        <div className="mt-0.5 text-[11px] text-[#6B6457]">Contas registradas aqui: {s.presos} (robôs ocupam vaga, mas não entram nesta conta).</div>
      )}

      <div className="mt-3 flex flex-wrap items-end gap-2">
        {(!s.online || s.status === "draining") && (
          <button type="button" disabled={!!busy || (!s.online && !s.controlavel)} onClick={() => void act("ligar")} className={`${btn} bg-emerald-600 text-white`}>
            {busy === "ligar" ? "…" : s.online ? "Reativar" : "Ligar"}
          </button>
        )}
        {s.online && s.status === "on" && (
          <button type="button" disabled={!!busy} onClick={() => void act("drenar")} className={`${btn} bg-[#F2B705]`}>
            {busy === "drenar" ? "…" : "Drenar"}
          </button>
        )}
        {s.online && s.status === "draining" && (
          <button type="button" disabled={!!busy || !s.controlavel || s.jogadores > 0} onClick={() => void act("desligar")} className={`${btn} bg-red-600 text-white`}>
            {busy === "desligar" ? "…" : "Desligar"}
          </button>
        )}
        <label className="ml-auto flex flex-col gap-0.5 text-[10px] font-black uppercase tracking-[0.08em] text-[#6B6457]">
          Vaga pública
          <input
            inputMode="numeric"
            value={pub}
            onChange={(e) => {
              dirty.current = true
              setPub(e.target.value)
            }}
            className="w-24 border-2 border-[#0B0B0D] bg-white px-2 py-1 text-sm text-[#0B0B0D]"
          />
        </label>
        <label className="flex flex-col gap-0.5 text-[10px] font-black uppercase tracking-[0.08em] text-[#6B6457]">
          Vaga de convite
          <input
            inputMode="numeric"
            value={conv}
            onChange={(e) => {
              dirty.current = true
              setConv(e.target.value)
            }}
            className="w-24 border-2 border-[#0B0B0D] bg-white px-2 py-1 text-sm text-[#0B0B0D]"
          />
        </label>
        <button type="button" disabled={!!busy} onClick={() => void saveVagas()} className={`${btn} bg-[#0B0B0D] text-[#F1EDE2]`}>
          {busy === "vagas" ? "…" : "Gravar vagas"}
        </button>
      </div>
      {!s.controlavel && (
        <div className="mt-1.5 text-[11px] text-[#6B6457]">Ligar/desligar pelo painel: falta este servidor em MM_VIGIA_RAILWAY_SERVICES.</div>
      )}
    </div>
  )
}

export default function AdminMeuMundoServidoresPage() {
  const router = useRouter()
  const { user, status } = useAuth()
  const [data, setData] = useState<Painel | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [msg, setMsg] = useState<string | null>(null)

  const load = useCallback(async () => {
    const r = await api<Painel>("GET", "")
    if (!r.ok) return setError(r.error)
    setError(null)
    setData(r.data)
  }, [])

  useEffect(() => {
    if (status === "loading") return
    if (status !== "authenticated" || !isAdmin(user)) {
      router.replace("/")
      return
    }
    void load()
    const t = window.setInterval(() => {
      if (document.visibilityState === "visible") void load()
    }, 5000)
    return () => window.clearInterval(t)
  }, [status, user, router, load])

  const onDone = (ok: string | null, err: string | null) => {
    setMsg(ok)
    setError(err)
    void load()
  }

  const totals = data
    ? data.servers.filter((s) => s.online).reduce((a, s) => ({ n: a.n + s.jogadores, v: a.v + s.vaga_publica }), { n: 0, v: 0 })
    : null

  return (
    <div className="fl-root fl-paper-texture min-h-[100dvh] px-4 py-8 sm:px-8">
      <div className="mx-auto max-w-4xl">
        <PageBackLink href="/admin" className="mb-5" />
        <header className="mb-6 border-b-2 border-[#F1EDE2]/12 pb-4">
          <h1 className="fl-display text-4xl leading-none text-[#F2B705]">Falling Tails · servidores</h1>
          <p className="mt-1 text-[11px] font-black uppercase tracking-[0.16em] text-[#a89f8d]">
            Jogadores, CPU e eco de cada servidor do jogo · atualiza a cada 5 s
          </p>
        </header>

        {data && data.alertas.length > 0 && (
          <div className="mb-4 border-2 border-red-600 bg-red-600 px-3 py-2 text-sm font-black uppercase tracking-[0.06em] text-white" role="alert">
            ⚠ {data.alertas.map((a) => `${a.id}: ${ALERTA[a.tipo]}`).join(" · ")}
          </div>
        )}
        {error && <div className="mb-4 border-2 border-red-500/40 bg-red-950/30 px-3 py-2 text-sm text-red-200">{error}</div>}
        {msg && <div className="mb-4 border-2 border-emerald-500/40 bg-emerald-950/30 px-3 py-2 text-sm text-emerald-200">{msg}</div>}

        {data && (
          <section className="mb-5 border-2 border-[#F1EDE2]/20 px-3 py-2 text-[12px] text-[#d8d0bf]">
            Vigia: <b>{data.vigia.modo}</b> ({data.vigia.adaptador}, teto {data.vigia.max}) · liga acima de {data.vigia.sobe_pct} %, drena abaixo de {data.vigia.desce_pct} %
            {totals ? ` · no ar: ${totals.n} / ${totals.v} jogadores` : ""}
          </section>
        )}

        {data && data.servers.length === 0 && (
          <p className="text-sm text-[#d8d0bf]">
            Nenhum servidor do jogo registrado. Hoje o jogo roda no processo único do back (entrada direta, como sempre).
          </p>
        )}

        <section className="space-y-4">
          {data?.servers.map((s) => <ServerRow key={s.id} s={s} onDone={onDone} />)}
        </section>
      </div>
    </div>
  )
}
