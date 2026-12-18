"use client"

/**
 * Home (v2) — a home nasceu da apresentação (public/apresentacao): papel claro,
 * tinta preta, amarelo #F2B705, cantos retos. Seções: hero, sua cidade, network
 * (chat global), por que, sistema (aparelho fixo que desliza), comunidades
 * (rolagem horizontal, uma cor por comunidade), condomínio passo a passo, Meu
 * Mundo 3D, inovações, formas de ganhar, visão e fechamento.
 *
 * Texto: t("HomeV2", chave, pt) — os três idiomas moram em ./copy.cjs e entram
 * em messages/ por scripts/i18n-home-v2-merge.js. Animação: GSAP + ScrollTrigger
 * num contexto preso à raiz (revert ao desmontar).
 */
import { useEffect, useRef, useState, type CSSProperties } from "react"
import Link from "next/link"
import { useAuth } from "@/hooks/use-auth"
import { useTranslations } from "@/components/i18n/I18nProvider"
import { LanguageSwitcher } from "@/components/i18n/LanguageSwitcher"
import COPY from "./copy.cjs"
import { useHomeMotion } from "./use-home-motion"
import { FallingTailsLogo } from "@/features/meu-mundo/ui/brand/falling-tails-logo"
import "./home-v2.css"

type Key = keyof typeof COPY

const IMG = (n: string) => `url(/home-v2/${n}.webp)`
const bg = (n: string, extra?: CSSProperties): CSSProperties => ({ backgroundImage: IMG(n), ...extra })
const vars = (v: Record<string, string>) => v as CSSProperties

// Nomes próprios dos exemplos (não se traduzem).
const N = {
  carla: "Carla Treina",
  doces: "Doces do 8º",
  padaria: "Padaria da Vila",
  patinhas: "Patinhas",
  garagem: "Garagem do Léo",
  financas: "Casal no Azul",
  squad: "Squad da Vila",
  barbearia: "Barbearia do Zé",
  ana: "Ana",
  rafa: "Rafa",
  bia: "Bia",
  lu: "Lu",
  condo: "Cond. Jardim",
}

const SYS_URLS = ["freelandoo.com.br/carla.treina", "freelandoo.com.br/feed", "freelandoo.com.br/vitrine", "freelandoo.com.br/mensagens", "freelandoo.com.br/agendar/aula", "freelandoo.com.br/carteira"]

export function HomeV2() {
  const t = useTranslations("HomeV2")
  const tr = (k: Key) => t(k, COPY[k][0])
  const { user, status } = useAuth()
  const isIn = status === "authenticated" && !!user
  const root = useRef<HTMLDivElement>(null)
  const [menu, setMenu] = useState(false)
  useHomeMotion(root, SYS_URLS)

  useEffect(() => {
    if (!menu) return
    const close = () => setMenu(false)
    window.addEventListener("scroll", close, { passive: true, once: true })
    return () => window.removeEventListener("scroll", close)
  }, [menu])

  const nav: [string, Key][] = [
    ["#cidade", "navCity"],
    ["#network", "navNetwork"],
    ["#comunidades", "navCommunities"],
    ["#condominio", "navCondo"],
    ["#meumundo", "navGame"],
    ["#ganhar", "navEarn"],
  ]
  const days = tr("mDays").split(",")

  const panels: { bg: string; fg: string; title: Key; p: Key; chips: Key[]; img: string; who: string; post: Key; meta: Key | string }[] = [
    { bg: "#E4E4E7", fg: "#0B0B0D", title: "cCondo", p: "cCondoP", chips: ["cCondoC1", "cCondoC2"], img: "com-condo", who: `${N.doces} · ${N.condo}`, post: "cCondoPost", meta: "cCondoMeta" },
    { bg: "#2982CC", fg: "#F1EDE2", title: "cHood", p: "cHoodP", chips: ["cHoodC1", "cHoodC2"], img: "com-bairro", who: N.padaria, post: "cHoodPost", meta: "Rudge Ramos · ♥ 2,1 mil" },
    { bg: "#15803D", fg: "#F1EDE2", title: "cFin", p: "cFinP", chips: ["cFinC1", "cFinC2"], img: "com-financeira", who: N.financas, post: "cFinPost", meta: "cFinMeta" },
    { bg: "#B91C1C", fg: "#F1EDE2", title: "cCars", p: "cCarsP", chips: ["cCarsC1", "cCarsC2"], img: "com-carros", who: N.garagem, post: "cCarsPost", meta: "cCarsMeta" },
    { bg: "#F97316", fg: "#FFF8EE", title: "cFit", p: "cFitP", chips: ["cFitC1", "cFitC2", "cFitC3", "cFitC4"], img: "com-fitness", who: N.carla, post: "cFitPost", meta: "cFitMeta" },
    { bg: "#EAD7B7", fg: "#4A3320", title: "cPet", p: "cPetP", chips: ["cPetC1", "cPetC2"], img: "com-pet", who: `Banho & Tosa ${N.patinhas}`, post: "cPetPost", meta: "cPetMeta" },
    { bg: "#6D28D9", fg: "#F1EDE2", title: "cGames", p: "cGamesP", chips: ["cGamesC1", "cGamesC2"], img: "com-games", who: N.squad, post: "cGamesPost", meta: "cGamesMeta" },
  ]
  const metaText = (m: Key | string) => (m in COPY ? tr(m as Key) : m)

  return (
    <div className="flh" ref={root}>
      <header className="top">
        <Link className="brand" href="/" aria-label={tr("homeAria")}>
          <span className="brand-logo" style={bg("logo")} />
          <span>Freelandoo</span>
        </Link>
        <nav className="top-nav">
          {nav.map(([href, k]) => (
            <a key={k} href={href}>{tr(k)}</a>
          ))}
        </nav>
        <div className="top-act">
          <span className="top-lang"><LanguageSwitcher variant="icon" /></span>
          {isIn ? (
            <Link className="top-btn y" href="/feed">{tr("myAccount")}</Link>
          ) : (
            <>
              <Link className="top-btn ghost" href="/login">{tr("login")}</Link>
              <Link className="top-btn y" href="/cadastro">{tr("signup")}</Link>
            </>
          )}
          <button type="button" className="top-burger" aria-expanded={menu} aria-label={menu ? tr("menuClose") : tr("menuOpen")} onClick={() => setMenu((v) => !v)}>
            <i /><i /><i />
          </button>
        </div>
        {menu && (
          <nav className="top-menu">
            {nav.map(([href, k]) => (
              <a key={k} href={href} onClick={() => setMenu(false)}>{tr(k)}</a>
            ))}
            {!isIn && <Link href="/login">{tr("login")}</Link>}
          </nav>
        )}
        <div className="top-prog"><i data-prog /></div>
      </header>

      <main>
        {/* HERO */}
        <section className="hero" id="topo">
          <div className="hero-hex" data-speed="0.25" />
          <div className="wrap hero-grid">
            <div className="hero-copy">
              <p className="eyebrow">{tr("heroEyebrow")}</p>
              <h1 className="h1">
                <span className="ln"><span>{tr("heroL1")}</span></span>
                <span className="ln"><span>{tr("heroL2a")} <em>{tr("heroL2b")}</em> {tr("heroL2c")}</span></span>
                <span className="ln"><span>{tr("heroL3")}</span></span>
              </h1>
              <p className="lead">{tr("heroLead")}</p>
              <div className="hero-ctas">
                <Link className="btn" href={isIn ? "/feed" : "/cadastro"}>{isIn ? tr("heroCtaIn") : tr("heroCta")} <span>→</span></Link>
                <a className="btn ghost" href="#cidade">{tr("heroSecondary")} <span>↓</span></a>
              </div>
            </div>
            <div className="hero-art" data-speed="-0.12">
              <div className="phone">
                <div className="ph-top"><span className="ph-logo" style={bg("logo")} /><b>{tr("phFeed")}</b><span>{tr("phCity")}</span></div>
                <div className="ph-bees">
                  {["com-fitness", "com-condo", "com-bairro", "com-financeira"].map((n) => <i key={n} style={bg(n)} />)}
                </div>
                <div className="ph-post"><div className="ph-img" style={bg("com-bairro")} /><div className="ph-meta"><b>{N.padaria}</b><span>{tr("phBakeryWhere")}</span></div></div>
              </div>
              <div className="float-chip c1">{tr("chipCoupon")}</div>
              <div className="float-chip c2">● {tr("chipOnline")}</div>
            </div>
          </div>
        </section>

        {/* SUA CIDADE */}
        <section className="city" id="cidade">
          <div className="wrap city-grid">
            <div>
              <p className="eyebrow">{tr("cityEyebrow")}</p>
              <h2 className="h2">{tr("cityTitle")}</h2>
              <p className="lead">{tr("cityLead")}</p>
              <div className="pts">
                <div data-reveal><b>{tr("cityP1t")}</b><p>{tr("cityP1")}</p></div>
                <div data-reveal><b>{tr("cityP2t")}</b><p>{tr("cityP2")}</p></div>
                <div data-reveal><b>{tr("cityP3t")}</b><p>{tr("cityP3")}</p></div>
              </div>
            </div>
            <div className="rings" data-reveal>
              <div className="ring r4"><span>{tr("ringBrazil")}</span></div>
              <div className="ring r3"><span>{tr("ringState")}</span></div>
              <div className="ring r2"><span>{tr("ringRegion")}</span></div>
              <div className="ring r1"><span>{tr("ringCity")}</span></div>
              <div className="ring-post">
                <div className="ph-img" style={bg("com-bairro", { backgroundPosition: "30% 40%" })} />
                <div className="ph-meta"><b>{N.barbearia}</b><span>{tr("cityPostLine")}</span></div>
                <em className="ring-seen">{tr("cityPostSeen")}</em>
              </div>
            </div>
          </div>
        </section>

        {/* NETWORK */}
        <section className="net" id="network">
          <div className="wrap net-grid">
            <div className="room" data-reveal>
              <div className="room-top"><b>{tr("roomTitle")}</b><span>● {tr("roomOnline")}</span></div>
              <div className="room-av">
                {["com-fitness", "com-condo", "com-pet", "com-carros", "com-financeira", "com-games", "com-bairro"].map((n) => <i key={n} style={bg(n)} />)}
                <span>+177</span>
              </div>
              <div className="room-msgs">
                <div className="msg"><i style={bg("com-financeira")} /><div><b>{N.ana} <small>{tr("roleDesigner")}</small></b><p>{tr("roomMsg1")}</p></div></div>
                <div className="msg"><i style={bg("com-carros")} /><div><b>{N.rafa} <small>{tr("rolePhoto")}</small></b><p>{tr("roomMsg2")}</p><span className="msg-dm">{tr("roomPrivate")} →</span></div></div>
                <div className="msg"><i style={bg("com-fitness")} /><div><b>{N.bia} <small>{tr("roleTrainer")}</small></b><p>{tr("roomMsg3")}</p></div></div>
                <div className="msg"><i style={bg("com-condo")} /><div><b>{N.lu} <small>{tr("roleBaker")}</small></b><p>{tr("roomMsg4")}</p></div></div>
              </div>
              <div className="room-in">{tr("roomInput")}</div>
            </div>
            <div>
              <p className="eyebrow light">{tr("netEyebrow")}</p>
              <h2 className="h2 light">{tr("netTitle")}</h2>
              <p className="lead light">{tr("netLead")}</p>
              <div className="pts light">
                <div data-reveal><b>{tr("netP1t")}</b><p>{tr("netP1")}</p></div>
                <div data-reveal><b>{tr("netP2t")}</b><p>{tr("netP2")}</p></div>
                <div data-reveal><b>{tr("netP3t")}</b><p>{tr("netP3")}</p></div>
              </div>
            </div>
          </div>
        </section>

        {/* POR QUE */}
        <section className="why" id="porque">
          <div className="wrap">
            <p className="eyebrow">{tr("whyEyebrow")}</p>
            <h2 className="h2">{tr("whyTitleA")} <em>{tr("whyTitleB")}</em>.</h2>
            <div className="cmp">
              <div className="cmp-row cmp-head"><span /><span>{tr("whyToday")}</span><span>{tr("whyHere")}</span></div>
              <div className="cmp-row" data-reveal><b>Instagram</b><span>{tr("whyIgA")}</span><span>{tr("whyIgB")}</span></div>
              <div className="cmp-row" data-reveal><b>YouTube</b><span>{tr("whyYtA")}</span><span>{tr("whyYtB")}</span></div>
              <div className="cmp-row" data-reveal><b>Facebook</b><span>{tr("whyFbA")}</span><span>{tr("whyFbB")}</span></div>
            </div>
          </div>
        </section>

        {/* SISTEMA */}
        <section className="sys" id="sistema">
          <div className="wrap">
            <div className="sys-intro">
              <p className="eyebrow">{tr("sysEyebrow")}</p>
              <h2 className="h2">{tr("sysTitle")}</h2>
            </div>
            <div className="flow" data-flow="sys">
              <div className="flow-steps">
                {([["s1n", "s1t", "s1p"], ["s2n", "s2t", "s2p"], ["s3n", "s3t", "s3p"], ["s4n", "s4t", "s4p"], ["s5n", "s5t", "s5p"], ["s6n", "s6t", "s6p"]] as Key[][]).map(([n, h, p], i) => (
                  <div className={"step" + (i === 0 ? " is-on" : "")} key={n}><span className="step-n">{tr(n)}</span><h3>{tr(h)}</h3><p>{tr(p)}</p></div>
                ))}
              </div>
              <div className="flow-stage">
                <div className="device">
                  <div className="dev-bar"><i /><i /><i /><span data-url>{SYS_URLS[0]}</span></div>
                  <div className="dev-view"><div className="dev-track" style={vars({ "--n": "6" })}>
                    <div className="scr scr-profile">
                      <div className="pf-banner" />
                      <div className="pf-head">
                        <div className="pf-av" style={bg("com-fitness")} />
                        <div className="pf-pills"><span style={{ background: "#BE185D" }}>{tr("mBusiness")}</span><span style={{ background: "#15803D" }}>{tr("mWallet")}</span><span style={{ background: "#F97316" }}>{tr("mFitness")}</span></div>
                        <div className="pf-id"><b>{N.carla}</b><span>{tr("mTrainerLine")}</span><span className="pf-stars">{tr("mStars")}</span></div>
                      </div>
                      <div className="pf-tabs"><span className="on">{tr("mTabServices")}</span><span>{tr("mTabShop")}</span><span>{tr("mTabCourses")}</span><span>{tr("mTabPosts")}</span></div>
                      <div className="pf-list">
                        <div><b>{tr("mSvc1")}</b><span>60 min</span><em>R$ 90</em></div>
                        <div><b>{tr("mSvc2")}</b><span>40 min</span><em>R$ 60</em></div>
                        <div><b>{tr("mSvc3")}</b><span>{tr("mOnline")}</span><em>R$ 120</em></div>
                      </div>
                    </div>
                    <div className="scr scr-feed">
                      <div className="fd-bees">
                        {([["com-fitness", "Carla", true], ["com-condo", N.doces, true], ["com-bairro", "Padaria", false], ["com-financeira", "Finanças", true], ["com-carros", "Garagem", false], ["com-pet", N.patinhas, false]] as [string, string, boolean][]).map(([img, name, on]) => (
                          <div className={"bee" + (on ? " on" : "")} key={img}><i style={bg(img)} /><span>{name}</span></div>
                        ))}
                      </div>
                      <div className="fd-grid">
                        <div className="fd-post"><div className="ph-img" style={bg("com-bairro")} /><div className="fd-m"><b>{N.padaria}</b><span>Rudge Ramos · ♥ 2,1 mil</span></div></div>
                        <div className="fd-post"><div className="ph-img" style={bg("com-condo")} /><div className="fd-m"><b>{N.doces}</b><span>{N.condo} · ♥ 312</span></div></div>
                        <div className="fd-post"><div className="ph-img" style={bg("com-pet")} /><div className="fd-m"><b>{N.patinhas}</b><span>Centro · ♥ 5,6 mil</span></div></div>
                      </div>
                      <div className="fd-reach"><span className="on">{tr("ringCity")}</span><i /><span>{tr("ringRegion")}</span><i /><span>{tr("ringState")}</span><i /><span>{tr("ringBrazil")}</span></div>
                    </div>
                    <div className="scr scr-vit">
                      <div className="vt-search"><span>⌕</span>{tr("mSearch")}</div>
                      <div className="vt-chips"><span className="on">{tr("mFProfiles")}</span><span className="on">{"São Bernardo do Campo"}</span><span className="on">{tr("mFitness")}</span><span className="on">25–35 mil</span><span>{tr("mFCoupon")}</span><span>{tr("mFBarter")}</span></div>
                      <div className="vt-res">
                        <div><i style={bg("com-fitness")} /><b>{N.carla}<small>{tr("mFitnessCity")}</small></b><em>31,2 mil</em></div>
                        <div><i className="g1" /><b>Corre SBC<small>{tr("mRunCity")}</small></b><em>28,7 mil</em></div>
                        <div><i className="g2" /><b>Fit da Vila<small>{tr("mFitnessCity")}</small></b><em>33,9 mil</em></div>
                      </div>
                    </div>
                    <div className="scr scr-chat">
                      <div className="ct-list">
                        <div className="on"><i style={bg("com-fitness")} /><b>{N.carla}<small>{tr("mChatDone")}</small></b></div>
                        <div><i className="g1" /><b>Marcos<small>{tr("mChatAsk")}</small></b><span className="wa">WhatsApp</span></div>
                        <div><i style={bg("com-condo")} /><b>{N.doces}<small>{tr("mChatOut")}</small></b></div>
                        <div><i style={bg("com-carros")} /><b>{N.garagem}<small>{tr("mChatQuote")}</small></b></div>
                      </div>
                      <div className="ct-thread">
                        <p className="in">{tr("mThreadIn1")}</p>
                        <p className="out">{tr("mThreadOut1")}</p>
                        <div className="ct-os"><b>{tr("mOrder")}</b><span>{tr("mOrderLine")}</span><em>{tr("mAudio")}</em></div>
                        <p className="in">{tr("mThreadIn2")}</p>
                      </div>
                    </div>
                    <div className="scr scr-agenda">
                      <div className="ag-head"><i style={bg("com-fitness")} /><div><b>{tr("mSvc1")}</b><span>{tr("mAgLine")}</span></div></div>
                      <div className="ag-days">
                        {["27", "28", "29", "30", "01"].map((d, i) => <span key={d} className={i === 2 ? "on" : undefined}>{days[i]}<b>{d}</b></span>)}
                      </div>
                      <div className="ag-slots"><span>07:00</span><span className="x">08:00</span><span className="on">09:00</span><span>10:00</span><span className="x">11:00</span><span>14:00</span></div>
                      <div className="ag-pay"><div><span>{tr("mDeposit")}</span><b>R$ 27,00</b></div><em>{tr("mPayBook")}</em></div>
                    </div>
                    <div className="scr scr-wallet">
                      <div className="wl-card"><span>{tr("mBalance")}</span><b>R$ 2.847,90</b><em>{tr("mWithdraw")}</em></div>
                      <div className="wl-cols">
                        <div className="wl-ext">
                          <span className="lbl">{tr("mStatement")}</span>
                          <div><span>{tr("mExt1")}</span><b>+ 90,00</b></div>
                          <div><span>{tr("mExt2")}</span><b>+ 12,40</b></div>
                          <div><span>{tr("mExt3")}</span><b>+ 50,00</b></div>
                        </div>
                        <div className="wl-banks">
                          <span className="lbl">{tr("mBanks")}</span>
                          <div className="bars">{["70%", "45%", "90%", "30%"].map((h) => <i key={h} style={vars({ "--h": h })} />)}</div>
                          <div className="car"><b>ABC·1D23</b><span>{tr("mIpva")}</span></div>
                        </div>
                      </div>
                    </div>
                  </div></div>
                </div>
                <div className="dev-dots">{SYS_URLS.map((u, i) => <i key={u} className={i === 0 ? "on" : undefined} />)}</div>
              </div>
            </div>
          </div>
        </section>

        {/* COMUNIDADES */}
        <section className="comm" id="comunidades">
          <div className="comm-pin">
            <div className="comm-label"><p className="eyebrow">{tr("commEyebrow")}</p><h2>{tr("commTitle")}</h2><div className="comm-count"><b data-comm-n>01</b> / 07</div></div>
            <div className="comm-track" style={vars({ "--n": "7" })}>
              {panels.map((p, i) => (
                <article className="cpanel" key={p.title} style={vars({ "--bg": p.bg, "--fg": p.fg })} data-fg={p.fg}>
                  <div className="cp-text">
                    <span className="cp-n">{String(i + 1).padStart(2, "0")}</span>
                    <h3>{tr(p.title)}</h3>
                    <p>{tr(p.p)}</p>
                    <ul>{p.chips.map((c) => <li key={c}>{tr(c)}</li>)}</ul>
                  </div>
                  <div className="cp-post"><div className="ph-img" style={bg(p.img)} /><div className="cp-meta"><b>{p.who}</b><span>{tr(p.post)}</span><em>{metaText(p.meta)}</em></div></div>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* CONDOMÍNIO */}
        <section className="sys condo" id="condominio">
          <div className="wrap">
            <div className="sys-intro condo-intro">
              <div>
                <p className="eyebrow">{tr("coEyebrow")}</p>
                <h2 className="h2">{tr("coTitle")}</h2>
              </div>
              <p className="lead">{tr("coLead")}</p>
            </div>
            <div className="flow" data-flow="condo">
              <div className="flow-steps">
                {([["co1n", "co1t", "co1p"], ["co2n", "co2t", "co2p"], ["co3n", "co3t", "co3p"], ["co4n", "co4t", "co4p"], ["co5n", "co5t", "co5p"]] as Key[][]).map(([n, h, p], i) => (
                  <div className={"step" + (i === 0 ? " is-on" : "")} key={n}><span className="step-n">{tr(n)}</span><h3>{tr(h)}</h3><p>{tr(p)}</p></div>
                ))}
              </div>
              <div className="flow-stage">
                <div className="mobile">
                  <div className="mb-notch" />
                  <div className="dev-view"><div className="dev-track" style={vars({ "--n": "5" })}>
                    <div className="scr mscr">
                      <div className="mh"><b>{N.condo}</b><span>{tr("mcVitrine")}</span></div>
                      <div className="mtabs"><span className="on">{tr("mcProducts")}</span><span>{tr("mcServices")}</span></div>
                      <div className="mgrid">
                        <div className="mitem"><i style={bg("com-condo")} /><b>{tr("mcCake")}</b><span>{tr("mcBlockB8")}</span><em>R$ 12</em></div>
                        <div className="mitem"><i style={bg("com-condo", { backgroundPosition: "80% 85%" })} /><b>{tr("mcBrig")}</b><span>{tr("mcBlockB8")}</span><em>R$ 18</em></div>
                        <div className="mitem"><i className="g2" /><b>{tr("mcTutor")}</b><span>{tr("mcBlockA3")}</span><em>R$ 40</em></div>
                        <div className="mitem"><i className="g1" /><b>{tr("mcNails")}</b><span>{tr("mcBlockC6")}</span><em>R$ 35</em></div>
                      </div>
                    </div>
                    <div className="scr mscr">
                      <div className="mh"><b>{tr("mcCake")}</b><span>{tr("mcSellerLine")}</span></div>
                      <div className="mbig" style={bg("com-condo")} />
                      <div className="mrow"><span>{"2 × R$ 12"}</span><b>R$ 24,00</b></div>
                      <div className="mopt"><span>{tr("mcPickup")}</span><span className="on">{tr("mcAskDelivery")}</span></div>
                      <div className="mbtn">{tr("mcPay")}</div>
                    </div>
                    <div className="scr mscr">
                      <div className="mh"><b>{tr("mcOpen")}</b><span>{tr("mcWaiting")}</span></div>
                      <div className="mroute"><div><i /><b>{tr("mcPickupL")}</b><span>{tr("mcApt82")}</span></div><div className="ln" /><div><i className="d" /><b>{tr("mcDropL")}</b><span>{tr("mcApt41")}</span></div></div>
                      <div className="mrow"><span>{tr("mcFee")}</span><b>R$ 4,00</b></div>
                      <div className="mping">{tr("mcPinged")}</div>
                    </div>
                    <div className="scr mscr">
                      <div className="mtoast">{tr("mcToast")}</div>
                      <div className="mbig" style={bg("cond-entrega")} />
                      <div className="mrow"><span>{tr("mcRoute")}</span><b>R$ 4,00</b></div>
                      <div className="mchk"><span className="ok">{tr("mcPicked")}</span><span>{tr("mcDeliverAt")}</span></div>
                      <div className="mbtn y">{tr("mcTake")}</div>
                    </div>
                    <div className="scr mscr">
                      <div className="mh"><b>{tr("mcDesk")}</b><span>{tr("mcArrived")}</span></div>
                      <div className="mbig sm" style={bg("cond-portaria")} />
                      <div className="mlist">
                        <div><b>{tr("mcPkg1")}</b><span>41 A</span><em>R$ 3</em></div>
                        <div><b>{tr("mcPkg2")}</b><span>123 C</span><em>R$ 3</em></div>
                        <div><b>{tr("mcPkg3")}</b><span>72 B</span><em>R$ 3</em></div>
                      </div>
                      <div className="mbtn y">{tr("mcTakeAll")}</div>
                    </div>
                  </div></div>
                </div>
                <div className="dev-dots">{[0, 1, 2, 3, 4].map((i) => <i key={i} className={i === 0 ? "on" : undefined} />)}</div>
              </div>
            </div>
            <div className="condo-win">
              <div data-reveal><b>{tr("coWin1t")}</b><p>{tr("coWin1")}</p></div>
              <div data-reveal><b>{tr("coWin2t")}</b><p>{tr("coWin2")}</p></div>
              <div data-reveal><b>{tr("coWin3t")}</b><p>{tr("coWin3")}</p></div>
            </div>
          </div>
        </section>

        {/* FALLING TAILS (o jogo; id #meumundo fica por causa dos links) */}
        <section className="game" id="meumundo">
          <div className="wrap">
            <div className="game-head">
              <div>
                <p className="eyebrow">{tr("gEyebrow")}</p>
                <span className="g-status">{tr("gStatus")}</span>
                <h2 className="h2">{tr("gTitle")}</h2>
              </div>
              <p className="lead">{tr("gLead")}</p>
            </div>
            <figure className="game-hero" data-reveal><div className="gh-img" data-speed="0.18" style={bg("familia-jogando")} /><div className="gh-logo"><FallingTailsLogo size={76} vw={8.5} align="left" /></div></figure>
            <div className="game-pts">
              <div data-reveal><b>{tr("g1t")}</b><p>{tr("g1")}</p></div>
              <div data-reveal><b>{tr("g2t")}</b><p>{tr("g2")}</p></div>
              <div data-reveal><b>{tr("g3t")}</b><p>{tr("g3")}</p></div>
              <div data-reveal><b>{tr("g4t")}</b><p>{tr("g4")}</p></div>
            </div>
            <div className="mj">
              {([["mj-paint", "mjPaint"], ["mj-gincana", "mjHunt"], ["mj-jetpack", "mjJetpack"], ["mj-noturno", "mjNight"]] as [string, Key][]).map(([img, k]) => (
                <figure data-reveal key={img}><div className="mj-img" role="img" aria-label={tr(k)} style={bg(img)} /><figcaption>{tr(k)}</figcaption></figure>
              ))}
            </div>
            <p className="eyebrow g-deep-eb">{tr("gDeepEyebrow")}</p>
            <div className="g-deep">
              {([["gD1t", "gD1"], ["gD2t", "gD2"], ["gD3t", "gD3"], ["gD4t", "gD4"]] as Key[][]).map(([h, p], i) => (
                <div data-reveal key={h}><span>{String(i + 1).padStart(2, "0")}</span><b>{tr(h)}</b><p>{tr(p)}</p></div>
              ))}
            </div>
          </div>
        </section>

        {/* INOVAÇÕES */}
        <section className="inov" id="inovacoes">
          <div className="wrap">
            <p className="eyebrow">{tr("inEyebrow")}</p>
            <h2 className="h2">{tr("inTitle")}</h2>
            <div className="inov-grid">
              {([["in1t", "in1"], ["in2t", "in2"], ["in3t", "in3"], ["in4t", "in4"], ["in5t", "in5"], ["in6t", "in6"], ["in7t", "in7"], ["in8t", "in8"]] as Key[][]).map(([h, p], i) => (
                <div className="inov-c" data-reveal key={h}><span className="inov-n">{String(i + 1).padStart(2, "0")}</span><b>{tr(h)}</b><p>{tr(p)}</p></div>
              ))}
            </div>
          </div>
        </section>

        {/* GANHAR */}
        <section className="sell" id="ganhar">
          <div className="wrap">
            <p className="eyebrow">{tr("eaEyebrow")}</p>
            <h2 className="h2">{tr("eaTitle")}</h2>
            <div className="sell-grid">
              <div className="ads-box" data-reveal>
                <h4>{tr("adsTitle")}</h4>
                <p>{tr("adsP")}</p>
                <div className="cpm">
                  <div><span>{tr("ringCity")}</span><b>R$ 6</b></div>
                  <div><span>{tr("ringRegion")}</span><b>R$ 9</b></div>
                  <div><span>{tr("ringState")}</span><b>R$ 14</b></div>
                  <div><span>{tr("ringBrazil")}</span><b>R$ 22</b></div>
                </div>
                <small>{tr("adsUnit")}</small>
              </div>
              <ol className="sell-list">
                {([["ea1t", "ea1"], ["ea2t", "ea2"], ["ea3t", "ea3"], ["ea4t", "ea4"], ["ea5t", "ea5"], ["ea6t", "ea6"]] as Key[][]).map(([h, p]) => (
                  <li data-reveal key={h}><b>{tr(h)}</b><span>{tr(p)}</span></li>
                ))}
              </ol>
            </div>
            <div className="cupom" data-reveal>
              <div className="cupom-code"><span>{tr("cupLabel")}</span><b>CARLA10</b></div>
              <p>{tr("cupText")}</p>
            </div>
          </div>
        </section>

        {/* VISÃO */}
        <section className="super" id="visao">
          <div className="wrap">
            <p className="eyebrow">{tr("viEyebrow")}</p>
            <h2 className="h2">{tr("viTitle")}</h2>
            <div className="super-grid">
              <div data-reveal><b>WeChat</b><span>{tr("viChina")}</span><p>{tr("viChinaP")}</p></div>
              <div data-reveal><b>Grab · Gojek</b><span>{tr("viSea")}</span><p>{tr("viSeaP")}</p></div>
              <div data-reveal><b>Paytm</b><span>{tr("viIndia")}</span><p>{tr("viIndiaP")}</p></div>
              <div data-reveal><b>Kakao · LINE</b><span>{tr("viKj")}</span><p>{tr("viKjP")}</p></div>
              <div className="br" data-reveal><b>Freelandoo</b><span>{tr("viBrazil")}</span><p>{tr("viBrazilP")}</p></div>
            </div>
          </div>
        </section>

        {/* FECHAMENTO */}
        <section className="close" id="fim">
          <div className="wrap">
            <h2 className="close-t">{tr("endA")} <em>{tr("endB")}</em></h2>
            <p className="lead">{tr("endLead")}</p>
            <div className="hero-ctas center">
              <Link className="btn" href={isIn ? "/feed" : "/cadastro"}>{isIn ? tr("heroCtaIn") : tr("heroCta")} <span>→</span></Link>
              {!isIn && <Link className="btn ghost" href="/login">{tr("login")}</Link>}
            </div>
          </div>
        </section>
      </main>
    </div>
  )
}
