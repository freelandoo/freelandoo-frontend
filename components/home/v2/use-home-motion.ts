"use client"

import { useEffect, type RefObject } from "react"
import gsap from "gsap"
import { ScrollTrigger } from "gsap/ScrollTrigger"

/**
 * Movimento da home (v2), a mesma lógica da apresentação:
 *  - barra de progresso no topo;
 *  - aparelhos fixos: o passo que cruza a linha da tela escolhe a tela, que
 *    desliza na horizontal (transform só no trilho);
 *  - comunidades: rolagem vertical vira horizontal (pin + scrub), e o rótulo
 *    pega a cor do painel da vez;
 *  - entrada do hero, parallax leve e reveals.
 * Tudo dentro de gsap.context(root): ao desmontar, revert() desfaz tudo.
 */
export function useHomeMotion(root: RefObject<HTMLDivElement | null>, sysUrls: string[]) {
  useEffect(() => {
    const el = root.current
    if (!el) return
    gsap.registerPlugin(ScrollTrigger)
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    const $ = <T extends Element = HTMLElement>(s: string, r: ParentNode = el) => r.querySelector<T & HTMLElement>(s)
    const $$ = (s: string, r: ParentNode = el) => Array.from(r.querySelectorAll<HTMLElement>(s))

    // Progresso
    const prog = $("[data-prog]")
    // Aparelhos fixos
    const flows = $$("[data-flow]").map((f) => ({
      steps: $$(".step", f),
      track: $(".dev-track", f),
      dots: $$(".dev-dots i", f),
      url: $("[data-url]", f),
      cur: -1,
    }))
    const show = (f: (typeof flows)[number], i: number) => {
      if (i === f.cur || !f.track) return
      f.cur = i
      f.track.style.transform = `translateX(${(-i * 100) / f.steps.length}%)`
      if (f.url) f.url.textContent = sysUrls[i] ?? ""
      f.steps.forEach((s, k) => s.classList.toggle("is-on", k === i))
      f.dots.forEach((d, k) => d.classList.toggle("on", k === i))
    }
    let raf = 0
    const onScroll = () => {
      if (raf) return
      raf = requestAnimationFrame(() => {
        raf = 0
        const h = document.documentElement.scrollHeight - innerHeight
        if (prog) prog.style.transform = `scaleX(${h > 0 ? scrollY / h : 0})`
        const line = innerWidth <= 960 ? innerHeight * 0.72 : innerHeight * 0.5
        flows.forEach((f) => {
          let best = 0
          f.steps.forEach((s, k) => { if (s.getBoundingClientRect().top < line) best = k })
          show(f, best)
        })
      })
    }
    window.addEventListener("scroll", onScroll, { passive: true })
    window.addEventListener("resize", onScroll)
    onScroll()

    const ctx = gsap.context(() => {
      // Comunidades
      const track = $(".comm-track")
      const panels = $$(".cpanel")
      const label = $(".comm-label")
      const counter = $("[data-comm-n]")
      const span = () => "+=" + innerWidth * (panels.length - 1) * 0.9
      if (track && panels.length) {
        gsap.to(track, {
          xPercent: (-100 * (panels.length - 1)) / panels.length,
          ease: "none",
          scrollTrigger: {
            trigger: $(".comm-pin"),
            start: "top top",
            end: span,
            pin: true,
            scrub: 0.5,
            invalidateOnRefresh: true,
            anticipatePin: 1,
            onUpdate: (st) => {
              const k = Math.round(st.progress * (panels.length - 1))
              if (counter) counter.textContent = String(k + 1).padStart(2, "0")
              if (label) label.style.color = panels[k]?.dataset.fg ?? ""
            },
          },
        })
      }
      if (reduce) return

      gsap.from($$(".h1 .ln > span"), { yPercent: 110, duration: 1, ease: "power4.out", stagger: 0.1, delay: 0.1 })
      gsap.from($$(".hero .eyebrow, .hero .lead, .hero .btn"), { y: 24, opacity: 0, duration: 0.8, ease: "power3.out", stagger: 0.1, delay: 0.5 })
      gsap.from($$(".phone"), { y: 60, opacity: 0, rotate: 3, duration: 1.1, ease: "power3.out", delay: 0.4 })
      gsap.from($$(".float-chip"), { scale: 0.6, opacity: 0, duration: 0.6, ease: "back.out(2)", stagger: 0.2, delay: 1.1 })

      $$("[data-speed]").forEach((n) => {
        const sp = Number(n.dataset.speed) || 0
        const sec = n.closest("section") || n
        gsap.fromTo(n, { yPercent: -sp * 40 }, { yPercent: sp * 40, ease: "none", scrollTrigger: { trigger: sec, start: "top bottom", end: "bottom top", scrub: true } })
      })
      $$(".h2, .close-t").forEach((n) => {
        gsap.from(n, { y: 40, opacity: 0, duration: 0.9, ease: "power3.out", scrollTrigger: { trigger: n, start: "top 86%" } })
      })
      $$("[data-reveal]").forEach((n, i) => {
        gsap.from(n, { y: 36, opacity: 0, duration: 0.7, ease: "power3.out", delay: (i % 4) * 0.07, scrollTrigger: { trigger: n, start: "top 90%" } })
      })
      panels.forEach((p) => {
        const post = $(".cp-post", p)
        if (!post) return
        gsap.fromTo(post, { rotate: 4, y: 30 }, { rotate: -2, y: -10, ease: "none", scrollTrigger: { trigger: $(".comm-pin"), start: "top top", end: span, scrub: true } })
      })
      gsap.from($$(".ring"), { scale: 0.6, opacity: 0, duration: 1, ease: "power3.out", stagger: 0.12, scrollTrigger: { trigger: $(".rings"), start: "top 80%" } })
      gsap.from($$(".room-msgs .msg"), { x: -30, opacity: 0, duration: 0.6, ease: "power3.out", stagger: 0.25, scrollTrigger: { trigger: $(".room"), start: "top 75%" } })
    }, el)

    const onLoad = () => { ScrollTrigger.refresh(); onScroll() }
    window.addEventListener("load", onLoad)
    const fontsReady = document.fonts?.ready.then(() => ScrollTrigger.refresh())

    return () => {
      window.removeEventListener("scroll", onScroll)
      window.removeEventListener("resize", onScroll)
      window.removeEventListener("load", onLoad)
      if (raf) cancelAnimationFrame(raf)
      void fontsReady
      ctx.revert()
    }
  }, [root, sysUrls])
}
