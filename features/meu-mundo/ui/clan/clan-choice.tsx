"use client"

// features/meu-mundo/ui/clan/clan-choice.tsx — a ENTRADA DO JOGO: escolher o personagem.
//
// Refeita em 02/12/2026 (pedido do Alex). Abre ANTES do jogo para quem ainda não tem classe
// (o GET /neighborhood responde 409 needs_clan) e ninguém entra sem passar por ela:
//   1. "pick"  — Raposa ou Vampiro: tocar em um e ele aparece em 3D no palco (CharacterStage,
//               o mesmo da Criogenia/Ficha); tocar no outro troca. 05/12: + o CORPO — o de
//               sempre (Clássico) ou uma das linhas da classe (Brasa/Rochedo, Manopla/Bruxa;
//               clan-lines.ts). 07/12 (Alex): TODAS iguais ao Clássico — Menino/Menina e aparece
//               SÓ aquele, no mesmo palco; "Adulto" de SEGURAR ao lado transforma esse mesmo
//               personagem enquanto está apertado (toque do celular incluso). Embaixo
//               dele, o NOME DO PERSONAGEM. "Escolher" = POST /clan (a mesma rota de antes)
//               e POST /life/pet-name.
//   2. "story" — a Dra. Nívea explica por que os povos vivem separados (Morkhan, a pedra, a
//               Trégua), o néctar da semana e a entrega no domingo na estátua do seu deus, e
//               os fragmentos dos outros personagens (historia/v2/01-mitologia-base.md).
//   3. "you"   — "Agora coloque o seu nome": o personagem vai te chamar por ele (POST /life/nickname).
//   4. "end"   — a última fala dela e "Levantar" entra no jogo.
// Fundo (18/12, Alex): o último plano da intro grande, que toca logo antes desta tela na 1ª vez.
// Aparelho fraco (data-mm-fx="low") ou sem WebGL: o retrato no lugar do palco.
// Recarregou no meio: o page.tsx abre a tela dos apelidos (nickname-choice), que já vem com o
// nome do personagem preenchido.
// Texto: ui/talk/npc-text.json (falas da Nívea) + scripts/i18n-mm-escolha-personagem-merge.js.

import { useEffect, useRef, useState } from "react"
import { useTranslations } from "@/components/i18n/I18nProvider"
import { getToken } from "@/lib/auth"
import { MM } from "../hud/tokens"
import { LanguageButton } from "../hud/language-item"
import { PORTRAIT } from "../portraits"
import { CLANS, YOUNG_BODY, type Clan, type Sex } from "../../classes"
import { postClanChoose, postLifeNickname, postLifePetName } from "../../data"
import { linesOfClan } from "../../characters/rules"
import { type LineFamily, type LineSpecies, LINE_FAMILY_PT, LINE_HINT_PT, lineFamilyOf } from "../../clan-lines"
import type { CharacterStage } from "../../engine/character-stage"
import type { BodyId } from "../../types"
import { choiceBody, lineOf } from "./choice-body"
import AdminAgePick, { type AdminStage, useMmAdmin } from "./admin-age-pick"
import ClanCards from "./clan-cards"
import TEXT from "../talk/npc-text.json"

const ACCENT: Record<Clan, string> = { raposa: "#FF7A1F", vampiro: "#E0213B" }
const PT: Record<string, string[]> = TEXT
type T = (k: string, f: string) => string
type Step = "pick" | "story" | "you" | "end"

/** Pés no meio, um pouco acima da metade de baixo (o nome fica embaixo dele). */
const FRAME = { feetX: 0.5, feetY: 0.73, figure: 0.4, still: true, face: Math.PI - 0.2 }

/** A explicação da Nívea, na ordem (a 6ª muda pela classe). */
const storyOf = (c: Clan) => [
  "npc_nivea_despertar_1",
  "npc_nivea_despertar_2",
  "npc_nivea_historia_1",
  "npc_nivea_historia_2",
  "npc_nivea_historia_3",
  "npc_nivea_historia_4",
  "npc_nivea_historia_5",
  `npc_nivea_historia_6_${c}`,
  "npc_nivea_historia_7",
]

const nameOk = (v: string) => {
  const n = v.replace(/\s+/g, " ").trim().length
  return n >= 2 && n <= 20
}

function lowTier() {
  return typeof document !== "undefined" && document.documentElement.getAttribute("data-mm-fx") === "low"
}

/** o último plano da intro grande (public/meu-mundo/abertura, 2:12,5 do filme) */
const INTRO_END = "/meu-mundo/abertura/intro-v2d-escolha.webp"

export default function ClanChoice({ onChosen }: { onChosen: () => void }) {
  const t = useTranslations("MeuMundo") as T
  const tx = (k: string) => t(k, PT[k]?.[0] ?? k)
  const [step, setStep] = useState<Step>("pick")
  const [clan, setClan] = useState<Clan | null>(null)
  const [sex, setSex] = useState<Sex>("m")
  // 05/12: a linha de corpo (null = Clássico); trocar de classe volta ao Clássico.
  // 07/12: a FAMÍLIA (Brasa, Rochedo…) + o sexo dão a linha; igual ao Clássico.
  const [family, setFamily] = useState<LineFamily | null>(null)
  // "Adulto" apertado agora (segurar = adulto; soltou = jovem de novo)
  const [held, setHeld] = useState(false)
  // 07/12: só ADMIN escolhe entrar já adulto (testar os corpos); o comum entra jovem (o servidor confere)
  const admin = useMmAdmin()
  const [age, setAge] = useState<AdminStage>("young")
  const [pet, setPet] = useState("")
  const [nick, setNick] = useState("")
  const [page, setPage] = useState(0)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [flat, setFlat] = useState(false)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const stageRef = useRef<CharacterStage | null>(null)
  // o que o palco mostrou por último (só a fase mudou = transforma no lugar, sem entrada)
  const shownRef = useRef<string>("")

  const title: Record<Clan, string> = { raposa: t("clanFox", "Raposa"), vampiro: t("clanVampire", "Vampiro") }
  const what: Record<Clan, string> = {
    raposa: t("clanFoxLine", "Magia com o cajado: golpes de longe e em área."),
    vampiro: t("clanVampireLine", "Espada na mão: golpes rápidos de perto."),
  }
  const lines = clan ? (linesOfClan(clan) as LineSpecies[]) : []
  const families = [...new Set(lines.map(lineFamilyOf))]
  // a linha escolhida (null = Clássico) e o corpo no palco (jovem; segurando "Adulto", o adulto)
  const line: LineSpecies | null = clan && family ? lineOf(clan, family, sex) : null
  const body: BodyId | null = clan ? choiceBody(clan, family, sex, held || age === "adult") : null

  // o palco 3D (motor próprio; sair da tela descarta tudo)
  useEffect(() => {
    if (lowTier()) return setFlat(true)
    const canvas = canvasRef.current
    if (!canvas) return
    let alive = true
    let stage: CharacterStage | null = null
    void import("../../engine/character-stage")
      .then(({ CharacterStage }) => {
        if (!alive) return
        const reduced = !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
        stage = new CharacterStage(canvas, reduced, FRAME)
        stageRef.current = stage
      })
      .catch(() => alive && setFlat(true))
    return () => {
      alive = false
      stageRef.current = null
      stage?.dispose()
    }
  }, [])

  // tocou em um: ele aparece no palco (e troca quando toca no outro, na linha ou no sexo).
  // Só a fase mudou ("Adulto" apertado/solto): troca no lugar, sem a entrada, com o brilho da classe.
  useEffect(() => {
    if (!clan || !body) return
    const who = `${clan}:${family ?? ""}:${sex}`
    const morph = shownRef.current === who
    shownRef.current = who
    let tries = 0
    const show = () => {
      const s = stageRef.current
      if (s) {
        // o outro estágio do mesmo personagem já baixado: segurar troca na hora
        if (!morph) s.preload([choiceBody(clan, family, sex, !held)])
        return void s
          .show({ body, holo: false, color: ACCENT[clan], accent: "#FFFFFF", look: "" }, morph)
          .then(() => morph && s.flash(ACCENT[clan]))
          .catch(() => setFlat(true))
      }
      // o motor ainda está carregando: tenta de novo em seguida
      if (++tries < 40) window.setTimeout(show, 100)
    }
    show()
  }, [clan, family, sex, held, body])

  const story = clan ? storyOf(clan) : []

  const choose = async () => {
    const token = getToken()
    if (!clan || !nameOk(pet) || !token || busy) return
    setBusy(true)
    setErr(null)
    // a linha já é do sexo escolhido (lineOf); o servidor confere e grava a linha na classe
    const r = await postClanChoose(token, clan, sex, line, admin && age === "adult" ? "adult" : null)
    // "clan_chosen" = já tinha classe (outra aba): segue do mesmo jeito
    if (!r.ok && r.code !== "clan_chosen") {
      setBusy(false)
      return setErr(r.status === 0 ? t("levelNetError", "Sem conexão. Tente de novo.") : r.error)
    }
    const p = await postLifePetName(token, pet)
    setBusy(false)
    if (!p.ok) return setErr(p.status === 0 ? t("levelNetError", "Sem conexão. Tente de novo.") : p.error)
    setPage(0)
    setStep("story")
  }

  const saveNick = async () => {
    const token = getToken()
    if (!nameOk(nick) || !token || busy) return
    setBusy(true)
    setErr(null)
    const r = await postLifeNickname(token, nick)
    setBusy(false)
    if (!r.ok) return setErr(r.status === 0 ? t("levelNetError", "Sem conexão. Tente de novo.") : r.error)
    setStep("end")
  }

  const petShown = pet.replace(/\s+/g, " ").trim()

  return (
    <div
      className="fixed inset-0 overflow-hidden"
      style={{
        // a arte do lado escolhido (Raposa de dia, Vampiro sob a lua de sangue) por baixo do palco
        background: "#0A0C10",
        color: MM.text,
      }}
    >
      {/* 18/12 (Alex): o fundo é o ÚLTIMO PLANO da intro grande (a Bruxa-raposa e o Vampiro diante do deus):
          a intro acaba e a escolha continua na mesma cena (ui/opening/intro-film.tsx) */}
      {/* eslint-disable-next-line @next/next/no-img-element -- quadro do filme, uma imagem só */}
      <img src={INTRO_END} alt="" aria-hidden draggable={false} className="pointer-events-none absolute inset-0 h-full w-full object-cover" style={{ objectPosition: "50% 45%" }} />
      <div aria-hidden className="pointer-events-none absolute inset-0" style={{ background: "linear-gradient(180deg, rgba(5,3,12,0.7) 0%, rgba(5,3,12,0.35) 30%, rgba(5,3,12,0.42) 70%, rgba(5,3,12,0.75) 100%)" }} />
      {/* o palco: o personagem de pé, girando quando se arrasta */}
      {flat ? (
        body && (
          // eslint-disable-next-line @next/next/no-img-element -- retrato local (aparelho fraco / sem WebGL)
          <img src={PORTRAIT[body]} alt={clan ? title[clan] : ""} draggable={false} className="pointer-events-none absolute left-1/2 top-[18%] h-[52%] -translate-x-1/2 object-contain object-bottom" />
        )
      ) : (
        <canvas ref={canvasRef} className="absolute inset-0 h-full w-full touch-none" style={{ cursor: clan ? "grab" : "default" }} aria-label={clan ? title[clan] : t("clanPickTitle", "Raposa ou Vampiro?")} />
      )}

      <div
        className="pointer-events-none absolute inset-0 flex flex-col items-center px-4"
        style={{ paddingTop: "max(14px, env(safe-area-inset-top))", paddingBottom: "max(14px, env(safe-area-inset-bottom))" }}
      >
        <div className="flex w-full max-w-[760px] items-center justify-between gap-2">
          <p className="text-[10px] font-bold uppercase tracking-[0.18em] sm:text-[11px]" style={{ color: MM.muted }}>
            {tx("capsuleEyebrow")}
          </p>
          <div className="pointer-events-auto">
            <LanguageButton />
          </div>
        </div>

        {step === "pick" && (
          <>
            <header className="mt-2 text-center">
              <h1 className="text-[24px] font-black uppercase tracking-[0.08em] sm:text-[32px]">{t("clanPickTitle", "Raposa ou Vampiro?")}</h1>
              <p className="mt-0.5 text-[12px] sm:text-[14px]" style={{ color: MM.muted }}>
                {clan ? (line ? t(`lineBodyHint_${line}`, LINE_HINT_PT[line]) : what[clan]) : t("clanPickHint", "Toque em um para ver.")}
              </p>
            </header>

            {/* 09/12: antes de escolher, os DOIS CARDS GRANDES (paralaxe + partículas); depois, a troca pequena */}
            {!clan && (
              <ClanCards
                sex={sex}
                title={title}
                what={what}
                accent={ACCENT}
                ariaLabel={t("clanPickTitle", "Raposa ou Vampiro?")}
                onPick={(c) => {
                  setFamily(null)
                  setClan(c)
                  setHeld(false)
                }}
              />
            )}
            {clan && (
            <div className="pointer-events-auto mt-3 flex gap-2" role="radiogroup" aria-label={t("clanPickTitle", "Raposa ou Vampiro?")}>
              {CLANS.map((c) => {
                const on = clan === c
                return (
                  <button
                    key={c}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    onClick={() => {
                      if (c !== clan) setFamily(null)
                      setClan(c)
                      setHeld(false)
                    }}
                    className="flex h-14 min-w-[148px] items-center gap-2 pl-1.5 pr-4 text-left sm:min-w-[180px]"
                    style={{
                      borderRadius: MM.radius.button,
                      background: on ? `${ACCENT[c]}33` : MM.surface,
                      border: `${on ? 2 : 1}px solid ${on ? ACCENT[c] : MM.border}`,
                      boxShadow: on ? `0 0 0 3px ${ACCENT[c]}22` : MM.shadowSoft,
                      transition: `background ${MM.dur.press}ms ${MM.ease}, border-color ${MM.dur.press}ms ${MM.ease}`,
                    }}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element -- retrato estático do jogo, como o resto da HUD */}
                    <img src={PORTRAIT[YOUNG_BODY[c][sex]]} alt="" className="h-11 w-11 shrink-0 object-cover object-top" style={{ borderRadius: MM.radius.chip }} draggable={false} />
                    <span className="text-[16px] font-black uppercase tracking-[0.08em] sm:text-[18px]" style={{ color: on ? ACCENT[c] : MM.text }}>
                      {title[c]}
                    </span>
                  </button>
                )
              })}
            </div>
            )}

            {/* 05/12: o corpo — o de sempre ou uma linha da classe (cada linha tem o sexo dela) */}
            {clan && (
              <div className="pointer-events-auto mt-2 flex max-w-[760px] flex-wrap justify-center gap-1.5" role="radiogroup" aria-label={t("clanLineTitle", "Corpo")}>
                {[null, ...families].map((f) => {
                  const on = family === f
                  const pic = PORTRAIT[choiceBody(clan, f, sex, false)]
                  return (
                    <button
                      key={f ?? "classic"}
                      type="button"
                      role="radio"
                      aria-checked={on}
                      onClick={() => {
                        setFamily(f)
                        setHeld(false)
                      }}
                      className="flex h-10 items-center gap-1.5 pl-1 pr-3 text-[11px] font-bold uppercase tracking-[0.08em]"
                      style={{
                        borderRadius: MM.radius.chip,
                        background: on ? `${ACCENT[clan]}33` : MM.card,
                        border: `${on ? 2 : 1}px solid ${on ? ACCENT[clan] : MM.border}`,
                        color: MM.text,
                      }}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element -- retrato estático do jogo, como o resto da HUD */}
                      <img src={pic} alt="" className="h-8 w-8 shrink-0 object-cover object-top" style={{ borderRadius: MM.radius.chip }} draggable={false} />
                      {f ? t(`lineFamily_${f}`, LINE_FAMILY_PT[f]) : t("clanLineClassic", "Clássico")}
                    </button>
                  )
                })}
              </div>
            )}

            {/* Menino/Menina (em toda linha, como no Clássico) e o "Adulto" de segurar ao lado */}
            {clan && (
              <div className="pointer-events-auto mt-2 flex flex-wrap items-center justify-center gap-2">
                <div className="flex gap-2" role="radiogroup" aria-label={tx("capsuleBody")}>
                  {(["m", "f"] as const).map((s) => (
                    <button
                      key={s}
                      type="button"
                      role="radio"
                      aria-checked={sex === s}
                      onClick={() => {
                        setSex(s)
                        setHeld(false)
                      }}
                      className="h-9 px-3.5 text-[11px] font-bold uppercase tracking-[0.1em]"
                      style={{
                        borderRadius: MM.radius.chip,
                        background: sex === s ? MM.rubySoft : MM.card,
                        border: `1px solid ${sex === s ? MM.rubyBorder : MM.border}`,
                        color: MM.text,
                      }}
                    >
                      {s === "m" ? t("clanBoy", "Menino") : t("clanGirl", "Menina")}
                    </button>
                  ))}
                </div>
                {/* segurar = adulto; soltou (ou o dedo saiu) = jovem de novo */}
                <button
                  type="button"
                  aria-pressed={held}
                  onPointerDown={(e) => {
                    e.preventDefault()
                    e.currentTarget.setPointerCapture?.(e.pointerId)
                    setHeld(true)
                  }}
                  onPointerUp={() => setHeld(false)}
                  onPointerCancel={() => setHeld(false)}
                  onLostPointerCapture={() => setHeld(false)}
                  onKeyDown={(e) => {
                    if (e.key === " " || e.key === "Enter") {
                      e.preventDefault()
                      setHeld(true)
                    }
                  }}
                  onKeyUp={() => setHeld(false)}
                  onBlur={() => setHeld(false)}
                  onContextMenu={(e) => e.preventDefault()}
                  className="h-9 select-none px-4 text-[11px] font-black uppercase tracking-[0.12em]"
                  style={{
                    borderRadius: MM.radius.chip,
                    background: held ? ACCENT[clan] : MM.surface,
                    border: `1px solid ${held ? ACCENT[clan] : MM.border}`,
                    color: held ? "#0A0C10" : MM.text,
                    touchAction: "none",
                    WebkitTouchCallout: "none",
                    WebkitUserSelect: "none",
                  }}
                >
                  {t("clanAdultHold", "Adulto")}
                </button>
                {/* 07/12: Jovem | Adulto de verdade (entra com essa idade) — só administrador vê */}
                {admin && <AdminAgePick t={t} value={age} onChange={setAge} disabled={busy} compact />}
              </div>
            )}

            {clan && <div className="flex-1" />}

            {/* embaixo dele: o nome do personagem */}
            {clan && (
              <div className="pointer-events-auto w-full max-w-[420px] p-3" style={{ borderRadius: MM.radius.panel, background: MM.surface, border: `1px solid ${MM.border}`, boxShadow: MM.shadow }}>
                <label htmlFor="mm-pet-name" className="block text-[11px] font-bold uppercase tracking-[0.14em]" style={{ color: MM.muted }}>
                  {t("clanPetLabel", "Nome do seu personagem")}
                </label>
                <input
                  id="mm-pet-name"
                  value={pet}
                  maxLength={20}
                  autoComplete="off"
                  placeholder={title[clan]}
                  onChange={(e) => setPet(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && void choose()}
                  className="mt-1 h-12 w-full px-3 text-center text-[18px] font-bold outline-none"
                  style={{ borderRadius: MM.radius.button, background: MM.card, border: `1px solid ${nameOk(pet) ? ACCENT[clan] : MM.border}`, color: MM.text }}
                />
                {err && (
                  <p className="mt-2 text-[12px]" style={{ color: MM.danger }} role="alert">
                    {err}
                  </p>
                )}
                <button
                  type="button"
                  onClick={() => void choose()}
                  disabled={!nameOk(pet) || busy}
                  className="mt-2 h-12 w-full text-[14px] font-black uppercase tracking-[0.1em]"
                  style={{
                    borderRadius: MM.radius.button,
                    background: nameOk(pet) && !busy ? ACCENT[clan] : MM.card,
                    border: `1px solid ${nameOk(pet) && !busy ? ACCENT[clan] : MM.border}`,
                    color: nameOk(pet) && !busy ? "#0A0C10" : MM.disabledText,
                  }}
                >
                  {busy ? t("clanBusy", "Preparando sua casa…") : nameOk(pet) ? t("clanPetConfirm", "Escolher {name}").replace("{name}", petShown) : t("clanPetHint", "Dê um nome (2 a 20 letras)")}
                </button>
                <p className="mt-1.5 text-center text-[10.5px]" style={{ color: MM.muted }}>
                  {t("clanForever", "A classe é para sempre — só um artefato raro troca.")}
                </p>
              </div>
            )}
          </>
        )}

        {step !== "pick" && clan && (
          <>
            <div className="flex-1" />
            <section className="pointer-events-auto relative w-full max-w-[560px] p-3" style={{ borderRadius: MM.radius.panel, background: MM.surface, border: `1px solid ${MM.border}`, boxShadow: MM.shadow }}>
              {/* o nome dele, na quina do balão (solto embaixo dele cobria as pernas na tela larga) */}
              <span className="absolute right-3 top-2.5 max-w-[40%] truncate text-[12px] font-black uppercase tracking-[0.12em]" style={{ color: ACCENT[clan] }}>
                {petShown}
              </span>
              <div className="flex items-start gap-3">
                {/* eslint-disable-next-line @next/next/no-img-element -- retrato estático do jogo, como o resto da HUD */}
                <img src={PORTRAIT.raposa_adulta} alt="" width={56} height={70} className="h-[70px] w-[56px] shrink-0 object-cover object-top" style={{ borderRadius: MM.radius.chip }} draggable={false} />
                <div className="min-w-0 flex-1" role="status" aria-live="polite">
                  <p className="mb-1 text-[11px] font-bold uppercase tracking-[0.18em]" style={{ color: MM.muted }}>
                    {tx("npc_nivea_name")}
                  </p>
                  {step === "story" && (
                    <p key={story[page]} className="text-[15px] leading-snug sm:text-[17px]">
                      {tx(story[page])}
                    </p>
                  )}
                  {step === "you" && (
                    <>
                      <p className="text-[15px] font-bold leading-snug sm:text-[17px]">{t("clanYouTitle", "Agora coloque o seu nome.")}</p>
                      <p className="text-[13px] leading-snug" style={{ color: MM.muted }}>
                        {t("clanYouLine", "{pet} vai te chamar pelo seu nome.").replace("{pet}", petShown)}
                      </p>
                    </>
                  )}
                  {step === "end" && (
                    <p className="text-[15px] leading-snug sm:text-[17px]">{tx("npc_nivea_despertar_5")}</p>
                  )}
                </div>
              </div>

              {step === "you" && (
                <>
                  <label htmlFor="mm-my-name" className="sr-only">
                    {t("clanYouLabel", "Seu nome no jogo")}
                  </label>
                  <input
                    id="mm-my-name"
                    value={nick}
                    maxLength={20}
                    autoComplete="off"
                    autoFocus
                    placeholder={t("clanYouLabel", "Seu nome no jogo")}
                    onChange={(e) => setNick(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && void saveNick()}
                    className="mt-3 h-12 w-full px-3 text-center text-[18px] font-bold outline-none"
                    style={{ borderRadius: MM.radius.button, background: MM.card, border: `1px solid ${nameOk(nick) ? ACCENT[clan] : MM.border}`, color: MM.text }}
                  />
                </>
              )}
              {err && step !== "story" && (
                <p className="mt-2 text-[12px]" style={{ color: MM.danger }} role="alert">
                  {err}
                </p>
              )}
              <button
                type="button"
                disabled={busy || (step === "you" && !nameOk(nick))}
                onClick={() => {
                  if (step === "story") return page >= story.length - 1 ? setStep("you") : setPage((n) => n + 1)
                  if (step === "you") return void saveNick()
                  onChosen()
                }}
                className="mt-3 h-12 w-full text-[14px] font-black uppercase tracking-[0.1em] disabled:opacity-50"
                style={{ borderRadius: MM.radius.button, background: MM.rubyFill, border: `1px solid ${MM.rubyBorder}`, color: MM.text }}
              >
                {step === "end" ? tx("capsuleEnter") : step === "you" ? (busy ? t("nickBusy", "Guardando…") : t("clanYouConfirm", "Pronto")) : tx("npcNext")}
              </button>
              {step === "story" && (
                <div className="mt-2 flex justify-center gap-1.5" aria-hidden>
                  {story.map((k, i) => (
                    <span key={k} className="block" style={{ width: i === page ? 18 : 6, height: 6, borderRadius: 999, background: i <= page ? ACCENT[clan] : "rgba(243,239,230,0.3)" }} />
                  ))}
                </div>
              )}
            </section>
          </>
        )}
      </div>
    </div>
  )
}
