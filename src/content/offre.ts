/**
 * L'OFFRE — source unique des prestations, de ce qu'elles comprennent et des
 * seuls montants qu'Eliott publie.
 *
 * DEUX PRESTATIONS DEPUIS LE 2026-12-09, décision d'Eliott : « remet la page
 * site […] que ce soit une offre complète pour attirer des clients ». Le site
 * internet revient à côté du logiciel métier, qui reste l'offre de l'accueil.
 * La décision du 2026-10-30 (une seule offre, le logiciel) est levée pour le
 * site seulement : l'intégration IA et le CTO à temps partagé restent des
 * pages redirigées (`next.config.ts`).
 *
 * UN SEUL PRIX DE PROJET SUR LE SITE : « à partir de 3 000 € HT » pour la
 * création d'un site, décidé par Eliott le 2026-12-09, et les formules au mois
 * qui le suivent (vault, `offre-grille-prix.md`, section « ENTRÉES ET
 * RÉCURRENT », et `offre-site-acquisition-locale.md`). Ils ne s'affichent que
 * sur `/services/creation-site-internet`. Le logiciel métier reste « sur
 * devis » : ses mots du 2026-11-01, « ça dépend de chaque projet […] les prix
 * c'est uniquement sur devis », valent toujours pour lui, et
 * `offre.test.mjs` refuse un prix sur le logiciel, sur l'accueil et partout
 * ailleurs que sur la page du site.
 *
 * CE QUI A DISPARU AVEC LES PALIERS, LE 2026-10-05, ET NE REVIENT PAS :
 *  - les noms de forfait et leurs prix fermes. Le prix ferme existe toujours :
 *    c'est celui du DEVIS signé, il ne bouge plus ;
 *  - le délai affiché. La date se fixe au devis ;
 *  - la fourchette. Une borne publiée devient un prix que le visiteur s'attend
 *    à payer. Le site n'a qu'un prix de départ, jamais de borne haute.
 *
 * CE QUI LES REMPLACE : ce qui est compris (`inclus`) et ce qui fait varier le
 * prix (`faitMonter`). Règle d'Eliott du 2026-09-01, toujours en vigueur : une
 * promesse qu'il n'a jamais faite n'a rien à faire sur le site. Chaque ligne
 * vient des anciens périmètres ou des fiches du vault ; aucune n'a été inventée.
 *
 * LES AUTRES MONTANTS DE CE FICHIER SONT CEUX DU MARCHÉ, relevés et sourcés
 * (`repereAgenceLogiciel`).
 */

/** Identifiant stable de la prestation à page dédiée. */
export type PrestationId = "logiciel" | "site";

/** Une offre : ce qu'elle comprend, ce qui fait varier son prix. */
export interface Offre {
  readonly nom: string;
  /** Ce que comprend tout projet de l'offre. */
  readonly inclus: readonly string[];
  /** Ce qui fait varier le prix. Chiffré au devis. */
  readonly faitMonter: readonly string[];
  /** Ce qui sort de l'offre, chiffré à part. */
  readonly horsOffre: string;
}

/** Une prestation vendable : une offre, une page dédiée. */
export interface Prestation extends Offre {
  readonly id: PrestationId;
  /** Segment d'URL de sa page dédiée, sous `/services/`. */
  readonly slug: string;
  /** Une phrase, affichée en tête de la page dédiée et dans l'accordéon. */
  readonly resume: string;
  /**
   * Prix de départ HT, en euros, affiché « à partir de » sur la page de la
   * prestation et nulle part ailleurs. ABSENT pour une prestation sur devis :
   * le logiciel métier n'en porte pas.
   */
  readonly plancher?: number;
}

/**
 * Formate un montant en euros, avec l'espace insécable des milliers et celle
 * qui précède le symbole. Écrire le montant avec des espaces ordinaires laisse
 * le navigateur couper entre « 5 » et « 000 », ou renvoyer le « € » seul à la
 * ligne suivante.
 *
 * LES ESPACES SONT ÉCRITES EN ÉCHAPPEMENT, jamais en caractère littéral. Une
 * insécable et une espace ordinaire sont indiscernables à l'écran comme dans un
 * diff : une réécriture du fichier a déjà remplacé l'insécable par une espace
 * normale sans que rien ne le signale. ` ` se voit.
 *
 * `\s` couvre l'insécable étroite (U+202F) que `toLocaleString` produit selon
 * la version d'ICU, aussi bien que l'insécable ordinaire des versions plus
 * anciennes : les deux sont ramenées à U+00A0.
 */
export function euros(montant: number): string {
  return `${montant.toLocaleString("fr-FR").replace(/\s/gu, " ")} €`;
}

/** Là où se fixe le prix d'Eliott, tel qu'il s'écrit dans une ligne de prix. */
export const SUR_DEVIS = "sur devis";

/** La phrase du prix, reprise telle quelle partout où le visiteur le cherche. */
export const PRIX_AU_DEVIS =
  "Le prix dépend du projet : je le fixe au devis, avant de commencer, et il ne bouge plus.";

/**
 * Prix de départ d'un site, en euros HT : « à partir de 3 000 € HT », décision
 * d'Eliott du 2026-12-09. Le devis ne descend jamais dessous.
 */
export const PLANCHER_SITE = 3000;

/*
 * VOUVOIEMENT depuis le 2026-10-15, décision d'Eliott. Eliott dit « je » : il
 * est seul, c'est son argument face aux agences. Le « nous » n'existe nulle part.
 */
export const prestations: readonly Prestation[] = [
  {
    id: "logiciel",
    nom: "Logiciel métier",
    slug: "logiciel-metier",
    resume:
      "Le logiciel fait pour votre métier : la contrainte qui vous bloque disparaît, et votre équipe reprend le temps qu’elle y perdait. L’IA fait le sale boulot, le recopiage, les factures, les relances, et les humains reviennent à ce qui les rend indispensables.",
    inclus: [
      "Les écrans nécessaires, la base de données et la mise en production sur votre hébergement",
      "Le raccordement à l’outil qui porte déjà vos données",
      "Un export de tout ce que le logiciel contient, à tout moment",
      "Code source dans votre dépôt, et sa documentation",
    ],
    faitMonter: [
      "Le nombre de modules, comme les devis, le planning et la facturation",
      "Le nombre d’outils à relier, et les échanges dans les deux sens",
      "Un compte par personne, et des droits différenciés par rôle",
      "La reprise de votre historique",
      "Les cas particuliers de votre métier, traités un par un",
      "La règle écrite : qui gagne quand deux sources se contredisent",
      "Supervision, alertes et journal des échanges",
      "Sauvegardes vérifiées, reprise après incident testée en conditions réelles",
    ],
    /*
     * La reprise d'un logiciel existant : possible sur une base JavaScript
     * récente et bien construite, refusée sur PHP et Laravel, et toujours
     * précédée d'un audit du code, lui-même prestation à part entière.
     */
    horsOffre:
      "Un existant non documenté ou plusieurs sociétés à servir : je chiffre le cadrage à part, je vous le remets écrit, et il vous appartient. La prise en main de vos équipes se fait en plus, sur devis. Reprendre un logiciel déjà en place se tranche par un audit de son code, et la réponse est non sur PHP et sur Laravel.",
  },

  /*
   * LE SITE INTERNET, revenu le 2026-12-09. Un site simple construit pour une
   * action (des appels, des rendez-vous, des demandes de devis, des
   * paiements), à partir de 3 000 € HT : décision d'Eliott du 2026-11-29 pour
   * la prospection, publiée sur le site le 2026-12-09. Les lignes reprennent
   * les périmètres du site vitrine retiré le 2026-10-31 (`389ada2^`), et les
   * fonctions vendues après le site (vault, `offre-site-acquisition-locale.md`,
   * « Ventes après le site »), sans leurs prix : elles se chiffrent au devis.
   */
  {
    id: "site",
    nom: "Site internet",
    slug: "creation-site-internet",
    plancher: PLANCHER_SITE,
    resume:
      "Un site qui fait appeler, réserver ou demander un devis. Je l’écris, je le développe et je le mets en ligne à votre nom. Ensuite, si vous voulez plus de demandes, je m’occupe de votre référencement local et de vos annonces Google.",
    inclus: [
      "Un site développé sur mesure, avec une direction visuelle tirée de votre métier",
      "Vos textes, écrits par moi pour être lus et trouvés",
      "Les recherches que tapent vos clients, étudiées avant d’écrire",
      "Un formulaire de contact ou de demande de devis qui arrive dans votre boîte mail",
      "Vos photos recadrées et compressées",
      "La vitesse mesurée sur mobile et sur ordinateur avant la mise en ligne",
      "Les bases du référencement posées, l’indexation vérifiée",
      "Mentions légales, politique de confidentialité et bandeau cookies",
      "Le nom de domaine à votre nom, le code dans votre dépôt",
    ],
    faitMonter: [
      "Le nombre de pages, d’une page longue à un site complet",
      "Une page par service ou par ville quand votre clientèle est locale",
      "Un module de prise de rendez-vous, ou une demande de devis guidée",
      "Une boutique courte, avec paiement en ligne",
      "La refonte d’un site existant, ses anciennes adresses redirigées",
      "La mesure installée : d’où viennent les visites, ce qui déclenche un contact",
    ],
    horsOffre:
      "Un espace client, une boutique avec gestion de stock ou un outil branché sur votre gestion sortent du site. Je les chiffre à part, avec le logiciel métier.",
  },
];

/** Accès par identifiant, pour que les consommateurs ne dépendent pas de l'ordre. */
export const prestation = (id: PrestationId): Prestation => {
  const trouve = prestations.find((p) => p.id === id);
  if (!trouve) throw new Error(`Prestation inconnue : ${id}`);
  return trouve;
};

/** Ce qui suit un montant d'Eliott : tous ses prix publiés sont hors taxes. */
const HT = " HT";

/**
 * « à partir de 3 000 € HT ». En minuscule : la phrase ou le composant décide
 * de la capitale.
 */
export const aPartirDeHT = (montant: number): string =>
  `à partir de ${euros(montant)}${HT}`;

/** Le prix de départ d'une prestation, `undefined` pour une prestation sur devis. */
export const prixDEntree = (p: Prestation): string | undefined =>
  p.plancher === undefined ? undefined : aPartirDeHT(p.plancher);

/**
 * LES FORMULES AU MOIS APRÈS LE SITE, décision d'Eliott du 2026-12-07 : le site
 * est la porte d'entrée, le récurrent se vend derrière. Montants et contenus
 * repris des fiches du vault, sans rien ajouter :
 *  - `offre-grille-prix.md`, « ENTRÉES ET RÉCURRENT » : maintenance du site à
 *    90 € HT/mois, formules Visibilité 290 et Croissance 690 € HT/mois, Google
 *    Ads seul 250 € HT/mois plus le budget payé à Google, engagement 12 mois ;
 *  - `offre-site-acquisition-locale.md`, « OFFRE SITE EN TROIS FORMULES » : ce
 *    que contient chaque formule, et le budget d'annonces conseillé (300 € par
 *    mois au moins), payé directement à Google.
 *
 * « Visibilité » devient « Référencement local » sur le site : c'est le mot que
 * cherche le visiteur, et le contenu de la formule n'a pas bougé.
 *
 * Ni le module de rendez-vous, ni la demande de devis guidée, ni la boutique
 * n'ont leur prix ici : ce sont des fonctions du site, chiffrées au devis.
 */
export interface Accompagnement {
  readonly id: "maintenance" | "referencement" | "google-ads" | "croissance";
  readonly nom: string;
  /** Prix mensuel HT, en euros. */
  readonly mensuel: number;
  /** Ce que la formule comprend, en une ou deux phrases. */
  readonly contenu: string;
  /** Vrai quand un budget d'annonces se paie à Google en plus. */
  readonly budgetGoogle: boolean;
}

/** Engagement de chaque formule au mois, en mois. */
export const ENGAGEMENT_MOIS = 12;

/** Budget d'annonces mensuel conseillé, payé à Google, en euros. */
export const BUDGET_GOOGLE_CONSEILLE = 300;

export const accompagnementsSite: readonly Accompagnement[] = [
  {
    id: "maintenance",
    nom: "Maintenance",
    mensuel: 90,
    contenu:
      "L’hébergement et le nom de domaine, à votre nom et gérés pour vous, vos adresses mail pro, la sécurité et les sauvegardes. Chaque mois, 30 minutes de modifications et un récap : visites, clics sur votre numéro, demandes reçues, recherches Google qui vous amènent du monde.",
    budgetGoogle: false,
  },
  {
    id: "referencement",
    nom: "Référencement local",
    mensuel: 290,
    contenu:
      "La maintenance, plus votre fiche Google mise en place puis tenue : catégories, services, horaires, jours fériés, photos. Une publication par semaine sur la fiche, reprise en article sur votre site quand le sujet s’y prête, pour sortir dans les recherches de votre ville et de votre département.",
    budgetGoogle: false,
  },
  {
    id: "google-ads",
    nom: "Gestion Google Ads",
    mensuel: 250,
    contenu:
      "Je crée vos campagnes, je regarde chaque semaine les recherches qui vous coûtent de l’argent, j’écarte les mots qui ne rapportent rien et j’ajuste le budget.",
    budgetGoogle: true,
  },
  {
    id: "croissance",
    nom: "Croissance",
    mensuel: 690,
    contenu:
      "Le référencement local et Google Ads réunis, avec le suivi des conversions : un numéro de suivi compte les vrais appels, et vous savez ce que vous coûte chaque demande. Quand vous ne pouvez pas décrocher, un assistant IA prend l’appel, jusqu’à 100 par mois, et vous envoie le résumé par SMS.",
    budgetGoogle: true,
  },
];

/** Accès par identifiant, comme `prestation()`. */
export const accompagnement = (id: Accompagnement["id"]): Accompagnement => {
  const trouve = accompagnementsSite.find((a) => a.id === id);
  if (!trouve) throw new Error(`Formule inconnue : ${id}`);
  return trouve;
};

/** Capitale initiale, pour un prix qui ouvre une phrase ou un bloc. */
export const capitale = (texte: string): string =>
  `${texte.charAt(0).toLocaleUpperCase("fr")}${texte.slice(1)}`;

/** « 290 € HT par mois » : le prix d'une formule, tel qu'il s'écrit. */
export const prixMensuel = (a: Accompagnement): string =>
  `${euros(a.mensuel)}${HT} par mois`;

/*
 * LES REPÈRES D'AGENCE, relevés le 2026-10-15 sur La Fabrique du Net
 * (`agences-developpement-logiciel/tarifs`) : un premier outil démarre autour de
 * 8 000 à 10 000 € ; médiane d'un projet logiciel en agence : 30 000 €.
 *
 * Une comparaison publique reste vérifiable : chaque chiffre affiché vient de
 * cette source, s'affiche avec son nom et sa date, et vit ici. Aucun autre
 * chiffre de marché ne s'écrit sur le site. Jamais de rapport seul : « deux fois
 * moins cher » ne valait que pour le site vitrine, et il est parti avec lui.
 */

/** La source des repères, telle qu'elle se cite et se lie. */
export interface SourceRepere {
  readonly nom: string;
  readonly href: string;
  /** Mois du relevé, tel qu'il s'écrit dans une phrase. */
  readonly releve: string;
}

const LA_FABRIQUE_DU_NET = "La Fabrique du Net";
const RELEVE_REPERES = "octobre 2026";

export const repereAgenceLogiciel = {
  source: {
    nom: LA_FABRIQUE_DU_NET,
    href: "https://www.lafabriquedunet.fr/agences/pages/agences-developpement-logiciel/tarifs",
    releve: RELEVE_REPERES,
  } satisfies SourceRepere,
  /** Médiane d'un projet logiciel en agence, en euros. */
  mediane: 30000,
  /** Prix d'entrée d'un premier outil en agence, bornes en euros. */
  premierOutilMin: 8000,
  premierOutilMax: 10000,
} as const;
