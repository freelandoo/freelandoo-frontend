"use client"

// A BUSCA DE MUNICÍPIO — peça única da escolha da residência (Status da
// Cidade) e da busca livre (Municípios). UF opcional + nome (sem acento no
// backend). Debounce de 300 ms; cada busca cancela a anterior pela ordem.

import { useEffect, useRef, useState } from "react"
import { Loader2, Search } from "lucide-react"
import { useTranslations } from "@/components/i18n/I18nProvider"
import { politicsApi, type Muni } from "./politica-api"
import { StatusDot, UFS } from "./politica-ui"

export function MuniPicker({
  onPick,
  actionLabel,
  showStatus = true,
}: {
  onPick: (m: Muni) => void
  actionLabel: string
  showStatus?: boolean
}) {
  const tr = useTranslations("Politica")
  const [q, setQ] = useState("")
  const [uf, setUf] = useState<string>("")
  const [items, setItems] = useState<Muni[]>([])
  const [hasMore, setHasMore] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")
  const seq = useRef(0)

  useEffect(() => {
    const query = q.trim()
    if (!query && !uf) {
      setItems([])
      setHasMore(false)
      return
    }
    const my = ++seq.current
    const timer = setTimeout(() => {
      setLoading(true)
      setError("")
      politicsApi
        .search(query, uf || null)
        .then((d) => {
          if (my !== seq.current) return
          setItems(d.items || [])
          setHasMore(!!d.has_more)
        })
        .catch((e) => my === seq.current && setError(e instanceof Error ? e.message : String(e)))
        .finally(() => my === seq.current && setLoading(false))
    }, 300)
    return () => clearTimeout(timer)
  }, [q, uf])

  const loadMore = () => {
    const my = ++seq.current
    setLoading(true)
    politicsApi
      .search(q.trim(), uf || null, items.length)
      .then((d) => {
        if (my !== seq.current) return
        setItems((prev) => [...prev, ...(d.items || [])])
        setHasMore(!!d.has_more)
      })
      .catch(() => {})
      .finally(() => my === seq.current && setLoading(false))
  }

  return (
    <div className="border-2 border-[#0B0B0D] bg-[#111A26] p-3 shadow-[4px_4px_0_0_#0B0B0D] md:p-4">
      <div className="flex flex-col gap-2 sm:flex-row">
        <select
          value={uf}
          onChange={(e) => setUf(e.target.value)}
          aria-label={tr("ufLabel", "Estado")}
          className="h-11 border-2 border-[#0B0B0D] bg-[#0A1018] px-3 text-sm font-bold text-[#F5F1E8] outline-none focus:border-[#F2B705]/60 sm:w-28"
        >
          <option value="">{tr("ufAll", "UF")}</option>
          {UFS.map((u) => (
            <option key={u} value={u}>
              {u}
            </option>
          ))}
        </select>
        <label className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9AA6B5]" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={tr("searchPlaceholder", "Nome do município")}
            aria-label={tr("searchPlaceholder", "Nome do município")}
            className="h-11 w-full border-2 border-[#0B0B0D] bg-[#0A1018] pl-9 pr-3 text-sm text-[#F5F1E8] placeholder:text-[#F5F1E8]/35 outline-none focus:border-[#F2B705]/60"
          />
        </label>
      </div>

      {error && <p className="mt-3 text-sm text-[#FCA5A5]">{error}</p>}

      {items.length > 0 && (
        <ul className="mt-3 divide-y-2 divide-[#0B0B0D] border-2 border-[#0B0B0D]">
          {items.map((m) => (
            <li key={m.cod_municipio}>
              <button
                type="button"
                onClick={() => onPick(m)}
                className="flex w-full items-center justify-between gap-3 bg-[#0D1520] px-3 py-2.5 text-left transition hover:bg-[#16304F]"
              >
                <span className="min-w-0">
                  <span className="block truncate text-sm font-extrabold">
                    {m.nome} <span className="text-[#9AA6B5]">· {m.uf}</span>
                  </span>
                  {m.nome_rgint && <span className="block truncate text-[11px] text-[#9AA6B5]">{m.nome_rgint}</span>}
                </span>
                <span className="flex shrink-0 items-center gap-2">
                  {showStatus && m.overall_color && <StatusDot color={m.overall_color} size="sm" />}
                  <span className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-[#F2B705]">{actionLabel}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}

      {!loading && !error && items.length === 0 && (q.trim() || uf) && (
        <p className="mt-3 text-sm text-[#9AA6B5]">{tr("searchEmpty", "Nenhum município com esse nome.")}</p>
      )}

      {(loading || hasMore) && (
        <div className="mt-3 flex justify-center">
          {loading ? (
            <Loader2 className="h-5 w-5 animate-spin text-[#9AA6B5]" />
          ) : (
            <button
              type="button"
              onClick={loadMore}
              className="border-2 border-[#F5F1E8]/25 px-4 py-2 text-[11px] font-extrabold uppercase tracking-[0.12em] transition hover:border-[#F5F1E8]"
            >
              {tr("loadMore", "Carregar mais")}
            </button>
          )}
        </div>
      )}
    </div>
  )
}
