"use client"
// features/meu-mundo/ui/arcade/arcade-guest.tsx — ARCADE: a tela do CONVIDADO (19/12/2026, pedido do Alex).
// Sem cadastro e sem login: 1) o código de quem convidou (o link já traz) → 2) Vampiro ou Raposa → 3) esperar.
// Quem convidou comanda: a cada partida que ele abre, o view do minijogo monta aqui com `auto` e entra na mesma
// sala; ao sair, volta a esperar. As vitórias do convidado só contam com cadastro (com login, conta).
// O passe da dupla fica na aba (sessionStorage): recarregar a página volta para a mesma sala.

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { ArrowLeft, ArrowRight, Loader2 } from "lucide-react"
import { useTranslations } from "@/components/i18n/I18nProvider"
import { getToken } from "@/lib/auth"
import st from "../servers/server-modal.module.css"
import ar from "./arcade.module.css"
import { ARCADE_GAMES, guestEnter, guestJoins, guestLeave, guestState, normalizeArcadeCode, type ArcadeBody, type ArcadeGame, type ArcadeParty } from "../../arcade"
import { setArcadeMode, type ArcadeAuto } from "../../arcade-mode"
import { setGameServer } from "../../game-server"
import { ArcadeDialog, ArcadeGameView, BodyPicker, Duo, Section, serif } from "./arcade-parts"

const KEY = "mm:arcadeGuest"
const WAIT_MS = 1000
const PLAY_MS = 2000

interface Saved {
  code: string
  pass: string
  body: ArcadeBody
}
function loadSaved(): Saved | null {
  try {
    const s = JSON.parse(sessionStorage.getItem(KEY) || "null") as Saved | null
    return s?.code && s.pass && (s.body === "vampiro" || s.body === "raposa") ? s : null
  } catch {
    return null
  }
}
function save(s: Saved | null) {
  try {
    if (s) sessionStorage.setItem(KEY, JSON.stringify(s))
    else sessionStorage.removeItem(KEY)
  } catch {
    /* aba sem armazenamento: vale até recarregar */
  }
}

type Step = "loading" | "code" | "body" | "wait"
interface Playing {
  seq: number
  game: ArcadeGame
  extra: ArcadeAuto
}

export function ArcadeGuest() {
  const t = useTranslations("MeuMundo")
  const [step, setStep] = useState<Step>("loading")
  const [code, setCode] = useState("")
  const [body, setBody] = useState<ArcadeBody | null>(null)
  const [pass, setPass] = useState<string | null>(null)
  const [party, setParty] = useState<ArcadeParty | null>(null)
  const [playing, setPlaying] = useState<Playing | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  /** Última partida em que já se entrou (ou que não deu): não entra de novo na mesma. */
  const doneSeq = useRef(0)
  /** Partida que já largou: daí em diante só a própria pessoa sai (o resultado fica na tela). */
  const [startedSeq, setStartedSeq] = useState(0)

  useEffect(() => {
    setArcadeMode("guest")
    return () => setArcadeMode(false)
  }, [])

  /** Guarda a dupla e passa a falar com o servidor do jogo em que o anfitrião está. */
  const take = useCallback((p: ArcadeParty) => {
    setGameServer(p.server)
    setParty(p)
  }, [])

  const enter = useCallback(
    async (c: string, b: ArcadeBody, old: string | null) => {
      setBusy(true)
      setError(null)
      const r = await guestEnter(c, b, old)
      setBusy(false)
      if (r.ok) {
        save({ code: r.data.party.code, pass: r.data.pass, body: b })
        setCode(r.data.party.code)
        setPass(r.data.pass)
        take(r.data.party)
        setStep("wait")
        return
      }
      setError(r.error === "network" ? t("arcNetFail", "Sem conexão. Tente de novo.") : r.error)
      // código errado volta para o código; lugar ocupado ou falha de rede fica no personagem
      setStep(r.code === "arcade_code" || r.code === "arcade_self" ? "code" : "body")
    },
    [t, take],
  )

  // o link traz o código; a aba que recarregou (ou voltou do cadastro) continua na mesma dupla
  const booted = useRef(false)
  useEffect(() => {
    if (booted.current) return
    booted.current = true
    setGameServer(null)
    const fromLink = normalizeArcadeCode(new URLSearchParams(window.location.search).get("c") ?? "")
    const saved = loadSaved()
    if (saved && (!fromLink || fromLink === saved.code)) {
      setCode(saved.code)
      setBody(saved.body)
      void enter(saved.code, saved.body, saved.pass)
      return
    }
    setCode(fromLink ?? "")
    setStep(fromLink ? "body" : "code")
  }, [enter])

  // acompanhar o anfitrião
  const inGame = !!playing
  const started = inGame && playing.seq === startedSeq
  useEffect(() => {
    if (!pass || step !== "wait") return
    let live = true
    let timer: ReturnType<typeof setTimeout>
    const tick = async () => {
      clearTimeout(timer)
      const r = await guestState(code, pass)
      if (!live) return
      if (r.ok) {
        const p = r.data.party
        take(p)
        const l = p.launch
        if (l && l.seq > doneSeq.current) {
          doneSeq.current = l.seq
          setPlaying({ seq: l.seq, game: l.game, extra: l.extra })
        } else if (!l && !started) setPlaying(null) // o anfitrião saiu da espera
      } else if (r.code === "arcade_lost") {
        save(null)
        setPass(null)
        setPlaying(null)
        setParty(null)
        setError(r.error)
        setStep("body")
        return
      }
      clearTimeout(timer)
      timer = setTimeout(tick, inGame ? PLAY_MS : WAIT_MS)
    }
    timer = setTimeout(tick, inGame ? PLAY_MS : 0)
    // voltou para a aba (o celular congela os relógios em segundo plano): pergunta na hora
    const wake = () => {
      if (!document.hidden) void tick()
    }
    document.addEventListener("visibilitychange", wake)
    return () => {
      live = false
      clearTimeout(timer)
      document.removeEventListener("visibilitychange", wake)
    }
  }, [pass, step, code, inGame, started, take])

  const seq = playing?.seq ?? 0
  const joins = useMemo(() => (pass && seq ? guestJoins(code, pass, seq, () => setStartedSeq(seq)) : null), [code, pass, seq])

  if (playing && joins && body) return <ArcadeGameView key={playing.seq} game={playing.game} body={body} joins={joins} auto={playing.extra} onExit={() => setPlaying(null)} />

  const leave = () => {
    if (pass) void guestLeave(code, pass)
    save(null)
    setPass(null)
    setParty(null)
    setError(null)
    doneSeq.current = 0
    setStep("code")
  }
  const submitCode = () => {
    const c = normalizeArcadeCode(code)
    if (!c) return setError(t("arcCodeBad", "Código inválido: 4 a 8 letras ou números."))
    setError(null)
    setCode(c)
    setStep("body")
  }
  const here = encodeURIComponent(`/meu-mundo/convite?c=${code}`)
  const playingNow = party?.launch ? ARCADE_GAMES.find((g) => g.id === party.launch?.game) : null
  const hostName = party?.host.name ?? ""
  const go = (label: string, disabled: boolean, onClick: () => void) => (
    <button type="button" className={`${serif.className} ${st.go}`} disabled={disabled} onClick={onClick}>
      <span className={st.goShine} aria-hidden />
      <span className={st.goTxt}>{label}</span>
      <ArrowRight className={st.goArrow} aria-hidden />
    </button>
  )

  return (
    <ArcadeDialog
      subtitle={t("arcGuestSubtitle", "Você foi chamado para jogar. Não precisa de cadastro.")}
      steps={[t("arcStepCode", "Código"), t("arcStepBody", "Personagem"), t("arcPlay", "Jogar")]}
      step={step === "wait" ? 3 : step === "body" ? 2 : 1}
      foot={
        step === "code" ? (
          <>
            <span />
            {go(t("arcNext", "Continuar"), !code.trim(), submitCode)}
          </>
        ) : step === "body" ? (
          <>
            <button type="button" className={ar.backBtn} onClick={() => setStep(pass ? "wait" : "code")}>
              <ArrowLeft aria-hidden />
              {t("arcBack", "Voltar")}
            </button>
            {go(t("arcEnter", "Entrar"), !body || busy, () => body && void enter(code, body, pass))}
          </>
        ) : step === "wait" ? (
          <>
            <button type="button" className={ar.backBtn} onClick={leave}>
              <ArrowLeft aria-hidden />
              {t("arcGuestLeave", "Sair da sala")}
            </button>
            <button type="button" className={ar.linkBtn} onClick={() => setStep("body")}>
              {t("arcChangeBody", "Trocar personagem")}
            </button>
          </>
        ) : null
      }
    >
      {error && (
        <p role="alert" className={st.error}>
          {error}
        </p>
      )}

      {step === "loading" && <Loader2 className={ar.spin} aria-hidden />}

      {step === "code" && (
        <>
          <Section>{t("arcGuestCode", "Digite o código de quem chamou você")}</Section>
          <form
            className={ar.codeForm}
            onSubmit={(e) => {
              e.preventDefault()
              submitCode()
            }}
          >
            <input
              className={ar.codeInput}
              value={code}
              maxLength={10}
              autoFocus
              autoCapitalize="characters"
              autoComplete="off"
              spellCheck={false}
              placeholder={t("arcCodePlaceholder", "Código")}
              aria-label={t("arcCodePlaceholder", "Código")}
              aria-invalid={!!error || undefined}
              onChange={(e) => {
                setCode(e.target.value)
                setError(null)
              }}
            />
          </form>
        </>
      )}

      {step === "body" && (
        <>
          <BodyPicker
            value={body}
            onChange={setBody}
            onConfirm={(b) => {
              setBody(b)
              if (!busy) void enter(code, b, pass)
            }}
          />
          <p className={ar.readyMeta}>
            {t("arcCodeLabel", "Código da sala")}: <b>{code}</b>
          </p>
        </>
      )}

      {step === "wait" && party && (
        <>
          <Duo party={party} me="guest" />
          <div className={ar.ready} aria-live="polite">
            <Loader2 className={ar.spin} aria-hidden />
            <span className={`${serif.className} ${ar.waitTitle}`}>
              {playingNow
                ? t("arcWaitNext", "{nome} está jogando {jogo}. Você entra na próxima.").replace("{nome}", hostName).replace("{jogo}", t(playingNow.nameKey, playingNow.name))
                : party.host.online
                  ? t("arcWaitHost", "{nome} está escolhendo o minijogo").replace("{nome}", hostName)
                  : t("arcWaitHostOff", "Esperando {nome} voltar").replace("{nome}", hostName)}
            </span>
            <p className={ar.readyHow}>{t("arcWaitHint", "Deixe esta tela aberta: quando a partida abrir, você entra junto.")}</p>
          </div>
          {party.guest && !party.guest.registered && (
            <p className={ar.signup}>
              {t("arcSignupWhy", "Sem cadastro as suas vitórias não contam.")} <a href={`/cadastro?next=${here}`}>{t("arcSignup", "Fazer cadastro")}</a>
              {" · "}
              <a href={`/login?next=${here}`}>{t("arcLogin", "Já tenho conta")}</a>
            </p>
          )}
        </>
      )}
    </ArcadeDialog>
  )
}

export default ArcadeGuest
