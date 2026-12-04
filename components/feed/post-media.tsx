"use client"

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react"
import { ChevronLeft, ChevronRight, Volume2, VolumeX } from "lucide-react"
import type { FeedMedia } from "@/lib/types/portfolio-feed"
import { useTranslations } from "@/components/i18n/I18nProvider"
import { cn } from "@/lib/utils"

interface PostMediaProps {
  media: FeedMedia[]
  glow?: string | null
  /** Preenche altura disponível (ex.: feed estilo TikTok) em vez de proporção fixa */
  fillContainer?: boolean
  /** Sobe indicadores inferiores para não colidir com legenda sobreposta (feed paged). */
  reserveBottomOverlay?: boolean
  /** Proporção de FALLBACK quando a mídia não traz width/height (posts antigos)
   *  e não é fillContainer. Default 4:5. */
  aspect?: "4:5" | "9:16"
}

/** Orientações que um post pode ter — espelha POST_ORIENTATIONS do backend
 *  (utils/mediaProcessing.js). Curto/bee continua vertical e não entra aqui. */
const POST_ASPECT_CLASSES: Array<{ ratio: number; className: string }> = [
  { ratio: 4 / 5, className: "aspect-[4/5]" },
  { ratio: 1, className: "aspect-square" },
  { ratio: 16 / 9, className: "aspect-[16/9]" },
]

/** Classe de proporção da mídia. Casa as dimensões reais com a orientação mais
 *  próxima em vez de usar o valor cru: um 1920×1080 vira `aspect-[16/9]`
 *  redondo, e o ruído de arredondamento do encoder (1080×608, 760×1350) não
 *  vira uma moldura torta. Sem width/height (mídia anterior a esta mudança),
 *  devolve null e quem chama usa o fallback. */
function aspectClassFor(media: FeedMedia | undefined, vertical: boolean): string | null {
  const w = media?.width
  const h = media?.height
  if (!w || !h) return null
  const ratio = w / h
  // Vertical (bee/curto) tem moldura própria — 9:16 não é orientação de post.
  if (vertical) return ratio <= 0.65 ? "aspect-[9/16]" : null
  let best = POST_ASPECT_CLASSES[0]
  let bestDist = Infinity
  for (const o of POST_ASPECT_CLASSES) {
    const dist = Math.abs(Math.log(ratio / o.ratio))
    if (dist < bestDist) {
      bestDist = dist
      best = o
    }
  }
  return best.className
}

// Estado global do mute compartilhado entre todos os players do feed.
// O default é "mudo" (browsers exigem isso para autoplay).
// O usuário "destrava" clicando em qualquer player; a preferência persiste em sessionStorage.
const SESSION_KEY = "feed:video_unmuted"
const muteListeners = new Set<() => void>()
let globalUnmuted = false
if (typeof window !== "undefined") {
  try {
    globalUnmuted = window.sessionStorage.getItem(SESSION_KEY) === "1"
  } catch {
    globalUnmuted = false
  }
}

function setGlobalUnmuted(next: boolean) {
  globalUnmuted = next
  if (typeof window !== "undefined") {
    try {
      if (next) window.sessionStorage.setItem(SESSION_KEY, "1")
      else window.sessionStorage.removeItem(SESSION_KEY)
    } catch {
      /* ignore */
    }
  }
  muteListeners.forEach((cb) => cb())
}

/** Liga o som dos vídeos do feed (todos, como o botão do player). Chamar
 *  dentro de um gesto da pessoa — fora dele o navegador recusa e o player
 *  volta para mudo sozinho. */
export function unlockFeedSound() {
  setGlobalUnmuted(true)
}

function subscribeMute(cb: () => void) {
  muteListeners.add(cb)
  return () => muteListeners.delete(cb)
}

function getMuteSnapshot() {
  return globalUnmuted
}

function getMuteServerSnapshot() {
  return false
}

function useGlobalVideoUnmuted(): [boolean, (next: boolean) => void] {
  const unmuted = useSyncExternalStore(subscribeMute, getMuteSnapshot, getMuteServerSnapshot)
  return [unmuted, setGlobalUnmuted]
}

interface AutoPlayVideoProps {
  src: string
  poster: string | null
  fillContainer?: boolean
}

function AutoPlayVideo({ src, poster, fillContainer }: AutoPlayVideoProps) {
  const t = useTranslations("Post")
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const containerRef = useRef<HTMLDivElement | null>(null)
  const [unmuted, setUnmuted] = useGlobalVideoUnmuted()
  const [isVisible, setIsVisible] = useState(false)
  /**
   * ⚠️ O `<video>` SÓ NASCE PERTO DA TELA — e esta é a diferença entre um feed
   * de games e qualquer outra superfície do site.
   *
   * Antes, TODO post de vídeo montava um `<video src=... preload="metadata">`
   * de imediato, estivesse ele na tela ou vinte posts abaixo. Cada elemento
   * desses abre uma requisição e SEGURA um pipeline de mídia do navegador — o
   * decodificador continua alocado mesmo com o vídeo pausado. Num feed com
   * dezenas de clipes isso vira dezenas de players vivos ao mesmo tempo, e o
   * preço não aparece no vídeo: aparece como a página inteira ficando tardia
   * (o hover de um botão lá em cima esperando a vez na thread principal).
   *
   * É por isso que o perfil principal e o Financeiro pareciam outra aplicação:
   * o perfil mostra uma grade de imagens e o Financeiro nasce vazio. Nenhum
   * dos dois monta um player sequer.
   *
   * ⚠️ `content-visibility` NÃO RESOLVIA ISTO. Aquilo pula estilo, layout e
   * pintura do que está fora da tela — não desmonta nada, e um `<video>`
   * "pulado" continua com o decodificador na mão.
   *
   * Fora da faixa, o que fica é o PÔSTER — que é o primeiro quadro do próprio
   * vídeo, a mesma imagem que o `<video>` mostraria parado. Por isso rolar não
   * muda nada na tela.
   *
   * A faixa é generosa (600px) de propósito: o player precisa estar pronto
   * ANTES de o card chegar aos 50% que disparam o play, senão a rolagem rápida
   * pegaria o vídeo ainda carregando.
   */
  const [near, setNear] = useState(false)

  // Mantém o muted do elemento alinhado com o estado global, mesmo após troca de src.
  useEffect(() => {
    const v = videoRef.current
    if (!v) return
    v.muted = !unmuted
  }, [unmuted, src])

  // Monta/desmonta o player conforme a proximidade da tela (ver acima).
  useEffect(() => {
    const node = containerRef.current
    if (!node) return
    const observer = new IntersectionObserver(
      ([entry]) => setNear(!!entry?.isIntersecting),
      { rootMargin: "600px 0px" }
    )
    observer.observe(node)
    return () => observer.disconnect()
  }, [])

  /**
   * ⚠️ SOLTAR O PLAYER ANTES DE ELE SUMIR — a outra metade de "o vídeo só
   * nasce perto da tela".
   *
   * Desmontar o `<video>` tira o elemento do DOM, mas NÃO devolve o que ele
   * segurava: um elemento destacado que ainda tem `src` continua com o
   * decodificador alocado e com o que já baixou em memória, até o coletor de
   * lixo passar — e não há promessa nenhuma de quando isso acontece. Rolar
   * para cima e para baixo num feed de clipes vira um ciclo de alocar e
   * abandonar players, e o preço não aparece no vídeo: aparece como a página
   * inteira ficando mais lenta QUANTO MAIS ELA É USADA. Era o buraco que
   * sobrou da entrega de 2026-09-09, que economizou a montagem e esqueceu a
   * saída.
   *
   * `pause()` para o que estiver tocando; tirar o atributo `src` e chamar
   * `load()` é a forma padrão de mandar o navegador ABORTAR o download
   * pendente e largar o decodificador na hora.
   *
   * ⚠️ O ELEMENTO É CAPTURADO NA VARIÁVEL, e não lido do ref na limpeza. Na
   * hora em que a limpeza roda o React já desmontou o `<video>` e zerou o
   * ref: `videoRef.current` seria `null` e este efeito não faria nada —
   * silenciosamente, que é o pior jeito de errar. Trabalhar sobre o elemento
   * já destacado é justamente o ponto: é ele que ainda está segurando tudo.
   *
   * ⚠️ `removeAttribute` e NÃO `src = ""`: string vazia resolve contra a URL
   * da página em alguns navegadores e dispara uma requisição para o próprio
   * HTML — o oposto de abortar.
   *
   * Vale também no desmonte do card inteiro (sair da rota, trocar de aba),
   * porque a limpeza de um efeito roda nos dois casos.
   */
  useEffect(() => {
    if (!near) return
    const video = videoRef.current
    if (!video) return
    return () => {
      try {
        video.pause()
        video.removeAttribute("src")
        video.load()
      } catch {
        /* silencioso: soltar recurso nunca pode derrubar a tela */
      }
    }
  }, [near])

  // IntersectionObserver: ≥50% visível → play(); senão pause().
  // ⚠️ Depende de `near`: sem isso o efeito rodaria uma vez, ainda sem
  // `videoRef.current`, sairia pelo early-return e o vídeo nunca tocaria.
  useEffect(() => {
    const node = containerRef.current
    const video = videoRef.current
    if (!node || !video) return

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry) return
        const visible = entry.intersectionRatio >= 0.5
        setIsVisible(visible)
        if (visible) {
          // play() pode rejeitar (autoplay bloqueado mesmo com muted em alguns casos);
          // se falhar e estávamos com som, volta pra mudo e tenta de novo.
          video.play().catch(() => {
            // ⚠️ PLAYER JÁ SOLTO NÃO CAI PARA MUDO. Quando o card sai da faixa
            // de 600px, o efeito de release acima dá `pause()` e limpa o
            // `src` — e isso REJEITA o play que estava pendente, com o mesmo
            // erro do autoplay bloqueado. Sem esta guarda, a queda para mudo
            // abaixo dispararia ao ROLAR e desligaria o som que a pessoa tinha
            // ligado, em todos os vídeos do feed, sem ela ter tocado em nada.
            if (!video.isConnected) return
            if (!video.muted) {
              video.muted = true
              setGlobalUnmuted(false)
              video.play().catch(() => {})
            }
          })
        } else {
          video.pause()
        }
      },
      { threshold: [0, 0.5, 1] }
    )

    observer.observe(node)
    return () => observer.disconnect()
  }, [near])

  // Pausa quando a aba perde foco — economia de bateria.
  useEffect(() => {
    const onVisibility = () => {
      const v = videoRef.current
      if (!v) return
      if (document.hidden) v.pause()
      else if (isVisible) v.play().catch(() => {})
    }
    document.addEventListener("visibilitychange", onVisibility)
    return () => document.removeEventListener("visibilitychange", onVisibility)
  }, [isVisible])

  const handleToggleSound = useCallback(
    (e: React.MouseEvent) => {
      e.stopPropagation()
      setUnmuted(!unmuted)
    },
    [unmuted, setUnmuted]
  )

  return (
    <div ref={containerRef} className="absolute inset-0">
      {near ? (
        <video
          ref={videoRef}
          src={src}
          poster={poster || undefined}
          muted={!unmuted}
          loop
          playsInline
          preload="metadata"
          className={cn(
            "h-full w-full",
            fillContainer ? "object-contain" : "object-cover"
          )}
        />
      ) : (
        // O MESMO QUADRO, sem o player. O pôster é o primeiro frame do vídeo —
        // é exatamente o que o `<video>` mostraria parado —, então trocar um
        // pelo outro não muda um pixel. Sem pôster fica a caixa escura, que é
        // o que o player em branco também mostraria.
        poster ? (
          // Política de imagem da casa: superfície interna de alto volume usa
          // `<img loading="lazy">`, nunca `next/image` — o feed tem mídia única
          // demais para pagar otimização por arquivo.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={poster}
            alt=""
            loading="lazy"
            decoding="async"
            className={cn(
              "h-full w-full",
              fillContainer ? "object-contain" : "object-cover"
            )}
          />
        ) : (
          <div className="h-full w-full bg-black" />
        )
      )}

      {/* Toggle de som — canto inferior esquerdo, fora da área do gradient
          direito. Só existe com o player montado: sem vídeo não há som a
          ligar, e um botão que não faz nada é pior que botão nenhum.

          ⚠️ SEM `backdrop-blur` (saiu em 2026-09-09). Sobre um preto a 55% o
          desfoque quase não aparece, e `backdrop-filter` obriga o compositor a
          COPIAR e desfocar o que está atrás — por elemento, e de novo sempre
          que algo ali atrás muda. Num feed são tantos quantos forem os vídeos.
          Mesma conta que tirou o blur da barra fixa da comunidade. */}
      {near && (
        <button
          type="button"
          onClick={handleToggleSound}
          aria-label={unmuted ? t("muteVideo", "Desligar som") : t("unmuteVideo", "Ligar som")}
          className="absolute bottom-3 left-3 z-[3] inline-flex h-8 w-8 items-center justify-center rounded-full bg-black/70 text-white/85 transition hover:bg-black/85 hover:text-white active:scale-95"
        >
          {unmuted ? (
            <Volume2 className="h-4 w-4" />
          ) : (
            <VolumeX className="h-4 w-4" />
          )}
        </button>
      )}
    </div>
  )
}

export function PostMedia({ media, glow, fillContainer, reserveBottomOverlay, aspect = "4:5" }: PostMediaProps) {
  const t = useTranslations("Post")
  const [index, setIndex] = useState(0)
  const shown = media?.[Math.min(index, Math.max(0, (media?.length ?? 1) - 1))]
  // A moldura segue a mídia visível: num carrossel o composer trava um aspecto
  // só para todos os slides, mas ler o slide atual evita corte se algum dia
  // vierem misturados.
  const fallbackClass = aspect === "9:16" ? "aspect-[9/16]" : "aspect-[4/5]"
  const aspectClass = aspectClassFor(shown, aspect === "9:16") ?? fallbackClass
  if (!media || media.length === 0) {
    return (
      <div
        className={cn(
          "flex items-center justify-center bg-white/[0.03] text-xs text-white/30",
          fillContainer ? "min-h-0 min-w-0 max-w-full flex-1" : `${aspectClass} w-full`
        )}
      >
        {t("noMedia", "sem mídia")}
      </div>
    )
  }

  const current = media[Math.min(index, media.length - 1)]
  const total = media.length

  return (
    <div
      className={cn(
        "relative w-full overflow-hidden bg-black",
        fillContainer ? "min-h-0 flex-1" : aspectClass
      )}
    >
      {current.type === "video" ? (
        <AutoPlayVideo
          key={current.url}
          src={current.url}
          poster={current.thumbnail_url}
          fillContainer={fillContainer}
        />
      ) : (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          key={current.url}
          src={current.url}
          alt=""
          loading="lazy"
          className="h-full w-full object-cover transition-opacity duration-300"
        />
      )}

      {/* Subtle inner glow tint by machine */}
      {glow && (
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0"
          style={{ boxShadow: `inset 0 0 80px ${glow}` }}
        />
      )}

      {/* Bottom legibility gradient */}
      <div
        aria-hidden
        className={cn(
          "pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t to-transparent",
          reserveBottomOverlay ? "h-28 from-black/70" : "h-16 from-black/55"
        )}
      />

      {total > 1 && (
        <>
          <button
            type="button"
            aria-label={t("previousMedia", "Mídia anterior")}
            onClick={() => setIndex((i) => (i - 1 + total) % total)}
            className="absolute left-2 top-1/2 -translate-y-1/2 rounded-full bg-black/55 p-1.5 text-white/85 backdrop-blur transition hover:bg-black/75 hover:text-white active:scale-95"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            aria-label={t("nextMedia", "Próxima mídia")}
            onClick={() => setIndex((i) => (i + 1) % total)}
            className={cn(
              "absolute top-1/2 -translate-y-1/2 rounded-full bg-black/55 p-1.5 text-white/85 backdrop-blur transition hover:bg-black/75 hover:text-white active:scale-95",
              reserveBottomOverlay ? "right-14" : "right-2"
            )}
          >
            <ChevronRight className="h-4 w-4" />
          </button>

          <div
            className={cn(
              "absolute left-1/2 flex -translate-x-1/2 items-center gap-1.5",
              reserveBottomOverlay ? "bottom-20" : "bottom-3"
            )}
          >
            {media.map((_, i) => (
              <span
                key={i}
                className={cn(
                  "h-1.5 rounded-full transition-all duration-300",
                  i === index ? "w-4 bg-white" : "w-1.5 bg-white/40"
                )}
              />
            ))}
          </div>

          <div className="absolute right-3 top-3 rounded-full bg-black/55 px-2 py-0.5 text-[10px] font-medium text-white/85 backdrop-blur">
            {index + 1}/{total}
          </div>
        </>
      )}
    </div>
  )
}
