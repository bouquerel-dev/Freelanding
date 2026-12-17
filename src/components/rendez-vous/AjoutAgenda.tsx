/**
 * Les trois façons d'ajouter un rendez-vous à son agenda : Google Agenda,
 * Outlook, fichier `.ics` (Apple et les autres). Sur l'écran de confirmation
 * et sur la page de gestion.
 */

import { rendezVousContent } from "@/content/rendez-vous";
import { adresseIcs, lienGoogleAgenda, lienOutlook, type RdvAgenda } from "@/lib/rendez-vous/ajout-agenda";

const contenu = rendezVousContent.succes;

const CLASSE_LIEN_AGENDA =
  "flex min-h-[44px] items-center justify-center rounded-control border border-border px-[16px] text-[13px] font-medium leading-[1.2] tracking-[-0.01em] text-foreground transition-colors hover:border-accent hover:text-accent motion-reduce:transition-none";

export function AjoutAgenda({ agenda, className = "" }: { readonly agenda: RdvAgenda; readonly className?: string }) {
  return (
    <div className={`flex flex-col gap-[10px] ${className}`}>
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
  );
}
