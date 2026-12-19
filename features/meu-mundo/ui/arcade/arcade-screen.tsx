"use client"
// features/meu-mundo/ui/arcade/arcade-screen.tsx — ARCADE (18/12/2026, pedido do Alex): minijogos com amigos,
// FORA do RPG. Abre pela placa "Arcade" do título. Esta é a tela de QUEM CONVIDA; a do convidado (sem cadastro) é
// arcade-guest.tsx.
//
// 19/12 (pedido do Alex): quem convida comanda tudo. Passos: 1) Vampiro ou Raposa → 2) a sala (código + link, e
// quem entrou) → 3) o minijogo. Ao apertar Multiplayer dentro dele, o convidado cai na mesma partida; ao sair,
// volta para o passo 3 com o placar da dupla, e é só escolher o próximo.

import Link from "next/link"
import { useCallback, useEffect, useMemo, useState } from "react"
import { ArrowLeft, ArrowRight, Check, Copy, Link2 } from "lucide-react"
import { useTranslations } from "@/components/i18n/I18nProvider"
import { getToken } from "@/lib/auth"
import st from "../servers/server-modal.module.css"
import ar from "./arcade.module.css"
import { ARCADE_GAMES, arcadeInviteUrl, arcadeJoins, type ArcadeBody, type ArcadeGame, type ArcadeParty } from "../../arcade"
import { getArcadeParty, postArcadeParty } from "../../data"
import { setArcadeMode } from "../../arcade-mode"
import { ArcadeDialog, ArcadeGameView, BodyPicker, Duo, Section, serif } from "./arcade-parts"

type Step = "body" | "room" | "game" | "play"
const POLL_MS = 2000

export function ArcadeScreen({ onClose }: { onClose: () => void }) {
  const t = useTranslations("MeuMundo")
  const [step, setStep] = useState<Step>("body")
  const [body, setBody] = useState<ArcadeBody | null>(null)
  const [game, setGame] = useState<ArcadeGame | null>(null)
  const [party, setParty] = useState<ArcadeParty | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [copied, setCopied] = useState<"link" | "code" | null>(null)
  // enquanto o Arcade está aberto, quem mora dentro dos minijogos não consulta o RPG (voz dos deuses etc.)
  useEffect(() => {
    setArcadeMode("host")
    return () => setArcadeMode(false)
  }, [])

  const open = useCallback(
    async (b: ArcadeBody, fresh = false) => {
      const token = getToken()
      if (!token) return false
      setBusy(true)
      setError(null)
      const r = await postArcadeParty(token, b, fresh)
      setBusy(false)
      if (r.ok) setParty(r.data.party)
      else setError(r.error === "network" ? t("arcNetFail", "Sem conexão. Tente de novo.") : r.error)
      return r.ok
    },
    [t],
  )

  // quem entrou e o placar (também é o sinal de que o anfitrião está aqui): segue durante a partida
  const code = party?.code ?? null
  useEffect(() => {
    const token = getToken()
    if (!code || !token) return
    let live = true
    let timer: ReturnType<typeof setTimeout>
    const tick = async () => {
      const r = await getArcadeParty(token)
      if (!live) return
      if (r.ok) setParty(r.data.party)
      timer = setTimeout(tick, POLL_MS)
    }
    timer = setTimeout(tick, POLL_MS)
    return () => {
      live = false
      clearTimeout(timer)
    }
  }, [code])

  const joins = useMemo(() => (code && body ? arcadeJoins(code, body) : null), [code, body])

  // ── jogando: o view do minijogo cobre tudo; sair volta para a escolha do minijogo ──
  if (step === "play" && joins && body && game) return <ArcadeGameView game={game} body={body} joins={joins} onExit={() => setStep("game")} />

  const toRoom = async (b: ArcadeBody) => {
    if (!busy && (await open(b))) setStep("room")
  }
  const next = () => {
    if (step === "body" && body) void toRoom(body)
    else if (step === "room" && party) setStep("game")
    else if (step === "game" && game) setStep("play")
  }
  const back = () => (step === "game" ? setStep("room") : step === "room" ? setStep("body") : onClose())
  const canNext = !busy && (step === "body" ? !!body : step === "room" ? !!party : !!game)
  const copy = async (what: "link" | "code") => {
    if (!code) return
    try {
      await navigator.clipboard.writeText(what === "code" ? code : arcadeInviteUrl(code))
      setCopied(what)
      setTimeout(() => setCopied(null), 1800)
    } catch {
      setCopied(null)
    }
  }

  return (
    <ArcadeDialog
      subtitle={t("arcSubtitle", "Minijogos com amigos, sem o RPG: nada aqui muda o seu personagem.")}
      steps={[t("arcStepBody", "Personagem"), t("arcStepRoom", "Sala"), t("arcStepGame", "Minijogo")]}
      step={step === "body" ? 1 : step === "room" ? 2 : 3}
      onClose={onClose}
      foot={
        <>
          <button type="button" className={ar.backBtn} onClick={back}>
            <ArrowLeft aria-hidden />
            {step === "body" ? t("arcLeave", "Sair do Arcade") : t("arcBack", "Voltar")}
          </button>
          <button type="button" className={`${serif.className} ${st.go}`} disabled={!canNext} onClick={next}>
            <span className={st.goShine} aria-hidden />
            <span className={st.goTxt}>{step === "game" ? t("arcPlay", "Jogar") : t("arcNext", "Continuar")}</span>
            <ArrowRight className={st.goArrow} aria-hidden />
          </button>
        </>
      }
    >
      {error && (
        <p role="alert" className={st.error}>
          {error}
        </p>
      )}

      {step === "body" && (
        <>
          <BodyPicker
            value={body}
            onChange={setBody}
            onConfirm={(b) => {
              setBody(b)
              void toRoom(b)
            }}
          />
          <Link className={ar.linkBtn} href="/convite">
            {t("arcHaveCode", "Recebi um código: entrar como convidado")}
          </Link>
        </>
      )}

      {step === "room" && party && (
        <>
          <Section>{t("arcInviteTitle", "Chame alguém")}</Section>
          <div className={ar.ready}>
            <span className={ar.readyLabel}>{t("arcCodeLabel", "Código da sala")}</span>
            <span className={ar.code} aria-live="polite">
              {party.code}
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
              <button type="button" className={ar.linkBtn} disabled={busy} onClick={() => body && void open(body, true)}>
                {t("arcNewRoom", "Trocar o código")}
              </button>
            </div>
            <p className={ar.readyHow}>
              {t("arcHowHost", "Quem receber entra sem cadastro, escolhe Vampiro ou Raposa e espera. Você escolhe o minijogo e começa: os dois entram juntos.")}
            </p>
          </div>
          <Duo party={party} me="host" />
        </>
      )}

      {step === "game" && party && (
        <>
          <Duo party={party} me="host" />
          <Section>{t("arcChooseGame", "Escolha o minijogo")}</Section>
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
                  setStep("play")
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
    </ArcadeDialog>
  )
}

export default ArcadeScreen
