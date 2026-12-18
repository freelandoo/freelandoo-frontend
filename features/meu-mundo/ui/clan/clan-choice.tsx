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
// 18/12 (Alex, pela referência MMORPG): o passo "pick" virou a TELA DE CRIAÇÃO DE PERSONAGEM (clan-create.tsx:
// painel de configuração, personagem grande no centro, a classe e o nome à direita; abas no celular em pé).
// Os cards grandes de antes (clan-cards.tsx) saíram; a espécie começa sorteada e troca no painel.
// Fundo (18/12, Alex): o último plano da intro grande, que toca logo antes desta tela na 1ª vez.
// Aparelho fraco (data-mm-fx="low") ou sem WebGL: o retrato no lugar do palco.
// Recarregou no meio: o page.tsx abre a tela dos apelidos (nickname-choice), que já vem com o
// nome do personagem preenchido.
// Texto: ui/talk/npc-text.json (falas da Nívea) + scripts/i18n-mm-escolha-personagem-merge.js.

import { useCallback, useEffect, useRef, useState } from "react"
import { useTranslations } from "@/components/i18n/I18nProvider"
import { getToken } from "@/lib/auth"
import { MM } from "../hud/tokens"
import { LanguageButton } from "../hud/language-item"
import { PORTRAIT } from "../portraits"
import { CLANS, type Clan, type Sex } from "../../classes"
import { postClanChoose, postLifeNickname, postLifePetName } from "../../data"
import { linesOfClan } from "../../characters/rules"
import { type LineFamily, type LineSpecies, lineFamilyOf } from "../../clan-lines"
import type { CharacterStage, StageFrame } from "../../engine/character-stage"
import type { BodyId } from "../../types"
import { choiceBody, lineOf } from "./choice-body"
import { type AdminStage, useMmAdmin } from "./admin-age-pick"
import ClanCreate, { CLAN_GLOW, type StageHole } from "./clan-create"
import cc from "./clan-create.module.css"
import TEXT from "../talk/npc-text.json"

const ACCENT = CLAN_GLOW
const PT: Record<string, string[]> = TEXT
type T = (k: string, f: string) => string
type Step = "pick" | "story" | "you" | "end"

/** Pés no meio, um pouco acima da metade de baixo (o nome fica embaixo dele): a conversa com a Nívea. */
const FRAME: StageFrame = {
  feetX: 0.5,
  feetY: 0.73,
  figure: 0.4,
  still: true,
  face: Math.PI - 0.2,
}
/** Quanto da altura do buraco o corpo ocupa (o resto: folga do cabelo/orelhas em cima). */
const FILL = 0.9

/** Na criação: os pés no fundo do buraco que a tela mediu (clan-create), o corpo do tamanho dele. */
function holeFrame(r: StageHole): StageFrame {
  const W = window.innerWidth || 1
  const H = window.innerHeight || 1
  return {
    ...FRAME,
    feetX: (r.x + r.w / 2) / W,
    feetY: (r.y + r.h) / H,
    figure: (Math.min(r.h, r.w * 2.2) * FILL) / H,
  }
}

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

export default function ClanChoice({ onChosen, onBack }: { onChosen: () => void; onBack?: () => void }) {
  const t = useTranslations("MeuMundo") as T
  const tx = (k: string) => t(k, PT[k]?.[0] ?? k)
  const [step, setStep] = useState<Step>("pick")
  // a espécie começa sorteada (nenhum lado na frente); troca no painel
  const [clan, setClan] = useState<Clan | null>(() => CLANS[Math.floor(Math.random() * CLANS.length)])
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
  const [still, setStill] = useState(false)
  // onde o personagem cabe na tela de criação (medido por clan-create)
  const [hole, setHole] = useState<StageHole | null>(null)
  const onHole = useCallback((r: StageHole) => setHole((o) => (o && o.x === r.x && o.y === r.y && o.w === r.w && o.h === r.h ? o : r)), [])
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const stageRef = useRef<CharacterStage | null>(null)
  // o enquadramento de agora: na criação, o buraco medido; na conversa, o de sempre
  const frame = step === "pick" && hole ? holeFrame(hole) : FRAME
  const frameRef = useRef<StageFrame>(frame)
  frameRef.current = frame
  const frameKey = `${frame.feetX.toFixed(4)}:${frame.feetY.toFixed(4)}:${frame.figure.toFixed(4)}`
  useEffect(() => {
    stageRef.current?.reframe(frameRef.current)
  }, [frameKey])
  // o que o palco mostrou por último (só a fase mudou = transforma no lugar, sem entrada)
  const shownRef = useRef<string>("")

  const title: Record<Clan, string> = {
    raposa: t("clanFox", "Raposa"),
    vampiro: t("clanVampire", "Vampiro"),
  }
  const lines = clan ? (linesOfClan(clan) as LineSpecies[]) : []
  const families = [...new Set(lines.map(lineFamilyOf))]
  // a linha escolhida (null = Clássico) e o corpo no palco (jovem; segurando "Adulto", o adulto)
  const line: LineSpecies | null = clan && family ? lineOf(clan, family, sex) : null
  const body: BodyId | null = clan ? choiceBody(clan, family, sex, held || age === "adult") : null

  // o palco 3D (motor próprio; sair da tela descarta tudo)
  useEffect(() => {
    setStill(lowTier() || !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches)
    if (lowTier()) return setFlat(true)
    const canvas = canvasRef.current
    if (!canvas) return
    let alive = true
    let stage: CharacterStage | null = null
    void import("../../engine/character-stage")
      .then(({ CharacterStage }) => {
        if (!alive) return
        const reduced = !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
        stage = new CharacterStage(canvas, reduced, frameRef.current)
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
    let tries = 0
    let dead = false
    let timer = 0
    const show = () => {
      if (dead) return
      const s = stageRef.current
      if (s) {
        // decide aqui (o palco pronto): a espécie já vem escolhida na montagem e o efeito pode rodar 2x
        const morph = shownRef.current === who
        shownRef.current = who
        // o outro estágio do mesmo personagem já baixado: segurar troca na hora
        if (!morph) s.preload([choiceBody(clan, family, sex, !held)])
        return void s
          .show(
            {
              body,
              holo: false,
              color: ACCENT[clan],
              accent: "#FFFFFF",
              look: "",
            },
            morph,
          )
          .then(() => morph && s.flash(ACCENT[clan]))
          .catch(() => setFlat(true))
      }
      // o motor ainda está carregando: tenta de novo em seguida
      if (++tries < 40) timer = window.setTimeout(show, 100)
    }
    show()
    return () => {
      dead = true
      window.clearTimeout(timer)
    }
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
    <div className="fixed inset-0 overflow-hidden" style={{ background: "#0A0C10", color: MM.text }}>
      {/* 18/12 (Alex): o fundo é o ÚLTIMO PLANO da intro grande (a Bruxa-raposa e o Vampiro diante do deus):
          a intro acaba e a escolha continua na mesma cena (ui/opening/intro-film.tsx) */}
      {/* eslint-disable-next-line @next/next/no-img-element -- quadro do filme, uma imagem só */}
      <img src={INTRO_END} alt="" aria-hidden draggable={false} className="pointer-events-none absolute inset-0 h-full w-full object-cover" style={{ objectPosition: "50% 45%" }} />
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            step === "pick"
              ? "radial-gradient(60% 70% at 50% 55%, rgba(5,3,12,0.05), rgba(5,3,12,0.45) 75%), linear-gradient(180deg, rgba(5,3,12,0.55) 0%, rgba(5,3,12,0.15) 30%, rgba(5,3,12,0.25) 70%, rgba(5,3,12,0.7) 100%)"
              : "linear-gradient(180deg, rgba(5,3,12,0.7) 0%, rgba(5,3,12,0.35) 30%, rgba(5,3,12,0.42) 70%, rgba(5,3,12,0.75) 100%)",
        }}
      />
      {/* o círculo mágico sob os pés (por baixo do palco; o anel 3D do palco acende por cima) */}
      {step === "pick" && hole && clan && <MagicCircle hole={hole} clan={clan} />}
      {/* o palco: o personagem de pé, girando quando se arrasta */}
      {flat ? (
        body && (
          // eslint-disable-next-line @next/next/no-img-element -- retrato local (aparelho fraco / sem WebGL)
          <img
            src={PORTRAIT[body]}
            alt={clan ? title[clan] : ""}
            draggable={false}
            className="pointer-events-none absolute object-contain object-bottom"
            style={
              step === "pick" && hole
                ? {
                    left: hole.x,
                    top: hole.y + hole.h * 0.1,
                    width: hole.w,
                    height: hole.h * 0.9,
                  }
                : {
                    left: "50%",
                    top: "18%",
                    height: "52%",
                    transform: "translateX(-50%)",
                  }
            }
          />
        )
      ) : (
        <canvas ref={canvasRef} className="absolute inset-0 h-full w-full touch-none" style={{ cursor: clan ? "grab" : "default" }} aria-label={clan ? title[clan] : t("clanPickTitle", "Raposa ou Vampiro?")} />
      )}

      {step === "pick" && clan && (
        <ClanCreate
          t={t}
          clan={clan}
          onClan={(c) => {
            if (c !== clan) setFamily(null)
            setClan(c)
            setHeld(false)
          }}
          families={families}
          family={family}
          onFamily={(f) => {
            setFamily(f)
            setHeld(false)
          }}
          line={line}
          sex={sex}
          onSex={(s) => {
            setSex(s)
            setHeld(false)
          }}
          held={held}
          onHold={setHeld}
          admin={admin}
          age={age}
          onAge={setAge}
          pet={pet}
          onPet={setPet}
          nameOk={nameOk(pet)}
          busy={busy}
          err={err}
          onCreate={() => void choose()}
          onBack={onBack}
          still={still}
          onHole={onHole}
        />
      )}

      {step !== "pick" && (
        <div
          className="pointer-events-none absolute inset-0 flex flex-col items-center px-4"
          style={{
            paddingTop: "max(14px, env(safe-area-inset-top))",
            paddingBottom: "max(14px, env(safe-area-inset-bottom))",
          }}
        >
          <div className="flex w-full max-w-[760px] items-center justify-between gap-2">
            <p className="text-[10px] font-bold uppercase tracking-[0.18em] sm:text-[11px]" style={{ color: MM.muted }}>
              {tx("capsuleEyebrow")}
            </p>
            <div className="pointer-events-auto">
              <LanguageButton />
            </div>
          </div>

          {clan && (
            <>
              <div className="flex-1" />
              <section
                className="pointer-events-auto relative w-full max-w-[560px] p-3"
                style={{
                  borderRadius: MM.radius.panel,
                  background: MM.surface,
                  border: `1px solid ${MM.border}`,
                  boxShadow: MM.shadow,
                }}
              >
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
                    {step === "end" && <p className="text-[15px] leading-snug sm:text-[17px]">{tx("npc_nivea_despertar_5")}</p>}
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
                      style={{
                        borderRadius: MM.radius.button,
                        background: MM.card,
                        border: `1px solid ${nameOk(nick) ? ACCENT[clan] : MM.border}`,
                        color: MM.text,
                      }}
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
                  style={{
                    borderRadius: MM.radius.button,
                    background: MM.rubyFill,
                    border: `1px solid ${MM.rubyBorder}`,
                    color: MM.text,
                  }}
                >
                  {step === "end" ? tx("capsuleEnter") : step === "you" ? (busy ? t("nickBusy", "Guardando…") : t("clanYouConfirm", "Pronto")) : tx("npcNext")}
                </button>
                {step === "story" && (
                  <div className="mt-2 flex justify-center gap-1.5" aria-hidden>
                    {story.map((k, i) => (
                      <span
                        key={k}
                        className="block"
                        style={{
                          width: i === page ? 18 : 6,
                          height: 6,
                          borderRadius: 999,
                          background: i <= page ? ACCENT[clan] : "rgba(243,239,230,0.3)",
                        }}
                      />
                    ))}
                  </div>
                )}
              </section>
            </>
          )}
        </div>
      )}
    </div>
  )
}

/**
 * O círculo mágico sob os pés na criação: SVG leve (anéis, runas e a estrela), deitado em perspectiva e girando
 * devagar; ouro da espécie com o brilho dela. Fica por baixo do canvas (o personagem pisa nele).
 */
function MagicCircle({ hole, clan }: { hole: StageHole; clan: Clan }) {
  const size = Math.min(hole.w * 0.95, hole.h * 0.62)
  const gold = clan === "vampiro" ? "#D4B478" : "#F3D69A"
  const glow = CLAN_GLOW[clan]
  const runes = Array.from({ length: 24 }, (_, i) => i)
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute"
      style={{
        left: hole.x + hole.w / 2 - size / 2,
        top: hole.y + hole.h - size / 2,
        width: size,
        height: size,
        transform: "scaleY(0.3)",
        transition: "left 300ms, top 300ms",
      }}
    >
      <svg viewBox="-100 -100 200 200" className={`${cc.magic} h-full w-full`} style={{ filter: `drop-shadow(0 0 6px ${glow})`, opacity: 0.9 }}>
        <defs>
          <radialGradient id="mmcGlow">
            <stop offset="0" stopColor={glow} stopOpacity="0.55" />
            <stop offset="0.6" stopColor={glow} stopOpacity="0.12" />
            <stop offset="1" stopColor={glow} stopOpacity="0" />
          </radialGradient>
        </defs>
        <circle r="98" fill="url(#mmcGlow)" />
        <circle r="94" fill="none" stroke={gold} strokeWidth="1.6" />
        <circle r="86" fill="none" stroke={gold} strokeWidth="0.7" opacity="0.8" />
        <circle r="62" fill="none" stroke={glow} strokeWidth="1.2" />
        {runes.map((i) => {
          const a = (i / runes.length) * Math.PI * 2
          const x = Math.cos(a) * 90
          const y = Math.sin(a) * 90
          return (
            <path
              key={i}
              d={i % 2 ? "M-2.5 -2 L2.5 2 M-2.5 2 L0 -2.5" : "M0 -3 L0 3 M-2 0 L2 0"}
              transform={`translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${((a * 180) / Math.PI + 90).toFixed(0)})`}
              stroke={gold}
              strokeWidth="1"
              fill="none"
            />
          )
        })}
        <path d="M0 -62 L18 -18 L62 0 L18 18 L0 62 L-18 18 L-62 0 L-18 -18 Z" fill="none" stroke={gold} strokeWidth="1" opacity="0.85" />
        <path d="M0 -62 L54 31 L-54 31 Z M0 62 L-54 -31 L54 -31 Z" fill="none" stroke={glow} strokeWidth="0.9" opacity="0.7" />
        <circle r="22" fill="none" stroke={gold} strokeWidth="1" />
      </svg>
    </div>
  )
}
