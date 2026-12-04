"use client";

import { type ReactNode, useEffect, useRef } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { CompteurDefilement } from "@/components/motion/CompteurDefilement";
import { parseCounterValue } from "@/components/motion/animated-counter";
import { Highlighted } from "@/components/ui";
import type { Stat, StatsSection } from "@/lib/content/types";

/**
 * LES TROIS CHIFFRES DE « VOTRE PROJET N'ATTEND PERSONNE », EN FICHES DE
 * SCHÉMA (accueil, 2026-12-04).
 *
 * Une grille de trois cases à filets, façon cartouche de plan (le motif
 * « bento » des bibliothèques de composants, sans carte ni ombre). Chaque
 * chiffre a son petit dessin, qui se joue au rythme du défilement (GSAP
 * ScrollTrigger, `scrub`) :
 *   1. un seul créneau occupé sur la file, qui se remplit ;
 *   2. une règle graduée de 0 à 24 h, que le délai parcourt ;
 *   3. deux barres, avant et après, la seconde qui fond jusqu'à 8 %.
 * Mouvement réduit : les dessins sont posés dans leur état final.
 */

gsap.registerPlugin(ScrollTrigger);

const ENCRE = "text-accent-ink";

function Chiffre({ stat }: { stat: Stat }) {
  const { end, precision, suffix } = parseCounterValue(stat.value, stat.suffix);
  return (
    <p className={`m-0 flex items-baseline text-[48px] font-semibold uppercase leading-[0.9] tracking-[-0.07em] tablet:text-[60px] desktop:text-[72px] ${ENCRE}`}>
      {stat.prefix ? <span>{stat.prefix}</span> : null}
      <span data-counter-value={stat.value}>
        <CompteurDefilement cible={end} decimales={precision} libelle={stat.value} />
        {suffix ? <span aria-hidden>{suffix}</span> : null}
      </span>
    </p>
  );
}

function DessinFile() {
  return (
    <div aria-hidden className="flex w-full items-center gap-[6px]">
      <span className="relative h-[28px] flex-[3] overflow-hidden rounded-[6px] border border-accent-ink/40">
        <span data-remplit className="absolute inset-y-0 left-0 w-full origin-left bg-accent-ink" />
      </span>
      {Array.from({ length: 4 }, (_, i) => (
        <span key={i} className="h-[28px] flex-1 rounded-[6px] border border-dashed border-accent-ink/30" />
      ))}
    </div>
  );
}

function DessinRegle({ unite }: { unite: string }) {
  const graduations = Array.from({ length: 25 }, (_, h) => h);
  return (
    <div aria-hidden className="flex w-full flex-col gap-[6px]">
      <div className="relative h-[28px] w-full">
        <span className="absolute inset-x-0 bottom-0 h-px bg-accent-ink/40" />
        {graduations.map((h) => (
          <span
            key={h}
            className={`absolute bottom-0 w-px bg-accent-ink/50 ${h % 6 === 0 ? "h-[14px]" : "h-[6px]"}`}
            style={{ left: `${(h / 24) * 100}%` }}
          />
        ))}
        <span data-curseur className="absolute bottom-0 left-0 h-[6px] w-full origin-left rounded-[2px] bg-accent-ink" />
      </div>
      <div className="flex justify-between [font-family:var(--font-mono)] text-[11px] font-medium text-accent-ink/70">
        {[0, 6, 12, 18, 24].map((h) => (
          <span key={h}>
            {h}
            {unite}
          </span>
        ))}
      </div>
    </div>
  );
}

function DessinBarres({ avant, apres }: { avant: string; apres: string }) {
  const ligne = "grid grid-cols-[48px_1fr] items-center gap-[10px] [font-family:var(--font-mono)] text-[11px] font-medium uppercase tracking-[0.04em] text-accent-ink/70";
  return (
    <div aria-hidden className="flex w-full flex-col gap-[8px]">
      <div className={ligne}>
        <span>{avant}</span>
        <span className="h-[10px] w-full rounded-[3px] bg-accent-ink/30" />
      </div>
      <div className={ligne}>
        <span>{apres}</span>
        <span className="h-[10px] w-full">
          <span data-fond className="block h-full w-full origin-left rounded-[3px] bg-accent-ink" />
        </span>
      </div>
    </div>
  );
}

export function ChiffresSchema({
  stats,
  reperes,
  intro,
}: {
  stats: Stat[];
  reperes: NonNullable<StatsSection["reperes"]>;
  /** Phrase d'appui : première case sur ordinateur, rangée entière avant. */
  intro?: ReactNode;
}) {
  const ref = useRef<HTMLOListElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const mm = gsap.matchMedia();
    mm.add("(prefers-reduced-motion: no-preference)", () => {
      const declencheur = { trigger: el, start: "top 85%", end: "top 35%", scrub: 0.5 };
      gsap.fromTo(el.querySelector("[data-remplit]"), { scaleX: 0 }, { scaleX: 1, ease: "none", scrollTrigger: declencheur });
      gsap.fromTo(el.querySelector("[data-curseur]"), { scaleX: 0 }, { scaleX: 1, ease: "none", scrollTrigger: declencheur });
      gsap.fromTo(el.querySelector("[data-fond]"), { scaleX: 1 }, { scaleX: 0.08, ease: "none", scrollTrigger: declencheur });
    });
    mm.add("(prefers-reduced-motion: reduce)", () => {
      gsap.set(el.querySelector("[data-fond]"), { scaleX: 0.08 });
    });
    return () => mm.revert();
  }, []);

  const dessins = [
    <DessinFile key="file" />,
    <DessinRegle key="regle" unite={reperes.heures} />,
    <DessinBarres key="barres" avant={reperes.avant} apres={reperes.apres} />,
  ];

  return (
    <div className="grid grid-cols-1 gap-[24px] desktop:grid-cols-4 desktop:gap-0">
      {intro ? <div className="desktop:border-y desktop:border-accent-ink/25 desktop:py-[28px] desktop:pr-[32px]">{intro}</div> : null}
    <ol ref={ref} className="m-0 grid list-none grid-cols-1 border-y border-accent-ink/25 p-0 tablet:grid-cols-3 desktop:col-span-3">
      {stats.slice(0, 3).map((stat, i) => (
        <li
          key={stat.label}
          className="flex flex-col gap-[14px] border-accent-ink/25 py-[20px] [&:not(:first-child)]:border-t tablet:gap-[20px] tablet:px-[24px] tablet:py-[28px] tablet:first:pl-0 tablet:last:pr-0 tablet:[&:not(:first-child)]:border-l tablet:[&:not(:first-child)]:border-t-0 desktop:px-[32px] desktop:first:pl-[32px] desktop:first:border-l"
        >
          <span className="hidden [font-family:var(--font-mono)] text-[11px] font-medium uppercase tracking-[0.04em] text-accent-ink/60 tablet:block">
            {String(i + 1).padStart(2, "0")}
          </span>
          <div className="grid grid-cols-2 items-end gap-[20px] tablet:flex tablet:flex-col tablet:items-stretch">
            <Chiffre stat={stat} />
            {dessins[i]}
          </div>
          <p className="m-0 max-w-[300px] text-[15px] font-medium leading-[1.35] tracking-[-0.01em] text-accent-ink/75 [text-wrap:balance]">
            <Highlighted text={stat.label} highlights={stat.highlights} highlightClassName="text-accent-ink" />
          </p>
        </li>
      ))}
    </ol>
    </div>
  );
}
