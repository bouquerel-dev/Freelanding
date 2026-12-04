"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import type { WhyUsSection } from "@/lib/content/types";

/**
 * LE SCHÉMA DE « L'IA FAIT LE SALE BOULOT » (accueil, 2026-12-04, demande
 * d'Eliott : une fin de page plus schématique).
 *
 * Trois colonnes, l'entrée, la machine, la sortie, reliées par des faisceaux
 * (le motif « Animated Beam » de Magic UI, refait ici sans dépendance) : les
 * tâches partent vers le logiciel, qui renvoie la validation et le temps
 * rendu. Les liens sont tracés en SVG depuis la position réelle des cartes,
 * recalculée au redimensionnement ; ils sont horizontaux quand les colonnes
 * sont côte à côte, verticaux quand elles s'empilent (téléphone).
 *
 * GSAP : le trait se dessine au rythme du défilement (ScrollTrigger, `scrub`),
 * puis une impulsion volt parcourt chaque lien en boucle tant que le schéma
 * est à l'écran ; hors écran, la boucle est en pause. Mouvement réduit : traits
 * entiers, aucune boucle.
 */

gsap.registerPlugin(ScrollTrigger);

const useIsoLayoutEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect;

type Lien = { de: string; vers: string };
type Trace = { id: string; d: string };

function tracer(conteneur: HTMLElement, liens: Lien[]): { traces: Trace[]; l: number; h: number } {
  const base = conteneur.getBoundingClientRect();
  const traces: Trace[] = [];
  for (const lien of liens) {
    const a = conteneur.querySelector<HTMLElement>(`[data-noeud="${lien.de}"]`);
    const b = conteneur.querySelector<HTMLElement>(`[data-noeud="${lien.vers}"]`);
    if (!a || !b) continue;
    const ra = a.getBoundingClientRect();
    const rb = b.getBoundingClientRect();
    let d: string;
    if (rb.left >= ra.right - 2) {
      const x1 = ra.right - base.left;
      const y1 = ra.top + ra.height / 2 - base.top;
      const x2 = rb.left - base.left;
      const y2 = rb.top + rb.height / 2 - base.top;
      const mx = (x1 + x2) / 2;
      d = `M${x1},${y1} C${mx},${y1} ${mx},${y2} ${x2},${y2}`;
    } else {
      const x1 = ra.left + ra.width / 2 - base.left;
      const y1 = ra.bottom - base.top;
      const x2 = rb.left + rb.width / 2 - base.left;
      const y2 = rb.top - base.top;
      const my = (y1 + y2) / 2;
      d = `M${x1},${y1} C${x1},${my} ${x2},${my} ${x2},${y2}`;
    }
    traces.push({ id: `${lien.de}-${lien.vers}`, d });
  }
  return { traces, l: base.width, h: base.height };
}

function Puce({ id, texte, fort }: { id: string; texte: string; fort?: boolean }) {
  return (
    <div
      data-noeud={id}
      className={`relative flex w-full items-center gap-[10px] overflow-hidden rounded-control border border-foreground/10 bg-surface-2 px-[12px] py-[11px] tablet:w-fit tablet:min-w-[168px] tablet:px-[16px] tablet:py-[14px] ${fort ? "tablet:max-w-[240px]" : ""}`}
    >
      <span data-lueur aria-hidden className="pointer-events-none absolute inset-0 bg-accent/10 opacity-0" />
      <span data-temoin aria-hidden className="relative h-[7px] w-[7px] shrink-0 rounded-[2px] bg-foreground/25" />
      <span className="relative text-[14px] font-medium leading-[1.2] tracking-[-0.01em] text-foreground tablet:text-[16px]">
        {texte}
      </span>
    </div>
  );
}

export function SchemaSaleBoulot({
  schema,
  points,
}: {
  schema: NonNullable<WhyUsSection["schema"]>;
  points: WhyUsSection["points"];
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [trace, setTrace] = useState<{ traces: Trace[]; l: number; h: number }>({ traces: [], l: 0, h: 0 });

  const liens: Lien[] = [
    ...schema.entrees.map((_, i) => ({ de: `e${i}`, vers: "coeur" })),
    ...schema.sorties.map((_, i) => ({ de: "coeur", vers: `s${i}` })),
  ];
  const cle = liens.map((l) => `${l.de}>${l.vers}`).join("|");

  useIsoLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const liensCourants = cle.split("|").map((p) => {
      const [de, vers] = p.split(">");
      return { de, vers };
    });
    const mesurer = () => setTrace(tracer(el, liensCourants));
    mesurer();
    const obs = new ResizeObserver(mesurer);
    obs.observe(el);
    return () => obs.disconnect();
  }, [cle]);

  useEffect(() => {
    const el = ref.current;
    if (!el || trace.traces.length === 0) return;
    const mm = gsap.matchMedia();
    mm.add("(prefers-reduced-motion: no-preference)", () => {
      const traits = el.querySelectorAll<SVGPathElement>("[data-trait]");
      gsap.fromTo(
        traits,
        { strokeDashoffset: 1 },
        {
          strokeDashoffset: 0,
          ease: "none",
          stagger: 0.06,
          scrollTrigger: { trigger: el, start: "top 80%", end: "top 35%", scrub: 0.6 },
        },
      );

      const entrees = el.querySelectorAll<SVGPathElement>('[data-impulsion="entree"]');
      const sorties = el.querySelectorAll<SVGPathElement>('[data-impulsion="sortie"]');
      const puces = (prefixe: string) =>
        Array.from(el.querySelectorAll<HTMLElement>(`[data-noeud^="${prefixe}"]`));
      const tl = gsap.timeline({ repeat: -1, repeatDelay: 0.5, paused: true });
      puces("e").forEach((puce, i) => {
        const t = i * 0.18;
        tl.to(puce.querySelector("[data-lueur]"), { opacity: 1, duration: 0.2 }, t)
          .to(puce.querySelector("[data-temoin]"), { backgroundColor: "#c8f24a", duration: 0.2 }, t)
          .to(puce.querySelector("[data-lueur]"), { opacity: 0, duration: 0.6 }, t + 0.5)
          .to(puce.querySelector("[data-temoin]"), { backgroundColor: "rgba(255,255,255,0.25)", duration: 0.6 }, t + 0.5);
      });
      tl.fromTo(entrees, { strokeDashoffset: 0.2 }, { strokeDashoffset: -1, duration: 0.9, ease: "power1.in", stagger: 0.18 }, 0.1);
      tl.fromTo(
        el.querySelector("[data-halo]"),
        { opacity: 0.25, scale: 1 },
        { opacity: 1, scale: 1.06, duration: 0.35, ease: "power2.out", yoyo: true, repeat: 1 },
        1.1,
      );
      tl.fromTo(sorties, { strokeDashoffset: 0.2 }, { strokeDashoffset: -1, duration: 0.9, ease: "power1.out", stagger: 0.18 }, 1.55);
      puces("s").forEach((puce, i) => {
        const t = 2.25 + i * 0.18;
        tl.to(puce.querySelector("[data-lueur]"), { opacity: 1, duration: 0.2 }, t)
          .to(puce.querySelector("[data-temoin]"), { backgroundColor: "#c8f24a", duration: 0.2 }, t)
          .to(puce.querySelector("[data-lueur]"), { opacity: 0, duration: 0.7 }, t + 0.6)
          .to(puce.querySelector("[data-temoin]"), { backgroundColor: "rgba(255,255,255,0.25)", duration: 0.7 }, t + 0.6);
      });

      ScrollTrigger.create({
        trigger: el,
        start: "top 70%",
        end: "bottom top",
        onToggle: (self) => (self.isActive ? tl.play() : tl.pause()),
      });
    });
    return () => mm.revert();
  }, [trace]);

  const [colEntree, colCoeur, colSortie] = schema.colonnes;
  const enTete = (n: number, texte: string) => (
    <p className="m-0 hidden items-center gap-[10px] [font-family:var(--font-mono)] text-[11px] font-medium uppercase leading-[1.2] tracking-[0.04em] text-foreground-60 tablet:flex">
      <span className="text-accent">{String(n).padStart(2, "0")}</span>
      <span aria-hidden className="h-px w-[24px] bg-foreground/20" />
      {texte}
    </p>
  );

  return (
    <div className="flex w-full flex-col gap-[32px] tablet:gap-[40px]">
      <div ref={ref} className="relative w-full">
        <svg
          aria-hidden
          className="pointer-events-none absolute inset-0 z-0 overflow-visible"
          width={trace.l}
          height={trace.h}
          viewBox={`0 0 ${trace.l || 1} ${trace.h || 1}`}
        >
          {trace.traces.map((t) => (
            <g key={t.id}>
              <path d={t.d} fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth={1} strokeDasharray="2 5" />
              <path data-trait d={t.d} pathLength={1} fill="none" stroke="rgba(200,242,74,0.35)" strokeWidth={1.25} strokeDasharray="1 1" />
              <path
                data-impulsion={t.id.startsWith("coeur") ? "sortie" : "entree"}
                d={t.d}
                pathLength={1}
                fill="none"
                stroke="#c8f24a"
                strokeWidth={2.25}
                strokeLinecap="round"
                strokeDasharray="0.2 1.4"
                strokeDashoffset={0.2}
                style={{ filter: "drop-shadow(0 0 6px rgba(200,242,74,0.8))" }}
              />
            </g>
          ))}
        </svg>

        <div className="relative z-[1] grid grid-cols-1 gap-y-[40px] tablet:grid-cols-3 tablet:gap-x-[48px] desktop:gap-x-[80px]">
          <div className="flex flex-col gap-[20px] tablet:gap-[28px]">
            {enTete(1, colEntree)}
            <div className="grid grid-cols-3 gap-[8px] tablet:flex tablet:min-h-[200px] tablet:flex-col tablet:justify-center tablet:gap-[12px]">
              {schema.entrees.map((texte, i) => (
                <Puce key={texte} id={`e${i}`} texte={texte} />
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-[20px] tablet:gap-[28px]">
            {enTete(2, colCoeur)}
            <div className="flex justify-center tablet:min-h-[200px] tablet:items-center">
              <div className="relative">
                <span
                  data-halo
                  aria-hidden
                  className="pointer-events-none absolute -inset-[10px] rounded-[28px] border border-dashed border-accent/50 opacity-25 shadow-[0_0_40px_rgba(200,242,74,0.25)]"
                />
                <div
                  data-noeud="coeur"
                  className="relative flex w-[220px] flex-col gap-[18px] rounded-card bg-accent p-[20px] text-accent-ink tablet:w-[200px] desktop:w-[248px] desktop:p-[24px]"
                >
                  <span className="flex items-center justify-between">
                    <span aria-hidden className="grid grid-cols-3 gap-[3px]">
                      {Array.from({ length: 9 }, (_, i) => (
                        <span key={i} className={`h-[5px] w-[5px] rounded-[1px] ${i % 4 === 0 ? "bg-accent-ink" : "bg-accent-ink/25"}`} />
                      ))}
                    </span>
                    <span className="[font-family:var(--font-mono)] text-[11px] font-medium uppercase tracking-[0.04em] opacity-70">
                      {schema.coeur.detail}
                    </span>
                  </span>
                  <span className="text-[26px] font-semibold leading-[0.95] tracking-[-0.04em] desktop:text-[32px]">
                    {schema.coeur.titre}
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-[20px] tablet:gap-[28px]">
            {enTete(3, colSortie)}
            <div className="grid grid-cols-2 gap-[8px] tablet:flex tablet:min-h-[200px] tablet:flex-col tablet:justify-center tablet:gap-[12px]">
              {schema.sorties.map((texte, i) => (
                <Puce key={texte} id={`s${i}`} texte={texte} fort={i > 0} />
              ))}
            </div>
          </div>
        </div>
      </div>

      <ol className="m-0 grid list-none grid-cols-1 gap-x-[48px] p-0 tablet:grid-cols-3 desktop:gap-x-[80px]">
        {points.map((point, i) => (
          <li key={point.titre} className="flex gap-[14px] border-t border-foreground/12 py-[14px] tablet:flex-col tablet:gap-[10px] tablet:py-[20px]">
            <span aria-hidden className="w-[22px] shrink-0 pt-[4px] [font-family:var(--font-mono)] text-[11px] font-medium text-accent tablet:pt-0">{String(i + 1).padStart(2, "0")}</span>
            <span className="flex flex-col gap-[6px]">
              <span className="text-[18px] font-semibold leading-[1.15] tracking-[-0.02em] text-foreground desktop:text-[20px]">
                {point.titre}
              </span>
              <span className="max-w-[380px] text-[15px] font-medium leading-[1.4] tracking-[-0.01em] text-foreground-60">
                {point.texte}
              </span>
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}
