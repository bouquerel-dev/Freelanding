/**
 * Textes de la bannière de consentement.
 *
 * Ils vivent ici, dans `src/content/`, comme tout ce que le visiteur lit :
 * `scripts/hardcoded-text-audit.mjs` refuse le texte écrit dans un composant, et
 * c'est justement ce texte-là qu'il ne faut pas laisser dériver — sa formulation
 * fait partie de la conformité, pas de la mise en page.
 *
 * RÈGLES DE RÉDACTION TENUES ICI :
 *   - on nomme les finalités, pas les technologies (« mesure d'audience », pas
 *     « cookies tiers ») ;
 *   - aucune formule de pression, aucune urgence, aucun « pour améliorer votre
 *     expérience » qui ne veut rien dire ;
 *   - les deux verbes de décision sont symétriques : « Tout refuser » /
 *     « Tout accepter », même longueur, même registre.
 */

export const consentCopy = {
  eyebrow: "Confidentialité",
  title: "Mesure d’audience",
  /*
   * PREMIER ÉCRAN EN UNE LIGNE (2026-12-09, demande d'Eliott : un bandeau
   * réduit au minimum). La phrase nomme la finalité et dit que rien ne part
   * sans accord ; le détail est derrière « Réglages » et sur la page Cookies.
   */
  body: "Cookies de mesure d’audience, avec votre accord.",
  /** Phrase du panneau déplié, où la place permet de dire ce qui se passe sans accord. */
  bodyPanel: "Sans votre accord, je compte seulement les visites, sans cookie. Avec, je mesure aussi votre parcours.",
  policyLabel: "page Cookies",
  policyHref: "/cookies",

  /*
   * ACCEPTER EST UN BOUTON, REFUSER UN LIEN À UN CLIC (2026-12-09, décision
   * d'Eliott arbitrée par la conformité CNIL). « Continuer sans accepter » est
   * la formule que la CNIL cite elle-même (recommandation du 17 septembre
   * 2020) : un lien visible, lisible, dans le bandeau, qui refuse en un clic.
   */
  acceptAll: "Accepter",
  rejectAll: "Continuer sans accepter",
  customise: "Réglages",
  savePreferences: "Enregistrer mes choix",
  back: "Retour",
  close: "Fermer",
  revoke: "Retirer mon consentement",
  alwaysOn: "Toujours actif",

  /** Libellé du lien permanent de pied de page qui rouvre ce panneau. */
  /* Forme courte, pour la rangée légale du pied de page, où elle voisine
     « Confidentialité ». Nomme la COMMANDE (rouvrir le choix) et non le
     document (la politique), sans quoi les deux se lisent comme un doublon. */
  footerShortLink: "Cookies",

  categories: {
    necessary: {
      title: "Strictement nécessaire",
      body: "Mémorise le choix que vous faites ici, pour six mois, afin de ne pas vous le redemander à chaque page. Les visites sont aussi comptées sans cookie ni identifiant durable : page vue, provenance et étapes de la prise de rendez-vous, rien d’autre.",
    },
    analytics: {
      title: "Mesure d’audience",
      body: "Pages consultées, provenance, clics et progression dans la page. Ces données ne portent pas votre nom, mais elles restent rattachées à un identifiant de visite : elles sont pseudonymes, pas anonymes. Hébergement dans l’Union européenne.",
    },
    replay: {
      title: "Enregistrement de session",
      body: "Rejeu de votre navigation, sans votre nom, pour repérer ce qui bloque. Tout ce que vous saisissez est masqué avant l’enregistrement. Nécessite la mesure d’audience.",
    },
  },
} as const;
