/**
 * LA PAGE DU SITE INTERNET (`/services/creation-site-internet`), revenue le
 * 2026-12-09. Ses mots : « remet la page site […] ce que ça contient, les
 * accompagnements qu'il y a derrière avec le SEO […] potentiellement gestion
 * Google Ads aussi […] que ce soit une offre complète pour attirer des
 * clients ».
 *
 * Elle reprend le gabarit des pages de prestation (`ServicePage`), comme le
 * faisait l'ancienne page du site vitrine : le héros, l'offre et le bloc « hors
 * offre » restent ceux de la prestation (`offre.ts`). Ce fichier n'ajoute que
 * ce qui est propre au site : pour quoi il est construit, le déroulé, les
 * formules au mois qui le suivent, et sa FAQ.
 *
 * AUCUN MONTANT N'EST ÉCRIT ICI : ils viennent d'`offre.ts` et de `prix.ts`,
 * et `offre.test.mjs` refuse un prix écrit ailleurs.
 */
import type { FaqItem } from "@/lib/content/types";
import { blogPosts } from "./blog";
import {
  accompagnement,
  accompagnementsSite,
  aPartirDeHT,
  BUDGET_GOOGLE_CONSEILLE,
  capitale,
  ENGAGEMENT_MOIS,
  euros,
  PLANCHER_SITE,
  prixMensuel,
  type Accompagnement,
} from "./offre";
import { famillePrix, fourchetteHT } from "./prix";
import type { LienLocal } from "./page-caen";
import type { SectionSecteur } from "./pages-secteur";

/** Ce qu'une prestation ajoute au gabarit commun de sa page. */
export interface ContenuPrestation {
  /** Sections posées entre le héros et l'offre. */
  readonly sectionsAvant: readonly SectionSecteur[];
  /** Sections posées entre l'offre et le bloc « hors offre ». */
  readonly sectionsApres: readonly SectionSecteur[];
  /** En vis-à-vis du titre de l'offre : comment le prix se fixe. */
  readonly reassurance: string;
  readonly faq: {
    readonly eyebrow: string;
    readonly titleLines: readonly string[];
    readonly items: readonly FaqItem[];
  };
}

/** Lien vers un article publié, titre repris de `blog.ts`. */
export function lienArticle(slug: string, description: string): LienLocal {
  const article = blogPosts.find((p) => p.slug === slug);
  if (!article) throw new Error(`Article introuvable : ${slug}`);
  return { libelle: article.title, href: `/blog/${slug}`, description };
}

/** Le prix de départ du site, tel qu'il s'écrit dans une phrase. */
const PRIX_SITE = aPartirDeHT(PLANCHER_SITE);
const [PAGE_SIMPLE, PAGE_OUTIL] = famillePrix("page").exemples.map(fourchetteHT);
const [SITE_COURANT, GRAND_SITE] = famillePrix("site").exemples.map(fourchetteHT);

/** Ce qui suit le prix d'une formule qui achète des annonces. */
const BUDGET_EN_PLUS = " Le budget d’annonces se paie à Google, en plus.";

/** Une formule au mois, telle qu'elle se lit dans la section. */
export function pointAccompagnement(a: Accompagnement): {
  readonly titre: string;
  readonly corps: string;
} {
  return {
    titre: `${a.nom} · ${prixMensuel(a)}`,
    corps: a.budgetGoogle ? `${a.contenu}${BUDGET_EN_PLUS}` : a.contenu,
  };
}

export const pageCreationSite: ContenuPrestation = {
  sectionsAvant: [
    {
      id: "objectif",
      titre: "Un site construit pour une action",
      paragraphes: [
        "Avant d’écrire une ligne, je vous demande ce que le visiteur doit faire en arrivant chez vous : vous appeler, réserver un créneau, demander un devis ou payer.",
        "Ce choix décide de l’ordre des pages et du bouton que votre client voit en premier sur son téléphone. Une page qui ne sert pas cette action sort du site.",
      ],
      liens: {
        titre: "Pour aller plus loin",
        items: [
          lienArticle(
            "refonte-site-internet-pme",
            "Refaire un site existant sans perdre ce que Google en connaît déjà.",
          ),
          lienArticle(
            "site-sur-mesure-ou-wordpress",
            "Garder WordPress ou repartir sur un site écrit pour vous : les critères.",
          ),
        ],
      },
      points: [
        {
          titre: "Des appels",
          corps:
            "Sur mobile, votre numéro reste en haut de chaque page. Un geste du pouce, et ça sonne chez vous.",
        },
        {
          titre: "Des rendez-vous",
          corps:
            "Le visiteur choisit son créneau sur le site, même un dimanche à 22 h, et le rendez-vous tombe dans votre agenda.",
        },
        {
          titre: "Des demandes de devis",
          corps:
            "Le formulaire pose les questions dont vous avez besoin pour chiffrer, et la demande arrive complète dans votre boîte mail.",
        },
        {
          titre: "Des paiements",
          corps:
            "Quelques produits ou une prestation à régler en ligne, dans une boutique courte qui se gère sans formation.",
        },
      ],
    },
  ],

  sectionsApres: [
    {
      id: "deroule",
      titre: "Du premier appel à la mise en ligne",
      paragraphes: [
        "Vous n’avez rien à rédiger : les textes, je les écris. Je vous demande vos photos, vos accès et votre avis, au moment où j’en ai besoin.",
      ],
      points: [
        {
          titre: "1. Un appel en visio",
          corps:
            "Votre métier, vos clients, ce que le site doit leur faire faire. Vous réservez en ligne un créneau de 15, 30 ou 45 minutes.",
        },
        {
          titre: "2. Le devis",
          corps:
            "Le prix, ce qui est compris et la date de mise en ligne, écrits avant que vous signiez.",
        },
        {
          titre: "3. Les textes et les pages",
          corps:
            "Je cherche les mots que tapent vos clients, j’écris les textes, et vous voyez les pages avant que je les développe.",
        },
        {
          titre: "4. Le développement",
          corps:
            "Vous suivez l’avancement sur une adresse en ligne. Ce qui ne va pas, vous me le dites au fil de l’eau.",
        },
        {
          titre: "5. La mise en ligne",
          corps:
            "Je mesure la vitesse sur mobile et sur ordinateur, je vérifie que Google indexe les pages, puis le site passe sur votre nom de domaine.",
        },
      ],
    },
    {
      id: "accompagnements",
      titre: "Ensuite, faire venir des clients",
      paragraphes: [
        "Une fois en ligne, votre site doit encore sortir quand quelqu’un tape « plombier Caen » ou « coiffeur Bayeux » dans Google. Chaque mois, je peux le tenir à jour, travailler votre référencement local et gérer vos annonces.",
        `Chaque formule vous engage ${ENGAGEMENT_MOIS} mois, puis s’arrête quand vous voulez, à la fin du mois en cours. Pour les annonces, je conseille un budget d’au moins ${euros(BUDGET_GOOGLE_CONSEILLE)} par mois, réglé directement à Google sur votre compte.`,
      ],
      points: accompagnementsSite.map(pointAccompagnement),
    },
  ],

  reassurance:
    "Ce prix est celui d’un site de plusieurs pages, avec ce qu’il faut pour l’action choisie. Je fixe le montant exact au devis, avant de commencer, et il ne bouge plus. Le site, son code et le nom de domaine sont à votre nom.",

  faq: {
    eyebrow: "FAQ",
    titleLines: ["Votre site,", "vos questions."],
    items: [
      {
        question: "Combien coûte un site internet chez vous ?",
        answer: `${capitale(PRIX_SITE)}. Un site de 3 à 12 pages coûte ${SITE_COURANT}, un grand site ou une boutique ${GRAND_SITE}. Une page seule coûte ${PAGE_SIMPLE}, ou ${PAGE_OUTIL} avec un simulateur, un paiement ou plusieurs langues. Je fixe le montant exact au devis, avant de commencer, et vous le réglez selon un échéancier écrit dedans.`,
      },
      {
        question: "Faut-il payer quelque chose chaque mois ?",
        answer: `Le site se paie une fois. Avec lui, je vous propose la maintenance, à ${prixMensuel(accompagnement("maintenance"))} : hébergement, nom de domaine, sauvegardes et petites retouches. Le référencement local et Google Ads viennent après, si vous voulez plus de demandes.`,
      },
      {
        question: "Je reste propriétaire de mon site ?",
        answer:
          "Oui. Le nom de domaine est à votre nom dès le départ, et les droits sur le code vous sont cédés au paiement intégral, c’est écrit dans mes conditions générales de vente. Si vous changez de prestataire, vous partez avec votre site.",
      },
      {
        question: "Combien de temps pour mettre le site en ligne ?",
        answer:
          "La date de mise en ligne est écrite dans le devis, avant que vous signiez. Elle dépend surtout de vos retours : vos photos, vos accès, vos réponses à mes questions.",
      },
      {
        question: "J’ai déjà un site. Vous pouvez le refaire ?",
        answer:
          "Oui. Je garde ce qui marche, je redirige les anciennes adresses vers les nouvelles pour ne pas perdre votre place dans Google, et vous voyez la nouvelle version avant qu’elle remplace l’ancienne.",
      },
      {
        question: "Vous travaillez seulement à Caen ?",
        answer:
          "Je suis à Caen. Je travaille avec des entreprises du Calvados, de la Manche et de l’Orne, et partout en France à distance. Le premier échange se fait en visio, sur un créneau que vous réservez en ligne.",
      },
    ],
  },
};
