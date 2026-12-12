"use client";
// Painel lateral do setor (B4, ref. 02): foto do prédio, nível, barra de
// desenvolvimento, 4 indicadores, problema prioritário e as duas ações
// (INVESTIR → cards; GERAR PROPOSTA → folha da B5). O hospital é o molde:
// todo setor com `GET /me/sector/:s` usa o mesmo painel. Lê o `summary`/`cards`
// da A3 quando vierem; antes disso, resume os campos que a API já dá.
import { useEffect, useMemo, useState } from "react";
import {
  getSector,
  postProposal,
  type ApiError,
  type FixtureKey,
} from "../api";
import type { CityHandle } from "../scene/city";
import type {
  BuildingId,
  CityBuilding,
  InvestCard,
  Proposal,
  SectorIndicator,
  SectorView,
} from "../types";
import { SECTOR_OF, SECTOR_PT } from "../ui/BuildingPanel";
import {
  AnimatedResourceCounter,
  GameButton,
  LevelEmblem,
  XPBar,
} from "./controls";
import { GameDrawer, GameModal, GoldenFrame, OrnateRule } from "./frame";
import { GameIcon, type IconName } from "./GameIcon";
import { brlShort } from "./hud";
import { feedback } from "./feedback";
import { RPG } from "./tokens";
import s from "./rpg.module.css";

type Tr = (key: string, fallback: string) => string;

const ACTION_ICON: Record<string, IconName> = {
  contratar_medicos: "medico",
  abastecimento: "hospital",
  gestao_leitos: "pessoas",
  manutencao: "engrenagem",
  ampliar_leitos: "residencial",
};

const SECTOR_ICON: Record<string, IconName> = {
  saude: "coracao",
  educacao: "capelo",
  seguranca: "seguranca",
  saneamento: "saneamento",
  transporte: "transporte",
};

/** Resumo do setor: o da A3, ou montado com o que a API já manda. */
export function summarize(
  view: SectorView,
  tr: Tr,
): {
  indicators: (SectorIndicator & {
    icon: IconName;
    text: string;
    tone?: string;
  })[];
  priority: string | null;
  trend: SectorIndicator["trend"];
} {
  const fmt = (i: SectorIndicator) =>
    i.value == null
      ? "—"
      : i.unit === "cents"
        ? brlShort(i.value)
        : i.unit === "pct"
          ? `${Math.round(i.value)}%`
          : i.unit === "texto"
            ? String(i.value)
            : i.max
              ? `${Math.round(i.value)}/${i.max}`
              : String(Math.round(i.value));
  const trendTxt = (t: SectorIndicator["trend"]) =>
    t === "melhorando"
      ? tr("sim3dRpgTrendUp", "Melhorando")
      : t === "piorando"
        ? tr("sim3dRpgTrendDown", "Piorando")
        : t === "estavel"
          ? tr("sim3dRpgTrendFlat", "Estável")
          : "—";
  const sm = view.summary;
  const icons: IconName[] = [
    SECTOR_ICON[view.sector] ?? "estrela",
    "moedas",
    "investir",
    "tendencia",
  ];
  if (sm?.indicators?.length) {
    return {
      indicators: sm.indicators
        .slice(0, 4)
        .map((i, n) => ({
          ...i,
          icon: icons[n],
          text: fmt(i),
          tone:
            i.trend === "melhorando"
              ? RPG.green
              : i.trend === "piorando"
                ? RPG.red
                : undefined,
        })),
      priority: sm.priority
        ? tr(sm.priority.text_key, sm.priority.text_fallback)
        : null,
      trend: sm.trend,
    };
  }
  // tendência: indicadores que melhoraram × pioraram desde o começo do mandato
  let up = 0,
    down = 0;
  for (const m of view.metrics) {
    if (
      m.value == null ||
      m.start == null ||
      !m.direction ||
      m.value === m.start
    )
      continue;
    const better =
      m.direction === "higher" ? m.value > m.start : m.value < m.start;
    if (better) up++;
    else down++;
  }
  const trend: SectorIndicator["trend"] =
    up > down ? "melhorando" : down > up ? "piorando" : "estavel";
  const invested = view.actions
    .filter((a) => a.active)
    .reduce(
      (n, a) => n + a.cost_initial_cents + a.cost_recurring_cents * 12,
      0,
    );
  const name = tr(
    `sim3dSector_${view.sector}`,
    SECTOR_PT[view.sector] ?? view.sector,
  );
  const list: SectorIndicator[] = [
    {
      key: "qualidade",
      label_key: "",
      label: name,
      value: view.quality != null ? view.quality * 100 : null,
      max: 100,
      unit: "pontos",
      trend: null,
    },
    {
      key: "orcamento",
      label_key: "sim3dRpgBudget",
      label: tr("sim3dRpgBudget", "Orçamento"),
      value: view.budget.monthly_cents * 12,
      max: null,
      unit: "cents",
      trend: null,
    },
    {
      key: "investido",
      label_key: "sim3dRpgInvested",
      label: tr("sim3dRpgInvested", "Investido"),
      value: invested,
      max: null,
      unit: "cents",
      trend: null,
    },
    {
      key: "tendencia",
      label_key: "sim3dRpgTrend",
      label: tr("sim3dRpgTrend", "Tendência"),
      value: null,
      max: null,
      unit: "texto",
      trend,
    },
  ];
  return {
    indicators: list.map((i, n) => ({
      ...i,
      icon: icons[n],
      text: i.key === "tendencia" ? trendTxt(trend) : fmt(i),
      tone:
        i.key === "tendencia"
          ? trend === "melhorando"
            ? RPG.green
            : trend === "piorando"
              ? RPG.red
              : undefined
          : undefined,
    })),
    priority: view.alerts[0]?.title ?? null,
    trend,
  };
}

/** Cards de investimento: os da A3, ou montados das ações do setor. */
export function cardsOf(view: SectorView): InvestCard[] {
  if (view.cards?.length) return view.cards;
  const labelOf = new Map(view.metrics.map((m) => [m.key, m.label]));
  return view.actions.map((a) => ({
    key: a.key,
    label: a.label,
    illustration_key: a.key,
    cost_initial_cents: a.cost_initial_cents,
    cost_recurring_cents: a.cost_recurring_cents,
    impact: a.effects.map((e) => ({
      metric: e.metric,
      label: labelOf.get(e.metric) ?? e.metric,
      delta: e.points ?? e.pct ?? e.bands ?? e.pct_per_month ?? 0,
      projecao: true as const,
    })),
    months_to_effect: a.setup_months + a.lag_months,
    locked: a.competence?.allowed === false,
    locked_reason: a.competence?.reason ?? null,
    free_budget_cents: null,
    competence: a.competence,
    requires_law: a.requires_law,
    active: a.active,
  }));
}

export function SectorStatCard({
  icon,
  label,
  value,
  tone,
}: {
  icon: IconName;
  label: string;
  value: string;
  tone?: string;
}) {
  return (
    <GoldenFrame
      tone="plain"
      className="flex min-w-0 items-center gap-3 px-3 py-3"
      data-rpg-stat={label}
    >
      <GameIcon name={icon} size={40} />
      <div className="min-w-0">
        <div className="truncate text-[16px] text-[#E9E1CC]">{label}</div>
        <div
          className="truncate text-[26px] font-bold leading-tight"
          style={{ color: tone ?? "#fff" }}
        >
          {value}
        </div>
      </div>
    </GoldenFrame>
  );
}

export function SectorDrawer({
  id,
  name,
  building,
  fixture,
  city,
  onClose,
  onFull,
  onDraft,
  tr,
}: {
  id: BuildingId;
  name: string;
  building: CityBuilding | undefined;
  fixture: FixtureKey | null;
  city: CityHandle | null;
  onClose: () => void;
  /** abre o painel completo (todas as tabelas e o editor antigo) */
  onFull: () => void;
  onDraft: (p: Proposal) => void;
  tr: Tr;
}) {
  const sector = building?.status === "em_breve" ? undefined : SECTOR_OF[id];
  const [view, setView] = useState<SectorView | null>(null);
  const [err, setErr] = useState<ApiError | null>(null);
  const [shot, setShot] = useState<string | null>(null);
  const [invest, setInvest] = useState(false);

  useEffect(() => {
    if (!sector) return;
    let cancelled = false;
    getSector(sector, fixture)
      .then((v) => !cancelled && setView(v))
      .catch((e: ApiError) => !cancelled && setErr(e));
    return () => {
      cancelled = true;
    };
  }, [sector, fixture]);

  // câmera: o prédio fica no centro do que sobra à esquerda; foto do prédio depois do voo
  useEffect(() => {
    if (!city) return;
    const w = Math.max(340, Math.min(window.innerWidth * 0.3, 520));
    if (window.innerWidth >= 768) city.setViewInset(w + 12);
    let alive = true;
    const t = window.setTimeout(async () => {
      const img = await city.snapshot(720, 300);
      if (alive) setShot(img);
    }, 1300);
    return () => {
      alive = false;
      window.clearTimeout(t);
      city.setViewInset(0);
    };
  }, [city, id]);

  const sum = useMemo(() => (view ? summarize(view, tr) : null), [view, tr]);
  const level = view?.level ?? building?.level ?? null;
  const dev = view?.summary?.development ?? null;

  return (
    <>
      <GameDrawer onClose={onClose} label={name}>
        <div data-rpg-sector={id}>
          {/* foto do prédio */}
          <div
            className="relative h-[150px] overflow-hidden"
            style={{
              background:
                "linear-gradient(180deg,#5D7FA5 0%,#C9A877 70%,#3B4A35 100%)",
            }}
          >
            {shot ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={shot}
                alt=""
                className="h-full w-full object-cover"
                data-rpg-shot
              />
            ) : (
              <div className="grid h-full place-items-center opacity-80">
                <GameIcon name={id as IconName} size={72} />
              </div>
            )}
            <div
              className="absolute inset-x-0 bottom-0 h-16"
              style={{
                background: "linear-gradient(180deg,transparent,#0D1E30)",
              }}
            />
          </div>

          <div className="px-5 pb-5">
            <div className="-mt-6 flex items-center gap-3">
              <span
                className="relative grid h-[58px] w-[58px] shrink-0 place-items-center rounded-[10px]"
                style={{
                  border: "2px solid transparent",
                  background:
                    "linear-gradient(180deg,#13263b,#08131f) padding-box, linear-gradient(135deg,#7a5518,#ffe39a,#b07c25) border-box",
                }}
              >
                <GameIcon name={id as IconName} size={36} />
              </span>
              <h2
                className={`${s.serif} min-w-0 pt-5 text-[32px] font-bold leading-[1.05] text-white [text-shadow:0_2px_6px_rgba(0,0,0,.7)] xl:text-[38px]`}
              >
                {name}
              </h2>
            </div>

            {level != null && (
              <div className="mt-3 flex justify-center">
                <LevelEmblem
                  level={level}
                  label={tr("sim3dRpgLevel", "Nível")}
                />
              </div>
            )}
            {level != null && (
              <div className="mt-3" data-rpg-dev>
                {dev ? (
                  <XPBar
                    value={dev.points - dev.level_start}
                    max={
                      dev.next_level != null
                        ? dev.next_level - dev.level_start
                        : 1
                    }
                    height={24}
                    text={
                      dev.next_level != null
                        ? `${dev.points.toLocaleString("pt-BR")} / ${dev.next_level.toLocaleString("pt-BR")} XP`
                        : dev.label
                    }
                  />
                ) : (
                  <XPBar
                    value={level}
                    max={5}
                    height={24}
                    text={`${tr("sim3dRpgLevel", "Nível")} ${level} ${tr("sim3dRpgOf", "de")} 5`}
                  />
                )}
              </div>
            )}

            {!sector && (
              <p className="mt-6 text-[16px] text-[#E9E1CC]">
                {tr(
                  "sim3dSoonAny",
                  "Este prédio abre numa próxima fase do simulador.",
                )}
              </p>
            )}
            {sector && !view && !err && (
              <p className="mt-6 flex items-center gap-2 text-[16px] text-[#E9E1CC]">
                <span className={s.spin} aria-hidden />{" "}
                {tr("sim3dLoadingAny", "Lendo o prédio…")}
              </p>
            )}
            {err && (
              <p className="mt-6 text-[16px] text-[#E9E1CC]">
                {err.code === "setor_em_breve"
                  ? tr(
                      "sim3dSoonAny",
                      "Este prédio abre numa próxima fase do simulador.",
                    )
                  : err.status === 401 || err.status === 404
                    ? tr(
                        "sim3dNoSessionAny",
                        "Entre na temporada pelo modo lista para ver este prédio na sua cidade.",
                      )
                    : tr(
                        "sim3dSectorErrorAny",
                        "Não deu para ler este prédio agora. Tente de novo em instantes.",
                      )}
              </p>
            )}

            {sum && (
              <>
                <div className="mt-5 grid grid-cols-2 gap-3">
                  {sum.indicators.map((i) => (
                    <SectorStatCard
                      key={i.key}
                      icon={i.icon}
                      label={i.label ?? tr(i.label_key, i.key)}
                      value={i.text}
                      tone={i.tone}
                    />
                  ))}
                </div>
                {sum.priority && (
                  <div
                    className="mt-5 flex items-center gap-4 rounded-[12px] px-5 py-4"
                    style={{
                      background: "linear-gradient(180deg,#7E2620,#4E1411)",
                      boxShadow:
                        "0 0 0 2px #E7705F, 0 0 18px rgba(231,92,76,.4)",
                    }}
                    data-rpg-priority
                  >
                    <span className="shrink-0 text-[#FFB4A8]">
                      <GameIcon name="pessoas" size={34} tone="current" />
                    </span>
                    <span className="text-[24px] font-semibold leading-tight text-white">
                      {sum.priority}
                    </span>
                  </div>
                )}
                <div className="mt-5 grid grid-cols-2 gap-3">
                  <GameButton
                    size="lg"
                    icon="investir"
                    onClick={() => setInvest(true)}
                    disabled={!view?.actions_available && !view?.cards?.length}
                    data-sim3d="rpg-invest"
                  >
                    {tr("sim3dRpgInvest", "Investir")}
                  </GameButton>
                  <GameButton
                    size="lg"
                    variant="secondary"
                    icon="documento"
                    onClick={() => setInvest(true)}
                    disabled={!view?.actions_available && !view?.cards?.length}
                    data-sim3d="rpg-propose"
                  >
                    {tr("sim3dRpgPropose", "Gerar proposta")}
                  </GameButton>
                </div>
                <OrnateRule className="mt-5" />
                <div className="mt-2 flex justify-center">
                  <GameButton
                    size="sm"
                    variant="ghost"
                    onClick={onFull}
                    sound="select"
                    data-sim3d="rpg-full"
                  >
                    {tr("sim3dRpgFullPanel", "Ver painel completo")}
                  </GameButton>
                </div>
              </>
            )}
          </div>
        </div>
      </GameDrawer>
      {/* fora do painel: o painel tem transform (animação) e prenderia o modal fixo dentro dele */}
      {invest && view && (
        <InvestmentModal
          view={view}
          name={name}
          fixture={fixture}
          onClose={() => setInvest(false)}
          onDraft={onDraft}
          tr={tr}
        />
      )}
    </>
  );
}

// ── modal de investimentos ───────────────────────────────────────────────────

export function InvestmentCard({
  card,
  on,
  onToggle,
  tr,
}: {
  card: InvestCard;
  on: boolean;
  onToggle: () => void;
  tr: Tr;
}) {
  const locked = card.locked || card.competence?.allowed === false;
  return (
    <button
      type="button"
      onClick={() => {
        if (locked) return feedback("error");
        onToggle();
      }}
      aria-pressed={on}
      aria-disabled={locked}
      data-rpg-card={card.key}
      className="group relative flex flex-col overflow-hidden rounded-[12px] text-left transition-transform hover:-translate-y-0.5 disabled:opacity-60"
      style={{
        border: "2px solid transparent",
        background: `linear-gradient(180deg,${on ? "#1C3A5A" : "#13263B"},#0A1626) padding-box, ${on ? "linear-gradient(135deg,#FFE39A,#D9AA48,#FFE39A)" : "linear-gradient(135deg,#7a5518,#c8963a,#6e4a12)"} border-box`,
        boxShadow: on
          ? "0 0 18px rgba(255,215,122,.35)"
          : "0 8px 18px -8px rgba(0,0,0,.7)",
        filter: locked ? "grayscale(.7) brightness(.7)" : undefined,
      }}
    >
      <div
        className="grid h-[92px] place-items-center"
        style={{
          background:
            "radial-gradient(circle at 50% 60%,rgba(255,215,122,.18),transparent 65%)",
        }}
      >
        <GameIcon
          name={ACTION_ICON[card.illustration_key ?? card.key] ?? "investir"}
          size={56}
        />
      </div>
      <div className="flex flex-1 flex-col gap-1.5 px-3.5 pb-3.5">
        <div
          className={`${s.serif} text-[19px] font-bold leading-tight text-white`}
        >
          {card.label}
        </div>
        <div className="text-[14px] text-[#E9E1CC]">
          {tr("sim3dRpgCostInitial", "Entrada")}:{" "}
          <b className="text-white">{brlShort(card.cost_initial_cents)}</b> ·{" "}
          {tr("sim3dRpgCostMonthly", "por mês")}:{" "}
          <b className="text-white">{brlShort(card.cost_recurring_cents)}</b>
        </div>
        {card.impact.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {card.impact.slice(0, 3).map((i) => (
              <span
                key={i.metric}
                className="rounded-full px-2 py-0.5 text-[12px] font-semibold"
                style={{
                  background: "rgba(112,217,75,.14)",
                  color: "#A8F08A",
                  boxShadow: "inset 0 0 0 1px rgba(112,217,75,.4)",
                }}
              >
                {i.label ?? i.metric}
              </span>
            ))}
          </div>
        )}
        <div className="mt-auto flex items-center justify-between pt-1 text-[13px] text-[#C9BFA6]">
          <span>
            {card.months_to_effect != null
              ? `${tr("sim3dRpgEffectIn", "Efeito em")} ${card.months_to_effect} ${tr("sim3dRpgMonths", "meses")}`
              : ""}
            {card.requires_law
              ? ` · ${tr("sim3dRpgNeedsLaw", "precisa de lei")}`
              : ""}
          </span>
          <span className="text-[11px] italic opacity-80">
            {tr("sim3dRpgProjection", "projeção")}
          </span>
        </div>
      </div>
      {on && (
        <span
          className={`${s.pop} absolute right-2 top-2 grid h-7 w-7 place-items-center rounded-full`}
          style={{
            background: "linear-gradient(180deg,#FFE7A0,#C48D30)",
            color: "#1d1406",
          }}
        >
          <GameIcon name="check" size={16} tone="current" />
        </span>
      )}
      {locked && (
        <span
          className="absolute inset-0 grid place-items-center bg-black/40"
          title={card.locked_reason ?? undefined}
        >
          <span className="flex flex-col items-center gap-1 px-3 text-center text-[13px] font-semibold text-white">
            <GameIcon name="cadeado" size={34} />
            {card.locked_reason ?? tr("sim3dRpgLocked", "Verba obrigatória")}
          </span>
        </span>
      )}
    </button>
  );
}

function InvestmentModal({
  view,
  name,
  fixture,
  onClose,
  onDraft,
  tr,
}: {
  view: SectorView;
  name: string;
  fixture: FixtureKey | null;
  onClose: () => void;
  onDraft: (p: Proposal) => void;
  tr: Tr;
}) {
  const cards = useMemo(() => cardsOf(view), [view]);
  const initial = useMemo(
    () => cards.filter((c) => c.active).map((c) => c.key),
    [cards],
  );
  const [picked, setPicked] = useState<string[]>(initial);
  const [state, setState] = useState<"idle" | "loading" | "success">("idle");
  const [msg, setMsg] = useState<string | null>(null);
  const on = picked.filter((k) => !initial.includes(k));
  const off = initial.filter((k) => !picked.includes(k));
  const changed = on.length + off.length > 0;
  const sel = cards.filter((c) => on.includes(c.key));
  const ci = sel.reduce((n, c) => n + c.cost_initial_cents, 0);
  const cm = sel.reduce((n, c) => n + c.cost_recurring_cents, 0);
  const needsLaw = [...on, ...off].some(
    (k) => cards.find((c) => c.key === k)?.requires_law,
  );
  const free =
    cards.find((c) => c.free_budget_cents != null)?.free_budget_cents ?? null;
  const draft = async () => {
    setState("loading");
    setMsg(null);
    try {
      const p = await postProposal(
        {
          kind: needsLaw ? "pl" : "ato",
          sector: view.sector,
          changes: {
            ...(on.length ? { actions: on } : {}),
            ...(off.length ? { actions_off: off } : {}),
          },
          client_key: `${view.sector}:${view.month}:${[...on].sort().join(",")}|${[...off].sort().join(",")}`,
        },
        fixture,
      );
      setState("success");
      feedback("success");
      window.setTimeout(() => {
        onClose();
        onDraft(p);
      }, 450);
    } catch (e) {
      const ae = e as ApiError;
      setState("idle");
      feedback("error");
      setMsg(
        ae.code === "legislativo_indisponivel_no_modelo"
          ? tr(
              "sim3dLegSoon",
              "A Câmara começa a votar na temporada de janeiro. Nesta temporada, as decisões são tomadas direto no modo lista.",
            )
          : ae.code === "fora_da_competencia"
            ? tr(
                "sim3dOutOfScopeErr",
                "Uma das ações marcadas não é da competência do seu cargo. Desmarque as travadas e tente de novo.",
              )
            : ae.message ||
              tr("sim3dErrAction", "Não deu certo agora. Tente de novo."),
      );
    }
  };
  return (
    <GameModal
      onClose={onClose}
      title={`${tr("sim3dRpgInvestTitle", "Investimentos")} · ${name}`}
      crest={<GameIcon name="investir" size={24} />}
      width={1040}
    >
      <div className="px-6 pb-6 pt-4" data-rpg-invest>
        <p className="mb-4 text-center text-[15px] text-[#E9E1CC]">
          {tr(
            "sim3dRpgInvestHint",
            "Escolha as ações. Os efeitos são projeções; valem a partir do próximo mês e dependem da Câmara quando precisam de lei.",
          )}
          {free != null && (
            <>
              {" "}
              {tr("sim3dRpgFreeBudget", "Verba livre")}:{" "}
              <b className="text-white">{brlShort(free)}</b>
            </>
          )}
        </p>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {cards.map((c) => (
            <InvestmentCard
              key={c.key}
              card={c}
              on={picked.includes(c.key)}
              onToggle={() =>
                setPicked((p) =>
                  p.includes(c.key)
                    ? p.filter((x) => x !== c.key)
                    : [...p, c.key],
                )
              }
              tr={tr}
            />
          ))}
        </div>
        <OrnateRule className="my-5" />
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="text-[17px] text-[#E9E1CC]">
            {tr("sim3dRpgTotal", "Novo custo")}:{" "}
            <b className="text-white">
              <AnimatedResourceCounter value={ci} format={(n) => brlShort(n)} />
            </b>{" "}
            {tr("sim3dRpgCostInitial", "Entrada").toLowerCase()} ·{" "}
            <b className="text-white">
              <AnimatedResourceCounter value={cm} format={(n) => brlShort(n)} />
            </b>{" "}
            {tr("sim3dRpgCostMonthly", "por mês")}
            {off.length > 0 && (
              <span className="ml-2 text-[#FFC867]">
                · {off.length} {tr("sim3dRpgTurnOff", "a encerrar")}
              </span>
            )}
          </div>
          <GameButton
            size="lg"
            icon="documento"
            state={!changed ? "disabled" : state}
            onClick={draft}
            data-sim3d="rpg-draft"
          >
            {tr("sim3dRpgPropose", "Gerar proposta")}
          </GameButton>
        </div>
        {msg && (
          <p className="mt-3 text-right text-[15px] text-[#FF9C8F]">{msg}</p>
        )}
      </div>
    </GameModal>
  );
}
