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
// 18/12 (3º pedido do Alex): a tela de início antiga (herói, Entrar no jogo, Laboratório/Configurações) SAIU: a
// tela de início é o título, com Servidores / Arcade / Configurações. Daqui ficam só os painéis e a cortina.
// done/total/hero/species/banner/title seguem na interface (a página ainda manda), sem uso aqui.

import { useEffect, useRef, useState, type ReactNode } from "react"
import { archivo } from "../status/evo-skin"
import type { CharacterSummary } from "../../types"
import type { Hero } from "./hero"
import { StartLab } from "./start-lab"
import { StartSettings } from "./start-settings"
import { OpeningTitle } from "./opening-title"
import s from "./start.module.css"

const BLACK_MS = 320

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
  /** Arcade (minijogos com amigos): a placa do título. */
  onArcade?: () => void
  /** O modal de servidores aberto (por cima do título; toque e tecla do título ficam parados). */
  modal?: ReactNode
}

export function StartScreen({ canLab, admin, onEnter, onExit, onHeroChange, onChooseServer, onArcade, modal = null }: StartScreenProps) {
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

  return (
    <div className={`${s.screen} ${archivo.className}`} data-leaving={leaving ? "" : undefined}>
      {/* 18/12: abertura + título por cima de tudo; o toque/tecla do título é o "Entrar no jogo" */}
      <OpeningTitle
        onEnter={enter}
        onChooseServer={onChooseServer}
        onArcade={onArcade}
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
