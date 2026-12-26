"use client";

import Link from "next/link";
import { useState } from "react";
import { EtiquetteDemi, TitreDemi } from "@/components/sections/demi/TitreDemi";
import { BoutonAppel } from "@/components/ui/BoutonAppel";
import { famillesPrix, fourchetteHT, sectionPrix, type FamillePrix } from "@/content/prix";
import { capitale } from "@/content/offre";

/**
 * LES PRIX PAR EXEMPLE (2026-12-26) : un type de projet, deux ou trois exemples,
 * une fourchette chacun. Les cinq familles sont rendues par le serveur, quatre
 * masquées, pour que les moteurs et les IA lisent tous les prix.
 *
 * Papier entre deux sections noires, posé d'un bloc : le fond qui s'ouvre de la
 * FAQ rogne le texte sombre des bords pendant le défilement. Les boutons portent
 * `aria-pressed` : `GlobalAnalytics` mesure alors chaque choix sans code en plus.
 */
function Panneau({ famille, actif }: { famille: FamillePrix; actif: boolean }) {
  return (
    <div data-famille={famille.id} hidden={!actif} className="flex-col gap-[20px] [&:not([hidden])]:flex tablet:gap-[28px]">
      <p className="m-0 text-[16px] font-medium leading-[1.4] tracking-[-0.01em] text-background/75 tablet:text-[18px]">
        {famille.definition}
      </p>
      <ul
        className={`m-0 grid list-none grid-cols-1 gap-[10px] p-0 tablet:gap-[14px] ${
          famille.exemples.length === 2 ? "tablet:grid-cols-2" : "tablet:grid-cols-3"
        }`}
      >
        {famille.exemples.map((exemple) => (
          <li
            key={exemple.titre}
            className="flex flex-col justify-between gap-[18px] rounded-card border border-background/12 bg-white p-[18px] tablet:gap-[36px] tablet:p-[22px]"
          >
            <span className="flex flex-col gap-[6px]">
              <span className="text-[18px] font-semibold leading-[1.15] tracking-[-0.02em] text-background desktop:text-[20px]">
                {exemple.titre}
              </span>
              <span className="max-w-[44ch] text-[15px] font-medium leading-[1.4] tracking-[-0.01em] text-background/75">
                {exemple.detail}
              </span>
            </span>
            <span className="text-[24px] font-semibold leading-[1.05] tracking-[-0.04em] text-background tabular-nums desktop:text-[30px]">
              {capitale(fourchetteHT(exemple))}
            </span>
          </li>
        ))}
      </ul>
      <div className="flex flex-col gap-[18px] tablet:flex-row tablet:items-center tablet:justify-between tablet:gap-[30px]">
        <p className="m-0 max-w-[62ch] text-[15px] font-medium leading-[1.45] tracking-[-0.01em] text-background/75">
          {famille.ensuite}{" "}
          <Link href={famille.detail.href} className="text-background underline underline-offset-[3px]">
            {famille.detail.label}
          </Link>
        </p>
        <BoutonAppel
          href={famille.rendezVous}
          label={sectionPrix.boutonRendezVous}
          taille="grand"
          ton="encre"
          largeur="pleine-mobile"
        />
      </div>
    </div>
  );
}

export function PrixSection() {
  const [choisie, setChoisie] = useState<FamillePrix["id"]>(sectionPrix.familleParDefaut);
  return (
    <section
      id={sectionPrix.ancre}
      data-section="prix"
      className="relative flex w-full scroll-mt-[60px] flex-col items-center bg-papier px-[20px] py-[56px] [font-family:var(--font-sans)] tablet:px-[24px] tablet:py-[80px] desktop:px-[30px] desktop:py-[88px]"
    >
      <div className="relative z-[2] flex w-full max-w-[1440px] flex-col gap-[28px] tablet:gap-[40px]">
        <div className="flex flex-col gap-[20px] tablet:flex-row tablet:items-end tablet:justify-between tablet:gap-[30px]">
          <div className="flex flex-col gap-[20px] tablet:w-1/2 tablet:gap-[28px]">
            <EtiquetteDemi texte={sectionPrix.eyebrow} encre="text-background" />
            <TitreDemi lignes={sectionPrix.titleLines} encre="text-background" />
          </div>
          <p className="m-0 max-w-[44ch] text-[16px] font-medium leading-[1.4] tracking-[-0.01em] text-background/75 [text-wrap:pretty] tablet:text-[18px]">
            {sectionPrix.texte}
          </p>
        </div>
        <div
          role="group"
          aria-label={sectionPrix.choix}
          className="grid w-full grid-cols-[1fr_1fr_1fr_0.8fr_1.3fr] gap-[4px] rounded-control border border-background/15 p-[4px] tablet:flex tablet:w-max"
        >
          {famillesPrix.map((famille) => {
            const actif = famille.id === choisie;
            return (
              <button
                key={famille.id}
                type="button"
                aria-pressed={actif}
                onClick={() => setChoisie(famille.id)}
                className={`h-[44px] cursor-pointer rounded-[10px] px-[4px] text-[12px] font-semibold uppercase tracking-[-0.01em] transition-[color,background-color,transform] duration-200 ease-out motion-safe:active:scale-[0.97] tablet:px-[20px] ${
                  actif ? "bg-background text-foreground" : "text-background/75 hover:text-background"
                }`}
              >
                {famille.onglet}
              </button>
            );
          })}
        </div>
        {famillesPrix.map((famille) => (
          <Panneau key={famille.id} famille={famille} actif={famille.id === choisie} />
        ))}
      </div>
    </section>
  );
}
