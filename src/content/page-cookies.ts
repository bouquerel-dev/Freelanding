import type { LegalDocument } from "@/lib/content/types";

/**
 * PAGE « COOKIES » (2026-12-09, demande d'Eliott) : ce que le site dépose,
 * dit en clair, et le choix modifiable à tout moment. Le lien « Cookies » du
 * pied de page y mène sur toutes les pages.
 *
 * Elle reprend le gabarit des documents légaux (`LegalPageView`) sans en faire
 * partie : son adresse est `/cookies`, pas `/legal/…`, parce que c'est une
 * page de réglage autant qu'un document.
 *
 * Ce qu'elle dit doit rester d'accord avec `posthog.ts`
 * (`EVENEMENTS_SANS_CONSENTEMENT`) et avec la section 6 de la politique de
 * confidentialité (`legal.ts`).
 */
export const CHEMIN_PAGE_COOKIES = "/cookies";

export const pageCookies: LegalDocument = {
  slug: "cookies",
  title: "Cookies",
  summary: "Ce que ce site dépose dans votre navigateur, et votre choix, que vous changez quand vous voulez.",
  lastUpdated: "2026-12-09",
  body: [
    { type: "heading", level: 2, text: "Ce qui est toujours là" },
    {
      type: "paragraph",
      text: "Votre choix lui-même, gardé six mois dans votre navigateur pour ne pas vous reposer la question à chaque page. Il ne contient ni nom ni identifiant, seulement oui ou non et la date.",
    },
    {
      type: "paragraph",
      text: "La protection anti-robot des formulaires (Cloudflare Turnstile ou Google reCAPTCHA) se charge quand vous commencez à en remplir un. Elle sert à la sécurité et à rien d’autre.",
    },
    { type: "heading", level: 2, text: "La mesure d’audience sans cookie" },
    {
      type: "paragraph",
      text: "Même sans votre accord, je compte les visites. Rien n’est déposé dans votre navigateur : ni cookie, ni stockage. PostHog, hébergé dans l’Union européenne, reçoit la page vue, d’où vous venez, le type d’appareil, les clics sur les boutons d’appel, d’e-mail et de réservation, l’issue d’un formulaire (envoyé ou refusé, jamais ce que vous y écrivez) et jusqu’où vous avez lu la page.",
    },
    {
      type: "paragraph",
      text: "Pour reconnaître deux pages d’une même visite, PostHog calcule une empreinte à partir de l’adresse IP et du navigateur, et la renouvelle toutes les 24 heures. Elle ne permet pas de vous suivre d’un jour à l’autre, ni sur un autre site. Les données servent seulement à savoir quelles pages sont lues et lesquelles amènent des demandes. Elles ne sont ni vendues, ni croisées avec d’autres, et sont effacées au bout de 13 mois.",
    },
    {
      type: "paragraph",
      text: "Cette mesure est dispensée de consentement par la CNIL (délibération n° 2020-091, article 5), parce qu’elle se limite à la fréquentation du site. Vous pouvez quand même la refuser avec l’interrupteur plus haut, ou avec le réglage « Ne pas suivre » de votre navigateur. Le site n’envoie alors plus rien.",
    },
    { type: "heading", level: 2, text: "Ce qui demande votre accord" },
    {
      type: "list",
      style: "unordered",
      items: [
        "La mesure d’audience complète : des cookies PostHog (préfixe ph_), six mois, qui relient vos visites entre elles et enregistrent aussi le défilement, les clics hors des boutons et les cartes de chaleur.",
        "L’enregistrement de session, à cocher séparément dans les réglages : le rejeu de votre navigation, ce que vous tapez masqué avant l’envoi.",
      ],
    },
    {
      type: "paragraph",
      text: "Rien de tout cela n’est déposé avant que vous acceptiez. Refuser ne change rien au site : tout fonctionne pareil. Si vous retirez un accord donné, les cookies PostHog sont effacés tout de suite.",
    },
    {
      type: "paragraph",
      text: "Le détail des données, des durées et de vos droits est dans la politique de confidentialité.",
    },
  ],
  seo: {
    title: "Cookies · Eliott Bouquerel",
    description:
      "Ce que le site d’Eliott Bouquerel dépose dans votre navigateur, la mesure d’audience sans cookie, et votre choix, modifiable à tout moment.",
  },
};

/** Textes du bloc de réglage en tête de la page. */
export const reglagesCookies = {
  titre: "Votre choix",
  etat: {
    attente: "Lecture de votre choix…",
    aucun: "Vous n’avez pas encore choisi. Rien n’est déposé tant que vous n’acceptez pas.",
    accepte: "vous avez accepté la mesure d’audience complète",
    accepteAvecRejeu: "vous avez accepté la mesure d’audience et l’enregistrement de session",
    refuse: "vous avez refusé, aucun cookie de mesure n’est déposé",
    /** Précède la date du choix : « Choix du 9 décembre 2026 : … ». */
    depuis: "Choix du",
  },

  accepter: "Accepter",
  refuser: "Refuser",
  reglages: "Réglages détaillés",
  opposition: {
    actif: "Vos visites sont comptées sans cookie, comme expliqué plus bas.",
    oppose: "Ce navigateur est exclu de cette mesure : il n’envoie plus rien.",
    libelle: "Compter mes visites sans cookie",
  },
  politique: { label: "Politique de confidentialité", href: "/legal/politique-de-confidentialite" },
} as const;
