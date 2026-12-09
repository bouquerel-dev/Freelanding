"use client";

import { useEffect, useState, type RefObject } from "react";

/**
 * LE BANDEAU NE COUVRE JAMAIS L'ACTION DU HAUT DE PAGE.
 *
 * Mesuré le 2026-12-05 : sur téléphone, 27 visiteurs simulés sur 100 ne
 * voyaient pas « Réserver un créneau » du héros, caché par le bandeau collé en
 * bas de l'écran. Tant qu'un lien de réservation ou d'appel du PREMIER ÉCRAN
 * passerait sous la carte, celle-ci attend hors de l'écran ; elle revient dès
 * que le visiteur a fait défiler l'action au-dessus d'elle.
 *
 * Ce qui compte comme action : un lien vers `/rdv` ou `tel:` dans `<main>`
 * (l'en-tête et le menu flottant sont hors de `<main>`), ou tout élément
 * marqué `data-cta-haut`, présent dans la première hauteur d'écran au
 * chargement. Plus bas dans la page, la carte ne s'efface pas : elle
 * clignoterait à chaque bouton croisé.
 *
 * Aucun traceur ne dépend de cette attente : rien n'est déposé avant le choix,
 * que la carte soit affichée ou non.
 */
const SELECTEUR_ACTIONS =
  'main a[href^="/rdv"], main a[href^="tel:"], [data-cta-haut]';

/** Marge entre le bas de l'action et le haut de la carte. */
const MARGE = 8;

function actionsDuPremierEcran(): HTMLElement[] {
  const hauteur = window.innerHeight;
  const defilement = window.scrollY;
  return Array.from(document.querySelectorAll<HTMLElement>(SELECTEUR_ACTIONS)).filter(
    (element) => {
      const rect = element.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return false;
      return rect.top + defilement < hauteur;
    },
  );
}

export function seChevauchent(
  action: { top: number; bottom: number; left: number; right: number },
  carte: { top: number; left: number; right: number },
  hauteurFenetre: number,
): boolean {
  if (action.bottom <= 0 || action.top >= hauteurFenetre) return false;
  const horizontal = action.left < carte.right && action.right > carte.left;
  return horizontal && action.bottom + MARGE > carte.top;
}

export function useMasqueParAction(
  carte: RefObject<HTMLElement | null>,
  actif: boolean,
): boolean {
  const [masque, setMasque] = useState(false);

  useEffect(() => {
    if (!actif) return;
    let actions = actionsDuPremierEcran();
    let image = 0;

    const mesurer = () => {
      image = 0;
      const element = carte.current;
      if (!element || actions.length === 0) {
        setMasque(false);
        return;
      }
      /* Position de REPOS de la carte, pas celle qu'elle a une fois glissée
         hors de l'écran : le bas vient de l'enveloppe fixe (jamais
         translatée par le masquage), la hauteur d'`offsetHeight`, qui ignore
         les translations. */
      const enveloppe = (element.parentElement ?? element).getBoundingClientRect();
      const rect = element.getBoundingClientRect();
      const zone = {
        top: enveloppe.bottom - element.offsetHeight,
        left: rect.left,
        right: rect.right,
      };
      setMasque(
        actions.some((action) =>
          seChevauchent(action.getBoundingClientRect(), zone, window.innerHeight),
        ),
      );
    };
    const planifier = () => {
      if (image === 0) image = window.requestAnimationFrame(mesurer);
    };
    const recompter = () => {
      actions = actionsDuPremierEcran();
      planifier();
    };

    planifier();
    window.addEventListener("scroll", planifier, { passive: true });
    window.addEventListener("resize", recompter);
    return () => {
      window.removeEventListener("scroll", planifier);
      window.removeEventListener("resize", recompter);
      if (image !== 0) window.cancelAnimationFrame(image);
    };
  }, [actif, carte]);

  /* Inactif, la carte n'est jamais masquée : la dernière mesure est ignorée
     plutôt que remise à zéro dans l'effet. */
  return actif && masque;
}
