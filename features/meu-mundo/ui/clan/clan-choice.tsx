"use client"

// features/meu-mundo/ui/clan/clan-choice.tsx — a ENTRADA DO JOGO: escolher o personagem.
//
// Refeita em 02/12/2026 (pedido do Alex). Abre ANTES do jogo para quem ainda não tem classe
// (o GET /neighborhood responde 409 needs_clan) e ninguém entra sem passar por ela:
//   1. "pick"  — Raposa ou Vampiro: tocar em um e ele aparece em 3D no palco (CharacterStage,
//               05/12: + o CORPO — o de sempre ou uma das linhas da classe (clan-lines.ts);
//               07/12: a linha (Brasa/Rochedo, Manopla/Bruxa) mostra o menino e a menina dela em
//               3D lado a lado (LinePairStage) para tocar no que quer; "Adulto" de SEGURAR em cada
//               um mostra a versão adulta enquanto está apertado (toque do celular incluso);
//               o mesmo da Criogenia/Ficha); tocar no outro troca. Menino/Menina. Embaixo
//               dele, o NOME DO PERSONAGEM. "Escolher" = POST /clan (a mesma rota de antes)
//               e POST /life/pet-name.
//   2. "story" — a Dra. Nívea explica por que os povos vivem separados (Morkhan, a pedra, a
//               Trégua), o néctar da semana e a entrega no domingo na estátua do seu deus, e
//               os fragmentos dos outros personagens (historia/v2/01-mitologia-base.md).
//   3. "you"   — "Agora coloque o seu nome": o personagem vai te chamar por ele (POST /life/nickname).
//   4. "end"   — a última fala dela e "Levantar" entra no jogo.
// Sem fundo por enquanto (Alex, 02/12: "deixa sem fundo pra fazermos depois"): só o escuro.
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
import { linesOfClan, speciesSex } from "../../characters/rules"
import { type LineBody, type LineFamily, type LineSpecies, LINE_FAMILY_PT, LINE_HINT_PT, lineFamilyOf } from "../../clan-lines"
import type { CharacterStage } from "../../engine/character-stage"
import type { LinePairStage } from "../../engine/line-pair-stage"
import { BACKDROP, StageBackdrop } from "../kit/stage-backdrop"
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

export default function ClanChoice({ onChosen }: { onChosen: () => void }) {
  const t = useTranslations("MeuMundo") as T
  const tx = (k: string) => t(k, PT[k]?.[0] ?? k)
  const [step, setStep] = useState<Step>("pick")
  const [clan, setClan] = useState<Clan | null>(null)
  const [sex, setSex] = useState<Sex>("m")
  // 05/12: a linha de corpo (null = o corpo de sempre); trocar de classe volta ao de sempre.
  // 07/12: escolhe-se a FAMÍLIA (Brasa, Rochedo…) e depois quem dela no palco do par (0 menino, 1 menina)
  const [family, setFamily] = useState<LineFamily | null>(null)
  const [pick, setPick] = useState<0 | 1>(0)
  // o "Adulto" que está apertado agora (null = nenhum)
  const [held, setHeld] = useState<0 | 1 | null>(null)
  // sobe quando o palco do par fica pronto (os efeitos de mostrar rodam de novo)
  const [pairReady, setPairReady] = useState(0)
  const [pet, setPet] = useState("")
  const [nick, setNick] = useState("")
  const [page, setPage] = useState(0)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [flat, setFlat] = useState(false)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const stageRef = useRef<CharacterStage | null>(null)
  const pairCanvasRef = useRef<HTMLCanvasElement | null>(null)
  const pairRef = useRef<LinePairStage | null>(null)

  const title: Record<Clan, string> = { raposa: t("clanFox", "Raposa"), vampiro: t("clanVampire", "Vampiro") }
  const what: Record<Clan, string> = {
    raposa: t("clanFoxLine", "Magia com o cajado: golpes de longe e em área."),
    vampiro: t("clanVampireLine", "Espada na mão: golpes rápidos de perto."),
  }
  const lines = clan ? (linesOfClan(clan) as LineSpecies[]) : []
  const families = [...new Set(lines.map(lineFamilyOf))]
  // o par da família: menino primeiro, menina depois
  const pair = family ? lines.filter((l) => lineFamilyOf(l) === family).sort((a, b) => (speciesSex(a, "m") === "m" ? -1 : 0) - (speciesSex(b, "m") === "m" ? -1 : 0)) : []
  const line: LineSpecies | null = pair[pick] ?? null
  const pairKey = pair.join(",")
  // no palco grande só o corpo de sempre; a linha aparece no palco do par
  const body = clan && !family ? YOUNG_BODY[clan][sex] : null
  const lineName = (l: LineSpecies) => t(`lineBody_${l}`, l)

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

  // tocou em um: ele aparece no palco (e troca quando toca no outro ou no sexo)
  useEffect(() => {
    if (clan && !body) stageRef.current?.hide()
    if (!clan || !body) return
    let tries = 0
    const show = () => {
      const s = stageRef.current
      if (s) return void s.show({ body, holo: false, color: ACCENT[clan], accent: "#FFFFFF", look: "" }).catch(() => setFlat(true))
      // o motor ainda está carregando: tenta de novo em seguida
      if (++tries < 40) window.setTimeout(show, 100)
    }
    show()
  }, [clan, body])

  // 07/12: o palco do par (só enquanto há família escolhida; sai da tela = descarta)
  const hasPair = !!family && !flat
  useEffect(() => {
    if (!hasPair || !clan) return
    const canvas = pairCanvasRef.current
    if (!canvas) return
    let alive = true
    let stage: LinePairStage | null = null
    void import("../../engine/line-pair-stage")
      .then(({ LinePairStage }) => {
        if (!alive) return
        const reduced = !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
        stage = new LinePairStage(canvas, reduced, ACCENT[clan])
        pairRef.current = stage
        setPairReady((n) => n + 1)
      })
      .catch(() => alive && setFlat(true))
    return () => {
      alive = false
      pairRef.current = null
      stage?.dispose()
    }
  }, [hasPair, clan])

  // os dois da família no palco (jovens; o apertado vira adulto) + os adultos baixados antes
  useEffect(() => {
    const st = pairRef.current
    if (!st || !pairKey) return
    const sp = pairKey.split(",") as LineSpecies[]
    st.preload(sp as LineBody[])
    sp.forEach((s, i) => void st.show(i as 0 | 1, (held === i ? s : `${s}_jovem`) as LineBody, true).catch(() => setFlat(true)))
  }, [pairKey, held, pairReady])
  useEffect(() => {
    pairRef.current?.select(pick)
  }, [pick, pairReady])

  const story = clan ? storyOf(clan) : []

  const choose = async () => {
    const token = getToken()
    if (!clan || !nameOk(pet) || !token || busy) return
    setBusy(true)
    setErr(null)
    const r = await postClanChoose(token, clan, line ? speciesSex(line, sex) : sex, line)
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
      <StageBackdrop
        ids={[BACKDROP.clanNone, BACKDROP.clanRaposa, BACKDROP.clanVampiro]}
        active={clan === "raposa" ? BACKDROP.clanRaposa : clan === "vampiro" ? BACKDROP.clanVampiro : BACKDROP.clanNone}
        position="50% 70%"
        shade={0.42}
        topShade={0.7}
      />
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

            {/* 05/12: o corpo — o de sempre ou uma linha da classe (cada linha tem o sexo dela) */}
            {clan && (
              <div className="pointer-events-auto mt-2 flex max-w-[760px] flex-wrap justify-center gap-1.5" role="radiogroup" aria-label={t("clanLineTitle", "Corpo")}>
                {[null, ...families].map((f) => {
                  const on = family === f
                  const first = f ? lines.find((l) => lineFamilyOf(l) === f) : null
                  const pic = first ? PORTRAIT[`${first}_jovem` as LineBody] : PORTRAIT[YOUNG_BODY[clan][sex]]
                  return (
                    <button
                      key={f ?? "classic"}
                      type="button"
                      role="radio"
                      aria-checked={on}
                      onClick={() => {
                        setFamily(f)
                        setPick(sex === "f" ? 1 : 0)
                        setHeld(null)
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

            {!family && (
            <div className="pointer-events-auto mt-2 flex gap-2" role="radiogroup" aria-label={tx("capsuleBody")}>
              {(["m", "f"] as const).map((s) => (
                <button
                  key={s}
                  type="button"
                  role="radio"
                  aria-checked={sex === s}
                  onClick={() => setSex(s)}
                  className="h-8 px-3.5 text-[11px] font-bold uppercase tracking-[0.1em]"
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
            )}

            {family && clan ? (
              // 07/12: o menino e a menina da linha em 3D; tocar escolhe, "Adulto" de segurar mostra o adulto
              <div className="relative mt-2 w-full max-w-[760px] flex-1" style={{ minHeight: 220 }}>
                {flat ? (
                  <div className="pointer-events-none absolute inset-0 flex">
                    {pair.map((s, i) => (
                      // eslint-disable-next-line @next/next/no-img-element -- retrato local (aparelho fraco / sem WebGL)
                      <img key={s} src={PORTRAIT[(held === i ? s : `${s}_jovem`) as LineBody]} alt="" draggable={false} className="h-full w-1/2 object-contain object-bottom" />
                    ))}
                  </div>
                ) : (
                  <canvas ref={pairCanvasRef} className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden />
                )}
                <div className="absolute inset-0 flex" role="radiogroup" aria-label={t("clanLineTitle", "Corpo")}>
                  {pair.map((s, i) => {
                    const on = pick === i
                    return (
                      <div key={s} className="flex h-full w-1/2 flex-col items-center justify-end gap-1.5 pb-1">
                        <button
                          type="button"
                          role="radio"
                          aria-checked={on}
                          aria-label={lineName(s)}
                          onClick={() => setPick(i as 0 | 1)}
                          className="pointer-events-auto w-full flex-1"
                          style={{ background: "transparent" }}
                        />
                        <button
                          type="button"
                          onClick={() => setPick(i as 0 | 1)}
                          className="pointer-events-auto h-8 px-3.5 text-[11px] font-bold uppercase tracking-[0.1em]"
                          style={{
                            borderRadius: MM.radius.chip,
                            background: on ? `${ACCENT[clan]}33` : MM.card,
                            border: `${on ? 2 : 1}px solid ${on ? ACCENT[clan] : MM.border}`,
                            color: MM.text,
                            boxShadow: on ? `0 0 0 3px ${ACCENT[clan]}33` : undefined,
                          }}
                        >
                          {speciesSex(s, "m") === "m" ? t("clanBoy", "Menino") : t("clanGirl", "Menina")}
                        </button>
                        {/* segurar = adulto; soltou (ou o dedo saiu) = jovem de novo */}
                        <button
                          type="button"
                          aria-pressed={held === i}
                          onPointerDown={(e) => {
                            e.preventDefault()
                            e.currentTarget.setPointerCapture?.(e.pointerId)
                            setHeld(i as 0 | 1)
                          }}
                          onPointerUp={() => setHeld(null)}
                          onPointerCancel={() => setHeld(null)}
                          onLostPointerCapture={() => setHeld(null)}
                          onKeyDown={(e) => {
                            if (e.key === " " || e.key === "Enter") {
                              e.preventDefault()
                              setHeld(i as 0 | 1)
                            }
                          }}
                          onKeyUp={() => setHeld(null)}
                          onBlur={() => setHeld(null)}
                          onContextMenu={(e) => e.preventDefault()}
                          className="pointer-events-auto h-9 select-none px-4 text-[11px] font-black uppercase tracking-[0.12em]"
                          style={{
                            borderRadius: MM.radius.chip,
                            background: held === i ? ACCENT[clan] : MM.surface,
                            border: `1px solid ${held === i ? ACCENT[clan] : MM.border}`,
                            color: held === i ? "#0A0C10" : MM.text,
                            touchAction: "none",
                            WebkitTouchCallout: "none",
                            WebkitUserSelect: "none",
                          }}
                        >
                          {t("clanAdultHold", "Adulto")}
                        </button>
                      </div>
                    )
                  })}
                </div>
              </div>
            ) : (
              <div className="flex-1" />
            )}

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
