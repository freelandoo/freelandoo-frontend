"use client"

// features/meu-mundo/ui/loading/scene-loading.tsx — a tela de carregamento ENTRE CENAS (05/12/2026).
//
// Uma só para o jogo inteiro: sobe quando o gerenciador (`engine/scene-switch.ts`) abre uma troca e
// sai quando a cena nova está pronta. Mostra o banner do personagem de quem joga (`banners.ts`; sem
// banner ainda = o retrato dele, provisório), o destino em letra grande, uma dica e o fio do progresso.
// Montada UMA vez (`<SceneLoadingHost />`, no shell e na página do admin); cada view só liga o
// `useSceneSwitch`.

import { useEffect, useState } from "react"
import { useTranslations } from "@/components/i18n/I18nProvider"
import { anton } from "../hud/fight-plate"
import { archivo } from "../status/evo-skin"
import { PORTRAIT } from "../portraits"
import { useHero } from "../opening/hero"
import type { SceneKind } from "../../engine/scene-switch"
import { bannersOf } from "./banners"
import { useSwitchView } from "./use-scene-switch"
import { FallingTailsLogo } from "../brand/falling-tails-logo"
import s from "./scene-loading.module.css"

const TIPS = 8

const TITLE_FALLBACK: Record<SceneKind, string> = {
  inicio: "Falling Tails",
  bairro: "O bairro",
  centro: "O centro",
  predio: "Por dentro",
  casa: "Sua casa",
  dominio: "O Domínio",
  luta: "A luta",
  minijogo: "O minijogo",
  laboratorio: "O laboratório",
}

const TIP_FALLBACK = [
  "Quem não tem personalidade luta sempre igual; quem tem pode surpreender.",
  "Energia zerada manda para casa: um café vale mais três lutas.",
  "Os monstros da rua só saem de noite, das 18h às 6h.",
  "Toda luta abre na tela de versus e só começa no seu botão.",
  "A arma muda o modelo, o rastro e o bônus; os golpes vêm do personagem.",
  "Velho pede criogenia: misture antes que seja tarde.",
  "Nos minijogos, vaga vazia vira computador depois de um minuto.",
  "Cada personagem tem o seu nível de aventura: trocou, começa do 1.",
]

export function SceneLoadingHost() {
  const v = useSwitchView()
  const t = useTranslations("MeuMundo")
  const hero = useHero()
  const [width, setWidth] = useState(358)
  useEffect(() => {
    const on = () => setWidth(Math.max(200, window.innerWidth - 32))
    on()
    window.addEventListener("resize", on)
    return () => window.removeEventListener("resize", on)
  }, [])
  if (v.phase === "idle" || !v.to) return null
  const body = v.body ?? hero?.body ?? null
  const banner = bannersOf(body)
  const portrait = !banner && body ? PORTRAIT[body] : null
  const title = t(`loadTo_${v.to}`, TITLE_FALLBACK[v.to])
  const tipN = v.seq % TIPS
  const tip = t(`loadTip${tipN + 1}`, TIP_FALLBACK[tipN])
  // nome do destino: 56 px se cabe numa linha (Anton caixa alta ≈ 0,5 em por letra), senão 36
  const size = title.length * 0.5 * 56 <= Math.min(width, 640) ? 56 : 36
  const p = v.progress
  return (
    <div className={s.veil} data-out={v.phase === "done" ? "" : undefined} role="status" aria-live="polite" aria-busy={v.phase === "loading"}>
      {/* eslint-disable @next/next/no-img-element -- arte local, uma imagem por troca */}
      {banner && (
        <picture>
          <source media="(orientation: portrait)" srcSet={banner.v} />
          <img className={s.banner} src={banner.h} alt="" decoding="async" />
        </picture>
      )}
      {portrait && (
        <>
          <img className={s.backdrop} src={portrait} alt="" decoding="async" />
          <img className={s.portrait} src={portrait} alt="" decoding="async" />
        </>
      )}
      {/* eslint-enable @next/next/no-img-element */}
      <div className={s.shade} />
      <div className={`${s.text} ${archivo.className}`}>
        <div className={s.eyebrow}>{t("loadEyebrow", "Carregando")}</div>
        {v.to === "inicio" && !v.label ? (
          <FallingTailsLogo size={64} vw={11} align="left" shimmer={false} />
        ) : (
          <span className={`${anton.className} ${s.title}`} style={{ fontFamily: anton.style.fontFamily, fontSize: size }}>
            {v.label ?? title}
          </span>
        )}
        {hero && <div className={s.name}>{hero.name}</div>}
        <p className={s.tip}>{tip}</p>
        <span className={s.bar} aria-hidden>
          {p ? <span className={s.fill} style={{ transform: `scaleX(${p.done / p.total})` }} /> : <span className={s.run} />}
        </span>
      </div>
    </div>
  )
}
