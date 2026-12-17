"use client";

/**
 * L'écran qui suit la réservation : le rendez-vous en une ligne, ce qui arrive
 * ensuite (mail de confirmation, rappels), l'ajout à l'agenda et la page pour
 * déplacer ou annuler. Sans le rendez-vous dans la réponse (cockpit ancien),
 * l'écran garde le texte d'un bloc d'avant.
 */

import Link from "next/link";
import type { RefObject } from "react";
import { rendezVousContent } from "@/content/rendez-vous";
import {
  adresseIcs,
  lienGoogleAgenda,
  lienOutlook,
  type RendezVousConfirme,
} from "@/lib/rendez-vous/ajout-agenda";

const contenu = rendezVousContent.succes;
const TITRE_AGENDA = "Rendez-vous avec Eliott Bouquerel";

const CLASSE_LIGNE = "m-0 text-[15px] leading-[1.45] tracking-[-0.005em] text-foreground-60";
const CLASSE_LIEN_AGENDA =
  "flex min-h-[44px] items-center justify-center rounded-control border border-border px-[16px] text-[13px] font-medium leading-[1.2] tracking-[-0.01em] text-foreground transition-colors hover:border-accent hover:text-accent motion-reduce:transition-none";

/** Une adresse e-mail ne se coupe pas à son tiret : elle reste d'un bloc. */
function sansCoupure(ligne: string) {
  return ligne.split(/(\S+@\S+?)(?=[.,]?(?:\s|$))/).map((morceau, index) =>
    index % 2 === 1 ? (
      <span key={`${index}-${morceau}`} className="whitespace-nowrap">
        {morceau}
      </span>
    ) : (
      morceau
    ),
  );
}

export function ConfirmationRendezVous({
  resume,
  email,
  rendezVous,
  refTitre,
  onAutre,
}: {
  readonly resume: string;
  readonly email: string | undefined;
  readonly rendezVous: RendezVousConfirme | undefined;
  readonly refTitre: RefObject<HTMLParagraphElement | null>;
  readonly onAutre: () => void;
}) {
  const cheminGestion = rendezVous ? `/rdv/gerer/${rendezVous.jetonGestion}` : undefined;
  const agenda =
    rendezVous && cheminGestion
      ? {
          titre: TITRE_AGENDA,
          debut: rendezVous.debut,
          fin: rendezVous.fin,
          lienMeet: rendezVous.lienMeet,
          lienGestion: new URL(cheminGestion, window.location.origin).toString(),
        }
      : undefined;
  const minutes = rendezVous
    ? Math.round((Date.parse(rendezVous.fin) - Date.parse(rendezVous.debut)) / 60_000)
    : 0;

  return (
    <div className="flex flex-col gap-[20px] rounded-card border border-accent bg-accent/[0.07] p-[20px] tablet:p-[28px]">
      <div className="flex flex-col gap-[8px]">
        <p
          ref={refTitre}
          tabIndex={-1}
          className="m-0 text-[22px] font-medium leading-[1.1] tracking-[-0.02em] text-foreground outline-none"
        >
          {contenu.titre}
        </p>
        <p className="m-0 text-[16px] font-medium leading-[1.3] tracking-[-0.01em] text-foreground">
          {resume}
          {minutes > 0 ? <span className="text-foreground-60"> · {contenu.duree(minutes)}</span> : null}
        </p>
      </div>

      {agenda ? (
        <>
          <div className="flex flex-col gap-[10px] border-t border-border pt-[18px]">
            <p className="m-0 text-[12px] font-medium uppercase leading-[1.2] tracking-[0.02em] text-foreground-60">
              {contenu.suiteTitre}
            </p>
            <ol className="m-0 flex list-none flex-col gap-[10px] p-0">
              {[contenu.mail(email), contenu.rappels, contenu.preparer].map((ligne, index) => (
                <li key={ligne} className="flex gap-[12px]">
                  <span
                    aria-hidden="true"
                    className="mt-[1px] flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-full border border-accent/60 text-[12px] font-medium text-accent"
                  >
                    {index + 1}
                  </span>
                  <p className={CLASSE_LIGNE}>{sansCoupure(ligne)}</p>
                </li>
              ))}
            </ol>
          </div>

          <div className="flex flex-col gap-[10px] border-t border-border pt-[18px]">
            <p className="m-0 text-[12px] font-medium uppercase leading-[1.2] tracking-[0.02em] text-foreground-60">
              {contenu.agendaTitre}
            </p>
            <div className="flex flex-wrap gap-[8px]">
              <a className={CLASSE_LIEN_AGENDA} href={lienGoogleAgenda(agenda)} target="_blank" rel="noopener noreferrer">
                {contenu.google}
              </a>
              <a className={CLASSE_LIEN_AGENDA} href={lienOutlook(agenda)} target="_blank" rel="noopener noreferrer">
                {contenu.outlook}
              </a>
              <a className={CLASSE_LIEN_AGENDA} href={adresseIcs(agenda)} download="rendez-vous-eliott-bouquerel.ics">
                {contenu.ics}
              </a>
            </div>
          </div>
        </>
      ) : (
        <p className={CLASSE_LIGNE}>{contenu.texte}</p>
      )}

      <div className="flex flex-col gap-[8px] tablet:flex-row tablet:items-center">
        {cheminGestion ? (
          <Link
            href={cheminGestion}
            className="flex h-[50px] items-center justify-center rounded-control px-[16px] text-[13px] font-medium uppercase leading-[1.2] tracking-[-0.01em] text-foreground-60 underline-offset-4 transition-colors hover:text-accent hover:underline motion-reduce:transition-none"
          >
            {contenu.gerer}
          </Link>
        ) : null}
        <button
          type="button"
          onClick={onAutre}
          className="flex h-[50px] w-full items-center justify-center rounded-control border border-border px-[20px] text-[13px] font-medium uppercase leading-[1.2] tracking-[-0.01em] text-foreground transition-colors hover:border-accent hover:text-accent motion-reduce:transition-none tablet:w-fit"
        >
          {contenu.autre}
        </button>
      </div>
    </div>
  );
}
