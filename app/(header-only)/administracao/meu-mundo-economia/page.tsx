"use client"

// Admin (Runas v2 F8): ECONOMIA e CONFIG DE DESIGN do Meu Mundo.
// Economia: só números do banco (população por espécie/raridade/origem/estado, donos, invocados, mercado,
// fragmentos, moedas, runas, peças gastas, eventos). Config: os números de design (engastes, afinidades, custos,
// desgaste, saque, mercado) por versão; o servidor guarda antes/depois e quem mudou. Número que muda a leitura
// do que já existe pede confirmação; casas só sobem e afinidade só amplia. Admin interno: sem i18n.

import { useCallback, useEffect, useMemo, useState } from "react"
import { useRouter } from "next/navigation"
import { getToken } from "@/lib/auth"
import { useAuth } from "@/hooks/use-auth"
import { PageBackLink } from "@/components/tabloide/PageBackLink"
import {
  getDesignConfig,
  getEconomy,
  saveDesignConfig,
  type DesignConfig,
  type DesignEntry,
  type DesignValue,
  type EconomyOverview,
} from "@/features/meu-mundo/data"

const isAdmin = (user: ReturnType<typeof useAuth>["user"]): boolean => {
  const u = user as unknown as { is_admin?: boolean; roles?: { desc_role: string }[] }
  return !!(u?.is_admin || u?.roles?.some((r) => r.desc_role === "Administrator"))
}

const GROUPS: { id: DesignEntry["group"]; title: string }[] = [
  { id: "sockets", title: "Engastes por classe" },
  { id: "affinity", title: "Afinidades das casas" },
  { id: "costs", title: "Custos das runas (Pó Rúnico)" },
  { id: "wear", title: "Desgaste" },
  { id: "care", title: "Manutenção" },
  { id: "drop", title: "Saque de runas" },
  { id: "market", title: "Mercado de personagens" },
]
const ERR: Record<string, string> = {
  range: "fora da faixa",
  int: "precisa ser inteiro",
  type: "valor inválido",
  family: "família desconhecida",
  unknown: "número desconhecido",
  onlyUp: "só pode subir (fecharia casa com runa)",
  onlyWiden: "só pode ampliar (expulsaria runa engastada)",
  minOverMax: "mínimo acima do máximo",
}
const STATE: { id: keyof EconomyOverview["population"]["totals"]; label: string }[] = [
  { id: "alive", label: "ativos" },
  { id: "capsule", label: "congelados" },
  { id: "listed", label: "anunciados" },
  { id: "dead", label: "mortos" },
  { id: "fused", label: "misturados" },
  { id: "total", label: "total" },
]
const COIN: Record<string, string> = { faisca_eter: "Faísca de Éter", ticket_faisca: "Ticket de Faísca", po_runico: "Pó Rúnico", marco_mercado: "Marcos do Mercado" }

const fmt = (v: DesignValue) => (Array.isArray(v) ? v.join(", ") : String(v))
const nf = (n: number) => n.toLocaleString("pt-BR")
const card = "border-2 border-[#0B0B0D] bg-[#F1EDE2] px-3 py-2.5 text-[#0B0B0D] shadow-[4px_4px_0_0_#0B0B0D]"
const h2 = "font-[family-name:var(--font-anton)] text-lg uppercase leading-none"

function StateTable({ title, rows }: { title: string; rows: Record<string, EconomyOverview["population"]["totals"]> }) {
  const list = Object.entries(rows).sort((a, b) => b[1].total - a[1].total)
  return (
    <div className={card}>
      <div className={h2}>{title}</div>
      <div className="mt-2 overflow-x-auto">
        <table className="w-full min-w-[480px] text-left text-[12px]">
          <thead>
            <tr className="border-b-2 border-[#0B0B0D]/20 text-[10px] font-black uppercase tracking-[0.08em] text-[#6B6457]">
              <th className="py-1 pr-2" />
              {STATE.map((s) => (
                <th key={s.id} className="py-1 pr-2 text-right">{s.label}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {list.length === 0 && (
              <tr><td className="py-1 text-[#6B6457]" colSpan={STATE.length + 1}>nenhum</td></tr>
            )}
            {list.map(([k, r]) => (
              <tr key={k} className="border-b border-[#0B0B0D]/10">
                <td className="py-1 pr-2 font-bold">{k}</td>
                {STATE.map((s) => (
                  <td key={s.id} className="py-1 pr-2 text-right tabular-nums">{nf(r[s.id])}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="border-2 border-[#0B0B0D] bg-white px-2.5 py-2 text-[#0B0B0D]">
      <div className="text-[10px] font-black uppercase tracking-[0.08em] text-[#6B6457]">{label}</div>
      <div className="font-[family-name:var(--font-anton)] text-2xl leading-none tabular-nums">{value}</div>
    </div>
  )
}

function EconomyView({ eco }: { eco: EconomyOverview }) {
  const t = eco.population.totals
  return (
    <section className="space-y-4">
      <p className="text-[11px] font-black uppercase tracking-[0.12em] text-[#a89f8d]">Lido do banco às {new Date(eco.at).toLocaleString("pt-BR")} · personagens de teste do admin ficam fora dos totais ({nf(eco.population.test.total)} de teste, {nf(eco.population.test.listed)} anunciados)</p>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Stat label="ativos" value={nf(t.alive)} />
        <Stat label="congelados" value={nf(t.capsule)} />
        <Stat label="anunciados" value={nf(t.listed)} />
        <Stat label="donos" value={nf(eco.owners.holders)} />
        <Stat label="invocados" value={nf(eco.summoned.total)} />
        <Stat label="vendas 7 d / 30 d" value={`${nf(eco.market.sold7d)} / ${nf(eco.market.sold30d)}`} />
        <Stat label="Marcos queimados (taxa)" value={nf(eco.market.feesBurned)} />
        <Stat label="peças abaixo do piso" value={`${nf(eco.wear.belowFloor)} / ${nf(eco.wear.pieces)}`} />
      </div>
      <StateTable title="Por raridade" rows={eco.population.byRarity} />
      <StateTable title="Por origem" rows={eco.population.byOrigin} />
      <StateTable title="Por espécie" rows={eco.population.bySpecies} />
      <div className="grid gap-4 sm:grid-cols-2">
        <div className={card}>
          <div className={h2}>Moedas em circulação</div>
          <ul className="mt-2 space-y-1 text-[13px]">
            {Object.entries(eco.currencies).map(([id, c]) => (
              <li key={id} className="flex justify-between gap-2"><span className="font-bold">{COIN[id] || id}</span><span className="tabular-nums">{nf(c.qty)} · {nf(c.holders)} pessoas</span></li>
            ))}
          </ul>
        </div>
        <div className={card}>
          <div className={h2}>Runas</div>
          <ul className="mt-2 space-y-1 text-[13px]">
            <li className="flex justify-between"><span className="font-bold">ativas</span><span className="tabular-nums">{nf(eco.runes.active)} ({nf(eco.runes.socketed)} engastadas)</span></li>
            <li className="flex justify-between"><span className="font-bold">gastas (dissolvidas/fundidas)</span><span className="tabular-nums">{nf(eco.runes.spent)}</span></li>
            <li className="flex justify-between"><span className="font-bold">por grau I–V</span><span className="tabular-nums">{eco.runes.byGrade.map(nf).join(" · ")}</span></li>
          </ul>
        </div>
        <div className={card}>
          <div className={h2}>Mercado</div>
          <ul className="mt-2 space-y-1 text-[13px]">
            <li className="flex justify-between"><span className="font-bold">abertos · vendidos · cancelados</span><span className="tabular-nums">{nf(eco.market.open)} · {nf(eco.market.sold)} · {nf(eco.market.canceled)}</span></li>
            <li className="flex justify-between"><span className="font-bold">volume vendido (Marcos)</span><span className="tabular-nums">{nf(eco.market.volume)}</span></li>
            <li className="flex justify-between"><span className="font-bold">trocas de dono por motivo</span><span className="tabular-nums">{Object.entries(eco.owners.moves).map(([k, v]) => `${k} ${nf(v)}`).join(" · ") || "—"}</span></li>
          </ul>
        </div>
        <div className={card}>
          <div className={h2}>Fragmentos em circulação</div>
          <ul className="mt-2 max-h-56 space-y-1 overflow-y-auto text-[13px]">
            {eco.fragments.length === 0 && <li className="text-[#6B6457]">nenhum</li>}
            {eco.fragments.map((f) => (
              <li key={f.species} className="flex justify-between gap-2"><span className="font-bold">{f.species}</span><span className="tabular-nums">{nf(f.qty)} · {nf(f.holders)} pessoas</span></li>
            ))}
          </ul>
        </div>
      </div>
      <div className={card}>
        <div className={h2}>Eventos (30 dias) e auditoria recente</div>
        <p className="mt-2 text-[12px] tabular-nums">{Object.entries(eco.events30d).map(([k, v]) => `${k} ${nf(v)}`).join(" · ") || "nenhum"}</p>
        <ul className="mt-2 space-y-0.5 text-[12px]">
          {eco.recentEvents.map((e, i) => (
            <li key={i} className="flex flex-wrap justify-between gap-2 border-b border-[#0B0B0D]/10 py-0.5">
              <span className="font-bold">{e.kind}</span>
              <span>{e.species ?? "?"}{e.serial != null ? ` nº ${e.serial}` : ""} · {new Date(e.at).toLocaleString("pt-BR")}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}

function EntryInput({ e, families, draft, onChange, error }: { e: DesignEntry; families: string[]; draft: DesignValue | undefined; onChange: (v: DesignValue | undefined) => void; error?: string }) {
  const value = draft ?? e.value
  const dirty = draft !== undefined
  return (
    <div className={`flex flex-wrap items-center justify-between gap-2 border-b border-[#0B0B0D]/10 py-1.5 ${dirty ? "bg-[#F2B705]/25" : ""}`}>
      <div className="min-w-0 flex-1">
        <div className="text-[13px] font-bold leading-tight">
          {e.label}
          {e.effect === "current" && <span className="ml-1.5 border border-[#0B0B0D] bg-[#0B0B0D] px-1 text-[9px] font-black uppercase tracking-[0.08em] text-[#F2B705]">muda o que existe</span>}
        </div>
        <div className="text-[10px] font-bold uppercase tracking-[0.06em] text-[#6B6457]">
          padrão {fmt(e.default)}
          {e.type !== "families" ? ` · faixa ${e.min}–${e.max}` : ""}
          {e.mono === "up" ? " · só sobe" : e.mono === "superset" ? " · só amplia" : ""}
          {e.changed ? ` · hoje ${fmt(e.value)}` : ""}
        </div>
        {error && <div className="text-[11px] font-bold text-red-700">{error}</div>}
      </div>
      {e.type === "families" ? (
        <div className="flex flex-wrap gap-1">
          {families.map((f) => {
            const list = value as string[]
            const on = list.includes(f)
            return (
              <button
                key={f}
                type="button"
                onClick={() => {
                  const next = on ? list.filter((x) => x !== f) : families.filter((x) => x === f || list.includes(x))
                  onChange(fmt(next) === fmt(e.value) ? undefined : next)
                }}
                className={`border-2 border-[#0B0B0D] px-2 py-1 text-[11px] font-black uppercase ${on ? "bg-[#0B0B0D] text-[#F2B705]" : "bg-white text-[#0B0B0D]"}`}
              >
                {f}
              </button>
            )
          })}
        </div>
      ) : (
        <input
          inputMode="decimal"
          value={String(value)}
          onChange={(ev) => {
            const raw = ev.target.value.replace(",", ".")
            onChange(raw === String(e.value) ? undefined : (raw as unknown as number))
          }}
          className="w-28 border-2 border-[#0B0B0D] bg-white px-2 py-1 text-right text-base tabular-nums text-[#0B0B0D]"
        />
      )}
    </div>
  )
}

function ConfigView({ cfg, onSaved }: { cfg: DesignConfig; onSaved: (c: DesignConfig) => void }) {
  const [drafts, setDrafts] = useState<Record<string, DesignValue>>({})
  const [note, setNote] = useState("")
  const [ack, setAck] = useState(false)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)
  const [errs, setErrs] = useState<Record<string, string>>({})
  const byKey = useMemo(() => new Map(cfg.entries.map((e) => [e.key, e])), [cfg])
  const dirtyKeys = Object.keys(drafts)
  const needsAck = dirtyKeys.some((k) => byKey.get(k)?.effect === "current")

  const setDraft = (key: string, v: DesignValue | undefined) => {
    setDrafts((d) => {
      const n = { ...d }
      if (v === undefined) delete n[key]
      else n[key] = v
      return n
    })
    setErrs((e) => {
      const n = { ...e }
      delete n[key]
      return n
    })
  }

  const save = async (reset?: string) => {
    const token = getToken()
    if (!token || busy) return
    const changes: Record<string, DesignValue | null> = reset ? { [reset]: null } : { ...drafts }
    if (!Object.keys(changes).length) return
    setBusy(true)
    setMsg(null)
    const r = await saveDesignConfig(token, { baseVersion: cfg.version, changes, note: note.trim() || undefined, ack: reset ? true : ack })
    setBusy(false)
    if (!r.ok) {
      setMsg(r.error)
      if (r.errors) setErrs(Object.fromEntries(r.errors.map((e) => [e.key, ERR[e.code] || e.code])))
      return
    }
    setDrafts({})
    setNote("")
    setAck(false)
    setErrs({})
    setMsg(`Versão ${r.data.version} gravada.`)
    onSaved(r.data)
  }

  return (
    <section className="space-y-4">
      <p className="text-[11px] font-black uppercase tracking-[0.12em] text-[#a89f8d]">Versão {cfg.version} · {cfg.entries.filter((e) => e.changed).length} números fora do padrão · vale em todos os servidores em até 1 minuto</p>
      {GROUPS.map((g) => (
        <div key={g.id} className={card}>
          <div className={h2}>{g.title}</div>
          <div className="mt-1">
            {cfg.entries.filter((e) => e.group === g.id).map((e) => (
              <div key={e.key}>
                <EntryInput e={e} families={cfg.families} draft={drafts[e.key]} onChange={(v) => setDraft(e.key, v)} error={errs[e.key]} />
                {e.changed && e.mono == null && drafts[e.key] === undefined && (
                  <button type="button" disabled={busy} onClick={() => void save(e.key)} className="mb-1 text-[10px] font-black uppercase tracking-[0.08em] text-[#6B6457] underline disabled:opacity-60">voltar ao padrão</button>
                )}
              </div>
            ))}
          </div>
        </div>
      ))}

      <div className="sticky bottom-0 z-10 border-2 border-[#0B0B0D] bg-[#0B0B0D] px-3 py-3 text-[#F1EDE2] shadow-[4px_4px_0_0_#F2B705]">
        <div className="flex flex-wrap items-end gap-2">
          <label className="flex min-w-[200px] flex-1 flex-col gap-1 text-[10px] font-black uppercase tracking-[0.08em] text-[#a89f8d]">
            Nota da versão (por que mudou)
            <input value={note} maxLength={500} onChange={(ev) => setNote(ev.target.value)} className="border-2 border-[#F1EDE2]/40 bg-[#1a1a1d] px-2 py-1.5 text-base text-[#F1EDE2]" />
          </label>
          <button type="button" disabled={busy || !dirtyKeys.length || (needsAck && !ack)} onClick={() => void save()} className="fl-btn-gold px-4 py-2 text-[11px] font-black uppercase tracking-[0.08em] disabled:opacity-60">
            {busy ? "Gravando…" : `Salvar ${dirtyKeys.length || ""} ${dirtyKeys.length === 1 ? "mudança" : "mudanças"}`}
          </button>
          {dirtyKeys.length > 0 && (
            <button type="button" disabled={busy} onClick={() => { setDrafts({}); setErrs({}) }} className="border-2 border-[#F1EDE2]/40 px-3 py-2 text-[11px] font-black uppercase tracking-[0.08em]">Desfazer</button>
          )}
        </div>
        {needsAck && (
          <label className="mt-2 flex items-start gap-2 text-[12px] font-bold text-[#F2B705]">
            <input type="checkbox" checked={ack} onChange={(ev) => setAck(ev.target.checked)} className="mt-0.5 h-4 w-4" />
            Entendo que esta mudança muda a leitura de peças que já existem (casas abertas, afinidade ou rendimento de peça gasta).
          </label>
        )}
        {msg && <p className="mt-2 text-[12px] font-bold">{msg}</p>}
      </div>

      <div className={card}>
        <div className={h2}>Histórico</div>
        {cfg.history.length === 0 && <p className="mt-2 text-[13px] text-[#6B6457]">Nenhuma versão gravada: tudo no padrão do código.</p>}
        <ul className="mt-2 space-y-2">
          {cfg.history.map((h) => (
            <li key={h.version} className="border-b border-[#0B0B0D]/10 pb-2 text-[12px]">
              <div className="font-black uppercase tracking-[0.06em]">
                v{h.version} · {h.by ?? "?"} · {new Date(h.at).toLocaleString("pt-BR")}
                {h.acked && <span className="ml-1.5 border border-[#0B0B0D] bg-[#0B0B0D] px-1 text-[9px] text-[#F2B705]">confirmada</span>}
              </div>
              {h.note && <div className="italic">{h.note}</div>}
              <ul className="mt-0.5">
                {h.changes.map((c) => (
                  <li key={c.key} className="tabular-nums">{byKey.get(c.key)?.label ?? c.key}: {fmt(c.before)} → <b>{fmt(c.after)}</b></li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}

export default function AdminMeuMundoEconomiaPage() {
  const router = useRouter()
  const { user, status } = useAuth()
  const [tab, setTab] = useState<"eco" | "cfg">("eco")
  const [eco, setEco] = useState<EconomyOverview | null>(null)
  const [cfg, setCfg] = useState<DesignConfig | null>(null)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    const token = getToken()
    if (!token) return
    const [e, c] = await Promise.all([getEconomy(token), getDesignConfig(token)])
    if (!e.ok) return setError(e.error)
    if (!c.ok) return setError(c.error)
    setEco(e.data)
    setCfg(c.data)
  }, [])

  useEffect(() => {
    if (status === "loading") return
    if (status !== "authenticated" || !isAdmin(user)) {
      router.replace("/")
      return
    }
    void load()
  }, [status, user, router, load])

  return (
    <div className="fl-root fl-paper-texture min-h-[100dvh] px-4 py-8 sm:px-8">
      <div className="mx-auto max-w-4xl">
        <PageBackLink href="/admin" className="mb-5" />
        <header className="mb-5 border-b-2 border-[#F1EDE2]/12 pb-4">
          <h1 className="fl-display text-4xl leading-none text-[#F2B705]">Falling Tails · economia</h1>
          <p className="mt-1 text-[11px] font-black uppercase tracking-[0.16em] text-[#a89f8d]">População real, moedas e mercado · números de design por versão</p>
        </header>
        <div className="mb-4 flex gap-2">
          {([["eco", "Economia"], ["cfg", "Config de design"]] as const).map(([id, label]) => (
            <button key={id} type="button" onClick={() => setTab(id)} className={`border-2 border-[#0B0B0D] px-4 py-2 text-[11px] font-black uppercase tracking-[0.08em] shadow-[3px_3px_0_0_#0B0B0D] ${tab === id ? "bg-[#F2B705] text-[#0B0B0D]" : "bg-[#F1EDE2] text-[#0B0B0D]"}`}>
              {label}
            </button>
          ))}
          <button type="button" onClick={() => void load()} className="ml-auto border-2 border-[#F1EDE2]/40 px-3 py-2 text-[11px] font-black uppercase tracking-[0.08em] text-[#F1EDE2]">Recarregar</button>
        </div>
        {error && <div className="mb-4 border-2 border-red-500/40 bg-red-950/30 px-3 py-2 text-sm text-red-200">{error}</div>}
        {tab === "eco" && eco && <EconomyView eco={eco} />}
        {tab === "cfg" && cfg && <ConfigView cfg={cfg} onSaved={(c) => setCfg(c)} />}
      </div>
    </div>
  )
}
