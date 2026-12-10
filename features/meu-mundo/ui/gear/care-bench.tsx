"use client"

// F5 (runas v2, 09/12/2026): bancada de manutenção — afiar, ajustar tensão, calibrar, recarga mágica, reparar e
// purificar, pela categoria da peça. O servidor decide o desgaste (só pela luta conferida, nunca por tempo) e o
// preço; a tela só mostra as peças vestidas, as duas medidas, o rendimento e o botão. No Ferreiro da Forja (aba
// do GearPanel) e no Arsenal (CareModal).

import { Loader2 } from "lucide-react"
import { useTranslations } from "@/components/i18n/I18nProvider"
import { gearCare, type GearBag, type GearCare, type GearCatalog, type GearInstance, type Receipt } from "../../data"
import { AetherButton, AetherModal } from "../kit/aether-modal"
import { AE } from "../kit/aether-tokens"
import { gearThumb, nameOf, type GearAction, type GearTr } from "./gear-card"
import { useWorkshop } from "./use-workshop"

const CARE_LABEL: Record<GearCare, string> = {
  sharpen: "Afiar",
  tension: "Ajustar tensão",
  calibrate: "Calibrar",
  recharge: "Recarga mágica",
  repair: "Reparar",
  purify: "Purificar",
}
export const careLabel = (care: GearCare, t: GearTr) => t(`careDo_${care}`, CARE_LABEL[care])

/** Abaixo disto a peça rende menos (o mesmo `floor` da regra; a tela lê de `durabilityRules` quando vem). */
const FLOOR = 40

function Meter({ label, value, floor }: { label: string; value: number; floor: number }) {
  const low = value < floor
  return (
    <div className="flex items-center gap-2 text-[12px]" style={{ color: AE.muted }}>
      <span className="w-16 shrink-0">{label}</span>
      <div className="relative h-2 flex-1" style={{ background: AE.well }} role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(value)} aria-label={label}>
        <div className="absolute inset-y-0 left-0" style={{ width: `${Math.max(0, Math.min(100, value))}%`, background: low ? AE.bad : value < 70 ? AE.goldSoft : AE.good }} />
        <div className="absolute inset-y-[-2px] w-px" style={{ left: `${floor}%`, background: AE.dim }} aria-hidden />
      </div>
      <span className="w-10 shrink-0 text-right tabular-nums" style={{ color: low ? AE.bad : AE.text }}>{Math.floor(value)}%</span>
    </div>
  )
}

export function CareBench({ catalog, bag, t, busy, act, at }: {
  catalog: GearCatalog; bag: GearBag; t: GearTr; busy: boolean; act: GearAction; at: "forja" | "arsenal"
}) {
  const byId = new Map(catalog.items.map((it) => [it.id, it]))
  const floor = bag.durabilityRules?.design?.floor ?? FLOOR
  const worn = (bag.instances || []).filter((x): x is GearInstance & { durability: NonNullable<GearInstance["durability"]> } => x.equippedHere && !!x.durability && byId.has(x.item))
  const total = worn.reduce((a, x) => a + x.durability.cost, 0)
  if (!worn.length) return <p className="py-8 text-center text-[13px]" style={{ color: AE.muted }}>{t("careNothing", "Nenhuma peça vestida para cuidar.")}</p>
  return (
    <div className="flex flex-col gap-3">
      <p className="text-[12px]" style={{ color: AE.muted }}>{t("careIntro", "As peças gastam só lutando. Abaixo de {f}% rendem menos (no máximo −25%); nunca quebram nem perdem nível, estrelas ou runas.").replace("{f}", String(floor))}</p>
      <ul className="flex flex-col gap-2">
        {worn.map((x) => {
          const it = byId.get(x.item)!
          const d = x.durability
          const thumb = gearThumb(it)
          return (
            <li key={x.id} className="flex items-center gap-3 p-2" style={{ background: AE.steel, boxShadow: AE.hard }}>
              <div className="grid h-14 w-14 shrink-0 place-items-center" style={{ background: AE.well }}>
                {thumb ? <div className="h-12 w-12 bg-contain bg-center bg-no-repeat" style={{ backgroundImage: `url(${thumb})` }} aria-hidden /> : null}
              </div>
              <div className="min-w-0 flex-1">
                <div className="truncate text-[14px]" style={{ color: AE.text }}>{nameOf(it, t)}</div>
                {d.edge != null && <Meter label={t("careEdge", "Afiação")} value={d.edge} floor={floor} />}
                <Meter label={t("careWear", "Estrutura")} value={d.wear} floor={floor} />
                {d.factor < 1 && <div className="text-[11px]" style={{ color: AE.bad }}>{t("careFactor", "Rendendo {p}%").replace("{p}", String(Math.round(d.factor * 100)))}</div>}
              </div>
              <AetherButton tone="secondary" className="!min-h-10 !px-3 !text-[16px]" disabled={busy || d.cost <= 0}
                onClick={() => void act(`care:${x.id}`, (token, key) => gearCare(token, key, { instance: x.id }, at), t("careDone", "Pronto: a peça voltou a 100%."))}>
                {d.cost > 0 ? `${careLabel(d.care, t)} · ${d.cost}` : t("careIntact", "Inteira")}
              </AetherButton>
            </li>
          )
        })}
      </ul>
      <div className="flex justify-center">
        <AetherButton disabled={busy || total <= 0} onClick={() => void act("care:all", (token, key) => gearCare(token, key, { all: true }, at), t("careDoneAll", "Pronto: tudo voltou a 100%."))}>
          {total > 0 ? t("careAll", "Cuidar de tudo · {c} moedas").replace("{c}", String(total)) : t("careAllIntact", "Tudo inteiro")}
        </AetherButton>
      </div>
    </div>
  )
}

/** Arsenal: a mesma bancada num modal próprio (o Arsenal não tem GearPanel). */
export function CareModal({ onClose, onReceipt }: { onClose: () => void; onReceipt?: (receipt: Receipt) => void }) {
  const t = useTranslations("MeuMundo") as GearTr
  const { catalog, bag, busy, message, error, load, act } = useWorkshop(t, onReceipt)
  return (
    <AetherModal title={t("careTitle", "Manutenção")} eyebrow={bag ? t("gearHeader", "Nível {lv} · {c} moedas").replace("{lv}", String(bag.level)).replace("{c}", String(bag.coins)) : undefined} onClose={onClose} width={560}>
      {!catalog || !bag
        ? <div className="grid min-h-48 place-items-center" style={{ color: AE.muted }}>{error ? <AetherButton onClick={() => void load()}>{t("forgeReload", "Tentar abrir novamente")}</AetherButton> : <Loader2 className="h-6 w-6 animate-spin" aria-label={t("gearLoading", "Carregando…")} />}</div>
        : <CareBench catalog={catalog} bag={bag} t={t} busy={!!busy} act={act} at="arsenal" />}
      {message && <p role="status" className="mt-3 text-center text-[13px]" style={{ color: AE.goldSoft }}>{message}</p>}
    </AetherModal>
  )
}
