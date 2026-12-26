import { accompagnement, aPartirDeHT, capitale, euros, PLANCHER_LOGICIEL, PLANCHER_SITE, prixMensuel } from "@/content/offre";
import { lienRendezVous } from "@/content/rendez-vous";

/**
 * LES PRIX PAR EXEMPLE, décision d'Eliott du 2026-12-26 (« Oui, tout »). Le
 * visiteur choisit le type de projet, puis lit l'exemple le plus proche du
 * sien. SOURCE UNIQUE de ces fourchettes : l'accueil, la FAQ, les pages de prix
 * et les fichiers lus par les IA les reprennent d'ici.
 *
 * Remplace trois décisions : « le logiciel reste sur devis » (2026-11-01),
 * « jamais de borne haute » (2026-10-05) et « le prix du site ne sort pas de sa
 * page » (2026-12-09). Le prix ferme reste celui du devis.
 *
 * D'OÙ ELLES VIENNENT : cent projets témoins chiffrés au temps mesuré
 * (vault, `offre-grille-prix.md`, « PRIX PAR EXEMPLE »). L'exemple tombe plus
 * juste qu'une formule : l'ancien outil `/estimation` a été retiré pour cela.
 */
export interface ExemplePrix {
  readonly titre: string;
  readonly detail: string;
  /** Bas de la fourchette, en euros HT. */
  readonly bas: number;
  /** Haut de la fourchette ; absent quand le projet se borne au devis. */
  readonly haut?: number;
}

export interface FamillePrix {
  readonly id: "page" | "site" | "outil" | "ia" | "logiciel";
  readonly onglet: string;
  readonly definition: string;
  readonly exemples: readonly ExemplePrix[];
  /** Ce qui se paie ensuite chaque mois. */
  readonly ensuite: string;
  readonly detail: { readonly label: string; readonly href: string };
  readonly rendezVous: string;
}

/** Maintenance minimale d'un outil, d'une IA ou d'un logiciel, en euros HT par mois. */
export const MAINTENANCE_LOGICIEL = 125;

const MAINTENANCE_SITE = `Ensuite, la maintenance est à ${prixMensuel(accompagnement("maintenance"))}, hébergement et nom de domaine compris.`;
const MAINTENANCE_OUTIL = `Ensuite, la maintenance démarre à ${euros(MAINTENANCE_LOGICIEL)} HT par mois.`;

const PAGE_SITE = { label: "Ce que comprend un site", href: "/services/creation-site-internet" };
const PAGE_LOGICIEL = { label: "Ce que comprend un logiciel", href: "/services/logiciel-metier" };

export const famillesPrix: readonly FamillePrix[] = [
  {
    id: "page",
    onglet: "Page",
    definition: "Une seule page, pour présenter votre activité ou vendre une offre.",
    exemples: [
      {
        titre: "Une page qui présente ou qui vend",
        detail: "Votre activité, vos photos, un formulaire. Ou une offre, un lancement, un recrutement.",
        bas: 1500,
        haut: 2500,
      },
      {
        titre: "Une page avec un outil dedans",
        detail: "Un simulateur, un paiement en ligne avec reçu ou plusieurs langues.",
        bas: 2500,
        haut: 5000,
      },
    ],
    ensuite: MAINTENANCE_SITE,
    detail: PAGE_SITE,
    rendezVous: lienRendezVous("site"),
  },
  {
    id: "site",
    onglet: "Site",
    definition: "Plusieurs pages, pour être trouvé sur Google et recevoir des demandes.",
    exemples: [
      {
        titre: "Un site de 3 à 12 pages",
        detail: "Vos services, vos réalisations, une demande de devis ou une réservation en ligne.",
        bas: PLANCHER_SITE,
        haut: 6000,
      },
      {
        titre: "Un grand site ou une boutique",
        detail: "Un catalogue, un configurateur, un espace réservé à vos clients ou plus de 15 pages.",
        bas: 6000,
        haut: 10000,
      },
    ],
    ensuite: MAINTENANCE_SITE,
    detail: PAGE_SITE,
    rendezVous: lienRendezVous("site"),
  },
  {
    id: "outil",
    onglet: "Outil",
    definition: "Une seule tâche réglée, celle qui vous prend du temps chaque semaine.",
    exemples: [
      {
        titre: "Un petit outil",
        detail: "Un rappel par SMS qui part seul, un écran partagé ou une fiche à cocher sur le chantier.",
        bas: 1500,
        haut: 3000,
      },
      {
        titre: "Une tâche entière",
        detail: "Les devis, le planning, les relances ou les comptes rendus d’une petite équipe.",
        bas: 2500,
        haut: 7000,
      },
      {
        titre: "Un outil pour toute l’équipe",
        detail: "Des droits par personne, un historique à reprendre, un ancien logiciel à relier.",
        bas: 7000,
        haut: 11000,
      },
    ],
    ensuite: MAINTENANCE_OUTIL,
    detail: PAGE_LOGICIEL,
    rendezVous: lienRendezVous("logiciel"),
  },
  {
    id: "ia",
    onglet: "IA",
    definition: "Une IA branchée sur vos outils, qui prépare le travail. Vous relisez.",
    exemples: [
      {
        titre: "Elle rédige",
        detail: "Vos comptes rendus, vos annonces, vos fiches ou vos réponses.",
        bas: 1500,
        haut: 3500,
      },
      {
        titre: "Elle lit et elle trie",
        detail: "Vos mails, vos dossiers, vos pièces jointes et les questions qui reviennent.",
        bas: 3500,
        haut: 7500,
      },
      {
        titre: "Elle traite la demande",
        detail: "Elle retrouve la commande ou la référence, puis prépare la saisie ou le devis.",
        bas: 8000,
        haut: 12000,
      },
    ],
    ensuite: `${MAINTENANCE_OUTIL} L’abonnement au modèle d’IA se paie à son éditeur, en plus.`,
    detail: { label: "Ce que l’IA peut prendre", href: "/services/automatisation" },
    rendezVous: lienRendezVous("ia"),
  },
  {
    id: "logiciel",
    onglet: "Logiciel",
    definition: "Plusieurs étapes de votre travail reliées, sans rien recopier.",
    exemples: [
      {
        titre: "2 ou 3 étapes reliées",
        detail: "Les devis et les factures, ou les rendez-vous et l’atelier.",
        bas: PLANCHER_LOGICIEL,
        haut: 7000,
      },
      {
        titre: "4 ou 5 étapes reliées",
        detail: "Avec vos clients, vos documents et un compte par personne.",
        bas: 7000,
        haut: 14000,
      },
      {
        titre: "Toute l’entreprise",
        detail: "Le planning, le terrain, la facturation et la reprise de vos données.",
        bas: 15000,
      },
    ],
    ensuite: MAINTENANCE_OUTIL,
    detail: { label: "Ce qui fait varier le prix", href: "/services/logiciel-metier/prix" },
    rendezVous: lienRendezVous("logiciel"),
  },
];

export const famillePrix = (id: FamillePrix["id"]): FamillePrix => {
  const trouve = famillesPrix.find((f) => f.id === id);
  if (!trouve) throw new Error(`Famille de prix inconnue : ${id}`);
  return trouve;
};

/** « 3 000 à 6 000 € HT », ou « à partir de 15 000 € HT » sans borne haute. */
export function fourchetteHT({ bas, haut }: Pick<ExemplePrix, "bas" | "haut">): string {
  if (haut === undefined) return aPartirDeHT(bas);
  return `${euros(bas).replace(/\u00A0€$/u, "")} à ${euros(haut)}\u00A0HT`;
}

/** « À partir de 1 500 € HT » : le prix de départ d'une famille, en tête de page. */
export const departFamille = (id: FamillePrix["id"]): string =>
  capitale(aPartirDeHT(Math.min(...famillePrix(id).exemples.map((e) => e.bas))));

/** Une ligne de texte par exemple, pour les fichiers lus par les IA. */
export const lignesPrix = (): string[] =>
  famillesPrix.flatMap((f) => f.exemples.map((e) => `${f.onglet}, ${e.titre.charAt(0).toLocaleLowerCase("fr")}${e.titre.slice(1)} : ${fourchetteHT(e)}`));

/**
 * L'étendue de chaque famille en une réponse, du bas du premier exemple au haut
 * du dernier. Le logiciel n'a pas de haut : la phrase ne donne que son départ.
 */
export function prixEnUnePhrase(): string {
  const etendue = (id: FamillePrix["id"]): string => {
    const { exemples } = famillePrix(id);
    const bas = Math.min(...exemples.map((e) => e.bas));
    return fourchetteHT({ bas, haut: Math.max(...exemples.map((e) => e.haut).filter((h) => h !== undefined)) });
  };
  return `Une page coûte ${etendue("page")}, un site ${etendue("site")}, un outil sur mesure ${etendue("outil")}, une IA branchée sur vos outils ${etendue("ia")}. Un logiciel qui relie plusieurs étapes démarre à ${euros(PLANCHER_LOGICIEL)} HT.`;
}

export const sectionPrix = {
  ancre: "prix",
  eyebrow: "Combien ça coûte",
  titleLines: ["Les prix,", "par exemple."],
  texte:
    "Choisissez le type de projet, puis l’exemple le plus proche du vôtre. Le devis fixe ensuite le montant exact, et il ne bouge plus.",
  choix: "Type de projet",
  boutonRendezVous: "Chiffrer mon projet",
  familleParDefaut: "site",
} as const;
