"use client";

// features/meu-mundo/ui/opening/opening-title.tsx — a ABERTURA e o TÍTULO do Falling Tails (18/12, pedido do Alex).
//
// Cobre a tela de início (start-screen.tsx) inteira. Primeiro o filme (vinheta Freelandoo → vinheta Tenka →
// "Antes da noite" → o logo nasce de um brilho sobre o banner da lua): INTEIRO na primeira vez neste aparelho;
// da segunda em diante o CURTO (só os finais das vinhetas, o logo saindo do preto, e a "Antes da noite").
// As vinhetas não se pulam; da "Antes da noite" em diante toque/tecla/Pular vão direto ao banner. Uma vez por
// sessão do navegador (voltar ao título na mesma sessão não repete o filme); depois fica o último quadro parado com o convite "Toque em qualquer lugar da tela" (toque) /
// "Aperte qualquer tecla" (teclado). Esse toque/tecla É o botão de entrar no jogo (onEnter = o mesmo
// "Entrar no jogo" de antes). Laboratório, Configurações e Sair ficam nos cantos.
// Filme: arte/cinematicas/abertura/tools/montar_abertura.py (MEU MUNDO 3D) → public/meu-mundo/abertura/.
// Som: o navegador pode barrar o áudio sem gesto; aí o filme segue mudo e aparece o botão de som.
// Movimento reduzido ou economia de dados: vai direto ao título.

import { useEffect, useRef, useState } from "react";
import {
  FlaskConical,
  LogOut,
  Settings,
  SkipForward,
  Volume2,
} from "lucide-react";
import { Cinzel } from "next/font/google";
import { useTranslations } from "@/components/i18n/I18nProvider";
import s from "./opening-title.module.css";

const STILL = "/meu-mundo/abertura/abertura-v1-fim.webp";
/** Filme e o segundo em que começa a "Antes da noite" (antes disso são as vinhetas, que não se pulam). */
const FULL = { src: "/meu-mundo/abertura/abertura-v1.mp4", story: 28.6 };
const SHORT = { src: "/meu-mundo/abertura/abertura-v1-curta.mp4", story: 6.2 };
/** sessão: já passou nesta aba · aparelho: já viu o filme inteiro uma vez */
const SEEN = "ft-abertura-v1-vista";
const SEEN_FULL = "ft-abertura-v1-inteira";

function seenFull(): boolean {
  try {
    return !!localStorage.getItem(SEEN_FULL);
  } catch {
    return false;
  }
}
const cinzel = Cinzel({ subsets: ["latin"], weight: ["700"], display: "swap" });

function skipFilm(): boolean {
  try {
    if (sessionStorage.getItem(SEEN)) return true;
  } catch {
    /* sem sessionStorage: mostra o filme */
  }
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches)
    return true;
  const c = (navigator as Navigator & { connection?: { saveData?: boolean } })
    .connection;
  return !!c?.saveData;
}

export interface OpeningTitleProps {
  onEnter: () => void;
  onLab: () => void;
  onSettings: () => void;
  onExit: () => void;
  canLab: boolean;
  /** Um painel (Laboratório/Configurações) está aberto por cima: toque e tecla não entram. */
  blocked: boolean;
}

export function OpeningTitle({
  onEnter,
  onLab,
  onSettings,
  onExit,
  canLab,
  blocked,
}: OpeningTitleProps) {
  const t = useTranslations("MeuMundo");
  const [stage, setStage] = useState<"film" | "title" | null>(null);
  const [muted, setMuted] = useState(false);
  const [touch, setTouch] = useState(false);
  const [film, setFilm] = useState(FULL);
  /** Já está na "Antes da noite": pode pular para o banner. */
  const [canSkip, setCanSkip] = useState(false);
  const video = useRef<HTMLVideoElement | null>(null);
  const entered = useRef(false);

  useEffect(() => {
    setTouch(window.matchMedia?.("(pointer: coarse)").matches ?? false);
    setFilm(seenFull() ? SHORT : FULL);
    setStage(skipFilm() ? "title" : "film");
  }, []);

  const toTitle = () => {
    try {
      sessionStorage.setItem(SEEN, "1");
      localStorage.setItem(SEEN_FULL, "1");
    } catch {
      /* ignora */
    }
    video.current?.pause();
    setStage("title");
  };

  const enter = () => {
    if (entered.current || blocked) return;
    entered.current = true;
    onEnter();
  };

  // o filme tenta tocar com som; barrado, segue mudo e mostra o botão de som
  useEffect(() => {
    const v = video.current;
    if (stage !== "film" || !v) return;
    v.muted = false;
    v.play().catch(() => {
      v.muted = true;
      setMuted(true);
      v.play().catch(() => toTitle());
    });
  }, [stage]);

  // teclado: no filme qualquer tecla pula; no título qualquer tecla entra
  useEffect(() => {
    if (!stage) return;
    const onKey = (e: KeyboardEvent) => {
      if (
        blocked ||
        e.repeat ||
        ["Shift", "Control", "Alt", "Meta", "Tab"].includes(e.key)
      )
        return;
      if (
        (e.target as HTMLElement | null)?.closest?.(
          "button, input, select, textarea",
        )
      )
        return;
      e.preventDefault();
      if (stage === "film") {
        if (canSkip) toTitle();
      } else enter();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage, blocked, canSkip]);

  if (!stage) return <div className={s.root} aria-hidden />;

  const stop = (fn: () => void) => (e: React.MouseEvent) => {
    e.stopPropagation();
    fn();
  };

  return (
    <div
      className={s.root}
      onClick={stage === "film" ? () => canSkip && toTitle() : enter}
      data-stage={stage}
      data-skip={canSkip ? "" : undefined}
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- quadro final do filme, uma imagem só */}
      <img
        className={s.still}
        src={STILL}
        alt={t("opTitleAlt", "Falling Tails: Blood & Sun")}
        decoding="async"
      />
      {stage === "film" && (
        <video
          ref={video}
          className={s.film}
          src={film.src}
          playsInline
          preload="auto"
          onEnded={toTitle}
          onTimeUpdate={(e) => {
            if (!canSkip && e.currentTarget.currentTime >= film.story)
              setCanSkip(true);
          }}
          aria-label={t("opFilmLabel", "Abertura do jogo")}
        />
      )}

      {stage === "film" ? (
        <div className={s.filmBar}>
          {muted && (
            <button
              type="button"
              className={s.chip}
              onClick={stop(() => {
                if (video.current) video.current.muted = false;
                setMuted(false);
              })}
            >
              <Volume2 />
              <span>{t("opSoundOn", "Ligar o som")}</span>
            </button>
          )}
          {canSkip && (
            <button type="button" className={s.chip} onClick={stop(toTitle)}>
              <span>{t("opSkip", "Pular")}</span>
              <SkipForward />
            </button>
          )}
        </div>
      ) : (
        <>
          <div
            className={`${cinzel.className} ${s.press}`}
            role="button"
            aria-label={t("stEnter", "Entrar no jogo")}
          >
            {touch
              ? t("opTapAnywhere", "Toque em qualquer lugar da tela")
              : t("opPressAnyKey", "Aperte qualquer tecla")}
          </div>
          <div className={s.corners}>
            <button
              type="button"
              className={s.icon}
              onClick={stop(onLab)}
              disabled={!canLab}
              aria-label={t("stLab", "Laboratório")}
              title={t("stLab", "Laboratório")}
            >
              <FlaskConical />
            </button>
            <button
              type="button"
              className={s.icon}
              onClick={stop(onSettings)}
              aria-label={t("stSettings", "Configurações")}
              title={t("stSettings", "Configurações")}
            >
              <Settings />
            </button>
            <button
              type="button"
              className={s.icon}
              onClick={stop(onExit)}
              aria-label={t("back", "Voltar ao perfil")}
              title={t("back", "Voltar ao perfil")}
            >
              <LogOut />
            </button>
          </div>
        </>
      )}
    </div>
  );
}
