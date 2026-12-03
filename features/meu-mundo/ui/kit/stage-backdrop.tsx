"use client"

// features/meu-mundo/ui/kit/stage-backdrop.tsx — o FUNDO TEMÁTICO dos palcos do personagem 3D
// (pedido do Alex, 03/12): cada tela que mostra o personagem em 3D tem uma arte própria atrás do
// canvas transparente do CharacterStage — Raposa de dia com sol, Vampiro sob a lua de sangue, a
// Criogenia no freezer com as cápsulas em pé, o Equipar no arsenal e a Ficha no salão de treino.
// Arte pintada no Gemini (sem personagem e sem texto), 1376×768 e 1024 de largura, em
// public/meu-mundo/palcos/v2/. Trocar a arte = trocar o arquivo (ou subir a pasta para v3).
// Várias artes na mesma tela (a escolha da classe) trocam por opacidade, nunca por tamanho.

const BASE = "/meu-mundo/palcos/v2"

export const BACKDROP = {
  /** Escolha da classe antes de tocar num lado: o crepúsculo entre o sol e a lua vermelha. */
  clanNone: "escolha",
  clanRaposa: "raposa-dia",
  clanVampiro: "vampiro-lua",
  cryo: "criogenia",
  equip: "arsenal",
  sheet: "salao-treino",
} as const

export type BackdropId = (typeof BACKDROP)[keyof typeof BACKDROP]

const src = (id: BackdropId) => `${BASE}/${id}.webp`
const small = (id: BackdropId) => `${BASE}/${id}-1024.webp`

/**
 * As artes empilhadas, a de `active` visível (as outras com opacidade 0, já baixadas para a troca
 * ser na hora). `position` = object-position (o ponto da arte que fica no centro quando a tela
 * corta). `shade` = véu escuro por cima, para o texto e o personagem lerem sobre a arte.
 * `topShade` = faixa escura a mais no topo (título e subtítulo sobre arte clara, como o dia da Raposa).
 */
export function StageBackdrop({
  ids,
  active,
  position = "50% 60%",
  shade = 0.35,
  topShade = 0,
  sizes = "100vw",
}: {
  ids: readonly BackdropId[]
  active: BackdropId
  position?: string
  shade?: number
  topShade?: number
  sizes?: string
}) {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      {ids.map((id) => (
        // eslint-disable-next-line @next/next/no-img-element -- arte local do jogo, troca por opacidade
        <img
          key={id}
          src={src(id)}
          srcSet={`${small(id)} 1024w, ${src(id)} 1376w`}
          sizes={sizes}
          alt=""
          draggable={false}
          decoding="async"
          className="absolute inset-0 h-full w-full object-cover"
          style={{ objectPosition: position, opacity: id === active ? 1 : 0, transition: "opacity 450ms ease" }}
        />
      ))}
      {shade > 0 && (
        <div
          className="absolute inset-0"
          style={{ background: `linear-gradient(180deg, rgba(5,7,10,${shade}) 0%, rgba(5,7,10,${shade * 0.35}) 40%, rgba(5,7,10,${shade * 0.6}) 75%, rgba(5,7,10,${Math.min(1, shade * 1.8)}) 100%)` }}
        />
      )}
      {topShade > 0 && <div className="absolute inset-x-0 top-0 h-[38%]" style={{ background: `linear-gradient(180deg, rgba(5,7,10,${topShade}) 0%, rgba(5,7,10,${topShade * 0.6}) 55%, rgba(5,7,10,0) 100%)` }} />}
    </div>
  )
}
