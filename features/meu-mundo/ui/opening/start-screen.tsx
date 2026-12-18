"use client"

// features/meu-mundo/ui/opening/start-screen.tsx — a TELA DE INÍCIO do Meu Mundo (05/12, pedido do Alex).
//
// Substitui a tela de título (title-screen.tsx, apresentação 13). Três caminhos, ao polegar:
//   • ENTRAR NO JOGO  — o botão grande; enquanto o motor e o personagem baixam por trás, ele
//                       mostra o andamento no próprio fio de baixo (sem barra no meio da tela);
//   • LABORATÓRIO     — escolher com quem jogar entre os personagens que a pessoa tem (start-lab.tsx);
//   • CONFIGURAÇÕES   — gráficos, som, controles e idioma (start-settings.tsx), que saíram do menu do jogo.
// O personagem escolhido fica em destaque no fundo e troca na hora quando a pessoa escolhe outro.
//
// Visual PROVISÓRIO até o vídeo de referência do Alex: fundo de éter (gradiente + brilhos + raios),
// retrato do personagem respirando sobre um pedestal de luz. Trocar o visual = este arquivo e
// start.module.css; a lógica (botões, painéis, troca) não muda. `banner` = a arte de cena do herói
// (ui/loading/banners.ts `bannerOf`, quando existir), apagada atrás dele.
// low e movimento reduzido: tudo parado. Só transform e opacity animam.
//
// 18/12: por cima de tudo fica a ABERTURA + TÍTULO (opening-title.tsx): filme uma vez por sessão, depois o
// quadro final com "Toque em qualquer lugar / Aperte qualquer tecla" = entrar; Laboratório e Configurações nos
// cantos abrem os mesmos painéis daqui. O menu abaixo continua montado (painéis e pré-carga), só fica coberto.
// 18/12 (2º pedido): com servidores, o botão do título abre o modal de servidores (`onChooseServer`; o modal
// chega pronto em `modal` e por cima de tudo); sem servidores ele entra direto (`onEnter`, com a cortina).

import { useEffect, useRef, useState, type ReactNode } from "react"
import { FlaskConical, LogOut, Play, Settings } from "lucide-react"
import { useTranslations } from "@/components/i18n/I18nProvider"
import { anton } from "../hud/fight-plate"
import { PORTRAIT } from "../portraits"
import { archivo } from "../status/evo-skin"
import { speciesName } from "../../characters/names"
import type { CharacterSummary } from "../../types"
import type { Hero } from "./hero"
import { StartLab } from "./start-lab"
import { StartSettings } from "./start-settings"
import { OpeningTitle } from "./opening-title"
import { FallingTailsLogo } from "../brand/falling-tails-logo"
import s from "./start.module.css"

const BLACK_MS = 320
/** Brilhos que sobem no fundo: posição (%), atraso e duração (s). Fixos para não mudar a cada render. */
const MOTES = Array.from({ length: 22 }, (_, i) => ({
  x: (i * 37 + 11) % 100,
  d: ((i * 53) % 90) / 10,
  t: 9 + ((i * 29) % 70) / 10,
  z: 0.5 + ((i * 17) % 10) / 10,
}))

export interface StartScreenProps {
  /** Andamento da pré-carga (servidor + motor + personagem). */
  done: number
  total: number
  hero: Hero | null
  /** Espécie do ativo (rótulo embaixo do nome); some se não souber. */
  species?: string | null
  /** O servidor já respondeu e há personagem: o Laboratório abre. */
  canLab: boolean
  admin: boolean
  onEnter: () => void
  onExit: () => void
  /** Trocou o personagem no Laboratório. */
  onHeroChange: (active: CharacterSummary | null) => void
  /** Arte de cena do herói (banner), apagada no fundo; null = só o éter. */
  banner?: string | null
  /** S9: título cosmético (ex.: "Bom vizinho"), já traduzido. */
  title?: string | null
  /** Há servidores: o botão do título abre o modal de servidores. */
  onChooseServer?: () => void
  /** O modal de servidores aberto (por cima do título; toque e tecla do título ficam parados). */
  modal?: ReactNode
}

export function StartScreen({ done, total, hero, species, canLab, admin, onEnter, onExit, onHeroChange, banner = null, title = null, onChooseServer, modal = null }: StartScreenProps) {
  const t = useTranslations("MeuMundo")
  const [leaving, setLeaving] = useState(false)
  const [panel, setPanel] = useState<"lab" | "settings" | null>(null)
  const timer = useRef<number | null>(null)
  useEffect(
    () => () => {
      if (timer.current != null) window.clearTimeout(timer.current)
    },
    [],
  )
  const enter = () => {
    if (leaving) return
    setLeaving(true)
    timer.current = window.setTimeout(onEnter, BLACK_MS)
  }
  const ready = done >= total
  const art = hero ? PORTRAIT[hero.body] : PORTRAIT.aurion

  return (
    <div className={`${s.screen} ${archivo.className}`} data-leaving={leaving ? "" : undefined}>
      {/* ── fundo ── */}
      <div className={s.bg} aria-hidden>
        {/* eslint-disable-next-line @next/next/no-img-element -- banner local, uma imagem só */}
        {banner && <img className={s.banner} src={banner} alt="" decoding="async" />}
        <div className={s.rays} />
        <div className={s.aura} data-n="1" />
        <div className={s.aura} data-n="2" />
        <div className={s.motes}>
          {MOTES.map((m, i) => (
            <span key={i} style={{ left: `${m.x}%`, animationDelay: `-${m.d}s`, animationDuration: `${m.t}s`, ["--z" as string]: m.z }} />
          ))}
        </div>
      </div>

      {/* ── herói ── */}
      <div className={s.heroWrap} aria-hidden>
        <div className={s.pedestal} />
        {/* eslint-disable-next-line @next/next/no-img-element -- retrato local, uma imagem só */}
        <img key={art} className={s.hero} src={art} alt="" decoding="async" />
      </div>
      <div className={s.vignette} aria-hidden />

      {/* ── topo ── */}
      <div className={s.logo}>
        <FallingTailsLogo size={58} vw={9} align="left" heading />
      </div>
      <button type="button" className={s.corner} onClick={onExit} aria-label={t("back", "Voltar ao perfil")} title={t("back", "Voltar ao perfil")}>
        <LogOut />
      </button>

      {/* ── menu ── */}
      <div className={s.menu}>
        {hero && (
          <div className={s.who} key={hero.name + hero.body}>
            <span className={s.whoKicker}>{t("stPlayingAs", "Jogando com")}</span>
            <span className={`${anton.className} ${s.whoName}`} style={{ fontFamily: anton.style.fontFamily }}>
              {hero.name}
            </span>
            {species && <span className={s.whoSpecies}>{speciesName(species, t)}</span>}
            {title && (
              <span className={s.whoSpecies} data-title="">
                {t("svTitleChip", "Título: {titulo}").replace("{titulo}", title)}
              </span>
            )}
          </div>
        )}
        <button type="button" className={s.primary} onClick={enter}>
          <Play className={s.primaryIcon} />
          <span>{t("stEnter", "Entrar no jogo")}</span>
          <span className={s.primaryBar} aria-hidden>
            <span style={{ transform: `scaleX(${Math.min(1, total > 0 ? done / total : 0)})` }} />
          </span>
        </button>
        <span className={s.status} role="status" aria-live="polite">
          {ready ? t("opReady", "Mundo pronto") : t("opPreparing", "Preparando o mundo")}
        </span>
        <div className={s.secondaryRow}>
          <button type="button" className={s.secondary} onClick={() => setPanel("lab")} disabled={!canLab}>
            <FlaskConical />
            <span>{t("stLab", "Laboratório")}</span>
          </button>
          <button type="button" className={s.secondary} onClick={() => setPanel("settings")}>
            <Settings />
            <span>{t("stSettings", "Configurações")}</span>
          </button>
        </div>
      </div>

      {/* 18/12: abertura + título por cima de tudo; o toque/tecla do título é o "Entrar no jogo" */}
      <OpeningTitle
        onEnter={enter}
        onChooseServer={onChooseServer}
        onLab={() => setPanel("lab")}
        onSettings={() => setPanel("settings")}
        onExit={onExit}
        canLab={canLab}
        blocked={panel != null || !!modal || leaving}
      />
      {modal}
      {panel === "lab" && <StartLab admin={admin} onClose={() => setPanel(null)} onChanged={onHeroChange} />}
      {panel === "settings" && <StartSettings admin={admin} onClose={() => setPanel(null)} />}
      <div className={s.black} data-on={leaving ? "" : undefined} />
    </div>
  )
}
