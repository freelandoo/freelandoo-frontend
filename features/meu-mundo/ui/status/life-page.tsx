// features/meu-mundo/ui/status/life-page.tsx — a aba VIDA do STATUS (status premium, 10/12/2026).
// S1 (casco): provisória, só com a idade pela experiência (o AgePlate que morava na Ficha e no
// Registro). A página definitiva (expectativa original × atual, vida restante, frutos ancestrais,
// gráfico) chega na S5 com a longevidade do servidor.

import type { ReactNode } from "react"
import type { LifeFull } from "../../types"
import { EVO, archivo, teko } from "./evo-skin"
import { MM } from "../hud/tokens"
import type { PageProps } from "./status-pages"

type Tr = (key: string, fallback: string) => string

function Plate({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="p-3" style={{ background: MM.card, border: `1px solid ${MM.border}` }}>
      <h3 className={`${teko.className} mb-1.5 text-[18px] font-semibold uppercase leading-none tracking-[0.08em]`} style={{ color: EVO.douradoClaro }}>
        {title}
      </h3>
      {children}
    </section>
  )
}

/**
 * IDADE PELA EXPERIÊNCIA (03/12/2026, regra do Alex): jovem → adulto → velho pelo que ele vive e luta
 * (dias + vitórias ÷ 20). Velho = perto da morte (pede a criogenia); chegou lá com ≥ 20 vitórias por
 * dia = SELO DE QUALIDADE, que vale mais na mistura. Servidor antigo não manda `age`: nada aparece.
 */
export function AgePlate({ life, t }: { life: LifeFull; t: Tr }) {
  const a = life.character.age
  if (!a) return null
  const stage = a.stage === "old" ? t("agOld", "Velho") : a.stage === "adult" ? t("agAdult", "Adulto") : t("agYoung", "Jovem")
  const next = a.stage === "young" ? a.adultAt : a.oldAt
  const pct = Math.max(0, Math.min(100, Math.round((100 * a.days) / Math.max(1, next))))
  return (
    <Plate title={t("agTitle", "Idade pela experiência")}>
      <div className={`${archivo.className} text-[14px] leading-snug`} style={{ color: EVO.branco }}>
        <div className="flex items-center justify-between gap-2">
          <span className="font-semibold uppercase">{stage}</span>
          {a.quality && (
            <span className="px-2 py-0.5 text-[12px] font-bold uppercase" style={{ background: EVO.douradoClaro, color: "#000" }}>
              {t("agSeal", "Selo de qualidade")}
            </span>
          )}
        </div>
        {a.stage !== "old" && (
          <>
            <div className="mt-1.5 h-1.5 w-full bg-white/10">
              <div className="h-full" style={{ width: `${pct}%`, background: EVO.douradoClaro }} />
            </div>
            <p className="mt-1.5" style={{ color: EVO.mudo }}>
              {(a.stage === "young" ? t("agToAdult", "{d} de {n} dias para virar adulto") : t("agToOld", "{d} de {n} dias para ficar velho"))
                .replace("{d}", String(Math.floor(a.days)))
                .replace("{n}", String(next))}
            </p>
            <p className="mt-1" style={{ color: EVO.mudo }}>
              {t("agRule", "Cada dia conta 1 e cada {w} vitórias contam mais 1. Chegar a velho com {w} vitórias por dia dá o selo de qualidade.").replace(/{w}/g, String(a.dayWins))}
            </p>
          </>
        )}
        {a.stage === "old" && (
          <p className="mt-1 font-semibold" style={{ color: EVO.perigo }}>
            {t("agNearDeath", "Pode morrer a qualquer momento: leve para a criogenia.")}
          </p>
        )}
        <p className="mt-1" style={{ color: EVO.mudo }}>
          {t("agMix", "Na mistura ele vale {p}% dos status.").replace("{p}", a.stage === "old" ? (a.quality ? "15" : "5") : "2,5")}
        </p>
      </div>
    </Plate>
  )
}

export function LifePage({ life, t, compact }: PageProps) {
  return (
    <div className={compact ? "flex flex-col gap-2 pb-3" : "grid h-full grid-cols-2 gap-4 overflow-y-auto pr-1"}>
      <div className="flex flex-col gap-2">
        <AgePlate life={life} t={t} />
      </div>
    </div>
  )
}
