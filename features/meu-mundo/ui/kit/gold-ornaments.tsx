// features/meu-mundo/ui/kit/gold-ornaments.tsx — os enfeites de ouro velho das janelas de fantasia sombria
// (18/12): quatro cantos com filete duplo e o losango no meio de cima e de baixo. Saiu do modal de servidores
// (ui/servers/server-modal.tsx) para a tela de criação de personagem (ui/clan/clan-create.tsx) usar o mesmo.
// A cor vem de `color` do pai (currentColor) e o miolo do losango de `--orn-fill`.

import st from "./gold-ornaments.module.css"

export function GoldOrnaments({ mid = true, className }: { mid?: boolean; className?: string }) {
  const corner = (
    <svg viewBox="0 0 40 40" aria-hidden>
      <path d="M2 38 V10 Q2 2 10 2 H38" fill="none" stroke="currentColor" strokeWidth="1.6" />
      <path d="M7 38 V13 Q7 7 13 7 H38" fill="none" stroke="currentColor" strokeWidth="0.8" opacity=".6" />
      <path d="M2 2 h7 l-7 7 z" fill="currentColor" />
    </svg>
  )
  const diamond = <GoldDiamond />
  return (
    <div className={`${st.orn} ${className ?? ""}`} aria-hidden>
      <span className={`${st.corner} ${st.tl}`}>{corner}</span>
      <span className={`${st.corner} ${st.tr}`}>{corner}</span>
      <span className={`${st.corner} ${st.bl}`}>{corner}</span>
      <span className={`${st.corner} ${st.br}`}>{corner}</span>
      {mid && <span className={`${st.mid} ${st.top}`}>{diamond}</span>}
      {mid && <span className={`${st.mid} ${st.bottom}`}>{diamond}</span>}
    </div>
  )
}

/** O losango com as volutas (o meio das bordas e os divisores). */
export function GoldDiamond({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 120 18" aria-hidden>
      <path d="M0 9 H44 M76 9 H120" stroke="currentColor" strokeWidth="1" />
      <path d="M60 1 L69 9 L60 17 L51 9 Z" fill="var(--orn-fill, #1a0f24)" stroke="currentColor" strokeWidth="1.4" />
      <path d="M60 5 L64 9 L60 13 L56 9 Z" fill="currentColor" />
      <path d="M44 9 Q48 3 51 9 M76 9 Q72 3 69 9" fill="none" stroke="currentColor" strokeWidth="1" />
    </svg>
  )
}
