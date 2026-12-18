"use client"

// Sincronização das academias (separação PF5b): a sincronização automática com o software de
// cada academia vem DESLIGADA (só liga com ACADEMY_SYNC_AUTO=on no back). Esta lista mostra o
// estado de cada academia e o botão "Sincronizar agora", que chama o syncNow daquela academia.
// Back: GET /admin/academy-payouts/sync e POST /admin/academy-payouts/sync/:id_academy.

import { useCallback, useEffect, useState } from "react"
import { Loader2, RefreshCw } from "lucide-react"
import { useLocale, useTranslations } from "@/components/i18n/I18nProvider"

interface SyncAcademy {
  id_academy: string
  nome: string
  cidade: string | null
  uf: string | null
  is_active: boolean
  sync_status: string | null
  sync_error: string | null
  last_sync_at: string | null
  has_api: boolean
}

export function AcademySyncList() {
  const t = useTranslations("AdminAcademySync")
  const locale = useLocale()
  const [items, setItems] = useState<SyncAcademy[] | null>(null)
  const [autoSync, setAutoSync] = useState<boolean | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState<string | null>(null)

  const load = useCallback(async () => {
    const token = typeof window !== "undefined" ? localStorage.getItem("token") : null
    if (!token) return
    setError(null)
    try {
      const r = await fetch("/api/admin/academy-payouts/sync", {
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store",
      })
      const d = await r.json()
      if (!r.ok) throw new Error(d?.error || t("loadError", "Erro ao carregar"))
      setItems(d.academies || [])
      setAutoSync(Boolean(d.auto_sync))
    } catch (e) {
      setError(e instanceof Error ? e.message : t("loadError", "Erro ao carregar"))
      setItems([])
    }
  }, [t])

  useEffect(() => {
    void load()
  }, [load])

  async function syncNow(id: string) {
    setBusy(id)
    setError(null)
    try {
      const token = localStorage.getItem("token")
      const r = await fetch(`/api/admin/academy-payouts/sync/${id}`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      })
      const d = await r.json()
      if (!r.ok) throw new Error(d?.error || t("syncError", "Falha na sincronização"))
      await load()
    } catch (e) {
      setError(e instanceof Error ? e.message : t("syncError", "Falha na sincronização"))
    } finally {
      setBusy(null)
    }
  }

  const when = (s: string | null) =>
    s ? new Date(s).toLocaleString(locale, { dateStyle: "short", timeStyle: "short" }) : t("never", "nunca")

  const statusClass = (s: string | null) =>
    s === "ok"
      ? "border-emerald-600 text-emerald-400"
      : !s || s === "never"
        ? "border-border text-muted-foreground"
        : "border-rose-700 text-rose-300"

  return (
    <section className="fl-sharp mb-8 border border-border bg-card p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-bold">{t("title", "Sincronização das academias")}</h2>
        <button
          type="button"
          onClick={() => void load()}
          className="inline-flex items-center gap-1.5 border border-border px-3 py-1 text-xs font-bold uppercase text-muted-foreground hover:text-foreground"
        >
          <RefreshCw className="h-3.5 w-3.5" /> {t("reload", "Atualizar")}
        </button>
      </div>

      {autoSync === false && (
        <p className="mb-3 border border-amber-600 bg-amber-950/30 px-3 py-2 text-xs text-amber-300">
          {t(
            "autoOff",
            "Sincronização automática desligada: cada academia só sincroniza quando alguém aperta \"Sincronizar agora\"."
          )}
        </p>
      )}

      {error && <p className="mb-3 border border-rose-700 bg-rose-950/30 px-3 py-2 text-sm text-rose-300">{error}</p>}

      {items === null ? (
        <div className="flex h-20 items-center justify-center">
          <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
        </div>
      ) : items.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t("empty", "Nenhuma academia cadastrada.")}</p>
      ) : (
        <div className="divide-y divide-border">
          {items.map((a) => (
            <div key={a.id_academy} className="flex flex-wrap items-start justify-between gap-3 py-3 text-sm">
              <div className="min-w-0">
                <p className="font-bold">
                  {a.nome}
                  {(a.cidade || a.uf) && (
                    <span className="ml-1 text-xs font-normal text-muted-foreground">
                      {[a.cidade, a.uf].filter(Boolean).join("/")}
                    </span>
                  )}
                  {!a.is_active && (
                    <span className="ml-2 text-[11px] font-semibold uppercase text-muted-foreground">
                      {t("inactive", "inativa")}
                    </span>
                  )}
                </p>
                <p className="mt-1 flex flex-wrap items-center gap-2 text-xs">
                  <span className={`border px-1.5 py-0.5 font-bold uppercase ${statusClass(a.sync_status)}`}>
                    {a.sync_status || "never"}
                  </span>
                  <span className="text-muted-foreground">
                    {t("lastSync", "Última sincronização: {d}").replace("{d}", when(a.last_sync_at))}
                  </span>
                </p>
                {a.sync_error && <p className="mt-1 break-words text-xs text-rose-300">{a.sync_error}</p>}
                {!a.has_api && (
                  <p className="mt-1 text-xs text-muted-foreground">
                    {t("noApi", "Sem endereço e chave da API do software da academia.")}
                  </p>
                )}
              </div>
              <button
                type="button"
                disabled={busy !== null || !a.has_api}
                onClick={() => void syncNow(a.id_academy)}
                className="inline-flex items-center gap-1.5 border border-[#F2B705] bg-[#F2B705]/15 px-3 py-1.5 text-xs font-bold uppercase text-[#F2B705] disabled:opacity-50"
              >
                {busy === a.id_academy ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <RefreshCw className="h-3.5 w-3.5" />
                )}
                {t("syncNow", "Sincronizar agora")}
              </button>
            </div>
          ))}
        </div>
      )}
    </section>
  )
}
