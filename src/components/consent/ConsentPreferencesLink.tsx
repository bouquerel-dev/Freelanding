import { HoverPrefetchLink } from "@/components/ui/HoverPrefetchLink";
import { consentCopy } from "@/content/consent";
import { CHEMIN_PAGE_COOKIES } from "@/content/page-cookies";

/**
 * Lien « Cookies » de la rangée légale du pied de page.
 *
 * DEPUIS LE 2026-12-09, IL MÈNE À UNE PAGE (`/cookies`) au lieu de rouvrir le
 * panneau de la bannière : on y lit ce qui est déposé, on y accepte, refuse ou
 * retire son choix, et on s'y oppose à la mesure sans cookie. Un simple lien :
 * il marche sans script, sur toutes les pages, 404 comprise, et même quand la
 * mesure n'est pas configurée (la page dit alors ce qui reste déposé).
 *
 * LE LIBELLÉ NOMME LA COMMANDE, PAS LE DOCUMENT. « Cookies » dit ce que la
 * page règle ; « Confidentialité », juste à côté, dit ce que la politique
 * explique.
 */
export function ConsentPreferencesLink({ className }: { className: string }) {
  return (
    <HoverPrefetchLink href={CHEMIN_PAGE_COOKIES} className={className}>
      {consentCopy.footerShortLink}
    </HoverPrefetchLink>
  );
}
