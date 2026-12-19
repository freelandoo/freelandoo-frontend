"use client"
// features/meu-mundo/ui/arcade/arcade-parts.tsx — ARCADE: o que a tela de quem convida (arcade-screen.tsx) e a do
// convidado (arcade-guest.tsx) dividem: a moldura, os passos, a escolha Vampiro/Raposa, o placar da dupla e os
// views dos minijogos. Visual: o do modal de servidores (server-modal.module.css) + arcade.module.css.

import dynamic from "next/dynamic"
import type { ReactNode } from "react"
import { Check, Gamepad2, Loader2, Sparkle, X } from "lucide-react"
import { Cormorant_Garamond } from "next/font/google"
import { useTranslations } from "@/components/i18n/I18nProvider"
import { archivo } from "../status/evo-skin"
import { GoldOrnaments } from "../kit/gold-ornaments"
import { PORTRAIT } from "../portraits"
import st from "../servers/server-modal.module.css"
import ar from "./arcade.module.css"
import { ARCADE_BODIES, ARCADE_GAMES, type ArcadeBody, type ArcadeGame, type ArcadeJoins, type ArcadeParty } from "../../arcade"
import type { ArcadeAuto } from "../../arcade-mode"

export const serif = Cormorant_Garamond({ subsets: ["latin"], weight: ["500", "600", "700"], display: "swap" })
const ART = "/meu-mundo/servidores/"

/** Enquanto o minijogo baixa (no celular leva alguns segundos). */
export function ArcadeLoading() {
  const t = useTranslations("MeuMundo")
  return (
    <div className={ar.loading} role="status">
      <Loader2 className={ar.spin} aria-hidden />
      <span className={`${serif.className} ${ar.waitTitle}`}>{t("arcLoading", "Abrindo o Arcade…")}</span>
    </div>
  )
}

const JetpackView = dynamic(() => import("../../jetpack/ui/jetpack-view").then((m) => m.JetpackView), { ssr: false, loading: () => <ArcadeLoading /> })
const PaintView = dynamic(() => import("../../paint/ui/paint-view").then((m) => m.PaintView), { ssr: false, loading: () => <ArcadeLoading /> })
const RaceView = dynamic(() => import("../../corrida/ui/race-view").then((m) => m.RaceView), { ssr: false, loading: () => <ArcadeLoading /> })
const RunView = dynamic(() => import("../../noturno/ui/run-view").then((m) => m.RunView), { ssr: false, loading: () => <ArcadeLoading /> })
const GincanaView = dynamic(() => import("../../gincana/ui/gincana-view").then((m) => m.GincanaView), { ssr: false, loading: () => <ArcadeLoading /> })

/** O view do minijogo (os mesmos do centro). `auto` = convidado: entra direto no que o anfitrião escolheu. */
export function ArcadeGameView({ game, body, joins, auto, onExit }: { game: ArcadeGame; body: ArcadeBody; joins: ArcadeJoins; auto?: ArcadeAuto; onExit: () => void }) {
  if (game === "jetpack") return <JetpackView body={body} onExit={onExit} join={joins.jetpack} auto={auto} />
  if (game === "paint") return <PaintView body={body} onExit={onExit} join={joins.paint} auto={auto} />
  if (game === "corrida") return <RaceView onExit={onExit} join={joins.corrida} auto={auto} />
  if (game === "noturno") return <RunView body={body} onExit={onExit} join={joins.noturno} auto={auto} />
  return <GincanaView body={body} onExit={onExit} join={joins.gincana} auto={auto} />
}

export function ArcadeDialog({ subtitle, steps, step, onClose, children, foot }: { subtitle: string; steps: string[]; step: number; onClose?: () => void; children: ReactNode; foot?: ReactNode }) {
  const t = useTranslations("MeuMundo")
  const heading = t("arcTitle", "Arcade")
  return (
    <div className={`${st.scrim} ${archivo.className}`} onPointerDown={(e) => e.stopPropagation()} onClick={(e) => e.stopPropagation()}>
      <div role="dialog" aria-modal="true" aria-label={heading} className={st.dialog}>
        <GoldOrnaments className={st.orn} />
        <header className={st.head}>
          <div className={st.headArt} style={{ backgroundImage: `url(${ART}cabecalho-portais.webp)` }} aria-hidden />
          <div className={st.headText}>
            <h2 className={`${serif.className} ${st.title}`}>
              <Gamepad2 aria-hidden className={st.titleStar} />
              {heading}
            </h2>
            <p className={st.sub}>{subtitle}</p>
          </div>
          {onClose && (
            <div className={st.headBtns}>
              <button type="button" onClick={onClose} className={st.round} aria-label={t("close", "Fechar")} title={t("close", "Fechar")}>
                <X />
              </button>
            </div>
          )}
        </header>
        <div className={st.body}>
          <ol className={ar.steps} aria-label={t("arcSteps", "Passos")}>
            {steps.map((label, i) => (
              <li key={label} className={ar.stepItem} data-on={i + 1 === step ? "" : undefined} data-done={i + 1 < step ? "" : undefined}>
                <span className={ar.stepNo}>{i + 1 < step ? <Check aria-hidden /> : i + 1}</span>
                <span className={serif.className}>{label}</span>
              </li>
            ))}
          </ol>
          {children}
        </div>
        {foot && <footer className={st.foot}>{foot}</footer>}
      </div>
    </div>
  )
}

export function Section({ children }: { children: ReactNode }) {
  return (
    <h3 className={`${serif.className} ${st.section}`}>
      <Sparkle aria-hidden className={st.sectionStar} />
      {children}
      <span className={st.sectionLine} aria-hidden />
    </h3>
  )
}

export function BodyPicker({ value, onChange, onConfirm }: { value: ArcadeBody | null; onChange: (b: ArcadeBody) => void; onConfirm: (b: ArcadeBody) => void }) {
  const t = useTranslations("MeuMundo")
  return (
    <>
      <Section>{t("arcChooseBody", "Escolha o seu personagem")}</Section>
      <div className={ar.bodies} role="radiogroup" aria-label={t("arcChooseBody", "Escolha o seu personagem")}>
        {ARCADE_BODIES.map((b) => (
          <button
            key={b}
            type="button"
            role="radio"
            aria-checked={value === b}
            className={ar.bodyCard}
            data-sel={value === b ? "" : undefined}
            onClick={() => onChange(b)}
            onDoubleClick={() => onConfirm(b)}
          >
            <span className={ar.bodyArt} style={{ backgroundImage: `url(${PORTRAIT[b]})` }} aria-hidden />
            <span className={`${serif.className} ${ar.bodyName}`}>{b === "vampiro" ? t("arcVampire", "Vampiro") : t("arcFox", "Raposa")}</span>
            <span className={ar.bodyHint}>{b === "vampiro" ? t("arcVampireHint", "O vampiro clássico") : t("arcFoxHint", "A raposa clássica")}</span>
            {value === b && (
              <span className={st.check} aria-hidden>
                <Check />
              </span>
            )}
          </button>
        ))}
      </div>
    </>
  )
}

/** Os dois lado a lado, com as vitórias da sala. Convidado sem cadastro: "não contabiliza". */
export function Duo({ party, me }: { party: ArcadeParty; me: "host" | "guest" }) {
  const t = useTranslations("MeuMundo")
  const side = (who: "host" | "guest") => {
    const s = party[who]
    if (!s)
      return (
        <div className={ar.duoSide} data-empty="">
          <span className={ar.duoArt} aria-hidden />
          <span className={ar.duoText}>
            <span className={`${serif.className} ${ar.duoName}`}>{t("arcGuestEmpty", "Esperando o convidado")}</span>
            <span className={ar.duoHint}>{t("arcGuestEmptyHint", "Mande o link ou o código.")}</span>
          </span>
        </div>
      )
    const noCount = t("arcNoCount", "Sem cadastro: não contabiliza")
    return (
      <div className={ar.duoSide} data-off={s.online || who === me ? undefined : ""}>
        <span className={ar.duoArt} style={{ backgroundImage: `url(${PORTRAIT[s.body]})` }} aria-hidden />
        <span className={ar.duoText}>
          <span className={`${serif.className} ${ar.duoName}`}>{who === me ? t("arcYou", "Você") : s.name}</span>
          <span className={ar.duoHint}>
            {!s.online && who !== me
              ? t("arcOffline", "Sem conexão agora")
              : s.wins === null
                ? noCount
                : t("arcTotalWins", "Vitórias no total: {n}").replace("{n}", String(s.total ?? 0))}
          </span>
        </span>
        <span className={ar.duoWins} aria-label={s.wins === null ? noCount : t("arcWinsAria", "Vitórias nesta sala: {n}").replace("{n}", String(s.wins))}>
          {s.wins ?? "–"}
        </span>
      </div>
    )
  }
  return (
    <div className={ar.duo}>
      {side("host")}
      <span className={`${serif.className} ${ar.duoVs}`} aria-hidden>
        ×
      </span>
      {side("guest")}
    </div>
  )
}
