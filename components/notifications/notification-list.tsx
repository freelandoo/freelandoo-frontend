"use client"

import Link from "next/link"
import { Heart, MessageSquare, UserPlus, Mail, ShieldCheck, ShieldAlert, KeyRound, Package, GraduationCap, CalendarCheck, ClipboardList, PackageSearch, Users, Gift, DollarSign, Clock, Building2, Bot, Truck, Scale, FileText, Ticket, Gamepad2, Server } from "lucide-react"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { useTranslations } from "@/components/i18n/I18nProvider"
import { cn } from "@/lib/utils"

type TFn = (key: string, fallback?: string) => string

export interface NotificationItem {
  id_notification: string
  type: string
  entity_type: string | null
  entity_id: string | null
  id_recipient_profile: string | null
  read_at: string | null
  created_at: string
  payload: Record<string, unknown>
  actor: {
    id_user: string | null
    username: string | null
    id_profile: string | null
    profile_display_name: string | null
    profile_avatar_url: string | null
  } | null
}

interface NotificationListProps {
  items: NotificationItem[]
  onMarkRead?: (id: string) => void
  emptyHint?: string
}

function relativeTime(iso: string, t: TFn) {
  const diff = Date.now() - new Date(iso).getTime()
  const m = Math.floor(diff / 60_000)
  if (m < 1) return t("now", "agora")
  if (m < 60) return `${m}${t("minuteSuffix", "min")}`
  const h = Math.floor(m / 60)
  if (h < 24) return `${h}${t("hourSuffix", "h")}`
  const d = Math.floor(h / 24)
  if (d < 7) return `${d}${t("daySuffix", "d")}`
  return `${Math.floor(d / 7)}${t("weekSuffix", "sem")}`
}

const PERM_KEYS: Record<string, [string, string]> = {
  can_view_feed: ["permViewFeed", "ver o feed"],
  can_post_feed: ["permPostFeed", "postar no feed"],
  can_use_bees: ["permUseBees", "usar Bees"],
  can_watch_courses: ["permWatchCourses", "assistir cursos"],
  can_sell_courses: ["permSellCourses", "vender cursos"],
  can_message: ["permMessage", "enviar mensagens"],
  can_receive_messages: ["permReceiveMessages", "receber mensagens"],
  can_use_global_chat: ["permGlobalChat", "chat global"],
  can_use_machine_chat: ["permMachineChat", "chat de enxames"],
}

function moneySuffix(payload: Record<string, unknown>): string {
  const cents = Number((payload as { amount_cents?: number })?.amount_cents)
  if (!Number.isFinite(cents) || cents <= 0) return ""
  return ` · R$ ${(cents / 100).toFixed(2).replace(".", ",")}`
}

/** O delivery grava `price_cents` (não `amount_cents`) no payload. */
function priceSuffix(payload: Record<string, unknown>): string {
  const cents = Number((payload as { price_cents?: number })?.price_cents)
  if (!Number.isFinite(cents) || cents <= 0) return ""
  return ` · R$ ${(cents / 100).toFixed(2).replace(".", ",")}`
}

function daysSuffix(base: string, payload: Record<string, unknown>, t: TFn): string {
  const d = Number((payload as { days_left?: number })?.days_left)
  if (!Number.isFinite(d) || d <= 0) return base
  const unit = d === 1 ? t("dayUnit", "dia") : t("daysUnit", "dias")
  return `${base} · ${d} ${unit}`
}

/**
 * Avisos do Meu Mundo (servidores do jogo S8/S11): o payload traz `key` (chave
 * de Notifications), `text` (pt, reserva) e `vars` ({nome}, {servidor}, {id}…).
 */
function keyedText(payload: Record<string, unknown>, t: TFn, allowed: readonly string[], fallbackKey: string): string {
  const p = payload as { key?: unknown; text?: unknown; vars?: Record<string, unknown> }
  const key = typeof p.key === "string" && allowed.includes(p.key) ? p.key : fallbackKey
  const raw = t(key, typeof p.text === "string" && p.text ? p.text : key)
  const vars = p.vars && typeof p.vars === "object" ? p.vars : {}
  return raw.replace(/\{(\w+)\}/g, (m, name: string) => {
    const v = vars[name]
    return v == null || v === "" ? m : String(v)
  })
}

const MM_VIGIA_KEYS = ["mmVigiaAlertCap", "mmVigiaAlertNoServer", "mmVigiaAlertStartTimeout", "mmVigiaAlertStopTimeout", "mmVigiaAlertFailure"] as const

function labelFor(item: NotificationItem, t: TFn) {
  const who = item.actor?.profile_display_name || item.actor?.username || t("someone", "Alguém")
  const sub = (key: string, fallback: string) => t(key, fallback).replace("{who}", who)
  switch (item.type) {
    case "product_sale": return t("productSale", "Você vendeu um produto") + moneySuffix(item.payload)
    case "course_sale": return t("courseSale", "Você vendeu um curso") + moneySuffix(item.payload)
    case "booking_received": return t("bookingReceived", "Novo agendamento recebido") + moneySuffix(item.payload)
    case "service_response_received": {
      const isCourse = (item.payload as { kind?: string })?.kind === "course"
      return isCourse
        ? sub("courseResponseReceived", "{who} respondeu seu pedido de curso")
        : sub("serviceResponseReceived", "{who} respondeu seu chamado")
    }
    case "product_response_new": {
      const seller = (item.payload as { seller_display_name?: string })?.seller_display_name || who
      return t("productResponseNew", "{who} respondeu seu pedido de produto").replace("{who}", seller)
    }
    case "product_request_new":
      return t("productRequestNew", "Novo pedido de produto compatível com você")
    case "clan_invite": {
      const clan = (item.payload as { preview?: string })?.preview
      return clan
        ? sub("clanInviteNamed", "{who} convidou você para o clan {clan}").replace("{clan}", clan)
        : sub("clanInvite", "{who} convidou você para um clan")
    }
    case "clan_member_joined":
      return sub("clanMemberJoined", "{who} entrou no seu clan")
    case "live_gift_received": {
      const giftName = (item.payload as { preview?: string })?.preview
      return giftName
        ? sub("liveGiftNamed", "{who} te enviou {gift} na live").replace("{gift}", giftName)
        : sub("liveGiftReceived", "{who} te enviou um presente na live")
    }
    // Condomínio (migs 196-199). target_label = "Bloco A · 101" ou "Vaga V1";
    // o id numérico do aviso/reivindicação viaja no payload, o entity_id é o
    // condomínio (a coluna é UUID).
    case "condo_claim_pending": {
      const target = (item.payload as { target_label?: string })?.target_label || ""
      return sub("condoClaimPending", "{who} reivindicou {target}").replace("{target}", target)
    }
    case "condo_claim_resolved": {
      const target = (item.payload as { target_label?: string })?.target_label || ""
      const approved = (item.payload as { status?: string })?.status === "approved"
      return (approved
        ? t("condoClaimApproved", "Sua reivindicação de {target} foi aprovada")
        : t("condoClaimRejected", "Sua reivindicação de {target} foi recusada")
      ).replace("{target}", target)
    }
    case "condo_notice_received": {
      const preview = (item.payload as { preview?: string })?.preview
      const base = t("condoNoticeReceived", "Novo aviso para sua unidade")
      return preview ? `${base}: ${preview}` : base
    }
    case "condo_poll_opened": {
      const preview = (item.payload as { preview?: string })?.preview
      const base = t("condoPollOpened", "Nova enquete no condomínio")
      return preview ? `${base}: ${preview}` : base
    }
    case "affiliate_commission_released":
      return t("affiliateCommission", "Comissão de afiliado confirmada") + moneySuffix(item.payload)
    case "subscription_expiring":
      return daysSuffix(t("subscriptionExpiring", "Sua assinatura está perto de expirar"), item.payload, t)
    case "premium_expiring":
      return daysSuffix(t("premiumExpiring", "Seu destaque (Premium) está perto de expirar"), item.payload, t)
    case "manifestation_expiring":
      return daysSuffix(t("manifestationExpiring", "Sua Manifestação está perto de expirar"), item.payload, t)
    case "whatsapp_quality_alert": {
      // O texto é montado AQUI, e não no backend, porque a notificação guarda o
      // evento CRU da Meta (`FLAGGED`, `ACCOUNT_RESTRICTION`) — frase gravada no
      // banco nasceria em português para sempre. Evento que a Meta inventar
      // depois cai na frase genérica em vez de aparecer em branco.
      const p = item.payload as { event?: string; status?: string }
      const event = String(p?.event || "").toUpperCase()
      if (event === "FLAGGED")
        return t("whatsappFlagged", "Seu número do WhatsApp foi sinalizado pela Meta")
      if (event === "DOWNGRADE")
        return t("whatsappDowngrade", "A qualidade do seu número do WhatsApp caiu")
      if (String(p?.status || "").toUpperCase() === "BANNED")
        return t("whatsappBanned", "Seu número do WhatsApp foi bloqueado pela Meta")
      if (String(p?.status || "").toUpperCase() === "RESTRICTED")
        return t("whatsappRestricted", "Seu número do WhatsApp está com restrições")
      return t("whatsappQuality", "Há um aviso da Meta sobre o seu número do WhatsApp")
    }
    // A cota do atendente de IA acabou (mig 263). O texto é montado aqui, a
    // partir do tier: grátis para amanhã, pago até o próximo ciclo.
    case "ai_quota_reached": {
      const tier = (item.payload as { tier?: string })?.tier
      return tier === "paid"
        ? t("aiQuotaPaid", "A cota de respostas do seu atendente de IA acabou")
        : t("aiQuotaFree", "Seu atendente de IA já atendeu as 2 pessoas grátis de hoje — assine para ele continuar")
    }
    // Delivery entre vizinhos (migs 248/266). O payload leva `price_cents` e o
    // nome da comunidade; a frase é montada aqui (o site fala três idiomas).
    // Até 2026-09-27 estes seis tipos caíam no `default` e o sino mostrava só
    // o nome de quem agiu, sem dizer o quê.
    case "delivery_opened":
      return sub("deliveryOpened", "{who} abriu um delivery na sua comunidade") + priceSuffix(item.payload)
    case "delivery_accepted":
      return sub("deliveryAccepted", "{who} aceitou o seu delivery — pague para a corrida começar")
    case "delivery_delivered":
      return sub("deliveryDelivered", "{who} marcou o seu delivery como entregue — confirme o recebimento")
    case "delivery_confirmed":
      return t("deliveryConfirmed", "Entrega confirmada — o valor foi para a sua carteira") + priceSuffix(item.payload)
    case "delivery_canceled":
      return t("deliveryCanceled", "Quem ia levar o seu delivery desistiu — o chamado voltou a ficar aberto")
    case "delivery_proposal":
      return sub("deliveryProposal", "{who} fez uma proposta no seu delivery") + priceSuffix(item.payload)
    // Garantia de 8 dias (trilho de custódia, A5).
    case "escrow_dispute_opened":
      return t("escrowDisputeOpened", "Um comprador contestou uma venda sua — responda em até 48 h")
    case "escrow_dispute_answered":
      return t("escrowDisputeAnswered", "O vendedor respondeu à sua contestação — a decisão sai em breve")
    case "escrow_dispute_decided":
      return (item.payload as { outcome?: string })?.outcome === "REFUND"
        ? t("escrowDisputeRefunded", "Contestação decidida: o valor foi devolvido ao comprador")
        : t("escrowDisputeReleased", "Contestação decidida: o valor foi liberado ao vendedor")
    // Comunidade paga no trilho de custódia (A13): o Pix do mês não debita sozinho.
    case "community_membership_due":
      return t("communityMembershipDue", "Sua mensalidade da comunidade vence em breve — pague o Pix para continuar")
    // Habitualidade do vendedor pessoa física (fiscal, B9).
    case "fiscal_habituality_alert":
      return t("fiscalHabitualityAlert", "Você vendeu bastante este mês como pessoa física. Se vender sempre, pode precisar abrir um MEI.")
    // NFS-e emitida ou cancelada (Projeto B, B12): número e valor vêm no payload.
    case "nfse_issued":
    case "nfse_canceled": {
      const p = item.payload as { number?: string; value_cents?: number }
      const cents = Number(p?.value_cents)
      const value = Number.isFinite(cents) && cents > 0 ? ` · R$ ${(cents / 100).toFixed(2).replace(".", ",")}` : ""
      const base = item.type === "nfse_canceled"
        ? t("nfseCanceled", "Sua nota fiscal nº {n} foi cancelada (compra estornada)")
        : t("nfseIssued", "Sua nota fiscal nº {n} foi emitida")
      return base.replace("{n}", String(p?.number || "-")) + value
    }
    // Eventos (E8, mig 769): o id do evento vem no payload; frase montada aqui.
    case "event_changed": {
      const p = item.payload as { title?: string; change?: string }
      const title = String(p?.title || "")
      const by: Record<string, [string, string]> = {
        cancelled: ["eventCancelled", "O evento “{title}” foi cancelado"],
        postponed: ["eventPostponed", "O evento “{title}” foi adiado"],
        scheduled: ["eventReconfirmed", "O evento “{title}” está confirmado de novo"],
        rescheduled: ["eventRescheduled", "O evento “{title}” mudou de data"],
      }
      const [k, fb] = by[String(p?.change)] || ["eventChangedGeneric", "O evento “{title}” mudou"]
      return t(k, fb).replace("{title}", title)
    }
    case "event_reminder":
      return t("eventReminder", "É amanhã: {title}").replace("{title}", String((item.payload as { title?: string })?.title || ""))
    case "event_friends_going": {
      const p = item.payload as { title?: string; count?: number }
      return t("eventFriendsGoing", "{n} amigos seus vão a “{title}”")
        .replace("{n}", String(p?.count ?? 2))
        .replace("{title}", String(p?.title || ""))
    }
    case "event_recommended":
      return t("eventRecommended", "Sugestão para você: {title}").replace("{title}", String((item.payload as { title?: string })?.title || ""))
    case "event_moderated": {
      const p = item.payload as { title?: string; approved?: boolean; note?: string | null }
      const title = String(p?.title || "")
      if (p?.approved) return t("eventApproved", "Seu evento “{title}” foi aprovado e está na agenda").replace("{title}", title)
      const base = t("eventRejected", "Seu evento “{title}” não foi aprovado").replace("{title}", title)
      return p?.note ? `${base}: ${p.note}` : base
    }
    case "like_received": return sub("likeReceived", "{who} curtiu seu portfólio")
    case "comment_received": return sub("commentReceived", "{who} comentou no seu portfólio")
    case "follow_received": return sub("followReceived", "{who} começou a seguir")
    case "message_received": return sub("messageReceived", "{who} mandou uma mensagem")
    case "supervised_message_received": return sub("supervisedMessageReceived", "Conta supervisionada recebeu uma mensagem de {who}")
    case "parental_permission_request": {
      const key = String((item.payload as { permission_key?: string })?.permission_key || "")
      const permEntry = PERM_KEYS[key]
      const what = permEntry ? t(permEntry[0], permEntry[1]) : (key || t("aPermission", "uma permissão"))
      return sub("permissionRequest", "{who} pediu permissão para {what}").replace("{what}", what)
    }
    case "mm_server_invite": return keyedText(item.payload, t, ["mmServerInviteNotice"], "mmServerInviteNotice")
    case "mm_vigia_alert": return keyedText(item.payload, t, MM_VIGIA_KEYS, "mmVigiaAlertFailure")
    default: return who
  }
}

function iconFor(type: string) {
  switch (type) {
    case "whatsapp_quality_alert": return <ShieldAlert className="h-3.5 w-3.5" />
    case "ai_quota_reached": return <Bot className="h-3.5 w-3.5" />
    case "delivery_opened":
    case "delivery_accepted":
    case "delivery_delivered":
    case "delivery_confirmed":
    case "delivery_canceled":
    case "delivery_proposal": return <Truck className="h-3.5 w-3.5" />
    case "escrow_dispute_opened":
    case "escrow_dispute_answered":
    case "escrow_dispute_decided":
    case "fiscal_habituality_alert": return <Scale className="h-3.5 w-3.5" />
    case "nfse_issued":
    case "nfse_canceled": return <FileText className="h-3.5 w-3.5" />
    case "community_membership_due": return <Users className="h-3.5 w-3.5" />
    case "event_changed":
    case "event_reminder":
    case "event_friends_going":
    case "event_recommended":
    case "event_moderated": return <Ticket className="h-3.5 w-3.5" />
    case "like_received": return <Heart className="h-3.5 w-3.5" />
    case "comment_received": return <MessageSquare className="h-3.5 w-3.5" />
    case "follow_received": return <UserPlus className="h-3.5 w-3.5" />
    case "message_received": return <Mail className="h-3.5 w-3.5" />
    case "supervised_message_received": return <ShieldCheck className="h-3.5 w-3.5" />
    case "parental_permission_request": return <KeyRound className="h-3.5 w-3.5" />
    case "product_sale": return <Package className="h-3.5 w-3.5" />
    case "course_sale": return <GraduationCap className="h-3.5 w-3.5" />
    case "booking_received": return <CalendarCheck className="h-3.5 w-3.5" />
    case "service_response_received": return <ClipboardList className="h-3.5 w-3.5" />
    case "product_response_new":
    case "product_request_new": return <PackageSearch className="h-3.5 w-3.5" />
    case "clan_invite":
    case "clan_member_joined": return <Users className="h-3.5 w-3.5" />
    case "live_gift_received": return <Gift className="h-3.5 w-3.5" />
    case "condo_claim_pending":
    case "condo_claim_resolved":
    case "condo_notice_received":
    case "condo_poll_opened": return <Building2 className="h-3.5 w-3.5" />
    case "affiliate_commission_released": return <DollarSign className="h-3.5 w-3.5" />
    case "subscription_expiring":
    case "premium_expiring":
    case "manifestation_expiring": return <Clock className="h-3.5 w-3.5" />
    case "mm_server_invite": return <Gamepad2 className="h-3.5 w-3.5" />
    case "mm_vigia_alert": return <Server className="h-3.5 w-3.5" />
    default: return null
  }
}

function hrefFor(item: NotificationItem): string {
  switch (item.type) {
    case "like_received":
    case "comment_received":
      return "/feed"
    case "follow_received":
      return item.actor?.username ? `/account` : "/account"
    case "message_received":
      return "/mensagens"
    // A aba do WhatsApp é onde ele vê o estado do número e pode desconectar.
    case "whatsapp_quality_alert":
      return "/mensagens?tab=os&os=whatsapp"
    // É lá que a cota aparece e os planos são assinados.
    case "ai_quota_reached":
      return "/account/atendente"
    case "supervised_message_received": {
      const minorId = (item.payload as { minor_user_id?: string })?.minor_user_id
      return minorId ? `/account/parental/${minorId}/messages` : "/account/parental"
    }
    case "parental_permission_request":
      return "/account/parental"
    case "product_sale":
    case "course_sale":
    case "booking_received":
      return "/pagamentos"
    case "service_response_received":
    case "product_response_new":
      return "/mensagens?tab=os"
    case "product_request_new":
      return "/mensagens?tab=os"
    case "clan_invite":
    case "clan_member_joined":
      return "/account/clans"
    case "live_gift_received":
      return "/account"
    case "condo_claim_pending":
    case "condo_claim_resolved":
    case "condo_notice_received":
    case "condo_poll_opened":
      // Sem id não há comunidade a abrir, e a vitrine `/comunidades` está órfã
      // desde 2026-09-08: cair nela seria dar de volta a porta que foi tirada.
      return item.entity_id ? `/comunidades/${item.entity_id}` : "/account"
    // O entity_id do delivery é a COMUNIDADE (o id da corrida vai no payload).
    case "delivery_opened":
    case "delivery_accepted":
    case "delivery_delivered":
    case "delivery_canceled":
    case "delivery_proposal":
      return item.entity_id ? `/comunidades/${item.entity_id}/delivery` : "/account"
    case "delivery_confirmed":
      return "/wallet"
    case "affiliate_commission_released":
      return "/wallet"
    // O vendedor responde em /recebimentos; a lista de compras do comprador chega com a venda (A8).
    case "escrow_dispute_opened":
    case "escrow_dispute_decided":
      return "/recebimentos"
    case "escrow_dispute_answered":
      return "/pagamentos"
    case "fiscal_habituality_alert":
      return "/recebimentos"
    case "nfse_issued":
    case "nfse_canceled":
      return "/wallet/carteira/notas-fiscais"
    case "community_membership_due":
      return item.entity_id ? `/comunidades/${item.entity_id}` : "/account"
    case "event_changed":
    case "event_reminder":
    case "event_friends_going":
    case "event_recommended":
    case "event_moderated": {
      const p = item.payload as { id_event?: number; approved?: boolean }
      const id = Number(p?.id_event)
      if (!Number.isInteger(id) || id <= 0) return "/eventos"
      // Recusado: o autor corrige em Meus cadastros (o evento não está no ar).
      return item.type === "event_moderated" && !p?.approved ? `/eventos/cadastros/${id}` : `/eventos/${id}`
    }
    case "subscription_expiring":
      return "/pagamentos"
    case "premium_expiring":
      return "/account"
    case "manifestation_expiring":
      return "/manifestacao"
    case "mm_server_invite": {
      // O convite (S8) vale 10 min; a entrada do jogo lê ?convite= e faz a troca.
      const token = (item.payload as { token?: string })?.token
      return token ? `/meu-mundo/admin?convite=${encodeURIComponent(token)}` : "/meu-mundo/admin"
    }
    case "mm_vigia_alert":
      return "/administracao"
    default:
      return "/account"
  }
}

function initials(name: string | null | undefined) {
  if (!name) return "?"
  return name.trim().split(/\s+/).slice(0, 2).map((p) => p[0]?.toUpperCase() || "").join("")
}

export function NotificationList({ items, onMarkRead, emptyHint }: NotificationListProps) {
  const t = useTranslations("Notifications")
  if (items.length === 0) {
    return (
      <div className="px-4 py-10 text-center text-sm text-[#9A938A]">{emptyHint ?? t("emptyShort", "Sem notificações.")}</div>
    )
  }
  return (
    <ul className="divide-y divide-[#F5F1E8]/[0.08]">
      {items.map((item) => {
        const isUnread = !item.read_at
        const name = item.actor?.profile_display_name || item.actor?.username || t("someone", "Alguém")
        return (
          <li key={item.id_notification}>
            <Link
              href={hrefFor(item)}
              onClick={() => isUnread && onMarkRead?.(item.id_notification)}
              className={cn(
                "flex items-center gap-3 px-4 py-3 transition hover:bg-[#F5F1E8]/[0.04]",
                isUnread && "bg-[#F2B705]/[0.06]"
              )}
            >
              <div className="relative">
                <Avatar className="h-10 w-10 ring-1 ring-[#F5F1E8]/15">
                  {item.actor?.profile_avatar_url && (
                    <AvatarImage src={item.actor.profile_avatar_url} alt={name} />
                  )}
                  <AvatarFallback className="bg-[#2a2212] text-xs font-semibold text-[#F5F1E8]/80">
                    {initials(name)}
                  </AvatarFallback>
                </Avatar>
                <span className="absolute -bottom-0.5 -right-0.5 flex h-5 w-5 items-center justify-center rounded-full bg-[#F2B705] text-[#1A1505] ring-2 ring-[#15120E]">
                  {iconFor(item.type)}
                </span>
              </div>
              <div className="min-w-0 flex-1">
                <p className="line-clamp-2 text-sm text-[#F5F1E8]/90">{labelFor(item, t)}</p>
                <p className="mt-0.5 text-[11px] text-[#9A938A]">{relativeTime(item.created_at, t)}</p>
              </div>
              {isUnread && (
                <span className="h-2 w-2 shrink-0 rounded-full bg-[#F2B705]" aria-hidden />
              )}
            </Link>
          </li>
        )
      })}
    </ul>
  )
}
