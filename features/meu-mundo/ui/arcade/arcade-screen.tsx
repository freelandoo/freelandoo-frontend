"use client"
// features/meu-mundo/ui/arcade/arcade-screen.tsx — ARCADE (18/12/2026, pedido do Alex): minijogos com amigos,
// FORA do RPG. Abre pelo card "Arcade" do modal de servidores (ou pelo link de convite `?arcade=`).
//
// Passos: 1) Vampiro ou Raposa (só os dois clássicos, sem personalização) → 2) o minijogo → 3) a sala: criar
// (código novo + link para mandar) ou entrar com o código de quem chamou → JOGAR monta o view do minijogo (os
// mesmos do centro). Lá dentro, "Multiplayer" cai na sala do código; o treino continua no aparelho.
// Nada daqui toca no save do RPG: o servidor não premia sala de Arcade (ver features/meu-mundo/arcade.ts).
// Visual: o mesmo do modal de servidores (server-modal.module.css) + o que é só daqui (arcade.module.css).

import dynamic from "next/dynamic"
import { useEffect, useMemo, useState } from "react"
import { ArrowLeft, ArrowRight, Check, Copy, Gamepad2, Link2, Sparkle, Users, X } from "lucide-react"
import { Cormorant_Garamond } from "next/font/google"
import { useTranslations } from "@/components/i18n/I18nProvider"
import { archivo } from "../status/evo-skin"
import { GoldOrnaments } from "../kit/gold-ornaments"
import { PORTRAIT } from "../portraits"
import st from "../servers/server-modal.module.css"
import ar from "./arcade.module.css"
import {
  ARCADE_BODIES,
  ARCADE_GAMES,
  arcadeInviteUrl,
  arcadeJoins,
  newArcadeCode,
  normalizeArcadeCode,
  type ArcadeBody,
  type ArcadeGame,
  type ArcadeInvite,
} from "../../arcade"
import { setArcadeMode } from "../../arcade-mode"

const serif = Cormorant_Garamond({ subsets: ["latin"], weight: ["500", "600", "700"], display: "swap" })
const ART = "/meu-mundo/servidores/"

const JetpackView = dynamic(() => import("../../jetpack/ui/jetpack-view").then((m) => m.JetpackView), { ssr: false })
const PaintView = dynamic(() => import("../../paint/ui/paint-view").then((m) => m.PaintView), { ssr: false })
const RaceView = dynamic(() => import("../../corrida/ui/race-view").then((m) => m.RaceView), { ssr: false })
const RunView = dynamic(() => import("../../noturno/ui/run-view").then((m) => m.RunView), { ssr: false })
const GincanaView = dynamic(() => import("../../gincana/ui/gincana-view").then((m) => m.GincanaView), { ssr: false })

type Step = "body" | "game" | "room" | "play"

export interface ArcadeScreenProps {
  /** Veio de um link de convite: a sala (e o minijogo) já escolhidos. */
  invite?: ArcadeInvite | null
  /** Servidor desta aba (o link leva junto, para o amigo cair no mesmo). */
  serverId?: string | null
  serverName?: string | null
  onClose: () => void
}

export function ArcadeScreen({ invite, serverId, serverName, onClose }: ArcadeScreenProps) {
  const t = useTranslations("MeuMundo")
  const [step, setStep] = useState<Step>("body")
  const [body, setBody] = useState<ArcadeBody | null>(null)
  const [game, setGame] = useState<ArcadeGame | null>(invite?.game ?? null)
  const [code, setCode] = useState<string | null>(invite?.code || null)
  const [typed, setTyped] = useState("")
  const [typedBad, setTypedBad] = useState(false)
  const [copied, setCopied] = useState<"link" | "code" | null>(null)
  // enquanto o Arcade está aberto, quem mora dentro dos minijogos não consulta o RPG (voz dos deuses etc.)
  useEffect(() => {
    setArcadeMode(true)
    return () => setArcadeMode(false)
  }, [])
  const joins = useMemo(() => (code && body ? arcadeJoins(code, body) : null), [code, body])
  const info = ARCADE_GAMES.find((g) => g.id === game) ?? null
  const bodyName = (b: ArcadeBody) => (b === "vampiro" ? t("arcVampire", "Vampiro") : t("arcFox", "Raposa"))

  // ── jogando: o view do minijogo cobre tudo; sair volta para a sala (dá para jogar de novo) ──
  if (step === "play" && joins && body && game) {
    const exit = () => setStep("room")
    if (game === "jetpack") return <JetpackView body={body} onExit={exit} join={joins.jetpack} />
    if (game === "paint") return <PaintView body={body} onExit={exit} join={joins.paint} />
    if (game === "corrida") return <RaceView onExit={exit} join={joins.corrida} />
    if (game === "noturno") return <RunView body={body} onExit={exit} join={joins.noturno} />
    return <GincanaView body={body} onExit={exit} join={joins.gincana} />
  }

  const next = () => {
    if (step === "body" && body) setStep(game ? "room" : "game")
    else if (step === "game" && game) setStep("room")
    else if (step === "room" && code) setStep("play")
  }
  const back = () => (step === "room" ? setStep(invite?.game ? "body" : "game") : step === "game" ? setStep("body") : onClose())
  const canNext = step === "body" ? !!body : step === "game" ? !!game : !!code
  const enterTyped = () => {
    const c = normalizeArcadeCode(typed)
    setTypedBad(!c)
    if (c) setCode(c)
  }
  const copy = async (what: "link" | "code") => {
    if (!code || !game) return
    const text = what === "code" ? code : arcadeInviteUrl(code, game, serverId)
    try {
      await navigator.clipboard.writeText(text)
      setCopied(what)
      setTimeout(() => setCopied(null), 1800)
    } catch {
      setCopied(null)
    }
  }
  const stepNo = step === "body" ? 1 : step === "game" ? 2 : 3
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
            <p className={st.sub}>{t("arcSubtitle", "Minijogos com amigos, sem o RPG: nada aqui muda o seu personagem.")}</p>
          </div>
          <div className={st.headBtns}>
            <button type="button" onClick={onClose} className={st.round} aria-label={t("close", "Fechar")} title={t("close", "Fechar")}>
              <X />
            </button>
          </div>
        </header>

        <div className={st.body}>
          <ol className={ar.steps} aria-label={t("arcSteps", "Passos")}>
            {[t("arcStepBody", "Personagem"), t("arcStepGame", "Minijogo"), t("arcStepRoom", "Sala")].map((label, i) => (
              <li key={label} className={ar.stepItem} data-on={i + 1 === stepNo ? "" : undefined} data-done={i + 1 < stepNo ? "" : undefined}>
                <span className={ar.stepNo}>{i + 1 < stepNo ? <Check aria-hidden /> : i + 1}</span>
                <span className={serif.className}>{label}</span>
              </li>
            ))}
          </ol>

          {step === "body" && (
            <>
              <h3 className={`${serif.className} ${st.section}`}>
                <Sparkle aria-hidden className={st.sectionStar} />
                {t("arcChooseBody", "Escolha o seu personagem")}
                <span className={st.sectionLine} aria-hidden />
              </h3>
              <div className={ar.bodies} role="radiogroup" aria-label={t("arcChooseBody", "Escolha o seu personagem")}>
                {ARCADE_BODIES.map((b) => (
                  <button
                    key={b}
                    type="button"
                    role="radio"
                    aria-checked={body === b}
                    className={ar.bodyCard}
                    data-sel={body === b ? "" : undefined}
                    onClick={() => setBody(b)}
                    onDoubleClick={() => {
                      setBody(b)
                      setStep(game ? "room" : "game")
                    }}
                  >
                    <span className={ar.bodyArt} style={{ backgroundImage: `url(${PORTRAIT[b]})` }} aria-hidden />
                    <span className={`${serif.className} ${ar.bodyName}`}>{bodyName(b)}</span>
                    <span className={ar.bodyHint}>
                      {b === "vampiro" ? t("arcVampireHint", "O vampiro clássico") : t("arcFoxHint", "A raposa clássica")}
                    </span>
                    {body === b && (
                      <span className={st.check} aria-hidden>
                        <Check />
                      </span>
                    )}
                  </button>
                ))}
              </div>
            </>
          )}

          {step === "game" && (
            <>
              <h3 className={`${serif.className} ${st.section}`}>
                <Sparkle aria-hidden className={st.sectionStar} />
                {t("arcChooseGame", "Escolha o minijogo")}
                <span className={st.sectionLine} aria-hidden />
              </h3>
              <div className={ar.games} role="radiogroup" aria-label={t("arcChooseGame", "Escolha o minijogo")}>
                {ARCADE_GAMES.map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    role="radio"
                    aria-checked={game === g.id}
                    className={ar.gameRow}
                    data-sel={game === g.id ? "" : undefined}
                    onClick={() => setGame(g.id)}
                    onDoubleClick={() => {
                      setGame(g.id)
                      setStep("room")
                    }}
                  >
                    <span className={ar.gameThumb} style={{ backgroundImage: `url(${g.thumb})` }} aria-hidden />
                    <span className={ar.gameText}>
                      <span className={`${serif.className} ${ar.gameName}`}>{t(g.nameKey, g.name)}</span>
                      <span className={ar.gameDesc}>{t(g.descKey, g.desc)}</span>
                    </span>
                    {game === g.id && (
                      <span className={st.check} aria-hidden>
                        <Check />
                      </span>
                    )}
                  </button>
                ))}
              </div>
            </>
          )}

          {step === "room" && info && (
            <>
              <h3 className={`${serif.className} ${st.section}`}>
                <Sparkle aria-hidden className={st.sectionStar} />
                {t("arcRoomFor", "Sala de {jogo}").replace("{jogo}", t(info.nameKey, info.name))}
                <span className={st.sectionLine} aria-hidden />
              </h3>
              {!code ? (
                <div className={ar.roomPick}>
                  <button type="button" className={ar.roomCard} onClick={() => setCode(newArcadeCode())}>
                    <Users aria-hidden className={ar.roomIcon} />
                    <span className={`${serif.className} ${ar.roomTitle}`}>{t("arcCreate", "Criar sala")}</span>
                    <span className={ar.roomHint}>{t("arcCreateHint", "Gera um código e um link para chamar alguém.")}</span>
                  </button>
                  <div className={ar.roomCard} data-static="">
                    <Link2 aria-hidden className={ar.roomIcon} />
                    <span className={`${serif.className} ${ar.roomTitle}`}>{t("arcJoin", "Entrar com código")}</span>
                    <form
                      className={ar.codeForm}
                      onSubmit={(e) => {
                        e.preventDefault()
                        enterTyped()
                      }}
                    >
                      <input
                        className={ar.codeInput}
                        value={typed}
                        maxLength={10}
                        autoCapitalize="characters"
                        autoComplete="off"
                        spellCheck={false}
                        placeholder={t("arcCodePlaceholder", "Código")}
                        aria-label={t("arcCodePlaceholder", "Código")}
                        aria-invalid={typedBad || undefined}
                        onChange={(e) => {
                          setTyped(e.target.value)
                          setTypedBad(false)
                        }}
                      />
                      <button type="submit" className={ar.codeBtn} disabled={!typed.trim()}>
                        {t("arcEnter", "Entrar")}
                      </button>
                    </form>
                    {typedBad && <span className={ar.codeBad}>{t("arcCodeBad", "Código inválido: 4 a 8 letras ou números.")}</span>}
                  </div>
                </div>
              ) : (
                <div className={ar.ready}>
                  <span className={ar.readyLabel}>{t("arcCodeLabel", "Código da sala")}</span>
                  <span className={`${ar.code}`} aria-live="polite">
                    {code}
                  </span>
                  <div className={ar.readyBtns}>
                    <button type="button" className={ar.copyBtn} onClick={() => copy("link")}>
                      {copied === "link" ? <Check aria-hidden /> : <Link2 aria-hidden />}
                      {copied === "link" ? t("arcCopied", "Copiado!") : t("arcCopyLink", "Copiar link de convite")}
                    </button>
                    <button type="button" className={ar.copyBtn} onClick={() => copy("code")}>
                      {copied === "code" ? <Check aria-hidden /> : <Copy aria-hidden />}
                      {copied === "code" ? t("arcCopied", "Copiado!") : t("arcCopyCode", "Copiar código")}
                    </button>
                    <button type="button" className={ar.linkBtn} onClick={() => setCode(null)}>
                      {t("arcOtherRoom", "Outra sala")}
                    </button>
                  </div>
                  <p className={ar.readyHow}>
                    {t(
                      "arcHow",
                      "Mande o link ou o código para quem você quer chamar. Os dois apertam JOGAR e escolhem Multiplayer: a sala espera até 2 minutos e começa assim que o outro chegar. Vagas vazias viram computadores.",
                    )}
                  </p>
                  <p className={ar.readyMeta}>
                    {bodyName(body ?? "vampiro")} · {t(info.nameKey, info.name)}
                    {serverName ? ` · ${t("arcServer", "Servidor {nome}").replace("{nome}", serverName)}` : ""}
                  </p>
                </div>
              )}
            </>
          )}
        </div>

        <footer className={st.foot}>
          <button type="button" className={ar.backBtn} onClick={back}>
            <ArrowLeft aria-hidden />
            {step === "body" ? t("arcLeave", "Sair do Arcade") : t("arcBack", "Voltar")}
          </button>
          <button type="button" className={`${serif.className} ${st.go}`} disabled={!canNext} onClick={next}>
            <span className={st.goShine} aria-hidden />
            <span className={st.goTxt}>{step === "room" ? t("arcPlay", "Jogar") : t("arcNext", "Continuar")}</span>
            <ArrowRight className={st.goArrow} aria-hidden />
          </button>
        </footer>
      </div>
    </div>
  )
}

export default ArcadeScreen
