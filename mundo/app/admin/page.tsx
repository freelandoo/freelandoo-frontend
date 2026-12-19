"use client"

// mundo/app/admin/page.tsx (/meu-mundo/admin) — Meu Mundo 3D, área administrativa.
// Mora na zona do jogo (ver mundo/next.config.mjs): sair para o site é navegação cheia
// (window.location / <a>), porque <Link> e router daqui prefixam /meu-mundo.
//
// Ordem que importa: primeiro o SERVIDOR confirma o acesso (auth + papel
// Administrator em GET /meu-mundo/admin/neighborhood); só então o módulo do
// jogo — que traz o Babylon — é carregado. Quem não é admin recebe a recusa
// sem baixar o motor 3D nem o bairro.

import dynamic from "next/dynamic"
import { useCallback, useEffect, useRef, useState } from "react"
import { getToken } from "@/lib/auth"
import { useTranslations } from "@/components/i18n/I18nProvider"
import { fetchAdminNeighborhood, getCharacters, getLife } from "@/features/meu-mundo/data"
import { useServerErrors } from "@/features/meu-mundo/server-errors"
import type { CharacterSummary, ScenePayload } from "@/features/meu-mundo/types"
import type { LifeSoul } from "@/features/meu-mundo/soul"
import { StartScreen } from "@/features/meu-mundo/ui/opening/start-screen"
import { TO_TITLE } from "@/features/meu-mundo/ui/opening/title-return"
import { speciesName } from "@/features/meu-mundo/characters/names"
import { CharacterCard } from "@/features/meu-mundo/ui/opening/character-card"
import { setHero, useHero } from "@/features/meu-mundo/ui/opening/hero"
import { bannerOf } from "@/features/meu-mundo/ui/loading/banners"
import { FallingTailsLogo } from "@/features/meu-mundo/ui/brand/falling-tails-logo"
import { getGameServer, setGameServer } from "@/features/meu-mundo/game-server"
import {
  SERVER_SWITCH,
  acceptInvite,
  getTitles,
  inviteServerId,
  listServers,
  serverSelectEnabled,
  toRef,
  type GameServerInfo,
  type ServerList,
  type ServerSwitchDetail,
} from "@/features/meu-mundo/servers"
import { ServerModal } from "@/features/meu-mundo/ui/servers/server-modal"
import { IntroFilm, introPending } from "@/features/meu-mundo/ui/opening/intro-film"
import { takeArcadeParam, type ArcadeInvite } from "@/features/meu-mundo/arcade"

// apresentação 13: o mesmo import que a tela de título dispara para baixar o motor por trás
const loadShell = () => import("@/features/meu-mundo/ui/meu-mundo-shell")
const MeuMundoShell = dynamic(loadShell, {
  ssr: false,
  loading: () => <Loading />,
})
// Arcade (18/12): minijogos com amigos, fora do RPG (os views dos minijogos trazem o Babylon só ao jogar).
const ArcadeScreen = dynamic(() => import("@/features/meu-mundo/ui/arcade/arcade-screen"), {
  ssr: false,
  loading: () => <Splash />,
})
// mm3d-58: escolha da classe, antes do jogo (sem Babylon).
const ClanChoice = dynamic(() => import("@/features/meu-mundo/ui/clan/clan-choice"), {
  ssr: false,
  loading: () => <Splash />,
})
// mm3d-72: apelidos (o da pessoa e o do hóspede), depois da classe e antes do jogo.
const NicknameChoice = dynamic(() => import("@/features/meu-mundo/ui/clan/nickname-choice"), {
  ssr: false,
  loading: () => <Splash />,
})

type Phase =
  | { kind: "checking" }
  /** S6: há servidores e esta aba ainda não escolheu um (nada carregado). */
  | { kind: "picking" }
  | { kind: "ready"; payload: ScenePayload }
  | { kind: "clan" }
  | { kind: "nickname"; payload: ScenePayload; soul: LifeSoul }
  | { kind: "forbidden" }
  | { kind: "error" }

/** Entre a tela de título e o jogo: o cartão do personagem (o mesmo das cenas). */
function Loading({ text }: { text?: string | null }) {
  const t = useTranslations("MeuMundo")
  return <CharacterCard text={text || t("opPreparing", "Preparando o mundo")} />
}

/** `?convite=<token>` (link do sino, S8): lê uma vez e tira da barra. */
function takeInviteParam(): string | null {
  const url = new URL(window.location.href)
  const token = url.searchParams.get("convite")
  if (!token) return null
  url.searchParams.delete("convite")
  window.history.replaceState(window.history.state, "", url.pathname + (url.search || "") + url.hash)
  return token.trim() || null
}

/** Pré-carga do que o primeiro ambiente vai pedir: o modelo do próprio personagem
 *  (corpo, animações, textura) no cache do navegador. O motor já veio com loadShell. */
async function preloadHero(payload: ScenePayload) {
  const { avatarFiles } = await import("@/features/meu-mundo/engine/avatars")
  const f = avatarFiles(payload.life?.avatar ?? payload.me.body)
  await Promise.all([f.body, f.anims, f.texture].filter((u) => u && !u.endsWith("undefined")).map((u) => fetch(u).catch(() => null)))
}

function Splash({ children }: { children?: React.ReactNode }) {
  return (
    <div className="fl-sharp fixed inset-0 flex flex-col items-center justify-center gap-8 bg-[radial-gradient(ellipse_at_50%_35%,#3a1a66_0%,#160a2c_55%,#07030f_100%)] p-6 text-center">
      <FallingTailsLogo size={72} vw={10.5} heading />
      {children ?? (
        <div className="border-2 border-[#0B0B0D] bg-[#F7F0D9] px-4 py-3 text-sm font-bold uppercase tracking-wider text-[#0B0B0D] shadow-[3px_3px_0_0_#0B0B0D]">
          …
        </div>
      )}
    </div>
  )
}

export default function MeuMundoAdminPage() {
  const t = useTranslations("MeuMundo")
  useServerErrors()
  const [phase, setPhase] = useState<Phase>({ kind: "checking" })
  const [attempt, setAttempt] = useState(0)
  // 05/12: TELA DE INÍCIO (Entrar · Laboratório · Configurações) até a pessoa entrar; a pré-carga roda por trás dela
  const [started, setStarted] = useState(false)
  const [loaded, setLoaded] = useState(0)
  /** O ativo (do Laboratório ou de GET /characters): nome e espécie da tela de início. */
  const [active, setActive] = useState<CharacterSummary | null>(null)
  const hero = useHero()
  // S6: tela de servidores (flag mm_server_select). null = sem servidores/flag desligada: entra direto, como antes.
  const [servers, setServers] = useState<ServerList | null>(null)
  const [picking, setPicking] = useState(false)
  const [pickError, setPickError] = useState<string | null>(null)
  const [pickBusy, setPickBusy] = useState<string | null>(null)
  /** Nome do servidor para onde está indo (tela curta da troca). */
  const [goingTo, setGoingTo] = useState<string | null>(null)
  const [title, setTitle] = useState<string | null>(null)
  const [entering, setEntering] = useState(false)
  // 18/12: a intro grande (com a letra da música) passa só para quem joga pela 1ª vez (sem personagem),
  // depois do servidor e logo antes da escolha do personagem; uma vez no aparelho
  const [introOk, setIntroOk] = useState(false)
  // Arcade (18/12): aberto pelo card do modal de servidores ou pelo link `?arcade=` (null = fechado)
  const [arcade, setArcade] = useState<{ invite: ArcadeInvite | null } | null>(null)
  const [arcadeSrv, setArcadeSrv] = useState<{ id: string; nome: string } | null>(null)
  useEffect(() => {
    const inv = takeArcadeParam()
    if (inv) setArcade({ invite: inv })
  }, [])
  // o Arcade fala com um servidor do jogo: o do convite, o desta aba, o recomendado ou o primeiro
  useEffect(() => {
    if (!arcade || !servers) return
    const cur = getGameServer()
    const list = servers.servers
    const pick =
      list.find((s) => s.id === arcade.invite?.serverId) ??
      (cur ? list.find((s) => s.id === cur.id) : undefined) ??
      list.find((s) => s.id === servers.recomendado) ??
      list[0]
    if (pick) setGameServer(toRef(pick))
    setArcadeSrv(pick ? { id: pick.id, nome: pick.nome || pick.id } : null)
  }, [arcade, servers])
  /** Escolheu o servidor (ou trocou): ao ficar pronto, entra sem passar pela tela de início. */
  const autoEnter = useRef(false)
  const payload = phase.kind === "ready" || phase.kind === "nickname" ? phase.payload : null
  useEffect(() => {
    if (!payload) return
    setHero({ name: payload.me.name, body: payload.life?.avatar ?? payload.me.body })
    const token = getToken()
    if (token)
      void getCharacters(token).then((r) => {
        if (r.ok) setActive(r.data.characters.list.find((c) => c.status === "alive" || c.status === "dead") ?? null)
      })
    let live = true
    loadShell()
      .then(() => {
        if (live) setLoaded(1)
        return preloadHero(payload)
      })
      .catch(() => null)
      .then(() => {
        if (live) setLoaded(2)
      })
    return () => {
      live = false
    }
  }, [payload])

  useEffect(() => {
    const token = getToken()
    if (!token) {
      window.location.replace(`/login?next=${encodeURIComponent("/meu-mundo/admin")}`)
      return
    }
    const ac = new AbortController()
    const toPicking = (error: string | null) => {
      setGameServer(null)
      setPickError(error)
      setPhase({ kind: "picking" })
      if (autoEnter.current) {
        autoEnter.current = false
        setStarted(false)
        setPicking(true)
      }
    }
    void (async () => {
      // ── S6: com a flag ligada e servidores no ar, a aba escolhe um antes de entrar ──
      let list: ServerList | null = null
      let invite: string | null = null
      if (await serverSelectEnabled()) {
        const r = await listServers(token)
        if (ac.signal.aborted) return
        if (!r.ok && r.status === 401) return window.location.replace(`/login?next=${encodeURIComponent("/meu-mundo/admin")}`)
        if (!r.ok && r.status === 403) return setPhase({ kind: "forbidden" })
        if (r.ok && r.data.servers.length) list = r.data
        invite = takeInviteParam()
      }
      if (ac.signal.aborted) return
      setServers(list)
      if (!list) setGameServer(null)
      else {
        void getTitles(token).then((r) => {
          const first = r.ok ? r.data.titulos[0] : null
          if (first && !ac.signal.aborted) setTitle(first.key ? t(first.key, first.text) : first.text)
        })
        if (invite) {
          // convite do amigo (sino): aceita no servidor do token e entra direto
          const target = list.servers.find((s) => s.id === inviteServerId(invite!))
          if (!target) return toPicking(t("svInviteGone", "Este convite é de um servidor que não está mais no ar."))
          setGameServer(toRef(target))
          setGoingTo(target.nome || target.id)
          const a = await acceptInvite(token, toRef(target), invite)
          if (ac.signal.aborted) return
          if (!a.ok) return toPicking(a.error)
          autoEnter.current = true
          setStarted(true)
        }
        const cur = getGameServer()
        if (!cur || !list.servers.some((s) => s.id === cur.id)) return toPicking(null)
      }
      const listed = list
      fetchAdminNeighborhood(token, ac.signal)
      .then((r) => {
        if (ac.signal.aborted) return
        if (r.ok) {
          // sem apelido ainda: a tela dos apelidos antes do jogo (servidor antigo/falha = entra direto)
          const payload = r.payload
          getLife(token)
            .then((l) => {
              if (ac.signal.aborted) return
              const soul = l.ok ? l.data.character.soul : undefined
              setPhase(soul && soul.nickname === null && l.ok && l.data.character.status !== "dead" ? { kind: "nickname", payload, soul } : { kind: "ready", payload })
            })
            .catch(() => !ac.signal.aborted && setPhase({ kind: "ready", payload }))
        }
        else if (r.reason === "unauthenticated")
          window.location.replace(`/login?next=${encodeURIComponent("/meu-mundo/admin")}`)
        else if (r.reason === "forbidden") setPhase({ kind: "forbidden" })
        else if (r.reason === "needs_clan") setPhase({ kind: "clan" })
        // S7/S11: o servidor escolhido recusou (lotou, desligando): de volta à lista com o motivo
        else if (r.reason === "full" && listed) toPicking(r.error)
        else setPhase({ kind: "error" })
      })
      .catch(() => {
        /* abortado ao sair da página */
      })
    })()
    return () => ac.abort()
    // eslint-disable-next-line react-hooks/exhaustive-deps -- relê só por tentativa (t muda com o idioma)
  }, [attempt])

  // Escolheu/trocou de servidor: pronto = entra direto (a tela de carregamento por cena sobe antes)
  useEffect(() => {
    if (!autoEnter.current || phase.kind === "checking" || phase.kind === "picking") return
    autoEnter.current = false
    setGoingTo(null)
    setStarted(true)
    if (phase.kind !== "ready") return
    setEntering(true)
    import("@/features/meu-mundo/engine/scene-switch")
      .then((m) => m.beginSceneSwitch("bairro"))
      .catch(() => null)
      .then(() => setEntering(false))
  }, [phase])

  // S8/S9: o jogo pediu a troca (convite, troca de vaga, visita): já saiu do antigo e o destino
  // está escolhido. O jogo desmonta e o bairro é relido pela porta do novo servidor.
  useEffect(() => {
    const onSwitch = (e: Event) => {
      const d = (e as CustomEvent<ServerSwitchDetail>).detail
      autoEnter.current = true
      setGoingTo(d?.nome ?? null)
      setPickError(null)
      setStarted(true)
      setLoaded(0)
      setPhase({ kind: "checking" })
      setAttempt((a) => a + 1)
    }
    window.addEventListener(SERVER_SWITCH, onSwitch)
    return () => window.removeEventListener(SERVER_SWITCH, onSwitch)
  }, [])

  const refreshList = useCallback(() => {
    const token = getToken()
    if (!token) return
    void listServers(token).then((r) => {
      if (r.ok && r.data.servers.length) setServers(r.data)
    })
  }, [])

  /** S6: Entrar num servidor da lista. O mesmo já carregado = entra; outro = relê o bairro lá. */
  const pickServer = (s: GameServerInfo) => {
    setPickError(null)
    const cur = getGameServer()
    if (cur?.id === s.id && (phase.kind === "ready" || phase.kind === "nickname")) {
      setPicking(false)
      return goWorld()
    }
    setPickBusy(s.id)
    setGameServer(toRef(s))
    autoEnter.current = true
    setGoingTo(s.nome || s.id)
    setPicking(false)
    setPickBusy(null)
    setStarted(true)
    setLoaded(0)
    setPhase({ kind: "checking" })
    setAttempt((a) => a + 1)
  }

  // "Tela de início" na gaveta do jogo (ui/opening/title-return.ts): o jogo desmonta — o mundo
  // sai da memória — e o servidor é relido por trás da tela (o personagem pode ter mudado).
  useEffect(() => {
    const back = () => {
      setStarted(false)
      setLoaded(0)
      setPhase({ kind: "checking" })
      setAttempt((a) => a + 1)
    }
    window.addEventListener(TO_TITLE, back)
    return () => window.removeEventListener(TO_TITLE, back)
  }, [])

  // ── PONTO ÚNICO DA TROCA tela de início → jogo ──
  // A tela de carregamento por cena (engine/scene-switch.ts) sobe ANTES de o jogo montar; o view
  // do bairro assume o bilhete (adopt) e a tira quando está pronto. Import dinâmico: o gerenciador
  // traz o Babylon, que esta página só baixa depois do servidor confirmar o acesso (já veio com loadShell).
  // Apelido ou classe ainda por escolher: essas telas vêm antes, o bairro abre a própria troca depois.
  const enterWorld = () => {
    // S6: com servidores, "Entrar no jogo" abre a lista (18/12: o modal por cima do título)
    if (servers) return openServers()
    goWorld()
  }
  const openServers = () => {
    refreshList()
    setPicking(true)
  }
  const goWorld = () => {
    if (phase.kind !== "ready") return setStarted(true)
    import("@/features/meu-mundo/engine/scene-switch")
      .then((m) => m.beginSceneSwitch("bairro"))
      .catch(() => null)
      .then(() => setStarted(true))
  }

  /** Trocou de personagem no Laboratório: o herói do fundo muda na hora e o mundo é relido. */
  const onHeroChange = (c: CharacterSummary | null) => {
    setActive(c)
    if (c) setHero({ name: hero?.name ?? payload?.me.name ?? "", body: c.body })
    // o payload guardado tem o corpo antigo: relê por trás (a tela de início continua)
    const token = getToken()
    if (!token) return
    void fetchAdminNeighborhood(token, new AbortController().signal).then((r) => {
      if (r.ok) setPhase((p) => (p.kind === "ready" || p.kind === "nickname" ? { ...p, payload: r.payload } : p))
    })
  }

  // 18/12: a escolha de servidor é um MODAL por cima do título (antes, a tela cheia ServerSelect)
  const serverModal =
    picking && servers ? (
      <ServerModal
        list={servers}
        currentId={phase.kind === "ready" || phase.kind === "nickname" ? (getGameServer()?.id ?? null) : null}
        error={pickError}
        busyId={pickBusy}
        title={title}
        onPick={pickServer}
        onClose={() => setPicking(false)}
        onRefresh={refreshList}
      />
    ) : null
  if (arcade && phase.kind !== "forbidden")
    return <ArcadeScreen invite={arcade.invite} serverId={arcadeSrv?.id ?? null} serverName={arcadeSrv?.nome ?? null} onClose={() => setArcade(null)} />
  if (!started && phase.kind !== "forbidden" && phase.kind !== "error")
    return (
      <StartScreen
        done={phase.kind === "picking" ? 3 : (phase.kind === "checking" ? 0 : 1) + loaded}
        total={3}
        hero={hero && active ? { name: active.petName || speciesName(active.species, t), body: hero.body } : hero}
        species={active && active.petName ? active.species : null}
        canLab={!!payload}
        admin
        onEnter={enterWorld}
        onExit={() => window.location.assign("/account")}
        onHeroChange={onHeroChange}
        banner={bannerOf(hero?.body)}
        title={title}
        onChooseServer={servers ? openServers : undefined}
        // 18/12 (pedido do Alex): o Arcade é uma das três placas do título (Servidores / Arcade / Configurações)
        onArcade={() => setArcade({ invite: null })}
        modal={serverModal}
      />
    )
  if (entering) return <Loading />
  if (phase.kind === "ready") return <MeuMundoShell initial={phase.payload} />
  if (phase.kind === "checking")
    return <Loading text={goingTo ? t("svGoingTo", "Indo para o servidor {nome}").replace("{nome}", goingTo) : null} />
  if (phase.kind === "picking") return <Loading />
  if (phase.kind === "nickname") {
    const payload = phase.payload
    return <NicknameChoice soul={phase.soul} onDone={() => setPhase({ kind: "ready", payload })} />
  }
  if (phase.kind === "clan" && !introOk && introPending())
    return <IntroFilm onDone={() => setIntroOk(true)} />
  if (phase.kind === "clan")
    return (
      <ClanChoice
        onBack={() => setStarted(false)}
        onChosen={() => {
          setPhase({ kind: "checking" })
          setAttempt((a) => a + 1)
        }}
      />
    )

  const forbidden = phase.kind === "forbidden"
  return (
    <Splash>
      <div className="max-w-sm border-2 border-[#0B0B0D] bg-[#F7F0D9] p-5 text-left text-[#0B0B0D] shadow-[4px_4px_0_0_#0B0B0D]">
        <div className="text-lg font-black uppercase">
          {forbidden ? t("forbiddenTitle", "Área restrita") : t("loadErrorTitle", "Não foi possível abrir")}
        </div>
        <p className="mt-2 text-sm">
          {forbidden
            ? t("forbiddenDesc", "O Falling Tails ainda está em desenvolvimento e só abre para administradores.")
            : t("loadErrorDesc", "O bairro não carregou. Confira a conexão e tente de novo.")}
        </p>
        <div className="mt-4 flex gap-2">
          {!forbidden && (
            <button
              type="button"
              onClick={() => {
                setPhase({ kind: "checking" })
                setAttempt((a) => a + 1)
              }}
              className="inline-flex h-10 items-center border-2 border-[#0B0B0D] bg-[#0B0B0D] px-3 text-[11px] font-bold uppercase tracking-wider text-[#F2B705]"
            >
              {t("retry", "Tentar de novo")}
            </button>
          )}
          <a
            href="/account"
            className="inline-flex h-10 items-center border-2 border-[#0B0B0D] px-3 text-[11px] font-bold uppercase tracking-wider"
          >
            {t("back", "Voltar ao perfil")}
          </a>
        </div>
      </div>
    </Splash>
  )
}
