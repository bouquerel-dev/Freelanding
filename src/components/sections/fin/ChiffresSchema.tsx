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
 * SCHÉMA (accueil, 2026-12-04) : un par offre, site, logiciel, IA.
 *
 * Une grille de trois cases à filets, façon cartouche de plan (le motif
 * « bento » des bibliothèques de composants, sans carte ni ombre). Chaque
 * chiffre a son petit dessin, qui se joue au rythme du défilement (GSAP
 * ScrollTrigger, `scrub`) :
 *   1. deux barres de chargement, 1 s et 5 s : la première est pleine quand
 *      la seconde démarre à peine ;
 *   2. six feuilles éparpillées qui se rangent en un seul tableau ;
 *   3. deux barres, seul et avec l'IA, la seconde qui gagne 34 %.
 * Sans JavaScript comme en mouvement réduit, les dessins sont dans leur état
 * final. La source d'un chiffre public s'affiche en petit sous son libellé.
 */

gsap.registerPlugin(ScrollTrigger);

const ENCRE = "text-accent-ink";
const MONO = "[font-family:var(--font-mono)] text-[11px] font-medium tracking-[0.02em] text-accent-ink/70";

/** Où chaque feuille part avant de se ranger : décalage en px et rotation. */
const EPARPILLEMENT = [
  { x: -14, y: -10, rotate: -9 },
  { x: 10, y: 12, rotate: 7 },
  { x: 22, y: -14, rotate: 12 },
  { x: -20, y: 10, rotate: 6 },
  { x: 6, y: -12, rotate: -11 },
  { x: 18, y: 14, rotate: -6 },
] as const;

/** Largeur de la barre « seul » quand celle « avec l'IA » vaut 100 % : 100 / 134. */
const SANS_IA = 100 / 134;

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

function Barre({ libelle, attribut, largeur = 1 }: { libelle: string; attribut: string; largeur?: number }) {
  return (
    <div className={`grid grid-cols-[60px_1fr] items-center gap-[10px] ${MONO}`}>
      <span>{libelle}</span>
      <span className="relative h-[10px] w-full rounded-[3px] bg-accent-ink/15">
        <span
          {...{ [attribut]: "" }}
          className="absolute inset-y-0 left-0 block origin-left rounded-[3px] bg-accent-ink"
          style={{ width: `${largeur * 100}%` }}
        />
      </span>
    </div>
  );
}

function DessinChargement({ rapide, lent }: { rapide: string; lent: string }) {
  return (
    <div aria-hidden className="flex w-full flex-col gap-[8px]">
      <Barre libelle={rapide} attribut="data-rapide" />
      <Barre libelle={lent} attribut="data-lent" />
    </div>
  );
}

function DessinTableau() {
  return (
    <div aria-hidden className="grid w-full grid-cols-3 gap-[5px]">
      {EPARPILLEMENT.map((_, i) => (
        <span
          key={i}
          data-feuille
          className={`h-[13px] rounded-[3px] ${i === 0 ? "bg-accent-ink" : "border border-accent-ink/45"}`}
        />
      ))}
    </div>
  );
}

function DessinIA({ sans, avec }: { sans: string; avec: string }) {
  return (
    <div aria-hidden className="flex w-full flex-col gap-[8px]">
      <Barre libelle={sans} attribut="data-seul" largeur={SANS_IA} />
      <Barre libelle={avec} attribut="data-avec" />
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
      const tl = gsap.timeline({ scrollTrigger: { trigger: el, start: "top 85%", end: "top 30%", scrub: 0.5 } });
      tl.fromTo(el.querySelector("[data-rapide]"), { scaleX: 0 }, { scaleX: 1, ease: "none", duration: 0.2 }, 0)
        .fromTo(el.querySelector("[data-lent]"), { scaleX: 0 }, { scaleX: 1, ease: "none", duration: 1 }, 0)
        .fromTo(
          el.querySelectorAll("[data-feuille]"),
          {
            x: gsap.utils.wrap(EPARPILLEMENT.map((e) => e.x)),
            y: gsap.utils.wrap(EPARPILLEMENT.map((e) => e.y)),
            rotate: gsap.utils.wrap(EPARPILLEMENT.map((e) => e.rotate)),
          },
          { x: 0, y: 0, rotate: 0, ease: "power2.out", duration: 0.8, stagger: 0.03 },
          0,
        )
        .fromTo(el.querySelector("[data-avec]"), { scaleX: SANS_IA }, { scaleX: 1, ease: "power2.out", duration: 0.8 }, 0.1);
    });
    return () => mm.revert();
  }, []);

  const dessins = [
    <DessinChargement key="chargement" rapide={reperes.rapide} lent={reperes.lent} />,
    <DessinTableau key="tableau" />,
    <DessinIA key="ia" sans={reperes.sans} avec={reperes.avec} />,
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
          {stat.source ? <p className="m-0 [font-family:var(--font-mono)] text-[11px] font-medium tracking-[0.02em] text-accent-ink/55">{stat.source}</p> : null}
        </li>
      ))}
    </ol>
    </div>
  );
}
