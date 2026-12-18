"use client"

// A página de agendamento do site da comunidade (mig 221).
//
// ═══ TRÊS PASSOS, E O PRIMEIRO TEM AS DUAS ESCOLHAS ═══
//
//   1. o que  +  com quem   (na mesma tela, decisão do Alex)
//   2. quando (calendário e horários da agenda de VERDADE)
//   3. confirmar (e pagar o sinal, no fluxo que já existe)
//
// Serviço e profissional na mesma tela porque um determina o outro: serviço
// pertence a UM perfil (`provider_profile_id`), então escolher o corte já diz
// com quem é. Separar em dois passos daria à segunda tela uma escolha entre um.
// Aqui as duas listas conversam: escolher a pessoa filtra os serviços, escolher
// o serviço marca a pessoa.
//
// ═══ O QUE ESTA TELA NÃO REINVENTA ═══
//
// A leitura de horário livre é `lib/booking/slots` — a MESMA do modal de
// agendamento do perfil. E a criação do agendamento é o mesmo
// `POST /public/profile/:id/bookings`, com sinal, taxa e agenda da conta
// (mig 190). Um segundo caminho de agendamento significaria dois lugares
// decidindo se o horário está livre, e o site venderia o horário que o
// calendário recusa.

import { useCallback, useEffect, useMemo, useState } from "react"
import Link from "next/link"
import {
  ArrowLeft,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  CreditCard,
  Loader2,
  Store,
  UserRound,
} from "lucide-react"
import { useLocale, useTranslations } from "@/components/i18n/I18nProvider"
import { loadSlotsForDate, normalizeLabel, type ApiSlotMeta } from "@/lib/booking/slots"
import type {
  CommunitySiteConfig,
  ShowcaseService,
  SiteProfessional,
} from "@/types/community-site"

/** Nomes curtos dos dias da semana no idioma de quem lê (domingo primeiro). */
function weekdayLabels(locale: string): string[] {
  // 2026-02-01 é um domingo — âncora só para pedir o nome de cada dia.
  const fmt = new Intl.DateTimeFormat(locale, { weekday: "short" })
  return Array.from({ length: 7 }, (_, i) => fmt.format(new Date(2026, 1, 1 + i)))
}

/**
 * As casas do mês, alinhadas na coluna do dia da semana.
 *
 * `null` é casa vazia antes do dia 1 — sem ela, um mês que começa numa quarta
 * desenharia o dia 1 debaixo de "domingo" e a grade inteira mentiria.
 */
function monthCells(month: Date): (Date | null)[] {
  const first = new Date(month.getFullYear(), month.getMonth(), 1)
  const total = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate()
  const cells: (Date | null)[] = Array.from({ length: first.getDay() }, () => null)
  for (let d = 1; d <= total; d++) {
    cells.push(new Date(month.getFullYear(), month.getMonth(), d))
  }
  return cells
}

type Step = "choose" | "when" | "confirm"

function dateOnly(d: Date): string {
  const mm = String(d.getMonth() + 1).padStart(2, "0")
  const dd = String(d.getDate()).padStart(2, "0")
  return `${d.getFullYear()}-${mm}-${dd}`
}

function money(cents: number | null | undefined, locale: string): string | null {
  if (cents === null || cents === undefined) return null
  const n = Number(cents)
  if (!Number.isFinite(n)) return null
  return new Intl.NumberFormat(locale, { style: "currency", currency: "BRL" }).format(n / 100)
}

function duration(minutes: number | null | undefined, h: string, m: string): string | null {
  const total = Number(minutes)
  if (!Number.isFinite(total) || total <= 0) return null
  const hh = Math.floor(total / 60)
  const mm = total % 60
  if (hh === 0) return `${mm}${m}`
  if (mm === 0) return `${hh}${h}`
  return `${hh}${h}${String(mm).padStart(2, "0")}`
}

function getToken(): string | null {
  if (typeof window === "undefined") return null
  try {
    return localStorage.getItem("token")
  } catch {
    // Navegador com armazenamento bloqueado: trata como deslogado, que é o
    // estado verdadeiro do ponto de vista da API.
    return null
  }
}

export function SiteBookingView({
  config,
  services,
  professionals,
  communityId,
  homeHref,
  platformBookingUrl = null,
}: {
  config: CommunitySiteConfig
  services: ShowcaseService[]
  professionals: SiteProfessional[]
  /**
   * A comunidade dona deste site.
   *
   * Vai junto no agendamento (`id_community`) para que, confirmada a reserva, o
   * aviso chegue ao LÍDER — na caixa de mensagens e no WhatsApp dele. Sem este
   * campo o backend não teria como distinguir uma reserva vinda do site de uma
   * feita no perfil do profissional, e o dono do negócio ficaria sem saber do
   * que foi marcado na casa dele.
   *
   * ⚠️ Não é uma permissão: o backend confere que o profissional agendado
   * atende MESMO nesta comunidade antes de aceitar a origem.
   */
  communityId: string
  /** De volta para o site — o mesmo endereço por onde a pessoa chegou. */
  homeHref: string
  /**
   * Endereço desta MESMA página no domínio da plataforma.
   *
   * Só existe quando o site está sendo servido por domínio próprio. Ali o
   * `/login` não é alcançável (tudo que não é página do site cai na home dele),
   * e a sessão é por origem — quem não está logado precisa terminar do lado da
   * Freelandoo. `null` = já estamos lá, e o login é aqui mesmo.
   */
  platformBookingUrl?: string | null
}) {
  const t = useTranslations("SiteBooking")
  const locale = useLocale()
  const theme = config.theme

  const [step, setStep] = useState<Step>("choose")
  // O serviço pode vir escolhido do card da vitrine (`?servico=`).
  //
  // ⚠️ Lido do `window`, e NÃO com `useSearchParams`: esse hook obriga um
  // Suspense e tira a rota do pré-render estático — o build do projeto já
  // quebrou exatamente assim. Como é `useState` com inicializador, roda uma vez
  // no cliente e não desencadeia renderização extra.
  const [serviceId, setServiceId] = useState<number | null>(() => {
    if (typeof window === "undefined") return null
    const raw = new URLSearchParams(window.location.search).get("servico")
    const n = Number(raw)
    return Number.isFinite(n) && n > 0 ? n : null
  })
  // Com uma pessoa só não há escolha a fazer; com o serviço já marcado, quem
  // atende é o dono dele.
  const [proId, setProId] = useState<string | null>(() => {
    if (professionals.length === 1) return professionals[0].id_profile
    return null
  })
  const [date, setDate] = useState<string>(() => dateOnly(new Date()))
  const [time, setTime] = useState<string | null>(null)
  const [slots, setSlots] = useState<ApiSlotMeta[]>([])
  const [loadingSlots, setLoadingSlots] = useState(false)
  const [whatsapp, setWhatsapp] = useState("")
  // O Pix do sinal, quando sai pela conta de quem atende, pede o CPF de quem
  // paga: o campo só aparece quando o servidor pede (código buyer_document).
  const [docNeeded, setDocNeeded] = useState(false)
  const [payerDoc, setPayerDoc] = useState("")
  const [sending, setSending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // ⚠️ AGENDAR DEIXOU DE EXIGIR CONTA (mig 244). Num site de barbearia, pedir
  // cadastro para marcar um corte é pedágio: a pessoa veio de uma busca, quer
  // um horário, e criar conta numa plataforma que ela não conhece é a parte do
  // fluxo onde ela desiste.
  //
  // ⚠️ `null` = AINDA NÃO SEI, e a distinção importa: o formulário de quem não
  // tem conta só pode aparecer depois de o navegador responder, senão a tela
  // pisca pedindo nome e e-mail para quem está logado. A leitura é em efeito
  // porque `localStorage` não existe no servidor — lida no render, o HTML
  // pré-renderizado discordaria do que o cliente desenha.
  const [logged, setLogged] = useState<boolean | null>(null)
  useEffect(() => {
    setLogged(!!getToken())
  }, [])
  const [guestName, setGuestName] = useState("")
  const [guestEmail, setGuestEmail] = useState("")

  // "now" abre o checkout; "on_site" marca o horário e o dinheiro é
  // combinado na cadeira. ⚠️ NASCE SEM ESCOLHA (pedido do Alex, 2026-10-31):
  // a pessoa tem que apertar um dos dois antes de confirmar — marcado de
  // fábrica, ela passava direto sem perceber que estava indo pagar.
  const [payMode, setPayMode] = useState<"now" | "on_site" | null>(null)

  // ⚠️ A reserva de balcão NÃO TEM PARA ONDE REDIRECIONAR: não existe cobrança,
  // então não existe checkout. O fim da linha é esta tela, e ela precisa DIZER
  // que deu certo — senão a pessoa aperta de novo achando que não funcionou, e
  // o horário seguinte também some da agenda de quem atende.
  const [done, setDone] = useState<{ date: string; time: string } | null>(null)
  // Mês desenhado na grade (dia 1). Começa no mês de hoje.
  const [month, setMonth] = useState<Date>(() => {
    const n = new Date()
    return new Date(n.getFullYear(), n.getMonth(), 1)
  })

  const service = services.find((s) => s.id_profile_service === serviceId) || null

  useEffect(() => {
    if (!service?.provider_profile_id) return
    setProId((current) => current || service.provider_profile_id || null)
  }, [service])
  const professional = professionals.find((p) => p.id_profile === proId) || null

  // O serviço manda: quem o oferece é o dono dele. Por isso a lista de pessoas
  // é filtrada pelo serviço escolhido, e não o contrário — e escolher o serviço
  // já marca a pessoa.
  const visibleProfessionals = useMemo(() => {
    if (!service?.provider_profile_id) return professionals
    return professionals.filter((p) => p.id_profile === service.provider_profile_id)
  }, [professionals, service])

  const visibleServices = useMemo(() => {
    // ⚠️ Serviço SOB ORÇAMENTO não entra aqui (mig 239): esta página cobra o
    // sinal, e não há valor a cobrar antes da visita — o backend recusaria a
    // reserva no último passo, depois de a pessoa ter escolhido dia e hora. O
    // caminho dele é o botão de orçamento no card da vitrine, que abre o
    // WhatsApp.
    const bookable = services.filter((s) => s.price_on_request !== true)
    if (!proId) return bookable
    return bookable.filter((s) => s.provider_profile_id === proId)
  }, [services, proId])

  const today = useMemo(() => {
    const d = new Date()
    d.setHours(0, 0, 0, 0)
    return d
  }, [])

  const cells = useMemo(() => monthCells(month), [month])
  const weekdays = useMemo(() => weekdayLabels(locale), [locale])

  // Mês passado não se agenda: o botão de voltar morre no mês corrente.
  const atFirstMonth =
    month.getFullYear() === today.getFullYear() && month.getMonth() === today.getMonth()

  const shiftMonth = useCallback((delta: number) => {
    setMonth((m) => new Date(m.getFullYear(), m.getMonth() + delta, 1))
  }, [])

  // Horários do dia escolhido. Só busca no passo do calendário: no primeiro
  // passo a pessoa ainda pode trocar de profissional, e cada troca custaria uma
  // consulta que ela não pediu.
  useEffect(() => {
    if (step !== "when" || !proId) return
    let cancelled = false
    setLoadingSlots(true)
    setTime(null)
    loadSlotsForDate(proId, date, false)
      .then((list) => {
        if (!cancelled) setSlots(list)
      })
      .catch(() => {
        if (!cancelled) setSlots([])
      })
      .finally(() => {
        if (!cancelled) setLoadingSlots(false)
      })
    return () => {
      cancelled = true
    }
  }, [step, proId, date])

  /**
   * A régua do cadastro de quem não tem conta — ESPELHO da do backend.
   *
   * Ela não decide nada: quem recusa continua sendo o servidor. Serve para a
   * pessoa saber ANTES de apertar, em vez de descobrir por um erro vermelho
   * depois de ter escolhido serviço, dia e hora.
   */
  //
  // ⚠️ A régua antiga tinha perdido as barras invertidas (`[^s@]` em vez de
  // `[^\s@]`) e recusava QUALQUER e-mail com a letra "s" — gmail incluso. Era
  // isso que travava o agendamento. Agora o e-mail é opcional (mig 315) e o
  // obrigatório é o WhatsApp, com ou sem conta.
  const guestEmailTrim = guestEmail.trim()
  const guestReady =
    guestName.trim().length >= 2 &&
    (guestEmailTrim === "" || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(guestEmailTrim))
  const whatsappDigits = whatsapp.replace(/\D/g, "")
  const whatsappReady = whatsappDigits.length >= 10 && whatsappDigits.length <= 13

  const confirm = useCallback(async () => {
    if (!service || !proId || !time) return
    const token = getToken()
    // Sem conta, o nome é obrigatório (quem atende sabe quem vai sentar na
    // cadeira); o e-mail, se vier, precisa ser válido.
    if (!token && !guestReady) {
      setError(t("guestNeededV2", "Informe o seu nome (e, se quiser, um e-mail válido) para confirmar."))
      return
    }
    if (!whatsappReady) {
      setError(t("whatsappNeeded", "Informe o seu WhatsApp com DDD para confirmar."))
      return
    }
    if (!payMode) {
      setError(t("payModeNeeded", "Escolha como você prefere pagar."))
      return
    }
    setSending(true)
    setError(null)
    try {
      const res = await fetch(`/api/public/profile/${proId}/bookings`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          // ⚠️ O cabeçalho só vai quando existe. `Bearer null` é token
          // inválido — o backend o ignoraria e seguiria anônimo, mas mandar
          // lixo em cabeçalho de autorização é como um dia alguém aperta o
          // gate errado olhando para o log.
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          booking_date: date,
          start_time: time,
          id_profile_service: service.id_profile_service,
          client_whatsapp: whatsappDigits,
          id_community: communityId,
          payment_mode: payMode,
          ...(payerDoc.replace(/\D/g, "") ? { client_document: payerDoc.replace(/\D/g, "") } : {}),
          // Com sessão, nome e e-mail saem da CONTA, no servidor — mandá-los
          // daqui seria oferecer a quem está logado um jeito de marcar em nome
          // de outra pessoa.
          ...(token
            ? {}
            : { client_name: guestName.trim(), ...(guestEmailTrim ? { client_email: guestEmailTrim } : {}) }),
        }),
      })
      const data = await res.json()
      if (res.ok && data.checkout_url) {
        // O sinal é cobrado no fluxo que já existe — esta tela não inventa
        // pagamento nenhum.
        window.location.href = data.checkout_url
        return
      }
      // Balcão: a reserva já está valendo e quem atende já foi avisado. Não há
      // checkout para onde ir, então o "deu certo" é dito aqui.
      if (res.ok && data.booking) {
        setDone({ date, time })
        return
      }
      if (data?.code === "buyer_document") setDocNeeded(true)
      setError(data.error || t("bookError", "Não foi possível concluir o agendamento."))
    } catch {
      setError(t("bookError", "Não foi possível concluir o agendamento."))
    } finally {
      setSending(false)
    }
  }, [
    service,
    proId,
    time,
    date,
    whatsappDigits,
    whatsappReady,
    communityId,
    payMode,
    guestReady,
    guestName,
    guestEmailTrim,
    payerDoc,
    t,
  ])

  const canAdvance = step === "choose" ? !!service && !!proId : step === "when" ? !!time : true

  const stepTitles = [
    t("step1", "O que e com quem"),
    t("step2", "Quando"),
    t("step3", "Confirmar"),
  ]
  const stepIndex = step === "choose" ? 0 : step === "when" ? 1 : 2

  return (
    <div
      className="fl-sharp min-h-[100dvh]"
      style={{ background: theme.background, color: theme.textPrimary }}
    >
      <header
        className="border-b-2 px-5 py-4 md:px-10"
        style={{ background: theme.surface, borderColor: theme.background }}
      >
        <div className="mx-auto flex w-full max-w-4xl items-center justify-between gap-4">
          <Link
            href={homeHref}
            className="inline-flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-[0.14em]"
            style={{ color: theme.textSecondary }}
          >
            <ArrowLeft className="h-4 w-4" />
            {t("back", "Voltar ao site")}
          </Link>
          <span
            className="fl-display text-lg leading-none tracking-[0.12em]"
            style={{ color: theme.primary }}
          >
            {config.siteName}
          </span>
        </div>
      </header>

      <main className="mx-auto w-full max-w-4xl px-5 py-10 md:px-10 md:py-16">
        {/* Os três passos ficam à vista o tempo todo: quem agenda quer saber
            quanto falta antes de começar. */}
        <ol className="mb-10 flex flex-wrap items-center gap-3">
          {stepTitles.map((label, i) => (
            <li key={label} className="flex items-center gap-3">
              {i > 0 && (
                <span
                  aria-hidden
                  className="h-px w-6"
                  style={{ background: theme.textSecondary }}
                />
              )}
              <span
                className="flex items-center gap-2 border-2 px-3 py-1.5 text-[10px] font-extrabold uppercase tracking-[0.14em]"
                style={
                  i === stepIndex
                    ? { background: theme.primary, color: theme.background, borderColor: theme.background }
                    : {
                        borderColor: i < stepIndex ? theme.primary : theme.textSecondary,
                        color: i < stepIndex ? theme.primary : theme.textSecondary,
                      }
                }
              >
                {i < stepIndex && <Check className="h-3 w-3" />}
                {label}
              </span>
            </li>
          ))}
        </ol>

        {/* ─── Passo 1: serviço + profissional ───────────────────────────── */}
        {step === "choose" && (
          <div className="space-y-10">
            <section>
              <h2 className="fl-display text-3xl leading-none md:text-4xl">
                {t("serviceTitle", "Escolha o serviço")}
              </h2>
              {/* `visibleServices` e não `services`: com tudo sob orçamento (ou
                  com um profissional escolhido que não tem serviço), a lista
                  filtrada fica vazia e a grade sairia em branco, sem dizer nada. */}
              {visibleServices.length === 0 ? (
                <p className="mt-4 text-sm" style={{ color: theme.textSecondary }}>
                  {t("noServices", "Ainda não há serviços cadastrados para agendar.")}
                </p>
              ) : (
                <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
                  {visibleServices.map((s) => {
                    const price = money(s.price_amount, locale)
                    const dur = duration(s.duration_minutes, t("hour", "h"), t("min", "min"))
                    const selected = s.id_profile_service === serviceId
                    return (
                      <button
                        key={s.id_profile_service}
                        type="button"
                        onClick={() => {
                          setServiceId(selected ? null : s.id_profile_service)
                          // Escolher o serviço já diz com quem é: o dono dele.
                          if (!selected && s.provider_profile_id) {
                            setProId(s.provider_profile_id)
                          }
                        }}
                        className="flex items-start gap-4 border-2 p-4 text-left"
                        style={{
                          background: theme.surface,
                          borderColor: selected ? theme.primary : "#0B0B0D",
                          boxShadow: selected ? `4px 4px 0 0 ${theme.primary}` : undefined,
                        }}
                      >
                        {s.image_url && (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={s.image_url}
                            alt={s.name}
                            loading="lazy"
                            className="h-16 w-16 shrink-0 border-2 border-[#0B0B0D] object-cover"
                          />
                        )}
                        <span className="min-w-0 flex-1">
                          <span className="block text-sm font-extrabold uppercase tracking-[0.06em]">
                            {s.name}
                          </span>
                          {s.description && (
                            <span
                              className="mt-1 block text-xs leading-relaxed"
                              style={{ color: theme.textSecondary }}
                            >
                              {s.description}
                            </span>
                          )}
                          <span className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
                            {price && (
                              <span className="fl-display text-lg leading-none" style={{ color: theme.primary }}>
                                {price}
                              </span>
                            )}
                            {dur && (
                              <span
                                className="inline-flex items-center gap-1 text-[11px] font-extrabold uppercase tracking-[0.1em]"
                                style={{ color: theme.textSecondary }}
                              >
                                <Clock className="h-3 w-3" />
                                {dur}
                              </span>
                            )}
                          </span>
                        </span>
                      </button>
                    )
                  })}
                </div>
              )}
            </section>

            {/* Com uma pessoa só, a escolha não existe — mostrar uma lista de um
                seria pedir uma decisão que já está tomada. */}
            {professionals.length > 1 && (
              <section>
                <h2 className="fl-display text-3xl leading-none md:text-4xl">
                  {t("professionalTitle", "Com quem")}
                </h2>
                <div className="mt-5 flex flex-wrap gap-4">
                  {visibleProfessionals.map((p) => {
                    const selected = p.id_profile === proId
                    return (
                      <button
                        key={p.id_profile}
                        type="button"
                        onClick={() => {
                          const next = selected ? null : p.id_profile
                          setProId(next)
                          // Trocar de pessoa larga o serviço que era de outra.
                          if (next && service && service.provider_profile_id !== next) {
                            setServiceId(null)
                          }
                        }}
                        className="flex items-center gap-3 border-2 p-3 text-left"
                        style={{
                          background: theme.surface,
                          borderColor: selected ? theme.primary : "#0B0B0D",
                          boxShadow: selected ? `4px 4px 0 0 ${theme.primary}` : undefined,
                        }}
                      >
                        {p.avatar_url ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={p.avatar_url}
                            alt={p.name}
                            loading="lazy"
                            data-avatar
                            className="h-12 w-12 shrink-0 rounded-full object-cover"
                          />
                        ) : (
                          <span
                            data-avatar
                            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border-2"
                            style={{ borderColor: theme.primary, color: theme.primary }}
                          >
                            <UserRound className="h-5 w-5" />
                          </span>
                        )}
                        <span>
                          <span className="block text-sm font-extrabold">{p.name}</span>
                          <span
                            className="block text-[11px] font-extrabold uppercase tracking-[0.12em]"
                            style={{ color: theme.textSecondary }}
                          >
                            {p.profession || t("professionalFallback", "Profissional")}
                          </span>
                        </span>
                      </button>
                    )
                  })}
                </div>
              </section>
            )}
          </div>
        )}

        {/* ─── Passo 2: o calendário de verdade ──────────────────────────
            Mês inteiro à esquerda, horários do dia escolhido à direita, lado a
            lado. A fita de sete dias que existia aqui antes não tinha como
            andar de mês, então quem procurava uma data adiante ficava clicando
            na seta sem nunca ver "outubro". Uma escolha, um controle: a fita
            saiu em vez de conviver com a grade.

            A grade é desenhada aqui, e não com o `AgendaMonthCalendar` do
            painel do dono: aquele é react-day-picker com CSS próprio e conta
            agendamentos por dia — coisas que este site não tem e que não
            aceitam a paleta editável da comunidade. */}
        {step === "when" && (
          <section>
            <h2 className="fl-display text-3xl leading-none md:text-4xl">
              {t("whenTitle", "Escolha o dia e a hora")}
            </h2>

            <div className="mt-6 grid gap-6 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
              {/* ── Quadro do mês ── */}
              <div
                className="border-2 p-4"
                style={{ background: theme.surface, borderColor: "#0B0B0D" }}
              >
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => shiftMonth(-1)}
                    disabled={atFirstMonth}
                    aria-label={t("prevMonth", "Mês anterior")}
                    className="border-2 p-1.5 disabled:opacity-30"
                    style={{ borderColor: theme.textSecondary }}
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <span className="text-[11px] font-extrabold uppercase tracking-[0.14em]">
                    {new Intl.DateTimeFormat(locale, { month: "long", year: "numeric" }).format(month)}
                  </span>
                  <button
                    type="button"
                    onClick={() => shiftMonth(1)}
                    aria-label={t("nextMonth", "Próximo mês")}
                    className="border-2 p-1.5"
                    style={{ borderColor: theme.textSecondary }}
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>

                <div
                  className="mt-4 grid grid-cols-7 gap-1 text-center text-[10px] font-extrabold uppercase tracking-[0.08em]"
                  style={{ color: theme.textSecondary }}
                >
                  {weekdays.map((w, i) => (
                    <span key={i}>{w}</span>
                  ))}
                </div>

                <div className="mt-1 grid grid-cols-7 gap-1">
                  {cells.map((d, i) => {
                    if (!d) return <span key={`x${i}`} aria-hidden />
                    const iso = dateOnly(d)
                    const past = d < today
                    const selected = iso === date
                    return (
                      <button
                        key={iso}
                        type="button"
                        disabled={past}
                        onClick={() => setDate(iso)}
                        aria-pressed={selected}
                        className="border-2 py-2 text-sm font-extrabold disabled:cursor-default disabled:opacity-25"
                        style={{
                          background: selected ? theme.primary : "transparent",
                          color: selected ? theme.background : theme.textPrimary,
                          borderColor: selected ? "#0B0B0D" : "transparent",
                        }}
                      >
                        {d.getDate()}
                      </button>
                    )
                  })}
                </div>
              </div>

              {/* ── Horários do dia escolhido ── */}
              <div
                className="border-2 p-4"
                style={{ background: theme.surface, borderColor: "#0B0B0D" }}
              >
                <div className="flex items-center gap-2">
                  <Clock className="h-4 w-4" style={{ color: theme.primary }} />
                  <span className="text-[11px] font-extrabold uppercase tracking-[0.14em]">
                    {t("pickTime", "Escolha um horário")}
                  </span>
                </div>
                <p className="mt-1 text-xs" style={{ color: theme.textSecondary }}>
                  {new Intl.DateTimeFormat(locale, {
                    weekday: "long",
                    day: "numeric",
                    month: "long",
                  }).format(new Date(`${date}T12:00:00`))}
                </p>

                <div className="mt-4">
                  {loadingSlots ? (
                    <p
                      className="flex items-center gap-2 text-sm"
                      style={{ color: theme.textSecondary }}
                    >
                      <Loader2 className="h-4 w-4 animate-spin" />
                      {t("loadingSlots", "Consultando a agenda...")}
                    </p>
                  ) : slots.length === 0 ? (
                    <p className="text-sm" style={{ color: theme.textSecondary }}>
                      {t("noSlots", "Sem horário livre neste dia. Tente outro.")}
                    </p>
                  ) : (
                    <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                      {slots.map((s) => {
                        const label = normalizeLabel(s.start)
                        const selected = label === time
                        return (
                          <button
                            key={label}
                            type="button"
                            onClick={() => setTime(label)}
                            className="border-2 px-2 py-2.5 text-sm font-extrabold"
                            style={{
                              background: selected ? theme.primary : "transparent",
                              color: selected ? theme.background : theme.textPrimary,
                              borderColor: "#0B0B0D",
                            }}
                          >
                            {label}
                          </button>
                        )
                      })}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </section>
        )}

        {/* ─── Passo 3: confirmação ──────────────────────────────────────── */}
        {step === "confirm" && service && professional && time && (
          <section>
            <h2 className="fl-display text-3xl leading-none md:text-4xl">
              {t("confirmTitle", "Confirme seu horário")}
            </h2>

            <dl
              className="mt-6 border-2 p-5"
              style={{ background: theme.surface, borderColor: "#0B0B0D" }}
            >
              {[
                { icon: Check, term: t("summaryService", "Serviço"), value: service.name },
                {
                  icon: UserRound,
                  term: professional.profession || t("professionalFallback", "Profissional"),
                  value: professional.name,
                },
                {
                  icon: CalendarDays,
                  term: t("summaryWhen", "Quando"),
                  value: `${new Intl.DateTimeFormat(locale, {
                    weekday: "long",
                    day: "numeric",
                    month: "long",
                  }).format(new Date(`${date}T12:00:00`))} · ${time}`,
                },
              ].map((row) => (
                <div key={row.term} className="flex items-center gap-3 py-2">
                  <row.icon className="h-4 w-4 shrink-0" style={{ color: theme.primary }} />
                  <dt
                    className="w-28 shrink-0 text-[11px] font-extrabold uppercase tracking-[0.12em]"
                    style={{ color: theme.textSecondary }}
                  >
                    {row.term}
                  </dt>
                  <dd className="text-sm font-extrabold">{row.value}</dd>
                </div>
              ))}
              {money(service.price_amount, locale) && (
                <div className="flex items-center gap-3 border-t-2 pt-3" style={{ borderColor: theme.background }}>
                  <span
                    className="w-28 shrink-0 text-[11px] font-extrabold uppercase tracking-[0.12em]"
                    style={{ color: theme.textSecondary }}
                  >
                    {t("summaryPrice", "Valor")}
                  </span>
                  <span className="fl-display text-2xl leading-none" style={{ color: theme.primary }}>
                    {money(service.price_amount, locale)}
                  </span>
                </div>
              )}
            </dl>


            {/* ─── Quem está agendando ─────────────────────────────────────
                Só para quem não tem conta. Com sessão, nome e e-mail saem do
                cadastro no servidor — e pedi-los de novo seria oferecer um
                jeito de marcar em nome de outra pessoa. */}
            {logged === false && (
              <>
                <p className="mt-6 text-xs leading-relaxed" style={{ color: theme.textSecondary }}>
                  {t("guestIntro", "Não precisa criar conta. Só precisamos saber quem vai ser atendido.")}
                </p>

                <label className="mt-6 block">
                  <span
                    className="block text-[11px] font-extrabold uppercase tracking-[0.12em]"
                    style={{ color: theme.textSecondary }}
                  >
                    {t("guestNameLabel", "Seu nome")}
                  </span>
                  <input
                    value={guestName}
                    onChange={(e) => setGuestName(e.target.value)}
                    autoComplete="name"
                    placeholder={t("guestNamePlaceholder", "Nome e sobrenome")}
                    className="mt-2 w-full border-2 px-3 py-3 text-sm outline-none"
                    style={{
                      background: theme.background,
                      borderColor: "#0B0B0D",
                      color: theme.textPrimary,
                    }}
                  />
                </label>

                <label className="mt-6 block">
                  <span
                    className="block text-[11px] font-extrabold uppercase tracking-[0.12em]"
                    style={{ color: theme.textSecondary }}
                  >
                    {t("guestEmailLabelOptional", "Seu e-mail (opcional)")}
                  </span>
                  <input
                    value={guestEmail}
                    onChange={(e) => setGuestEmail(e.target.value)}
                    type="email"
                    inputMode="email"
                    autoComplete="email"
                    placeholder="voce@email.com"
                    className="mt-2 w-full border-2 px-3 py-3 text-sm outline-none"
                    style={{
                      background: theme.background,
                      borderColor: "#0B0B0D",
                      color: theme.textPrimary,
                    }}
                  />
                </label>
              </>
            )}
            <label className="mt-6 block">
              <span
                className="block text-[11px] font-extrabold uppercase tracking-[0.12em]"
                style={{ color: theme.textSecondary }}
              >
                {t("whatsappLabelRequired", "Seu WhatsApp")}
              </span>
              <input
                value={whatsapp}
                onChange={(e) => setWhatsapp(e.target.value)}
                inputMode="tel"
                autoComplete="tel"
                required
                placeholder="(11) 90000-0000"
                className="mt-2 w-full border-2 px-3 py-3 text-sm outline-none"
                style={{
                  background: theme.background,
                  borderColor: "#0B0B0D",
                  color: theme.textPrimary,
                }}
              />
            </label>
            {docNeeded && (
              <label className="mt-4 block">
                <span
                  className="block text-[11px] font-extrabold uppercase tracking-[0.12em]"
                  style={{ color: theme.textSecondary }}
                >
                  {t("payerCpfLabel", "CPF de quem vai pagar o Pix")}
                </span>
                <input
                  value={payerDoc}
                  onChange={(e) => setPayerDoc(e.target.value)}
                  inputMode="numeric"
                  autoComplete="off"
                  placeholder="000.000.000-00"
                  className="mt-2 w-full border-2 px-3 py-3 text-sm outline-none"
                  style={{
                    background: theme.background,
                    borderColor: "#0B0B0D",
                    color: theme.textPrimary,
                  }}
                />
              </label>
            )}

            {/* ─── Como pagar ──────────────────────────────────────────────
                ⚠️ VEM DEPOIS DOS DADOS e NADA vem marcado (pedido do Alex,
                2026-10-31): primeiro quem é, depois como paga — e a escolha é
                um clique consciente; "Confirmar" só destrava depois dele.
                Contraste forte de propósito: borda clara, ícone e marcador nos
                dois, e o escolhido aceso com sombra dura.
                Os dois caminhos são diferentes em natureza: pagar agora
                GARANTE o horário; o balcão é um acordo. */}
            <fieldset className="mt-8">
              <legend
                className="block text-sm font-extrabold uppercase tracking-[0.12em]"
                style={{ color: theme.textPrimary }}
              >
                {t("payModeLabel", "Como você prefere pagar")}
              </legend>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                {([
                  {
                    key: "now" as const,
                    Icon: CreditCard,
                    title: t("payNowTitle", "Pagar agora"),
                    desc: t(
                      "payNowDescMp",
                      "Pix ou cartão pelo Mercado Pago. O horário fica reservado na hora."
                    ),
                  },
                  {
                    key: "on_site" as const,
                    Icon: Store,
                    title: t("payOnSiteTitle", "Pagar no balcão"),
                    desc: t("payOnSiteDesc", "O horário fica marcado e você paga no atendimento."),
                  },
                ]).map((opt) => {
                  const active = payMode === opt.key
                  return (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => { setPayMode(opt.key); setError(null) }}
                      aria-pressed={active}
                      className="flex items-start gap-3 border-2 px-4 py-4 text-left transition-transform"
                      style={{
                        background: active ? theme.primary : theme.surface,
                        color: active ? theme.background : theme.textPrimary,
                        borderColor: active ? "#0B0B0D" : theme.textPrimary,
                        boxShadow: active ? `4px 4px 0 0 ${theme.textPrimary}` : "none",
                        transform: active ? "translate(-2px, -2px)" : "none",
                      }}
                    >
                      {/* Marcador quadrado: vazio = ainda não escolhido. */}
                      <span
                        aria-hidden
                        className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center border-2"
                        style={{
                          borderColor: active ? theme.background : theme.textPrimary,
                          background: active ? theme.background : "transparent",
                        }}
                      >
                        {active && <Check className="h-3.5 w-3.5" style={{ color: theme.primary }} />}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-2 text-base font-extrabold uppercase tracking-[0.08em]">
                          <opt.Icon className="h-4 w-4 shrink-0" /> {opt.title}
                        </span>
                        <span className="mt-1 block text-sm leading-snug" style={{ opacity: active ? 0.9 : 0.85 }}>
                          {opt.desc}
                        </span>
                      </span>
                    </button>
                  )
                })}
              </div>
            </fieldset>

            <p
              className="mt-4 text-xs leading-relaxed"
              style={{ color: payMode ? theme.textSecondary : theme.textPrimary, fontWeight: payMode ? undefined : 700 }}
            >
              {!payMode
                ? t("payModePick", "Escolha uma das duas opções acima para continuar.")
                : payMode === "on_site"
                ? t(
                    "onSiteNote",
                    "Ao confirmar, o horário fica marcado e quem atende é avisado na hora. O pagamento é feito no atendimento."
                  )
                : t(
                    "payNowNoteMp",
                    "Ao confirmar, você vai para o Mercado Pago e paga o valor do serviço por Pix ou cartão. Aprovado o pagamento, o horário é seu."
                  )}
            </p>

            {/* ⚠️ ISTO DEIXOU DE SER A ÚNICA SAÍDA e virou preferência.
                Antes, no domínio próprio, quem não estava logado NÃO CONSEGUIA
                agendar: o `/login` da Freelandoo não é alcançável ali e a
                sessão é por origem. Agora agendar não exige conta — o que este
                link preserva é só o que a conta dá a mais: a reserva aparecer
                em "meus agendamentos" de quem já é da casa. */}
            {platformBookingUrl && logged === false && (
              <p className="mt-6 text-xs leading-relaxed" style={{ color: theme.textSecondary }}>
                {t("hasAccountPrefix", "Já tem conta na Freelandoo?")}{" "}
                <a href={platformBookingUrl} className="underline" style={{ color: theme.primary }}>
                  {t("finishOnPlatform", "Terminar na Freelandoo")}
                </a>
              </p>
            )}
          </section>
        )}

        {error && (
          <p
            className="mt-6 border-2 px-4 py-3 text-sm"
            style={{ borderColor: "#EF4444", color: "#FCA5A5", background: theme.surface }}
          >
            {error}
          </p>
        )}

        {/* ─── Balcão: o fim da linha é aqui ──────────────────────────────
            Sem cobrança não há checkout para onde ir. Se a tela não disser que
            deu certo, a pessoa aperta de novo — e o horário seguinte também
            some da agenda de quem atende. */}
        {done && (
          <section
            className="mt-8 border-2 p-6"
            style={{ background: theme.surface, borderColor: theme.primary }}
          >
            <h2 className="fl-display text-2xl leading-none md:text-3xl">
              {t("doneTitle", "Horário marcado")}
            </h2>
            <p className="mt-3 text-sm leading-relaxed" style={{ color: theme.textPrimary }}>
              {new Intl.DateTimeFormat(locale, {
                weekday: "long",
                day: "numeric",
                month: "long",
              }).format(new Date(`${done.date}T12:00:00`))}{" "}
              · {done.time}
            </p>
            <p className="mt-3 text-xs leading-relaxed" style={{ color: theme.textSecondary }}>
              {t(
                "doneOnSiteNote",
                "Quem atende já foi avisado. O pagamento é feito no atendimento."
              )}
            </p>
            <Link
              href={homeHref}
              className="mt-6 inline-block border-2 px-8 py-4 text-sm font-extrabold uppercase tracking-[0.14em]"
              style={{ background: theme.primary, color: theme.background, borderColor: "#0B0B0D" }}
            >
              {t("doneBack", "Voltar ao site")}
            </Link>
          </section>
        )}

        {/* ─── Navegação ─────────────────────────────────────────────────
            Some depois de a reserva de balcão ser feita: o "Voltar" levaria a
            pessoa a escolher outro horário sobre uma reserva que já existe. */}
        <div className={`mt-10 flex items-center justify-between gap-4${done ? " hidden" : ""}`}>
          <button
            type="button"
            onClick={() => setStep(step === "confirm" ? "when" : "choose")}
            className="border-2 px-6 py-3 text-xs font-extrabold uppercase tracking-[0.14em] disabled:opacity-30"
            style={{ borderColor: theme.textSecondary, color: theme.textSecondary }}
            disabled={step === "choose"}
          >
            {t("previous", "Voltar")}
          </button>

          {step === "confirm" ? (
            <button
              type="button"
              onClick={confirm}
              disabled={sending || !payMode}
              className="inline-flex items-center gap-2 border-2 px-8 py-4 text-sm font-extrabold uppercase tracking-[0.14em] disabled:opacity-50"
              style={{ background: theme.primary, color: theme.background, borderColor: "#0B0B0D" }}
            >
              {sending && <Loader2 className="h-4 w-4 animate-spin" />}
              {t("confirmCta", "Confirmar agendamento")}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setStep(step === "choose" ? "when" : "confirm")}
              disabled={!canAdvance}
              className="border-2 px-8 py-4 text-sm font-extrabold uppercase tracking-[0.14em] disabled:opacity-30"
              style={{ background: theme.primary, color: theme.background, borderColor: "#0B0B0D" }}
            >
              {t("next", "Próximo")}
            </button>
          )}
        </div>
      </main>
    </div>
  )
}
