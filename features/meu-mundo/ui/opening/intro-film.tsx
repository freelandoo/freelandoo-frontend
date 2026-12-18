"use client";

// features/meu-mundo/ui/opening/intro-film.tsx — a INTRO GRANDE do Falling Tails (v2d, 2:14) com a música
// "Capsule Three (Godslayer)" e a LETRA em legenda (18/12, pedido do Alex).
//
// Só para quem joga pela 1ª vez (ainda sem personagem): depois do servidor, logo antes da escolha do personagem
// (mundo/app/admin/page.tsx, fase "clan"); uma vez neste aparelho. O último plano do filme (a Bruxa-raposa e o
// Vampiro) é o fundo da escolha (clan-choice.tsx), então o filme acaba e a escolha continua na mesma cena. A legenda segue o idioma do jogador (pt-BR/en/es pelas chaves ilLNN; em inglês é a letra
// original), pequena, embaixo, na mesma letra do convite do título, e cada verso entra com uma animação rápida.
// Filme e mixagem: MEU MUNDO 3D/arte/cinematicas/intro/musica-godslayer (montar.py) → public/meu-mundo/abertura/.
// Pular a qualquer momento; o navegador pode barrar o som sem gesto → o filme segue mudo e aparece o botão de som.

import { useEffect, useRef, useState } from "react";
import { SkipForward, Volume2 } from "lucide-react";
import { Cinzel } from "next/font/google";
import { useTranslations } from "@/components/i18n/I18nProvider";
import { INTRO_LYRICS } from "./intro-lyrics";
import { filmFor } from "./film-src";
import s from "./intro-film.module.css";

const FILM = "/meu-mundo/abertura/intro-v2d.mp4";
const SEEN = "ft-intro-v2d-vista";

const cinzel = Cinzel({ subsets: ["latin"], weight: ["700"], display: "swap" });

/** A intro grande ainda não passou neste aparelho (e o aparelho aguenta filme). */
export function introPending(): boolean {
  try {
    if (localStorage.getItem(SEEN)) return false;
  } catch {
    return false;
  }
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches)
    return false;
  const c = (navigator as Navigator & { connection?: { saveData?: boolean } })
    .connection;
  return !c?.saveData;
}

export function IntroFilm({ onDone }: { onDone: () => void }) {
  const t = useTranslations("MeuMundo");
  const video = useRef<HTMLVideoElement>(null);
  const [muted, setMuted] = useState(false);
  const [line, setLine] = useState(-1);
  const done = useRef(false);
  // celular em pé: a versão em pé do filme (escolhida ao abrir; girar no meio não troca)
  const [src] = useState(() => filmFor(FILM));

  const finish = () => {
    if (done.current) return;
    done.current = true;
    try {
      localStorage.setItem(SEEN, "1");
    } catch {
      /* sem localStorage: passa de novo na próxima vez */
    }
    onDone();
  };

  useEffect(() => {
    const v = video.current;
    if (!v) return;
    v.play().catch(() => {
      // sem gesto recente o navegador barra o som: segue mudo
      v.muted = true;
      setMuted(true);
      v.play().catch(finish);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- uma vez ao montar
  }, []);

  const sync = (now: number) => {
    let i = -1;
    for (let k = 0; k < INTRO_LYRICS.length; k++) {
      const l = INTRO_LYRICS[k];
      if (now >= l.t0 && now < l.t1) {
        i = k;
        break;
      }
    }
    if (i !== line) setLine(i);
  };

  const cur = line >= 0 ? INTRO_LYRICS[line] : null;

  return (
    <div className={s.root}>
      <video
        ref={video}
        className={s.film}
        src={src}
        playsInline
        preload="auto"
        onEnded={finish}
        onError={finish}
        onTimeUpdate={(e) => sync(e.currentTarget.currentTime)}
        aria-label={t("ilFilmLabel", "Intro do jogo")}
      />
      <div className={`${cinzel.className} ${s.lyric}`} aria-live="off">
        {cur && (
          <span key={line} className={s.line}>
            {t(cur.key, cur.pt)}
          </span>
        )}
      </div>
      <div className={s.bar}>
        {muted && (
          <button
            type="button"
            className={s.chip}
            onClick={() => {
              if (video.current) video.current.muted = false;
              setMuted(false);
            }}
          >
            <Volume2 />
            <span>{t("opSoundOn", "Ligar o som")}</span>
          </button>
        )}
        <button type="button" className={s.chip} onClick={finish}>
          <span>{t("opSkip", "Pular")}</span>
          <SkipForward />
        </button>
      </div>
    </div>
  );
}
