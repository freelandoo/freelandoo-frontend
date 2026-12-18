"use client"

// A DESCOBERTA DE EVENTOS (fatia E2 do plano `docs/eventos/PLANO_EVENTOS.md`).
// Um componente só para os dois lugares: a página `/eventos` e a aba Eventos
// de Minha cidade (`embedded`).
//
// ⚠️ A CIDADE: 1) a escolhida aqui (guardada no navegador), 2) senão a do
// PERFIL (o back resolve quando vai sem `city`, mesma régua da Política),
// 3) senão `needs_city` → o seletor. Só `/eventos` escreve os filtros na URL;
// embutido, a URL é de Minha cidade.
//
// ⚠️ A COBERTURA É PEQUENA (só fontes públicas de cultura até a E7 abrir o
// cadastro): o estado vazio é parte do produto — diz por quê, oferece ampliar
// o raio e mostra onde a agenda já existe.

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import Link from "next/link"
import { AlertCircle, CalendarRange, Loader2, MapPin, Search, X } from "lucide-react"
import { useTranslations } from "@/components/i18n/I18nProvider"
import { getToken } from "@/lib/auth"
import { EVENT_CATEGORIES, EVENT_PERIODS, EVENT_RADII, isPeriod, type EventPeriod } from "../eventCategories"
import {
  EDIT_PROFILE_HREF,
  EventsApiError,
  eventsApi,
  readSavedCity,
  saveCity,
  type ActiveCity,
  type EventCardData,
  type EventCity,
  type EventList,
} from "../events-api"
import { EventCard } from "./event-card"
import { ForYouStrip } from "./for-you-strip"

const GOLD = "#F2B705"

type Filters = {
  period: EventPeriod
  from: string
  to: string
  category: string | null
  /** null = todos; true = grátis; false = pagos. */
  free: boolean | null
  radius: number
  q: string
}

const DEFAULT_FILTERS: Filters = { period: "upcoming", from: "", to: "", category: null, free: null, radius: 0, q: "" }

function readUrl(): { filters: Filters; city: number | null } {
  const sp = new URLSearchParams(window.location.search)
  const period = sp.get("periodo")
  const radius = Number(sp.get("raio"))
  const preco = sp.get("preco")
  const cat = sp.get("cat")
  const city = Number(sp.get("cidade"))
  return {
    filters: {
      period: isPeriod(period) ? period : "upcoming",
      from: sp.get("de") || "",
      to: sp.get("ate") || "",
      category: cat && EVENT_CATEGORIES.some((c) => c.key === cat && !c.virtual) ? cat : null,
      free: preco === "gratis" ? true : preco === "pago" ? false : null,
      radius: (EVENT_RADII as readonly number[]).includes(radius) ? radius : 0,
      q: (sp.get("q") || "").slice(0, 80),
    },
    city: Number.isInteger(city) && city >= 1_000_000 && city <= 9_999_999 ? city : null,
  }
}

function writeUrl(f: Filters, city: number | null) {
  const sp = new URLSearchParams()
  if (city) sp.set("cidade", String(city))
  if (f.period !== "upcoming") sp.set("periodo", f.period)
  if (f.period === "custom" && f.from && f.to) {
    sp.set("de", f.from)
    sp.set("ate", f.to)
  }
  if (f.category) sp.set("cat", f.category)
  if (f.free != null) sp.set("preco", f.free ? "gratis" : "pago")
  if (f.radius) sp.set("raio", String(f.radius))
  if (f.q) sp.set("q", f.q)
  const qs = sp.toString()
  const next = `${window.location.pathname}${qs ? `?${qs}` : ""}`
  if (next !== `${window.location.pathname}${window.location.search}`) window.history.replaceState(null, "", next)
}

type Load =
  | { s: "loading" }
  | { s: "ready" }
  | { s: "needs_city" }
  | { s: "off" }
  | { s: "error" }

export function EventsBrowser({ embedded = false }: { embedded?: boolean }) {
  const t = useTranslations("Eventos")
  const [ready, setReady] = useState(false)
  const [filters, setFilters] = useState<Filters>(DEFAULT_FILTERS)
  const [qInput, setQInput] = useState("")
  /** A cidade escolhida aqui (null = deixa o back usar a do perfil). */
  const [picked, setPicked] = useState<EventCity | null>(null)
  const [data, setData] = useState<EventList | null>(null)
  const [events, setEvents] = useState<EventCardData[]>([])
  const [load, setLoad] = useState<Load>({ s: "loading" })
  const [more, setMore] = useState(false)
  const [pickerOpen, setPickerOpen] = useState(false)
  const [active, setActive] = useState<ActiveCity[] | null>(null)
  const seq = useRef(0)

  // 1º render: URL (só na página) e a cidade guardada.
  useEffect(() => {
    let city: number | null = null
    if (!embedded) {
      const u = readUrl()
      setFilters(u.filters)
      setQInput(u.filters.q)
      city = u.city
    }
    const saved = readSavedCity()
    if (city && saved?.cod_municipio !== city) setPicked({ cod_municipio: city, nome: "", uf: "" })
    else if (saved) setPicked(saved)
    setReady(true)
  }, [embedded])

  // Busca digitada → filtro, com folga para não bater a cada letra.
  useEffect(() => {
    const id = setTimeout(() => setFilters((f) => (f.q === qInput.trim() ? f : { ...f, q: qInput.trim().slice(0, 80) })), 350)
    return () => clearTimeout(id)
  }, [qInput])

  const customIncomplete = filters.period === "custom" && !(filters.from && filters.to)

  const fetchPage = useCallback(
    async (page: number) => {
      const my = ++seq.current
      if (page === 0) setLoad({ s: "loading" })
      else setMore(true)
      try {
        const d = await eventsApi.list({
          city: picked?.cod_municipio ?? null,
          period: filters.period,
          from: filters.from,
          to: filters.to,
          category: filters.category,
          free: filters.free,
          radius: filters.radius,
          q: filters.q,
          page,
        })
        if (my !== seq.current) return
        if (d.needs_city) {
          setData(null)
          setEvents([])
          setLoad({ s: "needs_city" })
          return
        }
        setData((prev) => (page === 0 ? d : { ...d, by_category: prev?.by_category ?? d.by_category }))
        setEvents((prev) => (page === 0 ? d.events : [...prev, ...d.events]))
        // A cidade veio pelo código da URL: completa o nome para o cabeçalho.
        if (d.city && picked && !picked.nome) setPicked(d.city)
        setLoad({ s: "ready" })
      } catch (e) {
        if (my !== seq.current) return
        const st = e instanceof EventsApiError ? e.status : 0
        if (page === 0) setLoad({ s: st === 403 ? "off" : "error" })
      } finally {
        if (my === seq.current) setMore(false)
      }
    },
    [filters, picked]
  )

  useEffect(() => {
    if (!ready || customIncomplete) return
    if (!embedded) writeUrl(filters, picked?.cod_municipio ?? null)
    void fetchPage(0)
    // `picked.nome` completado depois não refaz a busca: só o código conta.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, filters, picked?.cod_municipio, customIncomplete])

  // Onde já existe agenda: só quando a tela precisa (sem cidade ou vazia).
  const listEmpty = load.s === "ready" && events.length === 0
  useEffect(() => {
    if (active !== null || !(load.s === "needs_city" || listEmpty)) return
    eventsApi
      .activeCities()
      .then((d) => setActive(d.items))
      .catch(() => setActive([]))
  }, [load.s, listEmpty, active])

  const choose = (c: EventCity | null) => {
    setPicked(c)
    saveCity(c)
    setPickerOpen(false)
  }

  const set = (patch: Partial<Filters>) => setFilters((f) => ({ ...f, ...patch }))
  const hasFilters =
    filters.period !== "upcoming" || !!filters.category || filters.free != null || filters.radius > 0 || !!filters.q
  const clearFilters = () => {
    setQInput("")
    setFilters(DEFAULT_FILTERS)
  }

  const city = data?.city ?? (picked?.nome ? picked : null)
  const fromProfile = !picked && !!data?.city

  // ─── pedaços ──────────────────────────────────────────────────────────────
  const cityBar = (
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        onClick={() => setPickerOpen((o) => !o)}
        aria-expanded={pickerOpen}
        className="inline-flex items-center gap-2 border-2 border-[#0B0B0D] bg-[#15120E] px-3 py-1.5 text-[11px] font-extrabold uppercase tracking-[0.12em] text-[#F5F1E8] hover:bg-[#1D1810] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#F2B705]"
        style={{ boxShadow: "3px 3px 0 0 #0B0B0D" }}
      >
        <MapPin className="h-3.5 w-3.5 text-[#F2B705]" aria-hidden />
        {city ? `${city.nome} · ${city.uf}` : t("chooseCity", "Escolher cidade")}
        <span className="text-[#9A938A]">· {t("changeCity", "Trocar")}</span>
      </button>
      {fromProfile && <span className="text-[11px] text-[#F5F1E8]/60">{t("cityFromProfile", "a cidade do seu perfil")}</span>}
      {picked && getToken() && (
        <button
          type="button"
          onClick={() => choose(null)}
          className="text-[11px] font-bold text-[#F2B705] underline-offset-2 hover:underline"
        >
          {t("useProfileCity", "Usar a cidade do meu perfil")}
        </button>
      )}
    </div>
  )

  const filterBar = (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-1.5" role="group" aria-label={t("periodAria", "Quando")}>
        {EVENT_PERIODS.map((p) => (
          <Chip key={p.key} on={filters.period === p.key} onClick={() => set({ period: p.key })}>
            {p.key === "custom" && <CalendarRange className="h-3.5 w-3.5" aria-hidden />}
            {t(`period_${p.key}`, p.label)}
          </Chip>
        ))}
      </div>
      {filters.period === "custom" && (
        <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
          <label className="flex items-center gap-1.5">
            {t("from", "De")}
            <input
              type="date"
              value={filters.from}
              onChange={(e) => set({ from: e.target.value })}
              className="border-2 border-[#0B0B0D] bg-[#F5F1E8] px-2 py-1 text-[#0B0B0D]"
            />
          </label>
          <label className="flex items-center gap-1.5">
            {t("to", "Até")}
            <input
              type="date"
              value={filters.to}
              min={filters.from || undefined}
              onChange={(e) => set({ to: e.target.value })}
              className="border-2 border-[#0B0B0D] bg-[#F5F1E8] px-2 py-1 text-[#0B0B0D]"
            />
          </label>
          {customIncomplete && <span className="text-[#F5F1E8]/60">{t("pickBothDates", "Escolha as duas datas.")}</span>}
        </div>
      )}

      <div className="-mx-3 overflow-x-auto px-3 md:mx-0 md:px-0">
        <div className="flex w-max gap-1.5 pb-1" role="group" aria-label={t("categoryAria", "Categoria")}>
          <Chip on={!filters.category} onClick={() => set({ category: null })}>
            {t("allCategories", "Todas")}
          </Chip>
          {EVENT_CATEGORIES.filter((c) => !c.virtual).map((c) => {
            const n = data?.by_category?.[c.key] ?? 0
            const Icon = c.icon
            const on = filters.category === c.key
            return (
              <Chip
                key={c.key}
                on={on}
                dim={!on && !!data?.by_category && n === 0}
                onClick={() => set({ category: on ? null : c.key })}
              >
                <Icon className="h-3.5 w-3.5" style={on ? undefined : { color: c.color }} aria-hidden />
                {t(`cat_${c.key}`, c.label)}
                {n > 0 && <span className="opacity-60">{n}</span>}
              </Chip>
            )
          })}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="flex border-2 border-[#0B0B0D]" role="group" aria-label={t("priceAria", "Preço")}>
          {([null, true, false] as const).map((v) => (
            <button
              key={String(v)}
              type="button"
              aria-pressed={filters.free === v}
              onClick={() => set({ free: v })}
              className={`px-2.5 py-1 text-[11px] font-black uppercase ${
                filters.free === v ? "bg-[#F2B705] text-[#0B0B0D]" : "bg-[#15120E] text-[#F5F1E8]/80 hover:text-[#F5F1E8]"
              }`}
            >
              {v === null ? t("priceAll", "Todos") : v ? t("priceFree", "Grátis") : t("pricePaid", "Pagos")}
            </button>
          ))}
        </div>
        <label className="flex items-center gap-1.5 text-[11px] font-bold">
          <span className="sr-only">{t("radiusAria", "Distância")}</span>
          <select
            value={filters.radius}
            onChange={(e) => set({ radius: Number(e.target.value) })}
            className="border-2 border-[#0B0B0D] bg-[#15120E] px-2 py-1 text-[11px] font-black uppercase text-[#F5F1E8]"
          >
            {EVENT_RADII.map((r) => (
              <option key={r} value={r}>
                {r === 0 ? t("radiusCity", "Só a cidade") : t("radiusKm", "Até {km} km").replace("{km}", String(r))}
              </option>
            ))}
          </select>
        </label>
        <label className="flex min-w-[12rem] flex-1 items-center gap-2 border-2 border-[#0B0B0D] bg-[#F5F1E8] px-2 py-1 text-[#0B0B0D]">
          <Search className="h-3.5 w-3.5 shrink-0" aria-hidden />
          <span className="sr-only">{t("searchAria", "Buscar evento")}</span>
          <input
            value={qInput}
            onChange={(e) => setQInput(e.target.value)}
            maxLength={80}
            placeholder={t("searchPlaceholder", "Buscar pelo nome do evento")}
            className="w-full bg-transparent text-xs outline-none placeholder:text-[#0B0B0D]/50"
          />
          {qInput && (
            <button type="button" onClick={() => setQInput("")} aria-label={t("clearSearch", "Limpar busca")}>
              <X className="h-3.5 w-3.5" aria-hidden />
            </button>
          )}
        </label>
        {hasFilters && (
          <button type="button" onClick={clearFilters} className="text-[11px] font-bold text-[#F2B705] hover:underline">
            {t("clearFilters", "Limpar filtros")}
          </button>
        )}
      </div>
    </div>
  )

  const activeCities = (title: string) =>
    active && active.some((c) => c.cod_municipio !== city?.cod_municipio) ? (
      <div className="mt-4">
        <p className="text-[11px] font-black uppercase tracking-[0.12em] text-[#F5F1E8]/60">{title}</p>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {active
            .filter((c) => c.cod_municipio !== city?.cod_municipio)
            .map((c) => (
            <button
              key={c.cod_municipio}
              type="button"
              onClick={() => {
                clearFilters()
                choose(c)
              }}
              className="border-2 border-[#0B0B0D] bg-[#1D1810] px-2.5 py-1 text-[11px] font-bold text-[#F5F1E8] hover:bg-[#F2B705] hover:text-[#0B0B0D]"
            >
              {c.nome} · {c.uf} <span className="opacity-60">({c.n})</span>
            </button>
            ))}
        </div>
      </div>
    ) : null

  // ─── corpo ────────────────────────────────────────────────────────────────
  let body: React.ReactNode
  if (load.s === "off") {
    body = (
      <StateBox
        title={t("offTitle", "A agenda de eventos ainda não abriu.")}
        desc={t("offDesc", "Estamos preparando a agenda da sua cidade. Volte em breve.")}
      />
    )
  } else if (load.s === "error") {
    body = (
      <StateBox
        title={t("errorTitle", "Não deu para carregar a agenda agora.")}
        desc={t("errorDesc", "Confira a conexão e tente de novo.")}
        action={{ label: t("retry", "Tentar de novo"), onClick: () => void fetchPage(0) }}
      />
    )
  } else if (load.s === "needs_city") {
    body = (
      <StateBox
        title={t("needsCityTitle", "De qual cidade você quer ver a agenda?")}
        desc={
          getToken()
            ? t("needsCityDescLogged", "Seu perfil ainda não tem município. Escolha uma cidade aqui ou defina a sua no perfil.")
            : t("needsCityDesc", "Escolha uma cidade para ver shows, teatro, feiras, cinema e mais.")
        }
        link={getToken() ? { href: EDIT_PROFILE_HREF, label: t("setProfileCity", "Definir no perfil") } : undefined}
      >
        <CityPicker onPick={(c) => choose(c)} />
        {activeCities(t("activeCitiesTitle", "Onde já tem agenda"))}
      </StateBox>
    )
  } else if (load.s === "loading") {
    body = (
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="h-64 animate-pulse border-2 border-[#F5F1E8]/10 bg-[#1D1810]" />
        ))}
      </div>
    )
  } else if (events.length === 0) {
    const where = city ? `${city.nome}` : ""
    body = hasFilters ? (
      <StateBox
        title={t("emptyFilteredTitle", "Nada com esses filtros em {c}.").replace("{c}", where)}
        desc={t("emptyFilteredDesc", "Tente outro período, outra categoria ou procure nas cidades vizinhas.")}
        action={{ label: t("clearFilters", "Limpar filtros"), onClick: clearFilters }}
        secondary={
          filters.radius < 100
            ? { label: t("widenRadius", "Procurar até 100 km"), onClick: () => set({ radius: 100 }) }
            : undefined
        }
      />
    ) : (
      <StateBox
        title={t("emptyCityTitle", "Ainda não há eventos na agenda de {c}.").replace("{c}", where)}
        desc={t(
          "emptyCityDescE7",
          "A agenda vem de fontes públicas de cultura, como o Mapa da Cultura, e ainda não cobre todas as cidades. Cadastre os eventos da sua cidade — seja o primeiro."
        )}
        action={
          filters.radius < 100
            ? { label: t("widenRadius", "Procurar até 100 km"), onClick: () => set({ radius: 100 }) }
            : undefined
        }
        secondary={{ label: t("seeNextMonth", "Ver o próximo mês"), onClick: () => set({ period: "next_month" }) }}
      >
        <Link
          href="/eventos/novo"
          className="mb-4 inline-block border-2 border-[#0B0B0D] bg-[#F2B705] px-3 py-1.5 text-xs font-black uppercase text-[#0B0B0D]"
        >
          {t("subFirst", "Cadastrar um evento")}
        </Link>
        {activeCities(t("activeCitiesTitle", "Onde já tem agenda"))}
      </StateBox>
    )
  } else {
    const extra = (data?.cities_count ?? 1) - 1
    body = (
      <>
        <p className="mb-3 text-[11px] font-bold text-[#F5F1E8]/60">
          {(data?.hasMore
            ? t("countMany", "{n}+ eventos em {c}")
            : events.length === 1
              ? t("countOne", "1 evento em {c}")
              : t("countN", "{n} eventos em {c}")
          )
            .replace("{n}", String(events.length))
            .replace("{c}", city?.nome ?? "")}
          {extra > 0 && ` ${t("plusNearby", "e {n} cidades vizinhas").replace("{n}", String(extra))}`}
        </p>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {events.map((ev) => (
            <EventCard key={ev.id_event} ev={ev} />
          ))}
        </div>
        {data?.hasMore && (
          <div className="mt-5 flex justify-center">
            <button
              type="button"
              disabled={more}
              onClick={() => void fetchPage((data?.page ?? 0) + 1)}
              className="inline-flex items-center gap-2 border-2 border-[#0B0B0D] bg-[#F2B705] px-4 py-2 text-xs font-black uppercase text-[#0B0B0D] disabled:opacity-60"
              style={{ boxShadow: "3px 3px 0 0 #0B0B0D" }}
            >
              {more && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />}
              {t("loadMore", "Ver mais eventos")}
            </button>
          </div>
        )}
      </>
    )
  }

  const showFilters = load.s === "ready" || load.s === "loading"

  return (
    <div className={`flex w-full flex-col gap-4 ${embedded ? "px-3 md:px-0" : ""}`}>
      {load.s !== "off" && load.s !== "needs_city" && cityBar}
      {pickerOpen && load.s !== "needs_city" && (
        <div className="border-2 border-[#0B0B0D] bg-[#15120E] p-3" style={{ boxShadow: "3px 3px 0 0 #0B0B0D" }}>
          <CityPicker onPick={(c) => choose(c)} autoFocus />
        </div>
      )}
      {/* E8: sugestões só na agenda "crua" (sem categoria nem busca), para não brigar com o filtro. */}
      {load.s === "ready" && !filters.category && !filters.q && (
        <ForYouStrip city={picked?.cod_municipio ?? data?.city?.cod_municipio ?? null} />
      )}
      {showFilters && filterBar}
      <div>{body}</div>
      {load.s === "ready" && events.length > 0 && (
        <p className="text-[10px] text-[#F5F1E8]/50">
          {t("sourcesNote", "Agenda reunida de fontes públicas de cultura. Confira com o organizador antes de sair de casa.")}
        </p>
      )}
    </div>
  )
}

function Chip({
  on,
  dim,
  onClick,
  children,
}: {
  on: boolean
  dim?: boolean
  onClick: () => void
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={`inline-flex shrink-0 items-center gap-1.5 border-2 border-[#0B0B0D] px-2.5 py-1 text-[11px] font-black uppercase tracking-[0.06em] transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#F2B705] ${
        on ? "text-[#0B0B0D]" : "bg-[#15120E] text-[#F5F1E8]/85 hover:text-[#F5F1E8]"
      } ${dim ? "opacity-45" : ""}`}
      style={on ? { background: GOLD } : undefined}
    >
      {children}
    </button>
  )
}

function StateBox({
  title,
  desc,
  action,
  secondary,
  link,
  children,
}: {
  title: string
  desc: string
  action?: { label: string; onClick: () => void }
  secondary?: { label: string; onClick: () => void }
  link?: { href: string; label: string }
  children?: React.ReactNode
}) {
  return (
    <div className="border-2 border-[#0B0B0D] bg-[#15120E] p-5" style={{ boxShadow: "4px 4px 0 0 #F2B705" }}>
      <p className="flex items-start gap-2 text-sm font-black uppercase leading-snug">
        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#F2B705]" aria-hidden />
        {title}
      </p>
      {desc && <p className="mt-2 max-w-2xl text-xs leading-relaxed text-[#F5F1E8]/70">{desc}</p>}
      {(action || secondary || link) && (
        <div className="mt-3 flex flex-wrap gap-2">
          {action && (
            <button
              type="button"
              onClick={action.onClick}
              className="border-2 border-[#0B0B0D] bg-[#F2B705] px-3 py-1.5 text-xs font-black uppercase text-[#0b0804]"
            >
              {action.label}
            </button>
          )}
          {secondary && (
            <button
              type="button"
              onClick={secondary.onClick}
              className="border-2 border-[#F2B705] bg-transparent px-3 py-1.5 text-xs font-black uppercase text-[#F2B705]"
            >
              {secondary.label}
            </button>
          )}
          {link && (
            <a
              href={link.href}
              className="border-2 border-[#F2B705] bg-transparent px-3 py-1.5 text-xs font-black uppercase text-[#F2B705]"
            >
              {link.label}
            </a>
          )}
        </div>
      )}
      {children && <div className="mt-4">{children}</div>}
    </div>
  )
}

/** Busca de município (mín. 2 letras), direto no back. */
export function CityPicker({ onPick, autoFocus }: { onPick: (c: EventCity) => void; autoFocus?: boolean }) {
  const t = useTranslations("Eventos")
  const [q, setQ] = useState("")
  const [items, setItems] = useState<EventCity[]>([])
  const [busy, setBusy] = useState(false)
  /** O termo cuja resposta está na tela: "nenhuma cidade" só depois dela. */
  const [answered, setAnswered] = useState("")
  const term = q.trim()

  useEffect(() => {
    if (term.length < 2) {
      setItems([])
      return
    }
    const ctrl = new AbortController()
    const id = setTimeout(() => {
      setBusy(true)
      eventsApi
        .cities(term, ctrl.signal)
        .then((d) => {
          setItems(d.items)
          setAnswered(term)
        })
        .catch(() => {})
        .finally(() => setBusy(false))
    }, 250)
    return () => {
      clearTimeout(id)
      ctrl.abort()
    }
  }, [term])

  const list = useMemo(() => items.slice(0, 12), [items])

  return (
    <div>
      <label className="flex items-center gap-2 border-2 border-[#0B0B0D] bg-[#F5F1E8] px-2 py-1.5 text-[#0B0B0D]">
        <MapPin className="h-4 w-4 shrink-0" aria-hidden />
        <span className="sr-only">{t("cityAria", "Cidade")}</span>
        <input
          autoFocus={autoFocus}
          value={q}
          onChange={(e) => setQ(e.target.value)}
          maxLength={60}
          placeholder={t("cityPlaceholder", "Digite o nome da cidade")}
          className="w-full bg-transparent text-sm outline-none placeholder:text-[#0B0B0D]/50"
        />
        {busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
      </label>
      {list.length > 0 && (
        <ul className="mt-2 flex flex-col border-2 border-[#0B0B0D]">
          {list.map((c) => (
            <li key={c.cod_municipio}>
              <button
                type="button"
                onClick={() => onPick(c)}
                className="w-full bg-[#1D1810] px-3 py-2 text-left text-xs font-bold text-[#F5F1E8] hover:bg-[#F2B705] hover:text-[#0B0B0D]"
              >
                {c.nome} · {c.uf}
              </button>
            </li>
          ))}
        </ul>
      )}
      {term.length >= 2 && answered === term && !busy && list.length === 0 && (
        <p className="mt-2 text-[11px] text-[#F5F1E8]/60">{t("cityNone", "Nenhuma cidade com esse nome.")}</p>
      )}
    </div>
  )
}
