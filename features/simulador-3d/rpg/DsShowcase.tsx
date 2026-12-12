"use client"
// Vitrine do design system RPG (B1). Só em desenvolvimento: /politica/simulador?ds=1.
// Texto de vitrine interna (não chega ao jogador): sem i18n.
import { useState } from "react"
import { setMuted, setReducedMotion, useSim3dPrefs } from "../ui/prefs"
import {
  AnimatedResourceCounter,
  AttributeBar,
  GameButton,
  GameDrawer,
  GameIcon,
  GameModal,
  GamePanel,
  GoldenFrame,
  LevelEmblem,
  OrnateRule,
  PLACE_ICONS,
  RpgRoot,
  XPBar,
  rpgCss,
  type ButtonState,
  type IconName,
} from "."

const HUD_ICONS: IconName[] = [
  "tesouro", "pessoas", "escudo", "louros", "moedas", "usuario", "coracao", "tendencia", "queda", "alerta", "martelo",
  "documento", "cabide", "trofeu", "maleta", "medico", "megafone", "capelo", "investir", "cadeado", "estrela",
  "engrenagem", "aperto", "grafico", "voltar", "interrogacao", "panorama", "residencial",
]

const brl = (n: number) => `R$ ${(n / 1e6).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} mi`

export function DsShowcase() {
  const { reduce, mute } = useSim3dPrefs()
  const [money, setMoney] = useState(87e6)
  const [xp, setXp] = useState(2340)
  const [pop, setPop] = useState(68)
  const [delta, setDelta] = useState<number | null>(null)
  const [modal, setModal] = useState<"" | "plaque" | "crest">("")
  const [drawer, setDrawer] = useState(false)
  const [busy, setBusy] = useState<ButtonState>("idle")
  const bump = (d: number) => {
    setMoney((m) => m + d * 1e6)
    setXp((x) => Math.max(0, Math.min(3000, x + d * 40)))
    setPop((p) => Math.max(0, Math.min(100, p + d)))
    setDelta(d)
  }
  return (
    <RpgRoot
      className="min-h-dvh w-full overflow-x-hidden p-6"
      style={{ background: "radial-gradient(ellipse at 70% 10%,#3b4a5c 0%,#16283b 35%,#081521 75%)" }}
    >
      <div className="mb-5 flex items-center gap-4">
        <h1 className={`${rpgCss.serif} text-[40px] font-bold italic`} style={{ color: "#FFD77A" }}>
          Design System RPG
        </h1>
        <span className="text-[15px] opacity-70">vitrine B1 · dev</span>
        <div className="ml-auto flex gap-2">
          <GameButton size="sm" variant="ghost" icon={mute ? "mudo" : "som"} onClick={() => setMuted(!mute)} sound={null} data-ds="mute">
            {mute ? "Mudo" : "Som"}
          </GameButton>
          <GameButton size="sm" variant="ghost" onClick={() => setReducedMotion(!reduce)} sound={null} data-ds="reduce">
            {reduce ? "Movimento reduzido" : "Movimento normal"}
          </GameButton>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-[1.1fr_1fr]">
        {/* HUD (ref. 01) */}
        <GoldenFrame className="col-span-full flex flex-wrap items-center gap-x-6 gap-y-3 px-5 py-3" data-ds="hud">
          <span className={`${rpgCss.serif} text-[30px] font-bold italic`} style={{ color: "#F5EFDF" }}>
            Freelando
          </span>
          <div className="flex items-center gap-2 text-[22px] font-semibold">
            <GameIcon name="seguranca" size={30} /> São Bernardo do Campo
          </div>
          <div className="flex items-center gap-2 text-[20px]">
            <GameIcon name="usuario" /> Prefeito
          </div>
          <div className="w-[160px]">
            <div className={`${rpgCss.serif} text-[20px] font-bold`} style={{ color: "#FFD77A" }}>
              Nível 12
            </div>
            <XPBar value={xp} max={3000} height={8} showText={false} />
            <div className="mt-0.5 text-center text-[12px]">{xp.toLocaleString("pt-BR")} / 3.000 XP</div>
          </div>
          <Stat icon="tesouro" label="Tesouro">
            <AnimatedResourceCounter value={money} format={brl} />
          </Stat>
          <Stat icon="pessoas" label="Popularidade">
            <div className="w-[90px] pt-1">
              <AttributeBar value={pop} color="green" compact height={7} />
            </div>
          </Stat>
          <Stat icon="escudo" label="Confiança">
            <div className="w-[90px] pt-1">
              <AttributeBar value={55} color="blue" compact height={7} />
            </div>
          </Stat>
          <Stat icon="louros" label="Ranking">
            #3
          </Stat>
          <Stat icon="moedas" label="Patrimônio Pessoal">
            R$ 4,2 mi
          </Stat>
        </GoldenFrame>

        {/* botões */}
        <GamePanel title="GameButton — 6 estados" icon="estrela">
          <div className="flex flex-wrap gap-3" data-ds="buttons">
            <GameButton icon="investir">Investir</GameButton>
            <GameButton variant="secondary" icon="documento">
              Gerar proposta
            </GameButton>
            <GameButton state="loading">Enviando</GameButton>
            <GameButton state="success" variant="secondary">
              Aprovada
            </GameButton>
            <GameButton state="disabled" icon="cadeado">
              Indisponível
            </GameButton>
            <GameButton variant="danger" icon="alerta">
              Cancelar
            </GameButton>
            <GameButton
              size="lg"
              icon="legislativo"
              state={busy}
              onClick={() => {
                setBusy("loading")
                window.setTimeout(() => setBusy("success"), 900)
                window.setTimeout(() => setBusy("idle"), 2200)
              }}
              data-ds="send"
            >
              Enviar ao Legislativo
            </GameButton>
          </div>
          <OrnateRule className="my-4" />
          <div className="flex flex-wrap gap-3">
            <GameButton variant="secondary" onClick={() => bump(+3)} data-ds="up">
              +3 (contador sobe)
            </GameButton>
            <GameButton variant="secondary" onClick={() => bump(-3)} data-ds="down">
              −3 (contador cai)
            </GameButton>
            <GameButton variant="secondary" icon="usuario" onClick={() => setModal("plaque")} data-ds="open-plaque">
              Modal placa
            </GameButton>
            <GameButton variant="secondary" icon="martelo" onClick={() => setModal("crest")} data-ds="open-crest">
              Modal brasão
            </GameButton>
            <GameButton variant="secondary" icon="hospital" onClick={() => setDrawer(true)} data-ds="open-drawer">
              Painel lateral
            </GameButton>
          </div>
        </GamePanel>

        {/* atributos (ref. 03) */}
        <GamePanel title="AttributeBar · XPBar · LevelEmblem" icon="grafico">
          <div className="mb-4 flex items-center gap-5">
            <LevelEmblem level={12} variant="crest" size={0.8} />
            <div className="flex-1">
              <div className={`${rpgCss.serif} text-[34px] font-bold`}>Prefeito Alex</div>
              <div className="my-1">
                <LevelEmblem level={3} />
              </div>
              <XPBar value={xp} max={3000} height={22} />
            </div>
          </div>
          <div className="space-y-3" data-ds="attrs">
            <AttributeBar icon="pessoas" label="Popularidade" value={pop} delta={delta} />
            <AttributeBar icon="grafico" label="Gestão" value={70} />
            <AttributeBar icon="aperto" label="Negociação" value={68} />
            <AttributeBar icon="engrenagem" label="Eficiência" value={79} />
            <AttributeBar icon="escudo" label="Confiança" value={88} />
          </div>
        </GamePanel>

        {/* ícones */}
        <GamePanel title="GameIcon — locais e HUD" icon="bairros" className="col-span-full">
          <div className="flex flex-wrap gap-3" data-ds="icons">
            {[...PLACE_ICONS, ...HUD_ICONS].map((n) => (
              <div key={n} className="flex w-[84px] flex-col items-center gap-1 text-center text-[11px] opacity-90">
                <GameIcon name={n} size={30} />
                {n}
              </div>
            ))}
          </div>
        </GamePanel>

        {/* cards e papel (ref. 02/04) */}
        <GamePanel title="Hospital Municipal" icon="hospital">
          <div className="grid grid-cols-2 gap-3">
            {[
              ["coracao", "Saúde", "72/100"],
              ["moedas", "Orçamento", "R$ 85 mi"],
              ["investir", "Investido", "R$ 15 mi"],
              ["tendencia", "Tendência", "Melhorando"],
            ].map(([i, l, v]) => (
              <GoldenFrame key={l} tone="plain" className="flex items-center gap-3 p-3">
                <GameIcon name={i as IconName} size={36} />
                <div>
                  <div className="text-[16px] opacity-90">{l}</div>
                  <div className="text-[24px] font-bold" style={{ color: l === "Tendência" ? "#70D94B" : "#F5EFDF" }}>
                    {v}
                  </div>
                </div>
              </GoldenFrame>
            ))}
          </div>
        </GamePanel>
        <GoldenFrame tone="parchment" className="p-5">
          <div className={`${rpgCss.serif} mb-2 text-[30px] font-bold italic`}>Saúde</div>
          <div className="space-y-1 text-[19px]">
            <div>
              Verba destinada: <b>R$ 15 mi</b>
            </div>
            <div>
              Impacto: <b style={{ color: "#2E8B1E" }}>+8 Saúde</b>
            </div>
            <div>
              Custo: <b style={{ color: "#C0392B" }}>−R$ 15 mi</b>
            </div>
          </div>
          <OrnateRule className="my-3" />
          <p className={`${rpgCss.serif} text-[18px] italic`}>Amplia a estrutura da rede municipal de saúde.</p>
        </GoldenFrame>
      </div>

      {modal && (
        <GameModal
          onClose={() => setModal("")}
          title={modal === "plaque" ? "Perfil do Prefeito" : "Proposta de Lei"}
          variant={modal}
          crest={modal === "crest" ? <GameIcon name="prefeitura" size={64} /> : <GameIcon name="usuario" size={24} />}
          width={modal === "plaque" ? 1000 : 860}
        >
          <div className="p-8 pt-6 text-[18px]">
            Conteúdo do modal ({modal}). Esc, clique fora ou X fecham, com animação de saída.
          </div>
        </GameModal>
      )}
      {drawer && (
        <GameDrawer onClose={() => setDrawer(false)} label="Hospital Municipal">
          <div className="p-6 pt-16 text-[18px]">Painel lateral (molde da B4).</div>
        </GameDrawer>
      )}
    </RpgRoot>
  )
}

function Stat({ icon, label, children }: { icon: IconName; label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-2">
      <GameIcon name={icon} size={30} />
      <div className="leading-tight">
        <div className="text-[14px] opacity-90">{label}</div>
        <div className="text-[19px] font-bold">{children}</div>
      </div>
    </div>
  )
}
