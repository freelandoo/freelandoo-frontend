"use client"

// SEM ENERGIA (03/12/2026, regra do Alex): a energia zerou acordado — o servidor (meuMundoLife.js
// SPENT) já não deixa lutar nem entrar em minijogo, anda devagar e tira saúde até ele dormir. Aqui
// só o aviso: um brilho vermelho PARADO na borda da tela (nada animado do tamanho da janela) e o
// card dizendo que ele perde saúde se não dormir. Com o café, mostra as lutas que ainda restam.
import { Moon } from "lucide-react"
import { useTranslations } from "@/components/i18n/I18nProvider"

export function SpentGlow({ grace = 0 }: { grace?: number }) {
  const t = useTranslations("MeuMundo")
  return (
    <>
      <div
        aria-hidden
        className="pointer-events-none fixed inset-0 z-[35]"
        style={{ boxShadow: "inset 0 0 90px 24px rgba(220, 20, 30, 0.55)" }}
      />
      <div role="alert" className="pointer-events-none fixed left-1/2 top-16 z-[36] w-[min(92vw,420px)] -translate-x-1/2">
        <div className="flex items-start gap-3 rounded-lg border border-red-500/70 bg-black/75 px-4 py-3 text-white shadow-[0_0_24px_rgba(220,20,30,0.45)]">
          <Moon className="mt-0.5 h-5 w-5 shrink-0 text-red-400 motion-safe:animate-pulse" />
          <div className="text-[14px] leading-snug">
            <p className="font-semibold text-red-300">{t("spentTitle", "Sem energia")}</p>
            <p>{t("spentLine", "Ele precisa dormir. Acordado, ele pode perder saúde.")}</p>
            <p className="mt-1 text-[12px] text-white/75">
              {grace > 0
                ? t("spentGrace", "O café ainda dá {n} luta(s).").replace("{n}", String(grace))
                : t("spentRule", "Sem luta nem minijogo até dormir. Um café dá mais 3 lutas, uma vez.")}
            </p>
          </div>
        </div>
      </div>
    </>
  )
}
