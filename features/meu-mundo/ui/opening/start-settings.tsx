"use client"

// features/meu-mundo/ui/opening/start-settings.tsx — CONFIGURAÇÕES DO JOGO na tela de início (05/12).
//
// Pedido do Alex: as configurações saem do menu do jogo e ficam na tela de início.
// Mesmo armazenamento de antes (conveniência por aparelho, no navegador):
//   • Gráficos  → engine/quality.ts (loadQualityChoice/saveQualityChoice; vale ao montar o mundo)
//   • Som       → engine/audio (audioPrefs/setAudioPrefs; vale na hora)
//   • Controles → só a explicação (o jogo não tem tecla remapeável)
//   • Idioma    → useLocaleSwitch (o mesmo do site)
// Dentro do jogo ficou só "Controles" (a dica na tela) e o item "Tela de início".

import { useEffect, useState } from "react"
import { Gamepad2, Gauge, Languages, ShieldAlert, Volume2, VolumeX, X } from "lucide-react"
import { getToken } from "@/lib/auth"
import { postResetMyProgress } from "../../data"
import { titleServerUrl } from "../../servers"
import { useTranslations } from "@/components/i18n/I18nProvider"
import { useLocaleSwitch } from "@/components/i18n/use-locale-switch"
import { LOCALE_FLAGS, LOCALE_LABELS, SUPPORTED_LOCALES } from "@/lib/i18n/config"
import { autoTier, loadQualityChoice, saveQualityChoice, type QualityChoice } from "../../engine/quality"
import { audioPrefs, setAudioPrefs, uiSound, type AudioPrefs } from "../../engine/audio"
import { applyUiFx } from "../kit/steam/fx-tier"
import s from "./start.module.css"

const QUALITY: [QualityChoice, string, string][] = [
  ["auto", "qualityAuto", "Automática"],
  ["low", "qualityLow", "Baixa"],
  ["mid", "qualityMid", "Média"],
  ["high", "qualityHigh", "Alta"],
]

/** As barras de volume (a do jogo inteiro e as de cada grupo do mixer). */
const VOLUMES: [keyof Omit<AudioPrefs, "muted">, string, string][] = [
  ["master", "stVolMaster", "Volume geral"],
  ["music", "stVolMusic", "Música"],
  ["sfx", "stVolSfx", "Efeitos e golpes"],
  ["ambience", "stVolAmbience", "Ambiente"],
]

type Tab = "graphics" | "sound" | "controls" | "language" | "admin"

/** Chaves do navegador que são PREFERÊNCIA do aparelho (ficam ao zerar); o resto do jogo sai. */
const KEEP_LOCAL = new Set(["mm_audio_v1", "mm-quality", "mm-quality-auto", "mm:jetpack:sound", "mm_fight_probe"])
const MM_LOCAL = /^(mm[-_:.]|freelandoo:mm-|qn_)/

function clearLocalProgress() {
  try {
    const keys: string[] = []
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i)
      if (k && MM_LOCAL.test(k) && !KEEP_LOCAL.has(k)) keys.push(k)
    }
    keys.forEach((k) => localStorage.removeItem(k))
  } catch {
    /* navegador sem localStorage: só o servidor zera */
  }
}

export function StartSettings({ onClose, admin = false }: { onClose: () => void; admin?: boolean }) {
  const t = useTranslations("MeuMundo")
  const { locale, change } = useLocaleSwitch()
  const [tab, setTab] = useState<Tab>("graphics")
  const [quality, setQuality] = useState<QualityChoice>("auto")
  const [tier, setTier] = useState<string | null>(null)
  const [audio, setAudio] = useState<AudioPrefs | null>(null)
  // 09/12 (só admin): zerar o progresso da própria conta
  const [word, setWord] = useState("")
  const [resetting, setResetting] = useState(false)
  const [resetMsg, setResetMsg] = useState<string | null>(null)
  const confirmWord = t("stResetWord", "ZERAR")
  const doReset = async () => {
    const token = getToken()
    if (!token || word.trim().toUpperCase() !== confirmWord.toUpperCase() || resetting) return
    setResetting(true)
    setResetMsg(null)
    // aqui a pessoa ainda pode não ter escolhido servidor: o pedido vai a um do jogo, nunca ao site
    const r = await postResetMyProgress(token, await titleServerUrl(token))
    if (!r.ok) {
      setResetting(false)
      setResetMsg(t("stResetFail", "Não deu para zerar: {err}").replace("{err}", r.error))
      return
    }
    clearLocalProgress()
    setResetMsg(t("stResetDone", "Progresso zerado. Recomeçando…"))
    window.setTimeout(() => window.location.reload(), 900)
  }
  // localStorage e GPU só existem no navegador: lê depois de montar.
  useEffect(() => {
    setQuality(loadQualityChoice())
    setTier(autoTier())
    setAudio(audioPrefs())
  }, [])

  const qName = (c: string) => {
    const row = QUALITY.find((q) => q[0] === c)
    return row ? t(row[1], row[2]) : c
  }
  const pickQuality = (c: QualityChoice) => {
    setQuality(c)
    saveQualityChoice(c)
    applyUiFx()
    uiSound("click")
  }
  const patchAudio = (p: Partial<AudioPrefs>) => {
    setAudioPrefs(p)
    setAudio(audioPrefs())
  }

  const TABS: [Tab, React.ReactNode, string][] = [
    ["graphics", <Gauge key="g" />, t("menuQuality", "Gráficos")],
    ["sound", audio?.muted ? <VolumeX key="s" /> : <Volume2 key="s" />, t("menuSound", "Som")],
    ["controls", <Gamepad2 key="c" />, t("menuControls", "Controles")],
    ["language", <Languages key="l" />, t("menuLanguage", "Idioma")],
    ...(admin ? ([["admin", <ShieldAlert key="a" />, t("stAdmin", "Admin")]] as [Tab, React.ReactNode, string][]) : []),
  ]

  return (
    <div className={s.sheetWrap} onClick={onClose}>
      <div className={s.sheet} role="dialog" aria-modal="true" aria-label={t("stSettings", "Configurações")} onClick={(e) => e.stopPropagation()}>
        <div className={s.sheetHead}>
          <h2 className={s.sheetTitle}>{t("stSettings", "Configurações")}</h2>
          <button type="button" className={s.close} onClick={onClose} aria-label={t("chClose", "Fechar")}>
            <X />
          </button>
        </div>
        <div className={s.tabs} role="tablist">
          {TABS.map(([id, icon, label]) => (
            <button key={id} type="button" role="tab" aria-selected={tab === id} className={s.tab} data-on={tab === id ? "" : undefined} onClick={() => setTab(id)}>
              {icon}
              <span>{label}</span>
            </button>
          ))}
        </div>

        <div className={s.sheetBody}>
          {tab === "graphics" && (
            <section>
              <p className={s.lead}>{t("stQualityLead", "Mais qualidade deixa o mundo mais bonito; menos deixa o celular mais leve e frio.")}</p>
              <div className={s.segment}>
                {QUALITY.map(([id]) => (
                  <button key={id} type="button" className={s.segBtn} data-on={quality === id ? "" : undefined} onClick={() => pickQuality(id)}>
                    {qName(id)}
                  </button>
                ))}
              </div>
              {quality === "auto" && tier && (
                <p className={s.note}>{t("stQualityAuto", "No automático, este aparelho está em: {tier}.").replace("{tier}", qName(tier))}</p>
              )}
              <p className={s.note}>{t("stQualityWhen", "A mudança vale quando o mundo abrir.")}</p>
            </section>
          )}

          {tab === "sound" && audio && (
            <section>
              <label className={s.toggleRow}>
                <span>{t("stMute", "Som do jogo")}</span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={!audio.muted}
                  className={s.switch}
                  data-on={!audio.muted ? "" : undefined}
                  onClick={() => {
                    patchAudio({ muted: !audio.muted })
                    if (audio.muted) uiSound("click")
                  }}
                >
                  <span />
                </button>
              </label>
              {VOLUMES.map(([key, k, fb]) => (
                <label key={key} className={s.rangeRow} data-off={audio.muted ? "" : undefined}>
                  <span className={s.rangeLabel}>
                    {t(k, fb)}
                    <b>{Math.round(audio[key] * 100)}</b>
                  </span>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    value={Math.round(audio[key] * 100)}
                    disabled={audio.muted}
                    className={s.range}
                    onChange={(e) => patchAudio({ [key]: Number(e.target.value) / 100 })}
                    onPointerUp={() => uiSound("click")}
                  />
                </label>
              ))}
              {/* 08/12: o VoxCPM2 pede para dizer que a voz é de IA */}
              <p className="mt-2 text-[11px] leading-snug opacity-70">{t("stVoiceCredit", "As vozes dos personagens são geradas por IA (VoxCPM2).")}</p>
            </section>
          )}

          {tab === "controls" && (
            <section className={s.controls}>
              <h3>{t("stCtlTouch", "No celular")}</h3>
              <p>{t("helpTouch4", "Joystick: andar · Seta dupla: pular · Arraste a tela: girar a câmera · Botão: interagir · Puxe a aba da direita: menu")}</p>
              <p>{t("helpDriveTouch2", "Joystick: para a frente acelera, para trás freia e dá ré, para os lados vira")}</p>
              <h3>{t("stCtlPc", "No computador")}</h3>
              <p>{t("helpDesktop4", "WASD ou setas: andar · Shift: corrida lenta · Espaço: pular · Arraste: girar a câmera · Roda: zoom · E: interagir · M: menu")}</p>
              <p>{t("helpDriveDesktop", "W/↑ acelerar · S/↓ frear (parado, ré) · A/D ou ←/→ direção · Espaço: freio de mão · E: sair")}</p>
            </section>
          )}

          {tab === "admin" && admin && (
            <section>
              <h3 className="mb-2 text-[15px] font-extrabold">{t("stResetTitle", "Zerar meu progresso")}</h3>
              <p className={s.lead}>
                {t(
                  "stResetLead",
                  "Apaga TODO o progresso do Falling Tails desta conta para testar o jogo do zero: personagens, mochila, missões, nível do treinador, néctar, Arquivo, Domínios, classe, casa e placares. Não dá para desfazer."
                )}
              </p>
              <p className={s.note}>{t("stResetKeeps", "Fica como está: Esmeralda, Pólens, convites trocados com outras pessoas e as configurações deste aparelho.")}</p>
              <p className={s.note}>{t("stResetType", "Para confirmar, digite {word}:").replace("{word}", confirmWord)}</p>
              <input
                className={s.dangerInput}
                value={word}
                onChange={(e) => setWord(e.target.value)}
                placeholder={confirmWord}
                autoComplete="off"
                spellCheck={false}
                aria-label={t("stResetType", "Para confirmar, digite {word}:").replace("{word}", confirmWord)}
              />
              <button
                type="button"
                className={s.danger}
                disabled={resetting || word.trim().toUpperCase() !== confirmWord.toUpperCase()}
                onClick={() => void doReset()}
              >
                {resetting ? t("stResetting", "Zerando…") : t("stResetBtn", "Zerar meu progresso")}
              </button>
              {resetMsg && <p className={s.note} role="status">{resetMsg}</p>}
            </section>
          )}

          {tab === "language" && (
            <section>
              <div className={s.langList}>
                {SUPPORTED_LOCALES.map((l) => (
                  <button key={l} type="button" className={s.langBtn} data-on={locale === l ? "" : undefined} onClick={() => change(l)}>
                    <span className={s.flag}>{LOCALE_FLAGS[l]}</span>
                    {LOCALE_LABELS[l]}
                  </button>
                ))}
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  )
}
