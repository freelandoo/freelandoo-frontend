"use client"

// features/meu-mundo/ui/opening/start-lab.tsx — LABORATÓRIO da tela de início (05/12).
//
// Pedido do Alex: pela tela de início a pessoa vai direto escolher com qual personagem
// quer jogar, entre os que ela tem (o ativo e os da cápsula). Tocar num da cápsula = "Usar"
// (POST /characters/:id/use — o de agora vai para a cápsula). O admin vê também todos os
// jogáveis e os monstros dos Domínios, como na cápsula do jogo (ui/status/character-capsule.tsx):
// monstro = "Jogar" (cria e já troca); jogável = ganha e já usa (duas chamadas; precisa de vaga).
// Personagem novo registrado no servidor (lista `species`) aparece aqui sozinho.
// O Laboratório de Criogenia do jogo (freezer, mistura, fragmentos) continua no prédio.
// Só apresentação: quem decide tudo é o servidor (MeuMundoCharacterService).

import { useCallback, useEffect, useState } from "react"
import { Check, Loader2, Snowflake, X } from "lucide-react"
import { useTranslations } from "@/components/i18n/I18nProvider"
import { getToken } from "@/lib/auth"
import { getCharacters, postCharacterTestGrant, postCharacterUse } from "../../data"
import type { BodyId, CharacterSummary, CharactersResult } from "../../types"
import { speciesName } from "../../characters/names"
import { speciesBody } from "../../characters/rules"
import { MONSTERS_BY_DOMAIN } from "../../monster-bodies"
import { PORTRAIT } from "../portraits"
import s from "./start.module.css"

type Res = { ok: true; data: CharactersResult } | { ok: false; error: string }

const youngPortrait = (species: string) => {
  const body = speciesBody(species, "m", "young") as BodyId | null
  return (body && PORTRAIT[body]) || PORTRAIT[species as BodyId] || PORTRAIT.sergio
}

export function StartLab({ admin, onClose, onChanged }: { admin: boolean; onClose: () => void; onChanged: (active: CharacterSummary | null) => void }) {
  const t = useTranslations("MeuMundo")
  const [data, setData] = useState<CharactersResult | null>(null)
  const [failed, setFailed] = useState<string | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  const say = useCallback((msg: string) => {
    setNotice(msg)
    window.setTimeout(() => setNotice(null), 2800)
  }, [])

  useEffect(() => {
    const token = getToken()
    if (!token) return
    let alive = true
    void getCharacters(token).then((r) => {
      if (!alive) return
      if (r.ok) setData(r.data)
      else setFailed(r.error)
    })
    return () => {
      alive = false
    }
  }, [])

  const activeOf = (d: CharactersResult) => d.characters.list.find((c) => c.status === "alive" || c.status === "dead") ?? null

  const run = async (id: string, fn: (token: string) => Promise<Res>, done?: string) => {
    const token = getToken()
    if (!token || busy) return
    setBusy(id)
    const r = await fn(token)
    setBusy(null)
    if (!r.ok) return say(r.error)
    setData(r.data)
    onChanged(activeOf(r.data))
    if (done) say(done)
  }

  const list = data?.characters.list ?? []
  const active = data ? activeOf(data) : null
  const owned = [...(active ? [active] : []), ...list.filter((c) => c.status === "capsule")]
  const monsters = Object.values(MONSTERS_BY_DOMAIN).flatMap((ms) => ms ?? [])
  const monsterSet = new Set<string>(monsters)
  const playable = (data?.characters.species ?? []).filter((sp) => !monsterSet.has(sp))

  const card = (c: CharacterSummary) => {
    const on = c.id === active?.id
    return (
      <button
        key={c.id}
        type="button"
        className={s.labCard}
        data-on={on ? "" : undefined}
        disabled={!!busy || on}
        onClick={() => run(c.id, (tk) => postCharacterUse(tk, c.id), t("stLabNow", "Agora você joga com {name}.").replace("{name}", c.petName || speciesName(c.species, t)))}
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- retrato local, lista curta */}
        <img src={PORTRAIT[c.body] ?? PORTRAIT.sergio} alt="" loading="lazy" className={s.labImg} />
        <span className={s.labShade} />
        {on && (
          <span className={s.labBadge}>
            <Check /> {t("stLabPlaying", "Jogando")}
          </span>
        )}
        {!on && c.status === "capsule" && (
          <span className={s.labIce}>
            <Snowflake />
          </span>
        )}
        <span className={s.labName}>{c.petName || speciesName(c.species, t)}</span>
        <span className={s.labMeta}>
          {c.adult ? t("chAdult", "Adulto") : t("chYoung", "Jovem")}
          {c.power != null && ` · ${t("chPower", "Poder {n}").replace("{n}", String(c.power))}`}
        </span>
        {busy === c.id && <Loader2 className={s.labSpin} />}
      </button>
    )
  }

  const testCard = (sp: string, monster: boolean) => (
    <button
      key={sp}
      type="button"
      className={s.labCard}
      data-small=""
      disabled={!!busy}
      onClick={() =>
        run(
          sp,
          async (tk) => {
            if (monster) return postCharacterTestGrant(tk, sp, undefined, true)
            // jogável: o servidor só põe na cápsula — usa o novo logo em seguida
            const g = await postCharacterTestGrant(tk, sp)
            if (!g.ok) return g
            const id = g.data.granted?.[0] ?? g.data.characters.list.filter((c) => c.status === "capsule" && c.species === sp).at(-1)?.id
            return id ? postCharacterUse(tk, id) : g
          },
          t("chMonPlaying", "Agora você é {name}.").replace("{name}", speciesName(sp, t)),
        )
      }
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- retrato local, lista do admin */}
      <img src={monster ? PORTRAIT[sp as BodyId] ?? PORTRAIT.sergio : youngPortrait(sp)} alt="" loading="lazy" className={s.labImg} />
      <span className={s.labShade} />
      <span className={s.labName}>{speciesName(sp, t)}</span>
      {busy === sp && <Loader2 className={s.labSpin} />}
    </button>
  )

  return (
    <div className={s.sheetWrap} onClick={onClose}>
      <div className={s.sheet} data-wide="" role="dialog" aria-modal="true" aria-label={t("stLab", "Laboratório")} onClick={(e) => e.stopPropagation()}>
        <div className={s.sheetHead}>
          <div>
            <h2 className={s.sheetTitle}>{t("stLab", "Laboratório")}</h2>
            <p className={s.sheetSub}>{t("stLabSub", "Escolha com quem você quer jogar.")}</p>
          </div>
          <button type="button" className={s.close} onClick={onClose} aria-label={t("chClose", "Fechar")}>
            <X />
          </button>
        </div>
        <div className={s.sheetBody}>
          {!data && !failed && <Loader2 className={s.bigSpin} />}
          {failed && <p className={s.fail}>{failed}</p>}
          {data && (
            <>
              <div className={s.labGrid}>{owned.map(card)}</div>
              {owned.length <= 1 && <p className={s.note}>{t("stLabOnlyOne", "Você tem um personagem só. Os outros chegam por mistura, fragmentos e prêmios, no Laboratório de Criogenia do jogo.")}</p>}
              {admin && (
                <>
                  <h3 className={s.groupTitle}>{t("stLabAdminAll", "Todos os personagens (teste de admin)")}</h3>
                  <p className={s.note}>{t("stLabAdminHow", "Tocar cria o personagem e já troca para ele; o de agora vai para a cápsula.")}</p>
                  <div className={s.labGrid} data-small="">{playable.map((sp) => testCard(sp, false))}</div>
                  <h3 className={s.groupTitle}>{t("chMonTest", "Monstros dos Domínios (teste de admin)")}</h3>
                  <div className={s.labGrid} data-small="">{monsters.map((sp) => testCard(sp, true))}</div>
                </>
              )}
            </>
          )}
        </div>
        {notice && <div className={s.toast}>{notice}</div>}
      </div>
    </div>
  )
}
