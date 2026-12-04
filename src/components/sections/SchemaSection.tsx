"use client";

import { type CSSProperties, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Grain } from "@/components/effects/Grain";
import type { NoeudSchema, SchemaContent } from "@/content/schema";

/**
 * « CE QUE JE CONSTRUIS » (2026-11-24) : le schéma de conduit.framer.ai, en
 * compact, sur trois onglets (site, logiciel, IA). Une demande entre à gauche,
 * passe par le cœur, sort à droite ; le cœur avance d'une étape toutes les
 * 1,4 s et la sortie atteinte s'allume. Les liens sont tracés en SVG à partir
 * de la position réelle des cartes, recalculée au redimensionnement.
 *
 * Mouvement réduit : pas de défilement des étapes ni des tirets.
 *
 * RACCORD AVEC LE HÉROS (2026-11-24). Même colonne que le héros (1440, marges
 * de 20 puis 30 px), même grain sur ordinateur, et le fil parti du bas du
 * héros descend sur la marge gauche puis tourne dans le trait du sur-titre.
 * Sur ordinateur, l'en-tête puis les cartes entrent en cascade la première
 * fois que la section paraît.
 *
 * COMPACT (2026-11-25) : section, cartes, fils et journal resserrés, environ
 * 25 % de hauteur en moins sur téléphone, 12 % sur ordinateur.
 *
 * HORS ÉCRAN, RIEN NE TOURNE : le pas du cœur s'arrête et la section reçoit
 * `data-schema="pause"`, qui fige les tirets des liens et la goutte du fil.
 */

const PAS_MS = 1400;
/** Colonne d'entrées ou de sorties : une liste groupée sur téléphone, des cartes séparées sur ordinateur. */
const COLONNE = "grid gap-[2px] desktop:gap-[8px]";
/** Durée de la cascade d'entrée : dernier décalage (680 ms) plus l'animation (760 ms). */
const CASCADE_MS = 1500;

/** Décalage d'entrée en cascade (ordinateur), lu par `.schema-entree`. */
function delai(ms: number) {
  return { "--d": `${ms}ms` } as CSSProperties;
}

function Noeud({
  noeud,
  actif,
  entre,
  fait,
  ordre,
}: {
  noeud: NoeudSchema;
  /** Sortie atteinte : allumée partout, marquée « fait ». */
  actif?: boolean;
  /** Entrée en cours de traitement : allumée sur téléphone seulement. */
  entre?: boolean;
  fait: string;
  ordre: number;
}) {
  // Sur téléphone, une ligne d'une liste groupée ; sur ordinateur, une carte
  // à part que les liens SVG viennent chercher.
  return (
    <div
      data-noeud
      style={delai(260 + ordre * 60)}
      className={`schema-entree relative grid grid-cols-[auto_minmax(0,1fr)_auto] items-center desktop:grid-cols-[auto_minmax(0,1fr)] gap-x-[14px] rounded-[10px] py-[7px] pr-[10px] text-left transition-colors duration-300 desktop:gap-x-[10px] desktop:rounded-control desktop:border desktop:bg-surface-1 desktop:px-[12px] desktop:py-[8px] ${
        actif ? "bg-accent/[0.06] desktop:border-accent/70" : entre ? "bg-white/[0.035] desktop:bg-surface-1 desktop:border-white/10" : "desktop:border-white/10"
      }`}
    >
      <span
        aria-hidden
        className={`row-span-2 grid h-[26px] w-[26px] place-items-center bg-background desktop:h-[30px] desktop:w-[30px] desktop:bg-transparent rounded-[9px] border text-[13px] transition-colors duration-300 ${
          actif || entre
            ? "border-accent/60 text-accent desktop:border-white/10 desktop:text-foreground-60"
            : "border-white/10 text-foreground-60"
        }`}
      >
        {noeud.icone}
      </span>
      <span className="text-[14px] font-semibold leading-[1.2] tracking-[-0.02em] text-foreground desktop:truncate">
        {noeud.titre}
      </span>
      <span className="col-start-2 font-mono text-[10px] uppercase leading-[1.3] text-foreground-60 desktop:truncate">
        {noeud.detail}
      </span>
      {actif ? (
        <span className="col-start-3 row-span-2 row-start-1 self-center font-mono text-[10px] uppercase text-accent desktop:absolute desktop:col-auto desktop:row-auto desktop:self-auto desktop:right-[10px] desktop:top-[8px] desktop:text-[9px]">
          {fait}
        </span>
      ) : null}
    </div>
  );
}

/**
 * Sur téléphone (2026-12-04, demande d'Eliott : « la version mobile n'est pas
 * top ») : plus de listes en cartes reliées par un chevron, mais une ligne de
 * plan. Un fil vertical court le long des icônes, du premier canal à la
 * dernière sortie, et une impulsion volt le descend ; le logiciel est une
 * station sur ce fil. L'espace entre deux blocs laisse le fil continuer.
 */
function Descente() {
  return <div aria-hidden className="h-[18px] desktop:hidden" />;
}

/** Titre d'une colonne, lu seulement sur téléphone, calé à droite du fil. */
function TitreColonne({ children }: { children: string }) {
  return <p className="m-0 mb-[4px] pl-[40px] font-mono text-[11px] uppercase text-foreground-60 desktop:hidden">{children}</p>;
}

export function SchemaSection({ schema }: { schema: SchemaContent }) {
  const [mode, setMode] = useState(0);
  const [pas, setPas] = useState(0);
  const [visible, setVisible] = useState(false);
  const section = useRef<HTMLElement>(null);
  const plan = useRef<HTMLDivElement>(null);
  const coeur = useRef<HTMLDivElement>(null);
  const [liens, setLiens] = useState<string[]>([]);
  const m = schema.modes[mode] ?? schema.modes[0];

  useEffect(() => {
    const s = section.current;
    if (!s) return;
    const reduit = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // La cascade n'attend que si la section est encore sous l'écran : déjà
    // visible au montage, elle reste telle que le serveur l'a rendue.
    const sousEcran = s.getBoundingClientRect().top > window.innerHeight;
    if (!reduit && sousEcran && window.matchMedia("(min-width: 1200px)").matches) s.dataset.vu = "0";
    let fin = 0;
    const obs = new IntersectionObserver(([e]) => {
      const dedans = Boolean(e?.isIntersecting);
      setVisible(dedans);
      s.dataset.schema = dedans ? "" : "pause";
      if (dedans && s.dataset.vu === "0") {
        s.dataset.vu = "1";
        // Cascade jouée (1,5 s au plus) : on la retire, pour qu'un changement
        // d'onglet n'éteigne pas les cartes neuves le temps de la rejouer.
        fin = window.setTimeout(() => {
          s.dataset.vu = "2";
        }, CASCADE_MS);
      }
    }, { rootMargin: "0px 0px -15% 0px" });
    obs.observe(s);
    return () => {
      obs.disconnect();
      window.clearTimeout(fin);
    };
  }, []);

  useEffect(() => {
    if (!visible || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = window.setInterval(() => setPas((p) => p + 1), PAS_MS);
    return () => window.clearInterval(id);
  }, [mode, visible]);

  useLayoutEffect(() => {
    const tracer = () => {
      const p = plan.current;
      const c = coeur.current;
      if (!p || !c) return;
      const rp = p.getBoundingClientRect();
      const rc = c.getBoundingClientRect();
      const cy = rc.top + rc.height / 2 - rp.top;
      const chemins: string[] = [];
      p.querySelectorAll<HTMLElement>("[data-colonne]").forEach((col) => {
        const droite = col.dataset.colonne === "sorties";
        col.querySelectorAll<HTMLElement>("[data-noeud]").forEach((n) => {
          const r = n.getBoundingClientRect();
          const y = r.top + r.height / 2 - rp.top;
          const x1 = droite ? rc.right - rp.left : r.right - rp.left;
          const x2 = droite ? r.left - rp.left : rc.left - rp.left;
          const ya = droite ? cy : y;
          const yb = droite ? y : cy;
          const d = (x2 - x1) / 2;
          chemins.push(`M${x1},${ya} C${x1 + d},${ya} ${x2 - d},${yb} ${x2},${yb}`);
        });
      });
      setLiens(chemins);
    };
    tracer();
    window.addEventListener("resize", tracer);
    return () => window.removeEventListener("resize", tracer);
  }, [mode]);

  if (!m) return null;
  const etape = pas % m.etapes.length;
  const sortie = pas % m.sorties.length;
  const entree = pas % m.entrees.length;

  return (
    <section
      ref={section}
      data-section="schema"
      className="relative isolate bg-background py-[32px] tablet:py-[64px] desktop:pt-[88px] desktop:pb-[96px]"
    >
      <Grain opacity={0.1} className="z-0 hidden desktop:block" />
      <div className="relative mx-auto max-w-[1440px] px-[20px] tablet:px-[30px]">
        {/* Suite du fil parti du bas du héros : il descend sur la marge et
            tourne dans le trait du sur-titre. */}
        <span
          aria-hidden
          className="fil-suite fil-suite-fin pointer-events-none absolute left-[30px] top-[-88px] hidden h-[95px] w-px desktop:block"
        />
        <div className="schema-entree flex flex-col gap-[10px] desktop:flex-row desktop:items-end desktop:justify-between" style={delai(0)}>
          <div>
            <p className="m-0 font-mono text-[12px] uppercase text-accent desktop:flex desktop:items-center desktop:gap-[10px] desktop:leading-[14px] desktop:before:h-px desktop:before:w-[28px] desktop:before:bg-accent/60 desktop:before:content-['']">
              {schema.eyebrow}
            </p>
            <h2 className="m-0 mt-[8px] text-[clamp(30px,5vw,52px)] font-semibold leading-[1] tracking-[-0.05em] text-foreground">
              {schema.titre}
            </h2>
            <p className="m-0 mt-[6px] max-w-[46ch] tablet:mt-[8px] text-[15px] leading-[1.45] text-foreground-60">{schema.texte}</p>
          </div>
          <div
            role="tablist"
            aria-label={schema.eyebrow}
            className="grid w-full grid-cols-3 gap-[4px] rounded-control border border-white/10 p-[4px] tablet:flex tablet:w-max"
          >
            {schema.modes.map((x, i) => (
              <button
                key={x.id}
                type="button"
                role="tab"
                aria-label={x.onglet}
                aria-selected={i === mode}
                onClick={() => {
                  setMode(i);
                  setPas(0);
                  // Un onglet choisi pendant la cascade l'arrête : les cartes
                  // neuves arrivent tout de suite.
                  if (section.current?.dataset.vu === "1") section.current.dataset.vu = "2";
                }}
                className={`rounded-[10px] px-[14px] py-[8px] text-[12px] font-semibold uppercase tracking-[-0.01em] transition-[color,background-color,transform] duration-200 ease-out motion-safe:active:scale-[0.97] ${
                  i === mode ? "bg-accent text-accent-ink" : "text-foreground-60 hover:text-foreground"
                }`}
              >
                <span className="tablet:hidden">{x.ongletCourt}</span>
                <span className="hidden tablet:inline">{x.onglet}</span>
              </button>
            ))}
          </div>
        </div>

        <div
          ref={plan}
          role="tabpanel"
          style={delai(140)}
          className="schema-entree relative mt-[12px] desktop:mt-[20px] desktop:overflow-hidden schema-cadre rounded-panel desktop:border desktop:border-white/10 desktop:p-[18px]"
        >
          <svg aria-hidden className="pointer-events-none absolute inset-0 hidden h-full w-full desktop:block">
            {liens.map((d, i) => (
              <path key={i} d={d} className="schema-lien" fill="none" stroke="currentColor" />
            ))}
          </svg>
          <div className="relative grid desktop:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)_minmax(0,1fr)] desktop:items-center desktop:gap-[72px]">
            <span aria-hidden className="schema-rail pointer-events-none absolute bottom-[20px] left-[12.5px] top-[36px] w-px desktop:hidden" />
            <div>
              <TitreColonne>{schema.arrive}</TitreColonne>
              <div data-colonne="entrees" className={COLONNE}>
                {m.entrees.map((n, i) => (
                  <Noeud key={n.titre} noeud={n} entre={i === entree} fait={schema.fait} ordre={i} />
                ))}
              </div>
            </div>
            <Descente />
            <div ref={coeur} style={delai(380)} className="schema-entree relative ml-[40px] rounded-card border border-accent/45 bg-surface-2 p-[12px] desktop:ml-0 desktop:p-[16px]">
              <span aria-hidden className="absolute left-[-32.5px] top-[18px] h-[13px] w-[13px] rounded-[4px] bg-accent shadow-[0_0_0_4px_var(--background),0_0_18px_rgba(200,242,74,0.55)] desktop:hidden" />
              <div className="flex items-center justify-between">
                <span className="text-[16px] font-semibold tracking-[-0.02em] text-foreground">{m.coeur}</span>
                <span className="flex items-center gap-[6px] font-mono text-[10px] uppercase text-accent">
                  <span aria-hidden className="h-[6px] w-[6px] rounded-full bg-accent" />
                  {m.etat}
                </span>
              </div>
              <p className="m-0 mt-[8px] min-h-[40px] desktop:mt-[12px] text-[14px] leading-[1.4] text-foreground">
                <span aria-hidden className="text-accent">→ </span>
                {m.actions[pas % m.actions.length]}
              </p>
              <div className="mt-[8px] grid grid-cols-4 gap-[6px] desktop:mt-[12px]">
                {m.etapes.map((e, i) => (
                  <span
                    key={e}
                    className={`rounded-[8px] border py-[5px] text-center font-mono text-[10px] uppercase desktop:py-[6px] desktop:text-[9px] transition-colors duration-300 ${
                      i <= etape ? "border-accent text-accent" : "border-white/10 text-foreground-60"
                    }`}
                  >
                    {e}
                  </span>
                ))}
              </div>
            </div>
            <Descente />
            <div>
              <TitreColonne>{schema.sort}</TitreColonne>
              <div data-colonne="sorties" className={COLONNE}>
                {m.sorties.map((n, i) => (
                  <Noeud key={n.titre} noeud={n} actif={i === sortie} fait={schema.fait} ordre={i + 4} />
                ))}
              </div>
            </div>
          </div>
          <div className="relative mt-[14px] flex flex-col gap-[8px] border-t border-white/10 pt-[12px] font-mono leading-[1.5] desktop:mt-[14px] desktop:gap-[6px] desktop:border-0 desktop:pt-0 text-[10px] uppercase text-foreground-60 tablet:flex-row tablet:items-center tablet:justify-between">
            <span className="flex items-start gap-[8px] tablet:items-center">
              <span aria-hidden className="mt-[5px] h-[6px] w-[6px] shrink-0 rounded-full bg-accent tablet:mt-0" />
              {m.journal}
            </span>
            <span className="flex flex-wrap items-center gap-x-[16px] gap-y-[6px]">
              {m.chiffres.map(([k, v]) => (
                <span key={k} className="whitespace-nowrap">
                  {k} <b className="font-medium text-foreground">{v}</b>
                </span>
              ))}
              <span className="rounded-[6px] border border-white/15 px-[6px]">{schema.mention}</span>
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
