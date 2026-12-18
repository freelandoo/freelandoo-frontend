"use client";
// Topo comum dos painéis laterais do modo RPG (B4, separado na B9).
import { useEffect, useState } from "react";
import type { CityHandle } from "../scene/city";
import type { BuildingId, SectorView } from "../types";
import { LevelEmblem, XPBar } from "./controls";
import { GameIcon, type IconName } from "./GameIcon";
import s from "./rpg.module.css";

type Tr = (key: string, fallback: string) => string;

/** Topo dos painéis laterais (B4; B9 reaproveita em todos os prédios): foto do
 *  prédio depois do voo da câmera, ícone, nome, nível e barra de desenvolvimento.
 *  Também afasta a câmera para o prédio ficar à esquerda do painel. */
export function SectorHeader({
  id,
  name,
  level,
  dev,
  city,
  tr,
  kicker,
}: {
  id: BuildingId;
  name: string;
  level: number | null;
  dev: NonNullable<SectorView["summary"]>["development"] | null;
  city: CityHandle | null;
  tr: Tr;
  /** linha pequena acima do nome (setor, cargo) */
  kicker?: string;
}) {
  const [shot, setShot] = useState<string | null>(null);
  // câmera: o prédio fica no centro do que sobra à esquerda; foto do prédio depois do voo
  useEffect(() => {
    if (!city) return;
    const w = Math.max(340, Math.min(window.innerWidth * 0.3, 520));
    if (window.innerWidth >= 768) city.setViewInset(w + 12);
    let alive = true;
    const t = window.setTimeout(async () => {
      // câmera própria do prédio (B6): sai de frente mesmo antes do voo terminar
      const img = await city.snapshotOf(id, 720, 300, true);
      if (alive) setShot(img);
    }, 700);
    return () => {
      alive = false;
      window.clearTimeout(t);
      city.setViewInset(0);
    };
  }, [city, id]);
  return (
    <>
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

      <div className="px-5">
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
          <div className="min-w-0 pt-5">
            {kicker && (
              <p
                className="text-[12px] font-semibold uppercase tracking-[0.16em] text-[#E9C46A]"
                data-rpg-kicker
              >
                {kicker}
              </p>
            )}
            <h2
              tabIndex={-1}
              className={`${s.serif} text-[32px] font-bold leading-[1.05] text-white outline-none [text-shadow:0_2px_6px_rgba(0,0,0,.7)] xl:text-[38px]`}
            >
              {name}
            </h2>
          </div>
        </div>

        {level != null && (
          <div className="mt-3 flex justify-center">
            <LevelEmblem level={level} label={tr("sim3dRpgLevel", "Nível")} />
          </div>
        )}
        {level != null && (
          <div className="mt-3" data-rpg-dev>
            {dev ? (
              <XPBar
                value={dev.points - dev.level_start}
                max={
                  dev.next_level != null ? dev.next_level - dev.level_start : 1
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
      </div>
    </>
  );
}
