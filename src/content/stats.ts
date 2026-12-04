import type { Stat } from "@/lib/content/types";

/**
 * Chiffres clés de la home — DEUX sections distinctes dans l'archive Framer :
 *
 *  1. « How we do it » (numbers.ts)      → `howWeDoItStats` (3 chiffres)
 *  2. « Built on reputation » (number.ts) → `reputationStats` (2 chiffres)
 *
 * NOTE FIDÉLITÉ : ces compteurs sont animés côté client et rendent à 0 (« 0 »,
 * « 0.0 ») dans le HTML statique. `suffix`/`format` décrivent la restitution
 * d'un compteur animé, `prefix` le glyphe décoratif des cartes « Why us? ».
 *
 * TRADUCTION FR : les valeurs du template (60+ projets livrés, 3.2s, 89 % de
 * recommandation, 4.9/5 sur Google & Clutch) étaient des preuves sociales
 * fabriquées, invérifiables pour une activité démarrée le 1er juin 2026. Elles
 * sont remplacées par des ENGAGEMENTS au présent, tenables dès le premier
 * projet. Le composant impose un `value` numérique (AnimatedCounter /
 * NumberCounter) : ces valeurs sont des choix à arbitrer, pas un relevé.
 */

/** Section « Votre projet n'attend personne » (numbers.ts) : grille principale. */
export const howWeDoItStats: Stat[] = [
  /*
   * TROIS CHIFFRES, UN PAR OFFRE, CHOISIS PAR ELIOTT LE 2026-12-04. Ils
   * remplacent « 1 projet à la fois » (pas un argument), « 24 h » (un délai
   * qu'on pourrait lui reprocher) et « −92 % chez Würth » (déjà dans les
   * projets, plus haut). Ses mots : des stats « vraiment business, pas juste
   * une info sympa », site, logiciel et IA.
   *
   * LE SITE : Portent 2022, 20 sites dont 14 B2B à formulaire, 27 000 pages
   * d'atterrissage : « A site that loads in 1 second has a conversion rate 3x
   * higher than a site that loads in 5 seconds. » Lu sur
   * https://www.portent.com/blog/analytics/research-site-speed-hurting-everyones-revenue.htm
   * Le « +X % » de Google et Deloitte (2020) est écarté : sur les sites à
   * formulaire, la conversion mobile y BAISSE de 1,9 %.
   */
  {
    value: "3",
    prefix: "×",
    label: "Plus de demandes quand votre site s’affiche en 1 seconde plutôt qu’en 5",
    source: "Portent, 2022",
    format: "integer",
    highlights: ["Plus de demandes"],
  },
  /*
   * LE LOGICIEL : « 100 % de clarté », formulation d'Eliott, maintenue le
   * 2026-12-04 contre « 100 % de vos chiffres sur un seul écran ». C'est un
   * engagement sur ce qu'il livre, pas une mesure : il ne porte pas de source.
   */
  {
    value: "100",
    suffix: "%",
    label: "De clarté sur la gestion de votre entreprise, avec un logiciel fait pour elle",
    format: "integer",
    highlights: ["De clarté"],
  },
  /*
   * L'IA : Brynjolfsson, Li et Raymond (Stanford, MIT), NBER w31161, 2023,
   * 5 179 agents d'un support client : « by 14% on average … a 34% improvement
   * for novice and low-skilled workers ». Lu sur https://www.nber.org/papers/w31161
   * Le signe plus est un préfixe : le compteur monte de 0 à 34.
   */
  {
    value: "34",
    prefix: "+",
    suffix: "%",
    label: "De productivité pour les débutants épaulés par un assistant IA",
    source: "Stanford et MIT, 2023",
    format: "integer",
    highlights: ["De productivité"],
  },
];

/**
 * Section « Personne ne vous tient en otage » (number.ts) : UNE carte depuis le
 * 2026-09-24. « /10+ design pensé pour dix ans » est sorti (un cap de
 * conception, pas un fait que le client peut vérifier) ; reste la propriété,
 * vérifiable dès la mise en ligne. Préfixe et suffixe sont rendus tels quels
 * par `WhyUsSection` : la valeur reste un nombre que le compteur fait monter.
 */
export const reputationStats: Stat[] = [
  {
    value: "100",
    label: "Du code, de l’hébergement et des données à votre nom",
    suffix: "%",
    format: "integer",
  },
];

/**
 * Export historique `stats` (consommé par le port `getStats()`) = grille
 * principale « How we do it ». Les deux groupes nommés restent la SSOT des
 * sections respectives de la home.
 */
export const stats: Stat[] = howWeDoItStats;
