"use client";

import { useEffect, useRef } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import type { WhyUsSection } from "@/lib/content/types";

/**
 * « L'IA FAIT LE SALE BOULOT » EN SEMAINE DE BUREAU (accueil, 2026-12-04).
 *
 * Eliott a demandé de ne pas répéter le schéma « De la demande au résultat »
 * du haut de page (entrées, cœur, sorties reliés par des fils). Ici, un
 * planning : cinq jours en barres, où les tâches de recopiage (hachurées)
 * mangent la journée. Au défilement (GSAP ScrollTrigger, `scrub`), chaque bloc
 * de tâche fond jusqu'à un trait blanc, le moment où vous validez, et le volt
 * du temps passé avec les clients reprend la place. L'étiquette d'état passe
 * de « Aujourd'hui » à « Avec le logiciel » au même rythme.
 *
 * Aucune durée n'est affichée : les proportions sont un dessin, pas une mesure.
 * Mouvement réduit : la semaine est posée dans son état final.
 */

gsap.registerPlugin(ScrollTrigger);

type Bloc = { tache?: 0 | 1 | 2; part: number };

/** Le dessin de chaque journée : `tache` = bloc de sale boulot, sinon temps client. */
const JOURNEES: readonly (readonly Bloc[])[] = [
  [{ tache: 2, part: 30 }, { part: 45 }, { tache: 1, part: 25 }],
  [{ part: 35 }, { tache: 0, part: 40 }, { part: 25 }],
  [{ tache: 1, part: 22 }, { part: 28 }, { tache: 2, part: 35 }, { part: 15 }],
  [{ part: 48 }, { tache: 0, part: 32 }, { part: 20 }],
  [{ tache: 2, part: 26 }, { tache: 1, part: 20 }, { part: 54 }],
];

/** Part d'une journée laissée à la validation, par bloc de tâche. */
const PART_VALIDATION = 1.6;

const HACHURES =
  "bg-surface-2 [background-image:repeating-linear-gradient(135deg,rgba(255,255,255,0.13)_0_1.5px,transparent_1.5px_7px)]";

function partApres(journee: readonly Bloc[], bloc: Bloc): number {
  if (bloc.tache !== undefined) return PART_VALIDATION;
  const taches = journee.filter((b) => b.tache !== undefined).length;
  const clients = journee.filter((b) => b.tache === undefined).reduce((t, b) => t + b.part, 0);
  return (bloc.part / clients) * (100 - taches * PART_VALIDATION);
}

export function SemaineLiberee({ semaine }: { semaine: NonNullable<WhyUsSection["semaine"]> }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const blocs = Array.from(el.querySelectorAll<HTMLElement>("[data-bloc]"));
    const final = () => {
      blocs.forEach((b) => gsap.set(b, { flexGrow: Number(b.dataset.apres) }));
      gsap.set(el.querySelectorAll("[data-libelle]"), { opacity: 0 });
      gsap.set(el.querySelectorAll("[data-valide]"), { opacity: 1 });
      gsap.set(el.querySelector('[data-etat="0"]'), { opacity: 0.35 });
      gsap.set(el.querySelector('[data-etat="1"]'), { opacity: 1 });
      gsap.set(el.querySelector("[data-curseur]"), { xPercent: 100 });
    };
    const mm = gsap.matchMedia();
    mm.add("(prefers-reduced-motion: no-preference)", () => {
      const tl = gsap.timeline({
        scrollTrigger: { trigger: el.querySelector("[data-jours]"), start: "top 78%", end: "bottom 40%", scrub: 0.6 },
      });
      blocs.forEach((b, i) => {
        tl.to(b, { flexGrow: Number(b.dataset.apres), ease: "power2.inOut", duration: 1 }, (i % 4) * 0.06);
      });
      tl.to(el.querySelectorAll("[data-libelle]"), { opacity: 0, duration: 0.3 }, 0)
        .to(el.querySelectorAll("[data-valide]"), { opacity: 1, duration: 0.4 }, 0.5)
        .to(el.querySelector('[data-etat="0"]'), { opacity: 0.35, duration: 0.3 }, 0.45)
        .to(el.querySelector('[data-etat="1"]'), { opacity: 1, duration: 0.3 }, 0.45)
        .to(el.querySelector("[data-curseur]"), { xPercent: 100, duration: 0.5, ease: "power2.inOut" }, 0.3);
    });
    mm.add("(prefers-reduced-motion: reduce)", final);
    return () => mm.revert();
  }, []);

  const [avant, apres] = semaine.etats;
  const etiquette =
    "relative z-[1] w-1/2 py-[7px] text-center [font-family:var(--font-mono)] text-[11px] font-medium uppercase tracking-[0.04em]";

  return (
    <div ref={ref} className="flex w-full flex-col gap-[20px] tablet:gap-[24px]">
      <div className="flex flex-col gap-[14px] tablet:flex-row tablet:items-center tablet:justify-between">
        <div className="relative flex w-full overflow-hidden rounded-control border border-foreground/10 p-[3px] tablet:w-[340px]">
          <span data-curseur aria-hidden className="absolute inset-y-[3px] left-[3px] w-[calc(50%-3px)] rounded-[9px] bg-foreground/10" />
          <span data-etat="0" className={`${etiquette} text-foreground`}>
            {avant}
          </span>
          <span data-etat="1" className={`${etiquette} text-accent opacity-35`}>
            {apres}
          </span>
        </div>
        <ul className="m-0 flex list-none flex-wrap gap-x-[18px] gap-y-[8px] p-0 text-[13px] font-medium leading-[1.2] text-foreground-60">
          <li className="flex items-center gap-[8px]">
            <span aria-hidden className={`h-[12px] w-[18px] rounded-[3px] border border-foreground/15 ${HACHURES}`} />
            {semaine.legende.boulot}
          </li>
          <li className="flex items-center gap-[8px]">
            <span aria-hidden className="h-[12px] w-[4px] rounded-[1px] bg-foreground" />
            {semaine.legende.validation}
          </li>
          <li className="flex items-center gap-[8px]">
            <span aria-hidden className="h-[12px] w-[18px] rounded-[3px] bg-accent" />
            {semaine.legende.clients}
          </li>
        </ul>
      </div>

      <ol data-jours className="m-0 flex list-none flex-col gap-[8px] p-0 tablet:gap-[10px]">
        {JOURNEES.map((journee, j) => (
          <li key={semaine.jours[j] ?? j} className="grid grid-cols-[36px_1fr] items-center gap-[10px] tablet:grid-cols-[52px_1fr] tablet:gap-[14px]">
            <span className="[font-family:var(--font-mono)] text-[11px] font-medium uppercase tracking-[0.04em] text-foreground-60">
              {semaine.jours[j]}
            </span>
            <div className="flex h-[30px] gap-[3px] tablet:h-[44px] tablet:gap-[4px]">
              {journee.map((bloc, b) => {
                const tache = bloc.tache !== undefined ? semaine.taches[bloc.tache] : undefined;
                return (
                  <span
                    key={b}
                    data-bloc
                    data-apres={partApres(journee, bloc)}
                    style={{ flexGrow: bloc.part, flexBasis: 0 }}
                    className={`relative min-w-0 overflow-hidden rounded-[6px] tablet:rounded-[8px] ${
                      tache ? `border border-foreground/12 ${HACHURES}` : "bg-accent"
                    }`}
                  >
                    {tache ? (
                      <>
                        <span
                          data-libelle
                          className="absolute inset-0 hidden items-center truncate px-[12px] text-[12px] font-medium tracking-[-0.01em] text-foreground/75 tablet:flex"
                        >
                          {tache}
                        </span>
                        <span data-valide aria-hidden className="absolute inset-0 bg-foreground opacity-0" />
                      </>
                    ) : null}
                  </span>
                );
              })}
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
