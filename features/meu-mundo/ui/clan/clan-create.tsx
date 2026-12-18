"use client"

// features/meu-mundo/ui/clan/clan-create.tsx — a TELA DE CRIAÇÃO DE PERSONAGEM (passo "pick" de clan-choice.tsx).
//
// Refeita em 18/12/2026 pela referência do Alex (MMORPG de fantasia sombria, a mesma linguagem do modal de
// servidores): três áreas por cima do fundo da intro grande —
//   • esquerda: Espécie (dois cards com retrato), Linhagem (Clássico + as linhas reais da classe, clan-lines.ts),
//     Personagem (Menino/Menina) e Fase (Jovem/Adulto; o comum segura "Adulto" para ver, o admin escolhe de verdade);
//   • centro: o buraco do palco 3D (clan-choice mede o retângulo e enquadra o personagem nele), o círculo mágico
//     sob os pés (clan-choice desenha por baixo do canvas) e o nome da linhagem;
//   • direita: ícone e nome da espécie, a descrição, o trecho da intro grande daquela espécie numa moldura de
//     ouro, o nome do personagem e "Criar personagem".
// Tema: UM componente, a espécie só troca as variáveis (data-clan no CSS). Celular em pé: palco em cima, abas
// embaixo e o botão sempre à mão; celular deitado: painéis estreitos dos lados, rolando por dentro.
// A lógica (POST /clan, /life/pet-name, regras) continua em clan-choice.tsx; aqui só a tela.

import { useEffect, useRef, useState, type ReactNode } from "react"
import { ArrowLeft, ArrowRight, Loader2, Pencil } from "lucide-react"
import { Cormorant_Garamond } from "next/font/google"
import { archivo } from "../status/evo-skin"
import { LanguageButton } from "../hud/language-item"
import { PORTRAIT } from "../portraits"
import { CLANS, YOUNG_BODY, type Clan, type Sex } from "../../classes"
import { type LineFamily, type LineSpecies, LINE_FAMILY_PT, LINE_HINT_PT, LINE_NAME_PT } from "../../clan-lines"
import type { AdminStage } from "./admin-age-pick"
import { choiceBody } from "./choice-body"
import { GoldDiamond, GoldOrnaments } from "../kit/gold-ornaments"
import st from "./clan-create.module.css"

const serif = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  display: "swap",
})

type T = (k: string, f: string) => string

/** A cor de luz de cada espécie (o anel do palco e o brilho da troca; o resto do tema mora no CSS). */
export const CLAN_GLOW: Record<Clan, string> = {
  vampiro: "#A77DE0",
  raposa: "#E8A34A",
}

/** O trecho da intro grande de cada espécie (public/meu-mundo/abertura; o vampiro chuta o portão, a raposa voa de cajado). */
const CLIP: Record<Clan, string> = {
  vampiro: "/meu-mundo/abertura/classe-vampiro",
  raposa: "/meu-mundo/abertura/classe-raposa",
}

/** Onde o personagem cabe (px da janela), medido pela tela: clan-choice enquadra o palco 3D nele. */
export interface StageHole {
  x: number
  y: number
  w: number
  h: number
}

type Tab = "species" | "line" | "body" | "class"

export interface ClanCreateProps {
  t: T
  clan: Clan
  onClan: (c: Clan) => void
  families: LineFamily[]
  family: LineFamily | null
  onFamily: (f: LineFamily | null) => void
  line: LineSpecies | null
  sex: Sex
  onSex: (s: Sex) => void
  held: boolean
  onHold: (on: boolean) => void
  admin: boolean
  age: AdminStage
  onAge: (a: AdminStage) => void
  pet: string
  onPet: (v: string) => void
  nameOk: boolean
  busy: boolean
  err: string | null
  onCreate: () => void
  onBack?: () => void
  /** aparelho fraco ou movimento reduzido: o quadro parado no lugar do vídeo */
  still: boolean
  onHole: (r: StageHole) => void
}

/** A mesma regra do CSS (.sheet): celular em pé ou janela estreita. */
const TALL_QUERY = "(max-width: 760px) and (orientation: portrait), (max-width: 620px)"
function useTall(): boolean {
  const [tall, setTall] = useState(() => typeof window !== "undefined" && !!window.matchMedia?.(TALL_QUERY).matches)
  useEffect(() => {
    const mq = window.matchMedia?.(TALL_QUERY)
    if (!mq) return
    const on = () => setTall(mq.matches)
    on()
    mq.addEventListener("change", on)
    return () => mq.removeEventListener("change", on)
  }, [])
  return tall
}

export default function ClanCreate(p: ClanCreateProps) {
  const { t, clan, family, line, sex, held, admin, age, busy } = p
  const holeRef = useRef<HTMLDivElement | null>(null)
  const [tab, setTab] = useState<Tab>("species")
  const [pulse, setPulse] = useState<string>("")
  // celular em pé: as abas embaixo; senão os dois painéis (só um dos dois existe: um vídeo, um campo de nome)
  const tall = useTall()

  const title: Record<Clan, string> = {
    raposa: t("clanFox", "Raposa"),
    vampiro: t("clanVampire", "Vampiro"),
  }
  const what: Record<Clan, string> = {
    raposa: t("clanFoxLine", "Magia com o cajado: golpes de longe e em área."),
    vampiro: t("clanVampireLine", "Espada na mão: golpes rápidos de perto."),
  }
  const famName = (f: LineFamily | null) => (f ? t(`lineFamily_${f}`, LINE_FAMILY_PT[f]) : t("clanLineClassic", "Clássico"))
  const stageName = line ? t(`lineBody_${line}`, LINE_NAME_PT[line]) : clan === "vampiro" ? t("clanStageClassicV", "Vampiro clássico") : t("clanStageClassicF", "Raposa clássica")
  const adult = held || age === "adult"

  // o buraco do palco: mede e avisa sempre que a tela muda de tamanho
  const { onHole } = p
  useEffect(() => {
    const el = holeRef.current
    if (!el) return
    const send = () => {
      const r = el.getBoundingClientRect()
      if (r.width > 4 && r.height > 4) onHole({ x: r.left, y: r.top, w: r.width, h: r.height })
    }
    send()
    const ro = new ResizeObserver(send)
    ro.observe(el)
    window.addEventListener("resize", send)
    return () => {
      ro.disconnect()
      window.removeEventListener("resize", send)
    }
  }, [onHole])

  const tap = (key: string, fn: () => void) => {
    setPulse(key)
    fn()
  }

  // ── os pedaços (os mesmos no PC e nas abas do celular) ──
  const speciesCards = (
    <div className={st.speciesRow} role="radiogroup" aria-label={t("clanSpecies", "Espécie")}>
      {CLANS.map((c) => {
        const on = c === clan
        return (
          <button
            key={c}
            type="button"
            role="radio"
            aria-checked={on}
            data-on={on || undefined}
            data-pulse={pulse === `c:${c}` || undefined}
            aria-label={title[c]}
            className={st.card}
            onClick={() => tap(`c:${c}`, () => p.onClan(c))}
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- retrato estático do jogo */}
            <img src={PORTRAIT[YOUNG_BODY[c][sex]]} alt="" draggable={false} className={st.cardImg} />
            <span className={`${serif.className} ${st.cardName}`}>{title[c]}</span>
            <Gem className={st.cardGem} />
          </button>
        )
      })}
    </div>
  )

  const lineCards = (
    <div className={st.lineRow} role="radiogroup" aria-label={t("clanLineage", "Linhagem")}>
      {[null, ...p.families].map((f) => {
        const on = family === f
        const k = `f:${f ?? "classic"}`
        return (
          <button
            key={f ?? "classic"}
            type="button"
            role="radio"
            aria-checked={on}
            data-on={on || undefined}
            data-pulse={pulse === k || undefined}
            aria-label={famName(f)}
            className={`${st.card} ${st.cardLine}`}
            onClick={() => tap(k, () => p.onFamily(f))}
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- retrato estático do jogo */}
            <img src={PORTRAIT[choiceBody(clan, f, sex, false)]} alt="" draggable={false} className={st.cardImg} />
            <span className={`${serif.className} ${st.cardName}`}>{famName(f)}</span>
            <Gem className={st.cardGem} />
          </button>
        )
      })}
    </div>
  )

  const bodyPick = (
    <div className={st.bodyPick}>
      <div>
        <Section serifCls={serif.className} label={t("clanCharacter", "Personagem")} />
        <div className={st.segRow} role="radiogroup" aria-label={t("clanCharacter", "Personagem")}>
          {(["m", "f"] as const).map((s) => (
            <button key={s} type="button" role="radio" aria-checked={sex === s} data-on={sex === s || undefined} className={`${serif.className} ${st.seg}`} onClick={() => p.onSex(s)}>
              {s === "m" ? t("clanBoy", "Menino") : t("clanGirl", "Menina")}
            </button>
          ))}
        </div>
      </div>
      <div>
        <Section serifCls={serif.className} label={t("clanPhase", "Fase")} tag={admin ? t("ageAdminTag", "ADM") : undefined} />
        {admin ? (
          // 07/12: só administrador entra já adulto (testar os corpos); o valor vai como `stage` no POST /clan
          <div className={st.segRow} role="radiogroup" aria-label={t("ageAdminLabel", "Idade (teste de admin)")}>
            {(["young", "adult"] as const).map((a) => (
              <button key={a} type="button" role="radio" aria-checked={age === a} data-on={age === a || undefined} disabled={busy} className={`${serif.className} ${st.seg}`} onClick={() => p.onAge(a)}>
                {a === "young" ? t("ageYoung", "Jovem") : t("ageAdult", "Adulto")}
              </button>
            ))}
          </div>
        ) : (
          <>
            <div className={st.segRow}>
              <span className={`${serif.className} ${st.seg}`} data-on={!held || undefined} aria-hidden>
                {t("ageYoung", "Jovem")}
              </span>
              {/* segurar = adulto; soltou (ou o dedo saiu) = jovem de novo */}
              <button
                type="button"
                aria-pressed={held}
                data-on={held || undefined}
                className={`${serif.className} ${st.seg} ${st.hold}`}
                onPointerDown={(e) => {
                  e.preventDefault()
                  e.currentTarget.setPointerCapture?.(e.pointerId)
                  p.onHold(true)
                }}
                onPointerUp={() => p.onHold(false)}
                onPointerCancel={() => p.onHold(false)}
                onLostPointerCapture={() => p.onHold(false)}
                onKeyDown={(e) => {
                  if (e.key === " " || e.key === "Enter") {
                    e.preventDefault()
                    p.onHold(true)
                  }
                }}
                onKeyUp={() => p.onHold(false)}
                onBlur={() => p.onHold(false)}
                onContextMenu={(e) => e.preventDefault()}
              >
                {t("ageAdult", "Adulto")}
              </button>
            </div>
            <p className={st.note}>{t("clanPhaseHint", "Você começa jovem. Segure “Adulto” para ver como fica.")}</p>
          </>
        )}
      </div>
    </div>
  )

  const classInfo = (
    <div className={st.info} key={clan}>
      <div className={st.infoHead}>
        <span className={st.crest} aria-hidden>
          <SpeciesIcon clan={clan} />
        </span>
        <h2 className={`${serif.className} ${st.infoName}`}>
          <i aria-hidden className={st.flourish} />
          {title[clan]}
          <i aria-hidden className={`${st.flourish} ${st.flourishR}`} />
        </h2>
        <p className={st.infoWhat}>{what[clan]}</p>
        {line && <p className={st.infoLine}>{t(`lineBodyHint_${line}`, LINE_HINT_PT[line])}</p>}
      </div>
      <ClipFrame clan={clan} still={p.still} label={title[clan]} />
    </div>
  )

  const nameBox = (
    <div className={st.nameBox}>
      <GoldDiamond className={st.divider} />
      <label htmlFor="mm-pet-name" className={`${serif.className} ${st.nameLabel}`}>
        {t("clanPetLabel", "Nome do seu personagem")}
      </label>
      <div className={st.field} data-ok={p.nameOk || undefined}>
        <Pencil aria-hidden className={st.fieldIcon} />
        <input
          id="mm-pet-name"
          value={p.pet}
          maxLength={20}
          autoComplete="off"
          spellCheck={false}
          placeholder={t("clanPetPlaceholder", "Digite o nome")}
          onChange={(e) => p.onPet(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && p.onCreate()}
          aria-invalid={(p.pet.trim().length > 0 && !p.nameOk) || undefined}
          aria-describedby="mm-pet-hint"
        />
      </div>
      <p id="mm-pet-hint" className={st.nameHint} data-bad={(p.pet.trim().length > 0 && !p.nameOk) || undefined}>
        {t("clanPetRule", "2 a 20 letras")}
      </p>
      {p.err && (
        <p className={st.error} role="alert">
          {p.err}
        </p>
      )}
      <GoldDiamond className={`${st.divider} ${st.dividerSm}`} />
      <p className={st.forever}>{t("clanForever", "A classe é para sempre — só um artefato raro troca.")}</p>
      <button type="button" className={`${serif.className} ${st.go}`} disabled={!p.nameOk || busy} onClick={p.onCreate} aria-busy={busy || undefined}>
        <span className={st.goShine} aria-hidden />
        <span className={st.goTxt}>{busy ? t("clanBusy", "Preparando sua casa…") : t("clanCreate", "Criar personagem")}</span>
        {busy ? <Loader2 className={st.spin} aria-hidden /> : <ArrowRight className={st.goArrow} aria-hidden />}
      </button>
    </div>
  )

  const tabs: { id: Tab; label: string }[] = [
    { id: "species", label: t("clanSpecies", "Espécie") },
    { id: "line", label: t("clanLineage", "Linhagem") },
    { id: "body", label: t("clanCharacter", "Personagem") },
    { id: "class", label: t("clanClassTab", "Classe") },
  ]

  return (
    <div className={`${st.root} ${archivo.className}`} data-clan={clan}>
      <header className={st.head}>
        <div className={st.headLeft}>
          {p.onBack && (
            <button type="button" className={st.back} onClick={p.onBack} aria-label={t("clanBack", "Voltar")}>
              <ArrowLeft aria-hidden />
            </button>
          )}
          <div>
            <h1 className={`${serif.className} ${st.title}`}>{t("clanCreateTitle", "Crie seu personagem")}</h1>
            <GoldDiamond className={st.titleLine} />
          </div>
        </div>
      </header>
      <div className={st.lang}>
        <LanguageButton />
      </div>

      {/* ── esquerda: configuração (PC e celular deitado) ── */}
      {!tall && (
        <aside className={`${st.panel} ${st.left}`} aria-label={t("clanCreateTitle", "Crie seu personagem")}>
          <GoldOrnaments className={st.orn} mid={false} />
          <div className={st.scroll}>
            <Section serifCls={serif.className} label={t("clanSpecies", "Espécie")} />
            {speciesCards}
            <Section serifCls={serif.className} label={t("clanLineage", "Linhagem")} />
            {lineCards}
            {bodyPick}
          </div>
        </aside>
      )}

      {/* ── centro: o personagem (o canvas fica por baixo de tudo, em clan-choice) ── */}
      <div className={st.stage}>
        <div ref={holeRef} className={st.hole} aria-hidden />
        <div className={st.turn} aria-hidden>
          <TurnArrow />
          <TurnArrow flip />
        </div>
        <div className={st.plate} key={`${clan}:${family ?? ""}:${sex}`}>
          <GoldDiamond className={st.plateOrn} />
          <span className={serif.className}>
            {stageName}
            {adult && <em className={st.plateAge}> · {t("ageAdult", "Adulto")}</em>}
          </span>
        </div>
      </div>

      {/* ── direita: a classe e a confirmação (PC e celular deitado) ── */}
      {!tall && (
        <aside className={`${st.panel} ${st.right}`} aria-label={title[clan]}>
          <GoldOrnaments className={st.orn} />
          <div className={st.scroll}>{classInfo}</div>
          {nameBox}
        </aside>
      )}

      {/* ── celular em pé: abas embaixo, o botão sempre à mão ── */}
      {tall && (
        <section className={`${st.panel} ${st.sheet}`} aria-label={t("clanCreateTitle", "Crie seu personagem")}>
          <GoldOrnaments className={st.orn} mid={false} />
          <div className={st.tabs} role="tablist">
            {tabs.map((x) => (
              <button key={x.id} type="button" role="tab" aria-selected={tab === x.id} data-on={tab === x.id || undefined} className={`${serif.className} ${st.tab}`} onClick={() => setTab(x.id)}>
                {x.label}
              </button>
            ))}
          </div>
          <div className={st.tabBody} role="tabpanel" key={tab}>
            {tab === "species" && speciesCards}
            {tab === "line" && lineCards}
            {tab === "body" && bodyPick}
            {tab === "class" && classInfo}
          </div>
          {nameBox}
        </section>
      )}
    </div>
  )
}

function Section({ label, serifCls, tag }: { label: string; serifCls: string; tag?: string }) {
  return (
    <h3 className={st.section}>
      <Gem className={st.sectionGem} />
      <span className={serifCls}>{label}</span>
      {tag && <b className={st.sectionTag}>{tag}</b>}
      <i aria-hidden className={st.sectionLine} />
    </h3>
  )
}

/** o losango de cristal (marca de seleção e dos títulos) */
function Gem({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 16 16" aria-hidden>
      <path d="M8 1 L14 8 L8 15 L2 8 Z" fill="var(--gem-fill, currentColor)" stroke="var(--gold)" strokeWidth="1.2" />
      <path d="M8 4 L11 8 L8 12 L5 8 Z" fill="rgba(255,255,255,.35)" />
    </svg>
  )
}

/** seta curva de girar (só indica que dá para arrastar o personagem) */
function TurnArrow({ flip }: { flip?: boolean }) {
  return (
    <svg viewBox="0 0 40 24" className={flip ? st.flip : undefined} aria-hidden>
      <path d="M36 6 Q30 20 8 18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      <path d="M13 12 L7 18 L14 22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

/** o brasão da espécie: morcego com lua (vampiro) ou cabeça de raposa (raposa), num losango de ouro */
function SpeciesIcon({ clan }: { clan: Clan }) {
  return (
    <svg viewBox="0 0 48 48" aria-hidden>
      <path d="M24 2 L44 24 L24 46 L4 24 Z" fill="var(--main)" stroke="var(--gold)" strokeWidth="1.6" />
      <path d="M24 7 L39 24 L24 41 L9 24 Z" fill="none" stroke="var(--gold)" strokeWidth=".7" opacity=".7" />
      {clan === "vampiro" ? (
        <g fill="var(--gold-hi)">
          <path d="M24 30 c-2-3-5-4-9-3 c1-2 0-4-2-5 c3 0 5-1 6-3 c1 2 3 3 5 2 c2 1 4 0 5-2 c1 2 3 3 6 3 c-2 1-3 3-2 5 c-4-1-7 0-9 3 z" />
          <path d="M27 14 a5 5 0 1 0 4 7 a4 4 0 1 1 -4 -7 z" opacity=".85" />
        </g>
      ) : (
        <g fill="var(--gold-hi)">
          <path d="M15 15 L19 23 L24 21 L29 23 L33 15 L31 25 L27 31 L24 33 L21 31 L17 25 Z" />
          <path d="M21 26 l2 1 M27 26 l-2 1" stroke="var(--main)" strokeWidth="1.4" strokeLinecap="round" />
        </g>
      )}
    </svg>
  )
}

/** o trecho da intro grande da espécie numa moldura de ouro (parado no aparelho fraco) */
function ClipFrame({ clan, still, label }: { clan: Clan; still: boolean; label: string }): ReactNode {
  return (
    <div className={st.clip}>
      <GoldOrnaments className={st.clipOrn} mid={false} />
      {still ? (
        // eslint-disable-next-line @next/next/no-img-element -- quadro parado do trecho
        <img src={`${CLIP[clan]}.webp`} alt={label} className={st.clipMedia} draggable={false} />
      ) : (
        <video key={clan} className={st.clipMedia} src={`${CLIP[clan]}.mp4`} poster={`${CLIP[clan]}.webp`} autoPlay muted loop playsInline preload="auto" aria-label={label} />
      )}
    </div>
  )
}
